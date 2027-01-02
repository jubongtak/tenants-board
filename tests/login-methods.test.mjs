// 설정 > 내 계정 · 권한의 로그인 수단 표시 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getLoginProviders } from '../src/utils/oauth.js';

const withIdentities = (...providers) => ({ identities: providers.map((provider) => ({ provider })) });

test('identities를 정해진 순서로, 중복 없이 표시하고 이메일은 뺀다', () => {
  assert.deepEqual(
    getLoginProviders(withIdentities('kakao', 'custom:naver', 'google', 'email', 'google')),
    ['google', 'custom:naver', 'kakao']
  );
  assert.deepEqual(getLoginProviders(withIdentities('email')), []);
});

test('identities가 있으면 app_metadata와 합치지 않고, 비어 있을 때만 대신 쓴다', () => {
  const meta = { app_metadata: { provider: 'email', providers: ['email', 'custom:naver'] } };
  assert.deepEqual(getLoginProviders({ ...withIdentities('kakao'), ...meta }), ['kakao']);
  assert.deepEqual(getLoginProviders({ identities: [], ...meta }), ['custom:naver']);
  assert.deepEqual(getLoginProviders({ app_metadata: { provider: 'google' } }), ['google']);
});

test('모르는 수단이나 빈 정보는 빈 목록', () => {
  assert.deepEqual(getLoginProviders(withIdentities('phone', 'apple')), []);
  assert.deepEqual(getLoginProviders(null), []);
  assert.deepEqual(getLoginProviders({}), []);
});
