// 간편 로그인만 사용 (사용자 결정 2027-01-01): 이메일·비밀번호 로그인이 다시 들어오지 않게 함 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { getOAuthErrorMessage } from '../src/utils/oauth.js';

const root = new URL('../src/', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');

test('이메일·비밀번호로 가입·로그인·재설정·변경하는 호출이 없음', () => {
  for (const file of readdirSync(root, { recursive: true }).filter((f) => /\.jsx?$/.test(f))) {
    assert.doesNotMatch(read(file), /signUp\(|signInWithPassword|resetPasswordForEmail|type="password"|updateUser\(\{ password/, file);
  }
});

test('간편 로그인 오류 안내는 없어진 이메일 로그인을 권하지 않음', () => {
  for (const args of [['', 'not enabled'], ['', 'error getting user email'], ['access_denied', ''], ['', 'x']]) {
    const message = getOAuthErrorMessage('kakao', ...args);
    assert.doesNotMatch(message, /이메일로/);
    assert.match(message, /다른 간편 로그인 버튼/);
  }
});

test('빠르게 두 번 누르거나 뒤로 돌아와도 로그인 버튼이 잘못 눌리거나 멈추지 않음', () => {
  const src = read('components/LandingAuthView.jsx');
  assert.match(src, /buttonsMovedAtRef\.current < 500;/);
  assert.match(src, /oauthStarting \|\| isSecondTap\(\)\) return/, '로그인 버튼');
  assert.match(src, /e\.target === e\.currentTarget && !isSecondTap\(\)/, '창 바깥');
  assert.match(src, /if \(!isSecondTap\(\)\) closeAuthModal\(\)/, '닫기 버튼');
  assert.match(src, /e\.persisted\) setOauthStarting\(''\)/);
});
