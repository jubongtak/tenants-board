// 네이버 로그인용 프로필 조회 함수 (Supabase Edge Function)
// Supabase Auth가 '사용자 지정 OAuth2 제공자(custom:naver)'의 UserInfo URL로 이 함수를 부른다.
// 요청에 담긴 네이버 접근 토큰으로 네이버 프로필을 읽어 sub·email·name만 돌려준다.
// - 비밀키 없음: 사용자 본인의 네이버 토큰을 네이버에 그대로 전달만 한다
// - 토큰·프로필은 기록(log)하지 않는다
// - 배포: Supabase가 보내는 토큰은 네이버 토큰이라 JWT 검사를 끄고 배포한다
//   (supabase functions deploy naver-userinfo --no-verify-jwt). 배포는 사용자 승인 후에만.
import { toOidcClaims } from './claims.js';

const NAVER_PROFILE_URL = 'https://openapi.naver.com/v1/nid/me';
const BEARER = /^Bearer [A-Za-z0-9._~+/=-]{1,2048}$/;

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const authorization = req.headers.get('authorization') ?? '';
  if (!BEARER.test(authorization)) return json({ error: 'invalid_token' }, 401);

  let res: Response;
  try {
    res = await fetch(NAVER_PROFILE_URL, {
      headers: { Authorization: authorization },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return json({ error: 'upstream_unavailable' }, 502);
  }
  if (res.status === 401 || res.status === 403) return json({ error: 'invalid_token' }, 401);
  if (!res.ok) return json({ error: 'upstream_error' }, 502);

  const claims = toOidcClaims(await res.json().catch(() => null));
  if (!claims) return json({ error: 'invalid_token' }, 401);
  return json(claims, 200);
});
