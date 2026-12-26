// '입금 후 발행' 호실 세금계산서 발행 기록 가드: 일부 입금은 경고 후 허용, 0원·미래 달은 잠금 유지 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server;
let G;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  G = await server.ssrLoadModule('/src/utils/actionGuards.js');
});
after(() => server?.close());

const unpaid = { is_paid: false, paid_amount: null, total_amount: 1870000 };
const partial = { is_paid: false, paid_amount: 900000, total_amount: 1870000 };
const paid = { is_paid: true, paid_amount: 1870000, total_amount: 1870000 };
const base = { isPreBilling: false, alreadyIssued: false, isFutureMonth: false, monthLabel: '12월' };

test('입금액 0원이면 잠금 유지', () => {
  const r = G.getAfterPaymentIssueGate({ ...base, payment: unpaid });
  assert.match(r.blockReason, /아직 입금 전/);
  assert.equal(r.partial, null);
});

test('일부 입금이면 잠그지 않고 잔액 정보로 경고', () => {
  const r = G.getAfterPaymentIssueGate({ ...base, payment: partial });
  assert.equal(r.blockReason, '');
  assert.deepEqual(r.partial, { paidAmount: 900000, totalAmount: 1870000, balance: 970000 });
});

test('미래 달은 일부 입금이어도 잠금 유지', () => {
  const r = G.getAfterPaymentIssueGate({ ...base, isFutureMonth: true, payment: partial });
  assert.match(r.blockReason, /아직 도래하지 않은 12월/);
  assert.equal(r.partial, null);
});

test('입금완료·이미 발행·선청구 호실은 잠금도 경고도 없음', () => {
  for (const args of [
    { ...base, payment: paid },
    { ...base, alreadyIssued: true, payment: unpaid },
    { ...base, isPreBilling: true, payment: unpaid },
    { ...base, isPreBilling: true, payment: partial },
  ]) {
    assert.deepEqual(G.getAfterPaymentIssueGate(args), { blockReason: '', partial: null });
  }
});

// 발행 전으로 되돌리기: 발행 상태·발행일 비움, 선청구 청구일은 발행일과 같을 때만 비움
test('되돌리기: 입금 후 발행 호실은 상태·발행일만 비우고 청구일은 그대로', () => {
  const p = { tax_invoice_status: 'issued', tax_invoice_issued_date: '2026-12-26', tax_invoice_billed_date: null };
  assert.deepEqual(G.buildTaxRevertFields(p, false), {
    tax_invoice_status: 'unissued',
    tax_invoice_issued_date: null,
    tax_invoice_billed_date: null,
  });
});

test('되돌리기: 선청구 청구일이 발행일과 같으면 비움', () => {
  const p = { tax_invoice_status: 'issued', tax_invoice_issued_date: '2026-12-20', tax_invoice_billed_date: '2026-12-20' };
  assert.equal(G.buildTaxRevertFields(p, true).tax_invoice_billed_date, null);
});

test('되돌리기: 선청구 청구일이 발행일과 다르면 남김', () => {
  const p = { tax_invoice_status: 'issued', tax_invoice_issued_date: '2026-12-20', tax_invoice_billed_date: '2026-12-15' };
  const r = G.buildTaxRevertFields(p, true);
  assert.equal(r.tax_invoice_billed_date, '2026-12-15');
  assert.equal(r.tax_invoice_status, 'unissued');
  assert.equal(r.tax_invoice_issued_date, null);
});

// 계산서 창 발행일 입력칸 초기값: 기록된 발행일 → 청구일 → 오늘 (발행일 수정 후 재열기 회귀)
test('발행일 입력 초기값: 발행일을 청구일보다 먼저', () => {
  const T = '2026-12-27';
  assert.equal(G.getInitialIssuedDateInput({ tax_invoice_issued_date: '2026-12-11', tax_invoice_billed_date: '2026-12-10' }, T), '2026-12-11');
  assert.equal(G.getInitialIssuedDateInput({ tax_invoice_issued_date: null, tax_invoice_billed_date: '2026-12-10' }, T), '2026-12-10');
  assert.equal(G.getInitialIssuedDateInput({}, T), T);
  assert.equal(G.getInitialIssuedDateInput(null, T), T);
});
