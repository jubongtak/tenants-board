// 네이버 프로필 API 응답({ resultcode, response: { id, email, name, ... } })을
// Supabase 사용자 지정 로그인 제공자가 읽는 최상위 sub·email·name 형태로 바꾼다.
// - 받은 값 중 로그인에 필요한 것만 넘긴다 (휴대전화·생일 등은 버림)
// - @naver.com 주소만 확인된 이메일로 본다: 그 메일함은 해당 네이버 계정 주인 것이라서.
//   다른 주소는 확인되지 않은 것으로 넘겨, 같은 이메일의 다른 계정과 자동으로 합쳐지지 않게 한다.
export function toOidcClaims(body) {
  if (!body || typeof body !== 'object' || body.resultcode !== '00') return null;
  const r = body.response;
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id) return null;

  const claims = { sub: r.id };
  const email = typeof r.email === 'string' ? r.email.trim().toLowerCase() : '';
  if (email) {
    claims.email = email;
    claims.email_verified = email.endsWith('@naver.com');
  }
  const name = [r.name, r.nickname].find((v) => typeof v === 'string' && v.trim());
  if (name) claims.name = name.trim();
  return claims;
}
