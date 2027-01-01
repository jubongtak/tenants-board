// 건물별 수납 요약: 수납 현황 집계와 같은 기준으로 세고, 이름이 같은 건물을 구분 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

let server;
let getBuildingHint;
let getBuildingOverview;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  ({ getBuildingHint, getBuildingOverview } = await server.ssrLoadModule('/src/utils/buildingOverview.js'));
});
after(() => server?.close());

const TODAY = '2027-01-15';
const unit = (payment, lease = {}) => ({
  status: 'leased',
  activeLease: { id: 'l', start_date: '2026-01-01', contract_date: '2026-01-01', end_date: '2028-01-01', payment_day: 10, monthly_rent: 100, ...lease },
  currentPayment: payment,
});
const paid = { is_paid: true, paid_amount: 100, total_amount: 100 };
const unpaid = { is_paid: false, total_amount: 100, tax_invoice_status: 'unissued' };
const jan = (units) => getBuildingOverview(units, '2027-01', 2027, 1, TODAY);

test('납부일 경과가 있으면 가장 먼저 알리고, 입금 건수는 청구 대상 호실만 센다', () => {
  const units = [unit(paid), unit(unpaid), unit(unpaid, { payment_day: 28 }), { status: 'vacant', activeLease: null }];
  assert.deepEqual(jan(units), { billedCount: 3, paidCount: 1, statusKey: 'overdue', statusText: '납부일 경과 1곳' });
  assert.equal(jan([unit(unpaid, { payment_day: 28 })]).statusText, '입금대기 1곳');
  assert.equal(jan([unit(paid), unit(paid)]).statusText, '모두 입금완료');
});

test('입주 전·공실·호실 없음은 청구 대상에서 빠진다', () => {
  const future = { start_date: '2027-03-01', contract_date: '2027-03-01', move_in_date: '2027-03-01' };
  assert.deepEqual(jan([unit(null, future)]), { billedCount: 0, paidCount: 0, statusKey: 'before_start', statusText: '입주 전' });
  assert.equal(jan([{ status: 'vacant', activeLease: null }]).statusText, '공실');
  assert.equal(jan([]).statusText, '호실 없음');
});

test("지난 달에 기록 없는 호실이 섞이면 '모두 입금완료'라고 하지 않는다", () => {
  const nov = getBuildingOverview([unit(paid), unit(null)], '2026-11', 2026, 11, TODAY);
  assert.deepEqual(nov, { billedCount: 1, paidCount: 1, statusKey: 'no_record', statusText: '기록 없음 1곳' });
});

test('이름이 같은 건물은 주소, 주소가 없으면 호실 번호로 구분한다', () => {
  const a = { id: 'a', name: '오피스텔', address: '가상로 1' };
  const b = { id: 'b', name: '오피스텔', address: null };
  const c = { id: 'c', name: '빌딩', address: '가상로 3' };
  const all = [a, b, c];
  assert.equal(getBuildingHint(a, all, []), '가상로 1');
  assert.equal(getBuildingHint(b, all, [{ unit_no: '201호' }]), '201호');
  assert.equal(getBuildingHint(b, all, [{ unit_no: '201호' }, { unit_no: '202호' }]), '201호 외 1곳');
  assert.equal(getBuildingHint(b, all, []), '0호실');
  assert.equal(getBuildingHint(c, all, [{}]), '1호실');
});

test('호실이 없는 건물을 골라도 돌아가기 버튼이 보이도록 빈 화면 분기보다 앞에 둔다', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  const at = app.indexOf('<BuildingOverview');
  assert.ok(at > 0 && at < app.indexOf('<LoadingDashboardSkeleton currentMonthLabel'));
});

test('다시 불러와도 펼친 목록이 접히지 않고, 접힌 건물에서 돌아오면 그 줄이 보이도록 펼친다', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  // 조건부로 그리면 불러올 때마다 떼어져 펼침 상태가 사라짐
  assert.doesNotMatch(app, /&& \(\s*<BuildingOverview/);
  assert.match(app, /<BuildingOverview\s+isDataReady=\{isDataReady\}/);
  const view = readFileSync(new URL('../src/components/BuildingOverview.jsx', import.meta.url), 'utf8');
  assert.match(view, />= COLLAPSED_COUNT\) setShowAll\(true\);\s+setSelectedBuildingId\('all'\)/);
});
