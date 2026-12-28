// 발행완료 호실의 안내 문자 문구, 입주사 공지 '대상 호실 목록 빼기' (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server;
let L;
let N;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  L = await server.ssrLoadModule('/src/utils/leaseHelpers.js');
  N = await server.ssrLoadModule('/src/utils/noticeTemplate.js');
});
after(() => server?.close());

const params = { unitNo: '101호', companyName: '가나상사', monthLabel: '2026년 12월', totalAmount: 1815000 };

test('발행완료 호실의 어떤 문자에도 앞으로 발행하겠다는 문구가 없음', () => {
  for (const t of L.SMS_TEMPLATES) {
    assert.doesNotMatch(t.build({ ...params, isTaxIssued: true }), /발행해 드리겠습니다/, t.key);
  }
});

test('미발행 호실은 기존 발행 예정 문구 유지', () => {
  for (const key of ['upcoming', 'paid_tax']) {
    assert.match(L.SMS_TEMPLATES.find((t) => t.key === key).build(params), /발행해 드리겠습니다/);
  }
});

const preview = { buildingName: '샘플빌딩', monthLabel: '2026년 12월', unitsText: '101호(가나상사)', count: 1 };

test('공지: 기본은 목록 포함, 빼기를 켜면 목록 줄만 사라짐', () => {
  const tmpl = '[{건물}] 안내\n• 일시: 내일\n\n대상 호실: {대상호실}';
  assert.match(N.renderNoticeTemplate(tmpl, preview), /대상 호실: 101호\(가나상사\)/);
  assert.equal(N.renderNoticeTemplate(tmpl, { ...preview, omitUnits: true }), '[샘플빌딩] 안내\n• 일시: 내일');
});

test('공지: 목록과 섞인 문구는 남기고 목록만 뺌', () => {
  assert.equal(
    N.renderNoticeTemplate('{대상호실} 입주사께 안내드립니다.\n내일 단수', { ...preview, omitUnits: true }),
    '입주사께 안내드립니다.\n내일 단수'
  );
});
