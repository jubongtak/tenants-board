// 이용약관·개인정보 처리방침 본문: 법정 필수 항목과 기존 조항 유지 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let server;
let html;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  const { default: LegalContent } = await server.ssrLoadModule('/src/components/legal/LegalContent.jsx');
  html = (tab) => renderToStaticMarkup(React.createElement(LegalContent, { tab })).replace(/<[^>]+>/g, ' ');
});
after(() => server?.close());

test('이용약관: 기존 제1~5조 유지, 임차인 정보 처리 위탁·재위탁 동의 조항 추가', () => {
  const t = html('terms');
  for (const h of ['제1조 (목적)', '제2조 (서비스의 성격 및 면책)', '제3조 (계정 및 대리인 권한 관리)', '제4조 (이용자의 의무 및 금지행위)', '제5조 (서비스 변경, 중단 및 회원탈퇴)']) assert.ok(t.includes(h), h);
  assert.match(t, /재위탁/);
  assert.match(t, /Supabase/);
});

test('처리방침: 제30조① 필수 항목과 국외 이전(제28조의8②) 5개 항목', () => {
  const p = html('privacy');
  for (const k of [
    '처리 목적', '보유', '파기', '제3자 제공', '처리위탁', '국외 이전', '일본', 'privacy@supabase.com', 'privacy@vercel.com',
    '거부', '권리', '안전성 확보', '자동으로 수집', '네이버', '개인정보 보호책임자', '최주경', 'imdaecheck@gmail.com', '주민등록번호', '읽은 업데이트 소식', '소셜 로그인 진행 상태', '기능 이용 기록', '하루 한 번만',
  ]) assert.ok(p.includes(k), k);
});

test('시행일: 약관과 처리방침을 따로 표시', () => {
  assert.match(html('terms'), /이 약관은 2026년 12월 25일부터 시행합니다\. \(이전 시행일: 2026년 12월 17일\)/);
  assert.match(html('privacy'), /처리방침은 2027년 1월 1일부터 적용되며.*\(이전 시행일: 2026년 12월 25일\)/);
});
