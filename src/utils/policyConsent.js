// 이용약관·개인정보 처리방침 필수 동의 기록
// - 회원 계정의 user_metadata.policy_consent 에 저장 (DB 변경 없음). 가입자가 직접 바꿀 수 있는 값이라
//   동의 화면을 다시 띄울지 정하는 데만 쓰고, 권한 판단에는 쓰지 않는다.
// - 기록이 없으면 기존 가입자도 1회 동의를 받음 (PM 결정 2026-12-30)

// 방금 만든 계정으로 보는 시간. 고정 날짜로 나누면 배포 전에 가입해 자료가 있는 계정을 새 계정으로 잘못 봄
const NEW_ACCOUNT_MS = 60 * 60 * 1000;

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
  return Boolean(user) && !user.user_metadata?.policy_consent?.agreed_at;
}

// 가입 시각을 모르거나 기기 시계가 크게 틀리면 기존 계정으로 봄 (백업·탈퇴를 막지 않는 쪽)
export function isNewAccount(user, now = Date.now()) {
  return Math.abs(now - Date.parse(user?.created_at)) < NEW_ACCOUNT_MS;
}
