// 네이버 프로필 → Supabase 사용자 정보(sub·email) 변환 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toOidcClaims } from '../supabase/functions/naver-userinfo/claims.js';
import { OAUTH_PROVIDER_LABELS } from '../src/utils/oauth.js';

const naver = (response, resultcode = '00') => ({ resultcode, message: 'success', response });

test('네이버 응답의 response 안 값을 최상위 sub·email·name으로 편다', () => {
  assert.deepEqual(toOidcClaims(naver({ id: 'abc123', email: 'Hong@naver.com', name: '홍길동', mobile: '010-0000-0000' })), {
    sub: 'abc123',
    email: 'hong@naver.com',
    email_verified: true,
    name: '홍길동',
  });
});

test('naver.com이 아닌 이메일은 확인되지 않은 이메일로 넘긴다 (계정 자동 연결 방지)', () => {
  assert.equal(toOidcClaims(naver({ id: 'x1', email: 'someone@example.com' })).email_verified, false);
});

test('이메일을 안 주면 sub만 넘기고, 이름이 없으면 별명을 쓴다', () => {
  assert.deepEqual(toOidcClaims(naver({ id: 'x2', nickname: '길동이' })), { sub: 'x2', name: '길동이' });
});

test('실패 응답·id 없음·이상한 값은 null', () => {
  assert.equal(toOidcClaims(naver({ id: 'x3' }, '024')), null);
  assert.equal(toOidcClaims(naver({ email: 'a@naver.com' })), null);
  assert.equal(toOidcClaims(null), null);
  assert.equal(toOidcClaims('oops'), null);
});

test('로그인 안내 문구용 이름에 네이버가 있다', () => {
  assert.equal(OAUTH_PROVIDER_LABELS['custom:naver'], '네이버');
});
