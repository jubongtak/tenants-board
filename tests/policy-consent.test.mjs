// 이용약관·개인정보 처리방침 필수 동의 기록 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPolicyConsent, isNewAccount, needsPolicyConsent } from '../src/utils/policyConsent.js';

const NOW = Date.parse('2026-12-30T01:02:03Z');
const HOUR = 60 * 60 * 1000;
const createdAgo = (ms) => ({ created_at: new Date(NOW - ms).toISOString() });

test('동의 화면: 동의 기록이 없으면 가입 시기와 상관없이 받음', () => {
  assert.equal(needsPolicyConsent(null), false);
  assert.equal(needsPolicyConsent({ created_at: '2026-01-01T00:00:00Z', user_metadata: {} }), true);
  assert.equal(needsPolicyConsent(createdAgo(0)), true);
  assert.equal(needsPolicyConsent({ user_metadata: { policy_consent: {} } }), true);
});

test('새 계정 구분: 가입 1시간 이내만. 알 수 없으면 백업·탈퇴를 쓸 수 있는 기존 계정으로 봄', () => {
  assert.equal(isNewAccount(createdAgo(0), NOW), true);
  assert.equal(isNewAccount(createdAgo(HOUR - 1), NOW), true);
  assert.equal(isNewAccount(createdAgo(HOUR), NOW), false);
  assert.equal(isNewAccount(createdAgo(-1000), NOW), true); // 기기 시계가 조금 느린 경우
  assert.equal(isNewAccount(createdAgo(-24 * HOUR), NOW), false);
  assert.equal(isNewAccount({}, NOW), false);
});

test('동의 기록: 시각과 화면에 보여 준 시행일을 남기고, 저장 뒤에는 다시 묻지 않음', () => {
  const dates = { terms: { effective: 'T' }, privacy: { effective: 'P' } };
  const data = buildPolicyConsent(dates, new Date(NOW));
  assert.deepEqual(data, { policy_consent: { agreed_at: '2026-12-30T01:02:03.000Z', terms: 'T', privacy: 'P' } });
  assert.equal(needsPolicyConsent({ user_metadata: data }), false);
});
