// 신규 사용자 3단계 시작 카드의 진행 상태 (DB 사용 안 함)
// - 실제 계정: 이 기기 localStorage (계정별 키)
// - 체험 모드: 메모리만 (저장소·Supabase 사용 안 함)
// 상태: 'active'(보여 주는 중) | 'done'(모두 완료) | 'dismissed'(사용자가 닫음) | null(아직 시작 안 함)
const KEY_PREFIX = 'imdaecheck_onboarding_v1';
const memoryStore = new Map();

function storageKey(userId) {
  return `${KEY_PREFIX}:${userId || 'guest'}`;
}

export function getOnboardingStatus(userId, isDemo) {
  if (isDemo) return memoryStore.get(storageKey(userId)) || null;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
}

export function setOnboardingStatus(userId, isDemo, status) {
  if (isDemo) {
    memoryStore.set(storageKey(userId), status);
    return;
  }
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(userId), status);
  } catch {
    // 저장 공간 부족 등: 이번 화면에서만 동작
  }
}
