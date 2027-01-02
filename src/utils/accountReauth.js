// 회원탈퇴 전 본인 확인
// - 소셜 계정: 소셜 로그인을 다시 하고 돌아오면 탈퇴 창을 이어서 엶
// - 최종 판정은 서버: DB 함수 delete_my_account가 로그인 토큰의 실제 로그인 시각(amr)을 확인 (reauth_required)
import { OAUTH_PROVIDER_LABELS } from './oauth.js';

const PENDING_KEY = 'imdaecheck_delete_reauth';
const PENDING_TTL_MS = 10 * 60 * 1000;

// 계정에 연결된 간편 로그인 → 쓸 수 있는 본인 확인 방법
export function getReauthProviders(user) {
  const linked = user?.app_metadata?.providers || [user?.app_metadata?.provider].filter(Boolean);
  return linked.filter((p) => OAUTH_PROVIDER_LABELS[p]);
}

export function toDeleteErrorCode(error) {
  if (!error) return '';
  if (error.context?.status === 403 || error.message === 'reauth_required') return 'reauth_required';
  return 'failed';
}

// 소셜 로그인 화면에서 가능한 한 다시 인증하게 하는 값 (Google은 강제 재인증을 지원하지 않아 계정 선택만 요청)
export function getReauthQueryParams(provider, email) {
  if (provider === 'google') return { prompt: 'select_account', ...(email ? { login_hint: email } : {}) };
  if (provider === 'kakao') return { prompt: 'login' };
  return { auth_type: 'reauthenticate' }; // 네이버
}

// 로그인 토큰의 session_id. 새로 로그인하면 바뀌고, 토큰이 자동 갱신될 때는 그대로임 (읽을 수 없으면 '')
function readSessionId(session) {
  try {
    const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).session_id || '';
  } catch {
    return '';
  }
}

export function markDeleteReauth(session) {
  try {
    window.sessionStorage.setItem(
      PENDING_KEY,
      JSON.stringify({ userId: session.user.id, sessionId: readSessionId(session), at: Date.now() })
    );
  } catch {
    // 저장 불가 환경: 돌아온 뒤 탈퇴 창이 이어서 열리지 않음 (탈퇴는 진행되지 않음)
  }
}

export function clearDeleteReauth() {
  try {
    window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // 무시
  }
}

// 소셜 로그인에서 돌아왔을 때 한 번만 읽음: 'verified' | 'other_account' | 'not_verified' | ''
export function takeDeleteReauth(session, now = Date.now()) {
  let pending = null;
  try {
    pending = JSON.parse(window.sessionStorage.getItem(PENDING_KEY));
  } catch {
    // 읽을 수 없으면 없는 것으로 봄
  }
  clearDeleteReauth();
  if (!pending || now - pending.at > PENDING_TTL_MS) return '';
  if (pending.userId !== session.user.id) return 'other_account';
  const sessionId = readSessionId(session);
  return pending.sessionId && sessionId && sessionId !== pending.sessionId ? 'verified' : 'not_verified';
}
