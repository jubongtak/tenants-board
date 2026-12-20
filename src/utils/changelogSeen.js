// 업데이트 소식 읽음 표시 (DB 사용 안 함)
// - 실제 사용: 이 기기 localStorage
// - 체험 모드: 메모리만 (저장소·Supabase 사용 안 함)
const STORAGE_KEY = 'imdaecheck_last_seen_changelog_id';
let demoLastSeen = null;

export function readLastSeenChangelogId(isDemo) {
  if (isDemo) return demoLastSeen;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeLastSeenChangelogId(isDemo, id) {
  if (isDemo) {
    demoLastSeen = id;
    return;
  }
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // 저장 공간 부족 등: 이번 화면에서만 읽음 처리
  }
}
