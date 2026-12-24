// 5060 사용성 1차: 로그인 오류 구분·필수 칸 검사·뒤로가기로 맨 위 창만 닫기 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server;
let H;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  H = await server.ssrLoadModule('/src/utils/leaseHelpers.js');
});
after(() => server?.close());

test('로그인 오류: 연결 실패·서버 장애는 비밀번호 오류로 안내하지 않음', () => {
  const errors = [
    { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 },
    { name: 'AuthRetryableFetchError', message: '{}', status: 503 },
    { name: 'AuthApiError', message: 'Database error', status: 500 },
    { message: 'Load failed' },
  ];
  for (const error of errors) {
    assert.equal(H.getFriendlyAuthError(error, 'login'), H.AUTH_NETWORK_ERROR_MESSAGE);
    assert.equal(H.getFriendlyAuthError(error, 'signup'), H.AUTH_NETWORK_ERROR_MESSAGE);
  }
});

test('로그인 오류: 비밀번호 불일치·이미 가입·미인증 안내는 그대로', () => {
  const f = H.getFriendlyAuthError;
  assert.match(f({ message: 'Invalid login credentials', status: 400 }, 'login'), /일치하지 않습니다/);
  assert.match(f({ message: 'Email not confirmed', status: 400 }, 'login'), /인증이 아직/);
  assert.match(f('already registered', 'signup'), /이미 가입된/);
  assert.doesNotMatch(f({ message: 'something else', status: 400 }, 'login'), /비밀번호/);
});

test('호실 등록 필수 칸: 화면 순서대로 빈 칸을 모두 반환, 월 임대료 0원은 허용', async () => {
  const { getMissingUnitFields } = await import('../src/utils/unitFormCheck.js');
  const empty = { building_id: 'b1', unit_no: ' ', company_name: '', tenant_name: '', monthly_rent: '' };
  assert.deepEqual(getMissingUnitFields(empty, 1), ['unit_no']);
  assert.deepEqual(getMissingUnitFields(empty, 2), ['company_name', 'tenant_name']);
  assert.deepEqual(getMissingUnitFields(empty, 3), ['monthly_rent']);
  assert.deepEqual(getMissingUnitFields({ ...empty, monthly_rent: '-1' }, 3), ['monthly_rent']);
  assert.deepEqual(getMissingUnitFields({ ...empty, company_name: '가', tenant_name: '나' }, 2), []);
  assert.deepEqual(getMissingUnitFields({ ...empty, monthly_rent: '0' }, 3), []);
});

// 브라우저 기록(history)을 흉내 낸 최소 환경
function fakeWindow() {
  const entries = [{ page: 'previous' }, { state: null }];
  let index = 1;
  const handlers = {};
  const fire = (type, event) => (handlers[type] || []).forEach((fn) => fn(event));
  const history = {
    get state() {
      return entries[index].state ?? null;
    },
    pushState(state) {
      entries.splice(index + 1);
      entries.push({ state });
      index += 1;
    },
    replaceState(state) {
      entries[index] = { state };
    },
    go(delta) {
      if (index + delta < 0) return;
      index += delta;
      if (!entries[index].page) fire('popstate', { state: history.state });
    },
    back() {
      history.go(-1);
    },
  };
  return {
    history,
    setTimeout: (fn) => fn(),
    addEventListener: (type, fn) => (handlers[type] ||= []).push(fn),
    leftApp: () => Boolean(entries[index].page),
  };
}

test('뒤로가기: 맨 위 창부터 하나씩 닫고, 창이 없으면 한 번에 이전 화면으로', async () => {
  const win = fakeWindow();
  globalThis.window = win;
  try {
    const { registerBackLayer } = await import('../src/utils/backLayers.js');
    const closed = [];
    const open = (name) => {
      const release = registerBackLayer(() => {
        closed.push(name);
        release();
      });
      return release;
    };
    open('상세');
    open('확인창');
    win.history.back();
    assert.deepEqual(closed, ['확인창']);
    win.history.back();
    assert.deepEqual(closed, ['확인창', '상세']);
    assert.equal(win.leftApp(), false);

    // ✕로 닫은 뒤에는 남은 기록 때문에 뒤로가기가 헛돌지 않음
    open('입금')();
    win.history.back();
    assert.deepEqual(closed, ['확인창', '상세']);
    assert.equal(win.leftApp(), true);
  } finally {
    delete globalThis.window;
  }
});
