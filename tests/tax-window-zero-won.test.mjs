// 계산서 창이 0원으로 열리던 오류 재발 방지 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const hook = readFileSync(new URL('../src/hooks/useBillingAndDashboard.js', import.meta.url), 'utf8');

// 훅 안의 실제 함수 본문을 꺼내 가짜 의존성으로 실행
function load(name, deps) {
  const start = `const ${name} = useCallback(`;
  const body = hook.split(start)[1].split(/,\n {4}\[/)[0];
  return new Function(...Object.keys(deps), `return (${body});`)(...Object.values(deps));
}

const item = { id: 'u1', activeLease: { id: 'l1' } };
const saved = { id: 'p1', total_amount: 1210000 };

function fakeDb(row) {
  const query = {
    filters: {},
    select: () => query,
    eq: (key, value) => ((query.filters[key] = value), query),
    retry: (enabled) => ((query.retryEnabled = enabled), query),
    maybeSingle: async () => ({ data: row }),
  };
  return { query, from: () => query };
}

const ensureLatest = (created, row) => {
  const db = fakeDb(row);
  const run = load('ensureLatestPayment', { db, currentYearMonth: '2027-01', ensurePaymentRecord: async () => created });
  return { db, run };
};

async function openTax(payment) {
  const opened = [];
  const notices = [];
  await load('openTaxModal', {
    getMonthPaymentStatus: () => ({ key: 'pending' }),
    isRecordlessStatusKey: () => false,
    isFutureYearMonth: () => false,
    ensureLatestPayment: async () => payment,
    presentTaxModal: (_, p) => opened.push(p),
    showNotice: (message) => notices.push(message),
    currentYearMonth: '2027-01',
    selectedYear: 2027,
    selectedMonth: 1,
    todayStr: '2027-01-15',
  })(item);
  return { opened, notices };
}

test('창을 다시 열어 청구 만들기가 거절되면 이미 있는 그 달 청구를 불러옴', async () => {
  const { db, run } = ensureLatest(null, saved);
  assert.equal(await run(item), saved);
  assert.deepEqual(db.query.filters, { lease_id: 'l1', year_month: '2027-01' });
  // 켜 두면 인터넷이 끊겼을 때 안내가 약 7초 늦어짐
  assert.equal(db.query.retryEnabled, false);
});

test('청구를 만들지 못했고 기존 청구도 없으면 null', async () => {
  assert.equal(await ensureLatest(null, null).run(item), null);
});

test('청구가 없으면 계산서 창을 열지 않고 이유를 안내, 있으면 그 청구로 열기', async () => {
  const failed = await openTax(null);
  assert.equal(failed.opened.length, 0);
  assert.match(failed.notices[0], /세금계산서 창을 열 수 없습니다/);
  assert.deepEqual(await openTax(saved), { opened: [saved], notices: [] });
});

test('입금 창도 기존 청구를 불러오고, 일괄 입금은 다른 기기의 입금을 덮어쓰지 않게 그대로', () => {
  const part = (name) => hook.split(`const ${name} = useCallback(`)[1].split('= useCallback(')[0];
  assert.match(part('handleOpenPaymentModal'), /await ensureLatestPayment\(item\)/);
  assert.match(hook, /for \(const item of unpaidItems\) \{\s*const payment = await ensurePaymentRecord\(item\);/);
});

test("입금 창의 '현재 상태'는 목록의 옛 값이 아니라 불러온 청구 기준", async () => {
  const opened = [];
  const notices = [];
  const open = (payment) =>
    load('handleOpenPaymentModal', {
      canEditUnit: () => true,
      isFutureYearMonth: () => false,
      getMonthPaymentStatus: (_, p) => (p?.is_paid ? { key: 'paid', label: '입금완료' } : { key: 'overdue', label: '납부일 경과' }),
      isRecordlessStatusKey: () => false,
      getMonthTaxStatus: (_, p, key) => `${key}:${p?.id}`,
      formatTaxStatusText: (text) => text,
      ensureLatestPayment: async () => payment,
      getPreBillingInfo: () => null,
      getDefaultPaidDate: () => '',
      getPartialPaymentInfo: () => null,
      setPaymentModalItem: (value) => opened.push(value),
      setPaidDateInput: () => {},
      setPaidAmountInput: () => {},
      showNotice: (message) => notices.push(message),
      currentYearMonth: '2027-01',
      selectedYear: 2027,
      selectedMonth: 1,
      todayStr: '2027-01-15',
    })(item);

  await open({ ...saved, is_paid: true });
  assert.equal(opened[0].statusLabel, '입금완료');
  assert.equal(opened[0].taxStatusText, 'paid:p1');

  await open(null);
  assert.equal(opened.length, 1);
  assert.match(notices[0], /인터넷 연결을 확인/);
});

test('체험 모드 클라이언트에도 retry가 있어 같은 조회가 멈추지 않음', () => {
  const demo = readFileSync(new URL('../src/demo/demoClient.js', import.meta.url), 'utf8');
  assert.match(demo, /\n {2}retry\(\) \{\s*return this;/);
});
