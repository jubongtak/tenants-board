// Google · 네이버 · 카카오 소셜 로그인(OAuth) 보조 함수
// - 네이버는 Supabase 기본 제공이 아니라 사용자 지정 제공자 'custom:naver'로 연결
//   (프로필 변환: supabase/functions/naver-userinfo)
// - Client Secret 등 비밀값은 Supabase 대시보드(Authentication → Providers)에만 저장하며 이 저장소에는 두지 않습니다.
// - 여기서 쓰는 값은 이미 앱에 공개된 Supabase URL·anon key 뿐입니다.

export const OAUTH_PROVIDER_LABELS = {
  google: 'Google',
  'custom:naver': '네이버',
  kakao: '카카오',
};

const LOGIN_METHOD_LABELS = { email: '이메일', ...OAUTH_PROVIDER_LABELS };

// 계정에 연결된 로그인 수단 이름 (이메일 → Google → 네이버 → 카카오 순, 중복 없음)
// - 서버가 준 user.identities 기준. 비어 있을 때만 app_metadata의 목록을 씀
export function getLoginMethodLabels(user) {
  const linked = user?.identities?.length
    ? user.identities.map((identity) => identity.provider)
    : user?.app_metadata?.providers || [user?.app_metadata?.provider].filter(Boolean);
  const labels = Object.keys(LOGIN_METHOD_LABELS)
    .filter((provider) => linked.includes(provider))
    .map((provider) => LOGIN_METHOD_LABELS[provider]);
  return linked.some((provider) => !LOGIN_METHOD_LABELS[provider]) ? [...labels, '기타'] : labels;
}

// 이 탭에서 소셜 로그인을 시작했는지 표시 (돌아온 URL의 오류를 소셜 로그인 오류로만 해석하기 위함)
export const OAUTH_PENDING_KEY = 'imdaecheck_oauth_pending_provider';

export function markOAuthPending(provider) {
  try {
    window.sessionStorage.setItem(OAUTH_PENDING_KEY, provider);
  } catch {
    // 저장 불가 환경(사생활 보호 모드 등)에서는 오류 안내만 생략됨
  }
}

export function clearOAuthPending() {
  try {
    window.sessionStorage.removeItem(OAUTH_PENDING_KEY);
  } catch {
    // 무시
  }
}

function readOAuthPending() {
  try {
    return window.sessionStorage.getItem(OAUTH_PENDING_KEY) || '';
  } catch {
    return '';
  }
}

// 카카오톡·네이버·인스타그램 등 앱 내 브라우저 감지
// (Google 은 보안 정책상 앱 내 브라우저(WebView)에서의 로그인을 차단할 수 있음)
export function detectInAppBrowser(userAgent) {
  const ua = String(userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : ''));
  if (/KAKAOTALK/i.test(ua)) return 'kakaotalk';
  if (/NAVER\(inapp|NAVER\//i.test(ua)) return 'naver';
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'facebook';
  if (/\bLine\//i.test(ua)) return 'line';
  if (/DaumApps|everytimeApp|BAND\//i.test(ua)) return 'other';
  return '';
}

// 카카오톡 앱 내 브라우저에서 현재 주소를 기본(외부) 브라우저로 여는 주소
export function getKakaoTalkExternalOpenUrl(url) {
  return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
}

// Supabase 에서 해당 소셜 로그인이 켜져 있는지 확인 (확인 실패 시 null → 그대로 진행)
// - 사용자 지정 제공자(custom:naver)는 이 설정 응답에 나오지 않아 항상 null → 그대로 진행
export async function checkOAuthProviderEnabled(provider) {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!baseUrl || !anonKey) return null;
  try {
    const res = await fetch(`${baseUrl}/auth/v1/settings`, { headers: { apikey: anonKey } });
    if (!res.ok) return null;
    const json = await res.json();
    const enabled = json?.external?.[provider];
    return typeof enabled === 'boolean' ? enabled : null;
  } catch {
    return null;
  }
}

export function getOAuthErrorMessage(provider, rawError = '', rawDescription = '') {
  const label = OAUTH_PROVIDER_LABELS[provider] || '소셜';
  const err = String(rawError || '').toLowerCase();
  const desc = String(rawDescription || '').toLowerCase();

  if (desc.includes('not enabled') || desc.includes('unsupported provider')) {
    return `${label} 로그인은 현재 준비 중입니다. 이메일로 로그인해 주세요.`;
  }
  if (desc.includes('email')) {
    return `${label} 계정의 이메일 정보를 받지 못했습니다. 이메일 제공에 동의한 뒤 다시 시도하거나, 이메일로 가입해 주세요.`;
  }
  if (
    err === 'access_denied' ||
    desc.includes('cancel') ||
    desc.includes('denied') ||
    desc.includes('user_cancelled')
  ) {
    return `${label} 로그인이 취소되었습니다. 다시 시도하거나 이메일로 로그인해 주세요.`;
  }
  return `${label} 로그인에 실패했습니다. 잠시 후 다시 시도하거나 이메일로 로그인해 주세요.`;
}

// 소셜 로그인에서 돌아온 주소에 오류가 있으면 안내 문구를 돌려줌
// - 이 탭에서 소셜 로그인을 시작한 경우에만 해석 (이메일 인증·비밀번호 재설정 링크 흐름은 건드리지 않음)
export function readOAuthReturnError() {
  if (typeof window === 'undefined') return '';
  const provider = readOAuthPending();
  if (!provider) return '';
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const error = searchParams.get('error') || hashParams.get('error');
  const description =
    searchParams.get('error_description') || hashParams.get('error_description') || '';
  const code = searchParams.get('error_code') || hashParams.get('error_code') || '';
  if (!error && !description) return '';
  return getOAuthErrorMessage(provider, error, `${description} ${code}`);
}
