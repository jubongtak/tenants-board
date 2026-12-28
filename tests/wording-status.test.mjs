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

test('선청구 미발행 호실: 입금 확인 후 발행 대신 예정일 안내, 지난 날짜는 쓰지 않음', () => {
  const lease = { invoice_timing: 'pre_billing', invoice_issue_day: 10, payment_day: 31 };
  const line = (l, today, month = 12) => L.getPreBillingSmsIssueLine(l, null, 2026, month, today);
  const upcoming = (extra) => L.SMS_TEMPLATES.find((t) => t.key === 'upcoming').build({ ...params, ...extra });
  const tail = '전자세금계산서를 발행해 드릴 예정입니다.';

  assert.equal(line(lease, '2026-12-10'), `12월 10일에 ${tail}`); // 예정일 당일
  assert.equal(line(lease, '2026-12-11'), `12월 31일에 ${tail}`); // 예정일 지남 → 납부일
  assert.equal(line(lease, '2026-11-30', 11), `11월 30일에 ${tail}`); // 31일 → 말일 보정
  assert.equal(line({ ...lease, payment_day: 5 }, '2026-12-11'), tail); // 둘 다 지남
  assert.equal(line({ ...lease, payment_day: null }, '2026-12-11'), tail); // 납부일 없음
  assert.equal(line({ ...lease, invoice_timing: 'after_payment' }, '2026-12-01'), '');

  const preBillingIssueLine = line(lease, '2026-12-01');
  const body = upcoming({ preBillingIssueLine });
  assert.match(body, /12월 10일에 전자세금계산서를 발행해 드릴 예정입니다\. 늘 번창하세요/);
  assert.doesNotMatch(body, /입금 확인 후/);
  assert.match(upcoming({ preBillingIssueLine, isTaxIssued: true }), /이미 발행해 드렸습니다/);
  assert.match(upcoming({ preBillingIssueLine: '' }), /입금 확인 후 전자세금계산서 바로 발행해 드리겠습니다/);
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
