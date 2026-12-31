// 베타 지표 이벤트 전송: 실제 supabase 클라이언트에 가짜 fetch를 물려 나가는 요청을 확인 (실행: npm test)
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

process.env.VITE_SUPABASE_URL = 'https://test.invalid';
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';

const realFetch = globalThis.fetch;
let server;
let T;
let D;
let session;
let requests;
let respond;
const store = new Map();
const consented = { policy_consent: { agreed_at: '2026-12-30T00:00:00Z' } };

before(async () => {
  globalThis.window = {
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  };
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), method: init.method, headers: new Headers(init.headers), body: init.body });
    return respond();
  };
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  D = await server.ssrLoadModule('/src/lib/dataClient.js');
  const { supabase } = await server.ssrLoadModule('/src/lib/supabase.js');
  supabase.auth.getSession = async () => ({ data: { session }, error: null });
  T = await server.ssrLoadModule('/src/lib/trackEvent.js');
});
after(async () => {
  await server?.close();
  globalThis.fetch = realFetch;
  delete globalThis.window;
});
beforeEach(() => {
  D.disableDemoMode();
  session = { access_token: 'token', user: { id: 'user-a', user_metadata: consented } };
  requests = [];
  respond = () => new Response(null, { status: 201 });
  store.clear();
});

test('허용 이름은 DB와 같은 9개', () => {
  assert.deepEqual(Object.values(T.EVENTS).sort(), [
    'app_open', 'csv_exported', 'feedback_opened', 'invoice_info_copied', 'invoice_marked_issued',
    'payment_recorded', 'sms_copied', 'sms_opened', 'unit_created',
  ]);
});

test('로그인 상태: event_name만 담아 1건, 결과 행을 돌려받지 않음', async () => {
  assert.equal(await T.trackEvent('sms_copied', { amount: 1000, unit: '101호' }), true);
  assert.equal(requests.length, 1);
  const [r] = requests;
  assert.equal(r.method, 'POST');
  assert.equal(r.url, 'https://test.invalid/rest/v1/usage_events');
  assert.deepEqual(JSON.parse(r.body), { event_name: 'sms_copied' });
  assert.doesNotMatch(r.headers.get('prefer') || '', /return=representation/);
});

test('체험 모드: 요청 0건, 진입 표시도 남기지 않음', async () => {
  D.enableDemoMode();
  for (const name of Object.values(T.EVENTS)) await T.trackEvent(name);
  await T.trackAppOpen('user-a');
  assert.equal(requests.length, 0);
  assert.equal(store.size, 0);
});

test('비로그인: 요청 0건', async () => {
  session = null;
  assert.equal(await T.trackEvent('sms_copied'), false);
  await T.trackAppOpen(undefined);
  assert.equal(requests.length, 0);
});

test('약관 동의 전: 모든 이벤트 0건, 동의 직후부터 전송', async () => {
  for (const user_metadata of [undefined, {}, { policy_consent: {} }]) {
    session = { access_token: 'token', user: { id: 'user-a', user_metadata } };
    for (const name of Object.values(T.EVENTS)) assert.equal(await T.trackEvent(name), false);
    await T.trackAppOpen('user-a');
  }
  assert.equal(requests.length, 0);
  assert.equal(store.size, 0); // 표시가 남으면 동의한 날의 app_open이 빠짐
  session = { access_token: 'token', user: { id: 'user-a', user_metadata: consented } };
  await T.trackAppOpen('user-a');
  await T.trackEvent('sms_copied');
  assert.deepEqual(requests.map((r) => r.body), ['{"event_name":"app_open"}', '{"event_name":"sms_copied"}']);
});

test('화면 연결: 동의하면 app_open을 다시 확인하고, 제보 링크는 feedback_opened를 보냄', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.match(read('../src/App.jsx'), /isConsentPending \|\|[^\n]*return;\s*trackAppOpen\([^\n]*\s*\}, \[[^\]]*isConsentPending[^\]]*\]\)/);
  assert.match(read('../src/components/HeaderBar.jsx'), /data-testid="feedback-link"\s*onClick=\{\(\) => trackEvent\(EVENTS\.FEEDBACK_OPENED\)\}/);
});

test('허용 목록에 없는 이름은 보내지 않음', async () => {
  for (const bad of ['unknown', '', undefined, null, 'toString', '101호 입금', { event_name: 'app_open' }]) {
    assert.equal(await T.trackEvent(bad), false);
  }
  assert.equal(requests.length, 0);
});

test('app_open: 서울 날짜로 계정별 하루 1회', async () => {
  await Promise.all([
    T.trackAppOpen('user-a', new Date('2026-12-29T14:58:00Z')), // 서울 29일 23:58
    T.trackAppOpen('user-a', new Date('2026-12-29T14:59:00Z')),
  ]);
  assert.equal(requests.length, 1);
  await T.trackAppOpen('user-a', new Date('2026-12-29T15:00:00Z')); // 서울 30일 00:00
  await T.trackAppOpen('user-a', new Date('2026-12-30T01:00:00Z'));
  assert.equal(requests.length, 2);
  await T.trackAppOpen('user-b', new Date('2026-12-30T01:00:00Z'));
  assert.equal(requests.length, 3);
  assert.ok(requests.every((r) => r.body === '{"event_name":"app_open"}'));
});

test('전송 실패: 예외·콘솔 출력 없음, app_open은 다음 진입 때 다시 보냄', async (t) => {
  const logs = ['error', 'warn', 'log'].map((m) => t.mock.method(console, m, () => {}));
  respond = () => new Response('{"message":"denied"}', { status: 403 });
  assert.equal(await T.trackEvent('csv_exported'), false);
  await T.trackAppOpen('user-a');
  assert.equal(store.size, 0);
  respond = () => { throw new TypeError('network down'); };
  assert.equal(await T.trackEvent('csv_exported'), false);
  assert.ok(logs.every((l) => l.mock.callCount() === 0));
  respond = () => new Response(null, { status: 201 });
  requests = [];
  await T.trackAppOpen('user-a');
  assert.equal(requests.length, 1);
});
