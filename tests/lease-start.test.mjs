// 입주 전·납부일 경과 판정 회귀 테스트 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server;
let H;
let S;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  H = await server.ssrLoadModule('/src/utils/leaseHelpers.js');
  S = await server.ssrLoadModule('/src/utils/statusLabels.js');
});
after(() => server?.close());

const TODAY = '2026-12-23';
const unpaid = (ym, extra = {}) => ({
  year_month: ym,
  is_paid: false,
  paid_amount: null,
  total_amount: 330000,
  tax_invoice_status: 'unissued',
  ...extra,
});
const statusOf = (lease, payment, ym, today = TODAY) => {
  const [y, m] = ym.split('-').map(Number);
  return S.getMonthPaymentStatus(lease, payment, ym, y, m, today);
};
// QA 재현 계약: 계약일 2026-12-23, 입주일 2027-01-03, 납부일 3일
const reported = {
  status: 'active',
  contract_date: '2026-12-23',
  start_date: '2026-12-23',
  end_date: '2027-12-22',
  move_in_date: '2027-01-03',
  payment_day: 3,
};

test('QA 재현: 입주일 전 달은 청구 행이 있어도 입주 전, 경과 0일', () => {
  for (const payment of [null, unpaid('2026-12')]) {
    const st = statusOf(reported, payment, '2026-12');
    assert.equal(st.key, 'before_start');
    assert.equal(st.label, '입주 전');
    assert.equal(st.overdueDays, 0);
    assert.equal(S.isRecordlessStatusKey(st.key), true); // 오늘 할 일·종 알림 제외 조건
  }
  assert.equal(H.isBeforeLeaseStart(reported, '2026-12'), true);
});

test('입주한 달부터는 정상 판정: 납부일 당일 입금대기, 다음 날 1일 경과', () => {
  assert.equal(statusOf(reported, unpaid('2027-01'), '2027-01', '2027-01-03').key, 'awaiting');
  const next = statusOf(reported, unpaid('2027-01'), '2027-01', '2027-01-04');
  assert.equal(next.key, 'overdue');
  assert.equal(next.overdueDays, 1);
});

test('기준일이 달 중간: 기준일보다 앞선 납부일은 경과가 아님', () => {
  const noMoveIn = { ...reported, move_in_date: null };
  const st = statusOf(noMoveIn, unpaid('2026-12'), '2026-12');
  assert.equal(st.key, 'awaiting');
  assert.equal(st.overdueDays, 0);
  // 해가 바뀌어도 첫 달은 경과로 바뀌지 않고, 다음 달 납부일부터 경과
  assert.equal(statusOf(noMoveIn, unpaid('2026-12'), '2026-12', '2027-01-10').key, 'awaiting');
  assert.equal(statusOf(noMoveIn, unpaid('2027-01'), '2027-01', '2027-01-10').overdueDays, 7);
  // 납부일이 기준일과 같으면 다음 날부터 경과
  const sameDay = { ...noMoveIn, contract_date: '2026-12-20', start_date: null, payment_day: 20 };
  assert.equal(statusOf(sameDay, unpaid('2026-12'), '2026-12').overdueDays, 3);
});

test('기존 정상 계약 판정은 그대로', () => {
  const old = { status: 'active', contract_date: '2024-05-10', end_date: '2026-05-09', payment_day: 3 };
  for (const lease of [old, { ...old, move_in_date: '2024-05-15' }]) {
    assert.equal(statusOf(lease, unpaid('2026-12'), '2026-12').overdueDays, 20);
    assert.equal(statusOf(lease, null, '2026-11').key, 'no_record');
    assert.equal(statusOf(lease, unpaid('2026-12', { is_paid: true }), '2026-12').key, 'paid');
    assert.equal(statusOf(lease, null, '2024-04').key, 'before_start');
  }
  // 입주가 계약일보다 빠른 계약은 입주한 달부터 대상
  const early = { ...old, move_in_date: '2024-04-20' };
  assert.equal(H.isBeforeLeaseStart(early, '2024-04'), false);
  // 날짜가 하나도 없으면 제외하지 않음
  assert.equal(statusOf({ status: 'active', payment_day: 3 }, unpaid('2026-12'), '2026-12').key, 'overdue');
});

test('입주 전 달이라도 실제 입금·발행 기록이 있으면 집계에서 사라지지 않음', () => {
  assert.equal(statusOf(reported, unpaid('2026-12', { is_paid: true }), '2026-12').key, 'paid');
  const partial = statusOf(reported, unpaid('2026-12', { paid_amount: 100000 }), '2026-12');
  assert.equal(partial.key, 'awaiting'); // 일부 입금이어도 경과는 아님
  assert.notEqual(
    statusOf(reported, unpaid('2026-12', { tax_invoice_status: 'issued' }), '2026-12').key,
    'before_start'
  );
  // 계약 시작 월보다 앞선 달은 기존 규칙대로 항상 입주 전
  assert.equal(
    statusOf(reported, unpaid('2026-11', { is_paid: true }), '2026-11').key,
    'before_start'
  );
});
