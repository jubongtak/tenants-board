// 회원탈퇴 본인 확인 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteWithPassword,
  getReauthMethods,
  markDeleteReauth,
  takeDeleteReauth,
  toDeleteErrorCode,
} from '../src/utils/accountReauth.js';

const ME = { email: 'me@example.invalid', userId: 'u1' };

function fakeFactory({ signInError = null, userId = 'u1', invokeError = null } = {}) {
  const log = [];
  const make = () => ({
    auth: {
      async signInWithPassword({ password }) {
        log.push(`signin:${password}`);
        return signInError ? { data: { user: null }, error: signInError } : { data: { user: { id: userId } }, error: null };
      },
      async signOut({ scope }) { log.push(`signout:${scope}`); },
    },
    functions: { async invoke(name) { log.push(name); return { error: invokeError }; } },
    async rpc(name) { log.push(`rpc:${name}`); return { error: null }; },
  });
  return { make, log };
}
const wrong = { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' };

test('비밀번호가 맞으면 방금 인증한 세션으로 탈퇴한다', async () => {
  const f = fakeFactory();
  assert.equal(await deleteWithPassword(f.make, { ...ME, password: 'ok' }), '');
  assert.deepEqual(f.log, ['signin:ok', 'delete-account']);
});

test('비밀번호 확인에 실패하거나 다른 계정이면 탈퇴를 부르지 않는다', async () => {
  for (const [opts, code] of [
    [{ signInError: { name: 'AuthRetryableFetchError', message: 'x' } }, 'network'],
    [{ signInError: { status: 429, message: 'x' } }, 'rate_limited'],
    [{ signInError: { status: 400, code: 'email_not_confirmed', message: 'x' } }, 'failed'],
    [{ userId: 'other' }, 'failed'],
  ]) {
    const f = fakeFactory(opts);
    assert.equal(await deleteWithPassword(f.make, { ...ME, password: 'p' }), code);
    assert.ok(!f.log.includes('delete-account') && !f.log.some((l) => l.startsWith('rpc')));
  }
});

test('5번 틀리면 5분 동안 맞는 비밀번호도 확인하지 않는다', async () => {
  const t = 1_000_000;
  const bad = fakeFactory({ signInError: wrong });
  const codes = [];
  for (let i = 0; i < 5; i += 1) codes.push(await deleteWithPassword(bad.make, { ...ME, password: 'x' }, t));
  assert.deepEqual(codes, ['wrong_password', 'wrong_password', 'wrong_password', 'wrong_password', 'locked']);
  const good = fakeFactory();
  assert.equal(await deleteWithPassword(good.make, { ...ME, password: 'ok' }, t + 299_999), 'locked');
  assert.deepEqual(good.log, []);
  assert.equal(await deleteWithPassword(good.make, { ...ME, password: 'ok' }, t + 300_000), '');
});

test('서버가 본인 확인을 다시 요구하면(403·DB 함수) 구분하고 임시 세션을 정리한다', async () => {
  const f = fakeFactory({ invokeError: { name: 'FunctionsHttpError', context: { status: 403 } } });
  assert.equal(await deleteWithPassword(f.make, { ...ME, password: 'ok' }), 'reauth_required');
  assert.equal(f.log.at(-1), 'signout:local');
  assert.equal(toDeleteErrorCode({ message: 'reauth_required' }), 'reauth_required');
  assert.equal(toDeleteErrorCode({ name: 'FunctionsHttpError', context: { status: 500 } }), 'failed');
  assert.equal(toDeleteErrorCode(null), '');
});

test('계정에 연결된 로그인 방법만 보여 준다', () => {
  assert.deepEqual(getReauthMethods({ email: 'a', app_metadata: { providers: ['email', 'google'] } }), { password: true, social: ['google'] });
  assert.deepEqual(getReauthMethods({ email: 'a', app_metadata: { provider: 'custom:naver' } }), { password: false, social: ['custom:naver'] });
  assert.deepEqual(getReauthMethods({}), { password: false, social: [] });
});

test('소셜 확인: 같은 계정으로 새로 로그인하고 10분 안에 돌아왔을 때만 통과, 한 번만 쓴다', () => {
  const store = new Map();
  globalThis.window = { sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } };
  try {
    // 서명은 화면에서 확인하지 않으므로 가짜 토큰으로 충분 (session_id만 읽음)
    const login = (id, sid, extra = {}) => ({
      user: { id },
      access_token: `h.${Buffer.from(JSON.stringify({ session_id: sid, ...extra })).toString('base64url')}.s`,
    });
    const before = login('u1', 'A');
    const after = login('u1', 'B');
    const run = (session, now) => { markDeleteReauth(before); return takeDeleteReauth(session, now); };
    assert.equal(run(after), 'verified');
    assert.equal(takeDeleteReauth(after), '');
    assert.equal(run(before), 'not_verified');
    assert.equal(run(login('u1', 'A', { iat: 999 })), 'not_verified'); // 토큰만 갱신됨
    assert.equal(run({ user: { id: 'u1' }, access_token: 'broken' }), 'not_verified');
    assert.equal(run(login('u2', 'B')), 'other_account');
    assert.equal(run(after, Date.now() + 11 * 60_000), '');
  } finally {
    delete globalThis.window;
  }
});
