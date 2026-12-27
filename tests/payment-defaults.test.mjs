// 수납 창 기본 입금일·일괄 입금 기본 선택·잔액 회귀 테스트 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server;
let H;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  H = await server.ssrLoadModule('/src/utils/leaseHelpers.js');
});
after(() => server?.close());

const TODAY = '2026-12-26';

test('기본 입금일: 입금완료 달은 기록된 입금일을 그대로', () => {
  assert.equal(H.getDefaultPaidDate({ is_paid: true, paid_date: '2026-12-05' }, TODAY), '2026-12-05');
});

test('기본 입금일: 미납 달은 오늘 (입주일·계약일이 아님)', () => {
  assert.equal(H.getDefaultPaidDate({ is_paid: false, paid_date: null }, TODAY), TODAY);
  assert.equal(H.getDefaultPaidDate(null, TODAY), TODAY);
});

test('기본 입금일: 일부 입금 추가 수납은 지난 입금일이 아니라 오늘', () => {
  assert.equal(
    H.getDefaultPaidDate({ is_paid: false, paid_date: '2026-12-15', paid_amount: 900000 }, TODAY),
    TODAY
  );
});

test('일괄 입금 기본 선택: 납부일 경과·납부일 당일만', () => {
  assert.equal(H.isBulkPaidDefaultSelected({ key: 'overdue', scheduleInfo: { dueDateStr: '2026-12-10' } }, TODAY), true);
  assert.equal(H.isBulkPaidDefaultSelected({ key: 'awaiting', scheduleInfo: { dueDateStr: TODAY } }, TODAY), true);
  assert.equal(H.isBulkPaidDefaultSelected({ key: 'awaiting', scheduleInfo: { dueDateStr: '2026-12-28' } }, TODAY), false);
  assert.equal(H.isBulkPaidDefaultSelected({ key: 'scheduled', scheduleInfo: { dueDateStr: '2026-12-28' } }, TODAY), false);
  assert.equal(H.isBulkPaidDefaultSelected({ key: 'awaiting', scheduleInfo: { dueDateStr: null } }, TODAY), false);
  assert.equal(H.isBulkPaidDefaultSelected(null, TODAY), false);
});

test('일괄 입금 금액: 일부 입금 호실은 잔액, 그 밖에는 청구액', () => {
  assert.equal(H.getOutstandingAmount({ is_paid: false, paid_amount: 900000, total_amount: 1870000 }, 1870000), 970000);
  assert.equal(H.getOutstandingAmount({ is_paid: false, paid_amount: null, total_amount: 2200000 }, 2200000), 2200000);
  assert.equal(H.getOutstandingAmount(null, 1430000), 1430000);
});
