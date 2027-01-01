// 회원탈퇴 본인 확인 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getReauthProviders,
  markDeleteReauth,
  takeDeleteReauth,
  toDeleteErrorCode,
} from '../src/utils/accountReauth.js';

test('서버가 본인 확인을 다시 요구하면(403·DB 함수) 구분한다', () => {
  assert.equal(toDeleteErrorCode({ name: 'FunctionsHttpError', context: { status: 403 } }), 'reauth_required');
  assert.equal(toDeleteErrorCode({ message: 'reauth_required' }), 'reauth_required');
  assert.equal(toDeleteErrorCode({ name: 'FunctionsHttpError', context: { status: 500 } }), 'failed');
  assert.equal(toDeleteErrorCode(null), '');
});

test('계정에 연결된 간편 로그인만 보여 준다', () => {
  assert.deepEqual(getReauthProviders({ app_metadata: { providers: ['email', 'google'] } }), ['google']);
  assert.deepEqual(getReauthProviders({ app_metadata: { provider: 'custom:naver' } }), ['custom:naver']);
  assert.deepEqual(getReauthProviders({ app_metadata: { providers: ['email'] } }), []);
  assert.deepEqual(getReauthProviders({}), []);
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
