// 호실 상세 요약의 최근 입금 내역: 오늘 달까지, 최신순, 입주 전 달 제외, 입금액 계산 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server;
let S;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  S = await server.ssrLoadModule('/src/utils/statusLabels.js');
});
after(() => server?.close());

const row = (ym, extra = {}) => ({ year_month: ym, is_paid: false, paid_amount: null, total_amount: 1100000, ...extra });
const lease = {
  start_date: '2026-03-01',
  move_in_date: '2026-03-01',
  payment_day: 10,
  monthly_rent: 1000000,
  rent_invoices_payments: [
    row('2026-01'), // 입주 전 달에 남은 행 → 제외
    row('2026-07', { is_paid: true, paid_amount: 1100000 }),
    row('2026-08', { is_paid: true, paid_amount: null }),
    row('2026-09', { is_paid: true, paid_amount: 1100000 }),
    row('2026-10', { is_paid: true, paid_amount: 1100000 }),
    row('2026-11', { paid_amount: 500000 }),
    row('2026-12'),
    row('2027-01'), // 미래 달 → 제외
  ],
};

test('최근 입금 내역: 최신순 6개, 미래 달·입주 전 달 제외', () => {
  const h = S.getRecentPaymentHistory(lease, '2026-12-27');
  assert.deepEqual(h.map((x) => x.yearMonth), ['2026-12', '2026-11', '2026-10', '2026-09', '2026-08', '2026-07']);
  assert.equal(S.getRecentPaymentHistory(lease, '2026-12-27', 3).length, 3);
});

test('최근 입금 내역: 입금액은 입금완료면 기록액(없으면 청구액), 미입금이면 일부 입금액', () => {
  const h = Object.fromEntries(S.getRecentPaymentHistory(lease, '2026-12-27').map((x) => [x.yearMonth, x]));
  assert.equal(h['2026-08'].paidAmount, 1100000);
  assert.equal(h['2026-08'].statusKey, 'paid');
  assert.equal(h['2026-11'].paidAmount, 500000);
  assert.equal(h['2026-11'].partial, true);
  assert.equal(h['2026-12'].paidAmount, 0);
  assert.equal(h['2026-12'].partial, false);
  assert.equal(h['2026-12'].totalAmount, 1100000);
});

test('최근 입금 내역: 계약·기록이 없으면 빈 목록', () => {
  assert.deepEqual(S.getRecentPaymentHistory(null, '2026-12-27'), []);
  assert.deepEqual(S.getRecentPaymentHistory({ rent_invoices_payments: [] }, '2026-12-27'), []);
});
