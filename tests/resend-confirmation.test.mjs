// 인증 메일 다시 받기: 못 보낸 이유를 구분해 알려 준다 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getEmailRetrySeconds,
  getEmailSendError,
  getFriendlyAuthError,
  isEmailNotConfirmedError,
} from '../src/utils/leaseHelpers.js';

const TOO_SOON = {
  status: 429,
  code: 'over_email_send_rate_limit',
  message: 'For security purposes, you can only request this after 42 seconds.',
};
const LIMIT = { status: 429, code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' };
const NOT_ALLOWED = {
  status: 400,
  code: 'email_address_not_authorized',
  message: 'Email address "a@example.com" cannot be used as it is not authorized',
};

test('남은 시간, 발송 한도, 보낼 수 없는 주소를 구분', () => {
  assert.equal(getEmailRetrySeconds(TOO_SOON), 42);
  assert.equal(getEmailRetrySeconds(LIMIT), 0);
  assert.match(getEmailSendError(TOO_SOON), /42초 뒤/);
  assert.match(getEmailSendError(LIMIT), /한 시간쯤 뒤/);
  assert.match(getEmailSendError(NOT_ALLOWED), /이 이메일 주소로/);
  assert.equal(getEmailSendError({ message: 'unexpected' }), '');
});

test('가입할 때도 같은 이유를 안내하고, 로그인 안내는 그대로', () => {
  for (const error of [TOO_SOON, LIMIT, NOT_ALLOWED]) {
    assert.equal(getFriendlyAuthError(error, 'signup'), getEmailSendError(error));
  }
  assert.match(getFriendlyAuthError('Request rate limit reached', 'login'), /요청이 많아/);
  const error = { message: 'Email not confirmed', code: 'email_not_confirmed' };
  assert.ok(isEmailNotConfirmedError(error));
  assert.match(getFriendlyAuthError(error, 'login'), /인증이 아직 완료되지 않았습니다/);
  assert.ok(!isEmailNotConfirmedError({ message: 'Invalid login credentials' }));
});
