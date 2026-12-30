// 설정 > 연결된 로그인 수단 표시 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getLoginMethodLabels } from '../src/utils/oauth.js';

const withIdentities = (...providers) => ({ identities: providers.map((provider) => ({ provider })) });

test('identities를 정해진 순서로, 중복 없이 표시한다', () => {
  assert.deepEqual(
    getLoginMethodLabels(withIdentities('kakao', 'custom:naver', 'google', 'email', 'google')),
    ['이메일', 'Google', '네이버', '카카오']
  );
});

test('identities가 있으면 app_metadata와 합치지 않고, 비어 있을 때만 대신 쓴다', () => {
  const meta = { app_metadata: { provider: 'email', providers: ['email', 'custom:naver'] } };
  assert.deepEqual(getLoginMethodLabels({ ...withIdentities('kakao'), ...meta }), ['카카오']);
  assert.deepEqual(getLoginMethodLabels({ identities: [], ...meta }), ['이메일', '네이버']);
  assert.deepEqual(getLoginMethodLabels({ app_metadata: { provider: 'google' } }), ['Google']);
});

test('모르는 수단은 기타 하나로, 정보가 없으면 빈 목록', () => {
  assert.deepEqual(getLoginMethodLabels(withIdentities('email', 'phone', 'apple')), ['이메일', '기타']);
  assert.deepEqual(getLoginMethodLabels(null), []);
  assert.deepEqual(getLoginMethodLabels({}), []);
});
