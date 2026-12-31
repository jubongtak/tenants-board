// 화면을 그리다 오류가 났을 때 빈 화면 대신 안내가 나오는지 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { renderToStaticMarkup } from 'react-dom/server';
import { FEEDBACK_URL } from '../src/data/feedback.js';

let server;
let ErrorBoundary;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  ErrorBoundary = (await server.ssrLoadModule('/src/components/ErrorBoundary.jsx')).default;
});
after(() => server?.close());

// 서버 렌더링은 오류 경계를 지원하지 않아, 오류가 난 뒤의 상태를 직접 넣어 그린다
const renderAfter = (error) => {
  const boundary = new ErrorBoundary({ children: '평소 화면' });
  if (error) boundary.state = ErrorBoundary.getDerivedStateFromError(error);
  return renderToStaticMarkup(boundary.render());
};

test('오류가 없으면 평소 화면을 그대로 보여 줌', () => {
  assert.equal(renderAfter(null), '평소 화면');
});

test('오류가 나면 안내·새로고침·오류 알리기를 보여 주고 오류 내용은 숨김', () => {
  const html = renderAfter(new Error('비밀 오류 내용'));
  assert.match(html, /화면을 불러오지 못했어요/);
  assert.match(html, /<button[^>]*>.*새로고침<\/button>/);
  assert.ok(html.includes(`href="${FEEDBACK_URL}" target="_blank" rel="noopener noreferrer"`));
  assert.doesNotMatch(html, /평소 화면|비밀 오류 내용/);
});

test('main.jsx: 앱·약관 페이지·확인창을 모두 오류 안내로 감쌈', () => {
  const source = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
  const wrapped = source.match(/<ErrorBoundary>([\s\S]*)<\/ErrorBoundary>/)?.[1] ?? '';
  for (const name of ['<App />', '<LegalPage', '<AppDialogHost />']) assert.ok(wrapped.includes(name), name);
});
