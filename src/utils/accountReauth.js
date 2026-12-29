// 회원탈퇴 전 본인 확인
// - 비밀번호 계정: 임시 클라이언트로 다시 로그인해, 방금 인증한 그 세션으로만 탈퇴를 요청 (화면의 로그인 세션은 그대로)
// - 소셜 계정: 소셜 로그인을 다시 하고 돌아오면 탈퇴 창을 이어서 엶
// - 최종 판정은 서버: DB 함수 delete_my_account가 로그인 토큰의 실제 로그인 시각(amr)을 확인 (reauth_required)
import { deleteMyAccount } from './accountDeletion.js';
import { isAuthNetworkError } from './leaseHelpers.js';
import { OAUTH_PROVIDER_LABELS } from './oauth.js';

const MAX_FAILURES = 5;
const LOCK_MS = 5 * 60 * 1000;
const PENDING_KEY = 'imdaecheck_delete_reauth';
const PENDING_TTL_MS = 10 * 60 * 1000;

// shortcut: 새로고침하면 횟수가 초기화됨. 계정 단위로 막아야 하면 서버에 실패 기록이 필요
let failures = 0;
let lockedUntil = 0;

// 계정에 연결된 로그인 방법 → 쓸 수 있는 본인 확인 방법
export function getReauthMethods(user) {
  const linked = user?.app_metadata?.providers || [user?.app_metadata?.provider].filter(Boolean);
  return {
    password: linked.includes('email') && Boolean(user?.email),
    social: linked.filter((p) => OAUTH_PROVIDER_LABELS[p]),
  };
}

export function toDeleteErrorCode(error) {
  if (!error) return '';
  if (error.context?.status === 403 || error.message === 'reauth_required') return 'reauth_required';
  return 'failed';
}

// 반환: '' (탈퇴 완료) 또는 오류 코드
export async function deleteWithPassword(createReauthClient, { email, userId, password }, now = Date.now()) {
  if (now < lockedUntil) return 'locked';
  const client = createReauthClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    if (isAuthNetworkError(error)) return 'network';
    if (error.status === 429) return 'rate_limited';
    if (error.code !== 'invalid_credentials') return 'failed';
    failures += 1;
    if (failures < MAX_FAILURES) return 'wrong_password';
    failures = 0;
    lockedUntil = now + LOCK_MS;
    return 'locked';
  }
  failures = 0;
  const code = data?.user?.id === userId ? toDeleteErrorCode((await deleteMyAccount(client)).error) : 'failed';
  if (code) await client.auth.signOut({ scope: 'local' }); // 탈퇴하지 못했으면 임시 세션만 정리
  return code;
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
