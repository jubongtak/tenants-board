// 월 경계 납부 예정 집계, 연체순 정렬, 선청구 발행일 확인, 관리비 미입력 문자 확인, FAQ 고지 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server;
let S;
let G;
let D;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  S = await server.ssrLoadModule('/src/utils/statusLabels.js');
  G = await server.ssrLoadModule('/src/utils/actionGuards.js');
  D = await server.ssrLoadModule('/src/data/guide.js');
});
after(() => server?.close());

const T = '2026-12-29';
const unit = (unit_no, payment_day, payments = []) => ({
  unit_no,
  status: 'leased',
  activeLease: { status: 'active', start_date: '2025-12-01', end_date: '2028-12-01', payment_day, rent_invoices_payments: payments },
});
const paidDec = { year_month: '2026-12', is_paid: true, paid_amount: 100, total_amount: 100 };

test('월말: 다음 달 1일 납부일이 다음 납부일과 같은 목록에 들어감', () => {
  const units = [unit('302호', 3, [paidDec]), unit('402호', 1, [paidDec]), unit('101호', 30, [paidDec])];
  const dues = S.getUpcomingDues(units, T);
  assert.deepEqual(dues.map((d) => [d.item.unit_no, d.yearMonth, d.dueDateStr]), [
    ['402호', '2027-01', '2027-01-01'],
    ['302호', '2027-01', '2027-01-03'],
    ['101호', '2027-01', '2027-01-30'],
  ]);
  assert.deepEqual(S.getNearestDates(units, T).nextDue, { dateStr: '2027-01-01', unitNos: ['402호'] });
});

test('납부 예정: 납부일이 지났거나 이미 입금된 달은 빠짐', () => {
  const paidJan = { ...paidDec, year_month: '2027-01' };
  assert.deepEqual(S.getUpcomingDues([unit('402호', 1, [paidDec, paidJan]), unit('501호', null)], T), []);
});

test('납부일 경과 목록: 오래 밀린 순, 같으면 호실 순', () => {
  const list = [
    { unitNo: '202호', overdueDays: 14 },
    { unitNo: '103호', overdueDays: 4 },
    { unitNo: '201호', overdueDays: 49 },
    { unitNo: '101호', overdueDays: 14 },
  ];
  assert.deepEqual(list.sort(S.compareOverdueItems).map((x) => x.unitNo), ['201호', '101호', '202호', '103호']);
});

test('선청구 미래 달: 발행일 기본값은 예정 발행일, 이미 기록된 날짜가 먼저', () => {
  assert.equal(G.getInitialIssuedDateInput(null, T, '2027-01-10'), '2027-01-10');
  assert.equal(G.getInitialIssuedDateInput({ tax_invoice_issued_date: '2027-01-09' }, T, '2027-01-10'), '2027-01-09');
  assert.equal(G.getInitialIssuedDateInput(null, T, ''), T);
});

test('선청구 미래 달: 예정 발행일과 다르면(오늘·빈 칸 포함) 확인 필요', () => {
  const base = { isFutureMonth: true, alreadyIssued: false, scheduledIssueDate: '2027-01-10', todayStr: T };
  assert.equal(G.needsIssuedDateAck({ ...base, issuedDate: '2027-01-10' }), false);
  assert.equal(G.needsIssuedDateAck({ ...base, issuedDate: T }), true);
  assert.equal(G.needsIssuedDateAck({ ...base, issuedDate: '' }), true);
  assert.equal(G.needsIssuedDateAck({ ...base, issuedDate: T, alreadyIssued: true }), false);
  assert.equal(G.needsIssuedDateAck({ ...base, issuedDate: T, isFutureMonth: false }), false);
  assert.equal(G.needsIssuedDateAck({ ...base, issuedDate: T, scheduledIssueDate: undefined }), false);
});

test('관리비 미입력 문자: 금액 템플릿만 확인 필요, 점검 공지는 제외', () => {
  assert.equal(G.needsPendingFeeSmsAck('upcoming', ['전기']), true);
  assert.equal(G.needsPendingFeeSmsAck('notice', ['전기']), false);
  assert.equal(G.needsPendingFeeSmsAck('upcoming', []), false);
  assert.equal(G.needsPendingFeeSmsAck('upcoming', undefined), false);
});

test("일부 입금 호실은 '완납 전', 입금이 없으면 '입금 전'", () => {
  assert.match(G.getSmsTemplateBlockReason('paid_tax', { isPartial: true }), /^완납 전 호실입니다\./);
  assert.match(G.getSmsTemplateBlockReason('paid_tax', {}), /^입금 전 호실입니다\./);
  assert.equal(G.getSmsTemplateBlockReason('paid_tax', { isPaid: true }), '');
});

test('요금 FAQ: 확정 문구 2개만, 가격 숫자 없음', () => {
  const { a } = D.LANDING_EXTRA_FAQ.find((x) => x.q.includes('무료인가요'));
  assert.deepEqual(a, [
    '무료 베타 기간에는 카드 등록과 자동결제·자동이체가 없습니다. 유료로 전환할 경우 최소 30일 전에 미리 안내하며, 동의 없이 결제되지 않습니다.',
    '유료 전환 시 가격을 사전에 안내합니다.',
  ]);
  assert.doesNotMatch(a.join(' '), /\d\s*원/);
});
