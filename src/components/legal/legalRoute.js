// 주소로 바로 여는 약관 페이지: /terms, /privacy (끝의 / 허용)
export function getLegalTabFromPath(pathname = '') {
  const path = String(pathname).replace(/\/+$/, '');
  if (path === '/terms') return 'terms';
  if (path === '/privacy') return 'privacy';
  return null;
}
