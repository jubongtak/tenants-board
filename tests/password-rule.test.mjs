// 비밀번호 조건 안내: 서버가 요구하는 네 종류를 화면에서 미리 알려 준다 (실행: npm test)
// 2027-01-01 운영에서 조건 미달 가입이 "일시적인 문제"로만 보이던 문제의 재발 방지
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  getFriendlyAuthError,
  getPasswordChangeError,
  getPasswordProblem,
  getWeakPasswordError,
} from '../src/utils/leaseHelpers.js';

const SERVER_ERROR =
  'Password should contain at least one character of each: abcdefghijklmnopqrstuvwxyz, ABCDEFGHIJKLMNOPQRSTUVWXYZ, 0123456789, !@#$%^&*()_+-=[]{};\'\\:"|<>?,./`~.';

test('빠진 것만 알려 주고, 모두 있으면 통과', () => {
  assert.equal(getPasswordProblem('Abcd123!'), '');
  assert.equal(getPasswordProblem('abcd1234'), '비밀번호에 빠진 것이 있어요: 영문 대문자, !@# 같은 특수문자');
  assert.match(getPasswordProblem('ABCD123!'), /: 영문 소문자$/);
  assert.match(getPasswordProblem('Abcdefg!'), /: 숫자$/);
  assert.match(getPasswordProblem('Ab1!'), /: 6자 이상의 길이$/);
});

test('서버가 인정하는 특수문자는 모두 통과, 공백·한글은 특수문자가 아님', () => {
  for (const c of '!@#$%^&*()_+-=[]{};\'\\:"|<>?,./`~') assert.equal(getPasswordProblem(`Abcd123${c}`), '', c);
  for (const c of ' 가€') assert.match(getPasswordProblem(`Abcd123${c}`), /특수문자/);
});

test('서버의 조건 미달 거절은 일시적인 문제로 안내하지 않음', () => {
  assert.match(getFriendlyAuthError({ message: SERVER_ERROR, status: 422 }, 'signup'), /안전 조건/);
  assert.match(getWeakPasswordError({ code: 'weak_password', message: '' }), /안전 조건/);
  assert.equal(getWeakPasswordError({ message: 'New password should be different from the old password.' }), '');
  assert.match(getFriendlyAuthError({ message: 'unexpected' }, 'signup'), /일시적인 문제/);
});

test('비밀번호를 새로 정하는 화면에 조건 안내가 있음', () => {
  const count = (file) =>
    readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8').split('{PASSWORD_RULE_TEXT}').length - 1;
  assert.equal(count('components/LandingAuthView.jsx'), 1);
  assert.equal(count('components/modals/MyPageModal.jsx'), 1);
  assert.equal(count('App.jsx'), 2);
});

test('작은 휴대폰에서도 보이도록 안내가 뜬 자리로 화면을 옮김', () => {
  const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
  const auth = read('components/LandingAuthView.jsx');
  assert.match(auth, /useEffect\(showAuthMessage, \[authError, authNotice\]\)/);
  assert.match(auth, /showAuthMessage\(\);[^\n]*\n\s+onSubmit\(e\)/, '같은 오류가 반복될 때');
  assert.equal(auth.split('ref={authMessageRef}').length - 1, 2, '오류와 완료 안내');
  assert.match(read('components/modals/MyPageModal.jsx'), /ref={passwordMessageRef}/);
});

test('변경·재설정 실패는 이유와 다음에 할 일을 알려 줌', () => {
  const both = (error) => ['change', 'recovery'].map((mode) => getPasswordChangeError(error, mode));
  for (const text of both({ name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 })) {
    assert.match(text, /인터넷 연결/);
    assert.doesNotMatch(text, /링크/);
  }
  const [sameChange, sameRecovery] = both({ code: 'same_password', status: 422 });
  assert.match(sameChange, /지금 쓰는 비밀번호와 같습니다/);
  assert.match(sameRecovery, /바로 로그인하셔도/);
  for (const text of both({ code: 'over_request_rate_limit', status: 429 })) assert.match(text, /몇 분 뒤/);
  for (const error of [{ name: 'AuthSessionMissingError', status: 400 }, { code: 'bad_jwt', status: 403 }]) {
    const [change, recovery] = both(error);
    assert.match(change, /다시 로그인해서/);
    assert.match(recovery, /\[비밀번호 찾기\]/);
  }
  for (const text of both({ code: 'weak_password', status: 422 })) assert.match(text, /안전 조건/);
  const [otherChange, otherRecovery] = both({ message: 'unexpected', status: 400 });
  assert.match(otherChange, /변경하지 못했습니다\. 잠시 후/);
  assert.match(otherRecovery, /변경하지 못했습니다\. 재설정 링크/);
});

test('변경·재설정 화면이 실패 이유 안내를 씀', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  assert.match(app, /getPasswordChangeError\(error, 'recovery'\)/);
  assert.match(app, /getPasswordChangeError\(error, 'change'\)/);
});
