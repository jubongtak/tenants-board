// 이용약관·개인정보 처리방침 필수 동의 기록 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONSENT_REQUIRED_FROM, buildPolicyConsent, needsPolicyConsent } from '../src/utils/policyConsent.js';

const at = (ms) => new Date(Date.parse(CONSENT_REQUIRED_FROM) + ms).toISOString();

test('동의 화면: 기준 시각 이후 가입 + 기록 없음일 때만', () => {
  assert.equal(needsPolicyConsent(null), false);
  assert.equal(needsPolicyConsent({ created_at: at(-1), user_metadata: {} }), false);
  assert.equal(needsPolicyConsent({ created_at: at(0), user_metadata: {} }), true);
  assert.equal(needsPolicyConsent({ created_at: at(1) }), true);
});

test('동의 화면: 가입 시각을 모르거나 기록이 비어 있으면 동의를 받음', () => {
  assert.equal(needsPolicyConsent({}), true);
  assert.equal(needsPolicyConsent({ created_at: at(1), user_metadata: { policy_consent: {} } }), true);
});

test('동의 기록: 시각과 화면에 보여 준 시행일을 남기고, 저장 뒤에는 다시 묻지 않음', () => {
  const dates = { terms: { effective: 'T' }, privacy: { effective: 'P' } };
  const data = buildPolicyConsent(dates, new Date('2026-12-30T01:02:03Z'));
  assert.deepEqual(data, { policy_consent: { agreed_at: '2026-12-30T01:02:03.000Z', terms: 'T', privacy: 'P' } });
  assert.equal(needsPolicyConsent({ created_at: at(1), user_metadata: data }), false);
});
