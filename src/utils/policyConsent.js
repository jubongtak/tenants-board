// 이용약관·개인정보 처리방침 필수 동의 기록
// - 회원 계정의 user_metadata.policy_consent 에 저장 (DB 변경 없음). 가입자가 직접 바꿀 수 있는 값이라
//   동의 화면을 다시 띄울지 정하는 데만 쓰고, 권한 판단에는 쓰지 않는다.

// 이 시각 이후에 만든 계정만 동의 기록을 확인 (2026-12-30 00:00 KST)
// 이전 가입자는 동의 기록이 저장된 적이 없어 구분할 수 없으므로 그대로 이용하게 둠. 재동의를 받을지는 PM 결정
export const CONSENT_REQUIRED_FROM = '2026-12-29T15:00:00Z';

// 동의한 시각과 그때 화면에 보여 준 시행일(LEGAL_DATES)을 함께 남김
export function buildPolicyConsent(legalDates, now = new Date()) {
  return {
    policy_consent: {
      agreed_at: now.toISOString(),
      terms: legalDates.terms.effective,
      privacy: legalDates.privacy.effective,
    },
  };
}

export function needsPolicyConsent(user) {
  if (!user) return false;
  if (user.user_metadata?.policy_consent?.agreed_at) return false;
  // 가입 시각을 알 수 없으면 동의를 받음
  return !(Date.parse(user.created_at) < Date.parse(CONSENT_REQUIRED_FROM));
}
