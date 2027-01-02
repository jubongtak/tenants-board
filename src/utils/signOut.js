// 로그아웃 이벤트는 같은 브라우저의 다른 창에도 전달되므로, 이유를 창끼리 함께 쓰는 저장소에 남김
const REASON_KEY = 'imdaecheck_sign_out_reason';

const EXPIRED_NOTICE = {
  title: '로그인이 만료되었습니다',
  message: '오래 사용하지 않았거나 다른 기기에서 로그아웃해 로그인이 풀렸습니다. 다시 로그인해 주세요. 저장한 자료는 그대로 있습니다.',
};
export const IDLE_NOTICE = { message: '30분 동안 활동이 없어 보안을 위해 자동 로그아웃되었습니다.' };
const REASON_NOTICES = {
  idle: IDLE_NOTICE,
  deleted: { message: '다른 창에서 회원탈퇴를 완료해 로그아웃되었습니다.' },
};

let onPurpose = false;

// 로그인되어 있을 때 부름: 지난 로그아웃 이유가 다음 만료 안내에 섞이지 않게 함
export function clearSignOutReason() {
  try {
    window.localStorage.removeItem(REASON_KEY);
  } catch {
    // 저장 불가 환경에서는 만료 안내로 대신함
  }
}

// 앱이 직접 하는 로그아웃. 그 밖의 로그아웃(만료 등)과 구분해 이유를 안내하기 위함
// reason: 'idle' | 'deleted' | '' (직접 로그아웃)
export async function signOutOnPurpose(client, reason = '') {
  clearSignOutReason();
  try {
    if (reason) window.localStorage.setItem(REASON_KEY, reason);
  } catch {
    // 저장 불가 환경에서는 만료 안내로 대신함
  }
  onPurpose = true;
  try {
    return await client.auth.signOut();
  } finally {
    onPurpose = false;
  }
}

// 이 창이 시작하지 않은 로그아웃이면 보여 줄 안내, 아니면 null
export function getSignOutNotice(event) {
  if (event !== 'SIGNED_OUT' || onPurpose) return null;
  let reason = '';
  try {
    reason = window.localStorage.getItem(REASON_KEY);
  } catch {
    // 아래 만료 안내
  }
  return REASON_NOTICES[reason] || EXPIRED_NOTICE;
}
