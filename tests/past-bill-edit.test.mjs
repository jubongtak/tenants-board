// 미납 달 카드 표시·금액 수정은 그 달 청구 기준 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcBillingAmounts,
  getBilledAmounts,
  getBillingUpdateOnSave,
  getEffectiveRent,
  getUnitBillingSummary,
} from '../src/utils/leaseHelpers.js';
import { getLeaseFeeItemsForMonth, getMonthFeeOnSave, getPendingFeeNames, sumFeeItems } from '../src/utils/feeItems.js';

const YM = '2026-12';
const makeBill = (rent, maintenanceFee, vatMode = 'separate', extra = {}) => {
  const b = calcBillingAmounts({ rent, maintenanceFee, vatMode });
  return { is_paid: false, supply_amount: b.supplyAmount, vat_amount: b.vatAmount, maintenance_fee: maintenanceFee, total_amount: b.totalAmount, ...extra };
};
const item = (name, amount, is_variable = false) => ({ name, amount, is_variable });
const feeLease = (items, fields = {}) => ({
  monthly_rent: 1200000,
  maintenance_fee: sumFeeItems(items),
  vat_mode: 'separate',
  lease_fee_items: items.map((f, sort_order) => ({ ...f, sort_order })),
  ...fields,
});
const history = (...rows) => ({ payment_fee_items: rows.map(([name, amount], sort_order) => ({ name, amount, sort_order })) });

// 호실 상세 저장과 같은 순서: 폼을 열고 patch만 고쳐 저장했을 때 그 달 청구
function save(lease, bill, { rent = lease.monthly_rent, vatMode = lease.vat_mode, items, total } = {}) {
  const form = getLeaseFeeItemsForMonth(lease, bill).map(({ name, amount, is_variable }) => ({ name, amount, is_variable }));
  const prevTotal = form.length ? sumFeeItems(form) : lease.maintenance_fee;
  const next = items ? items(form) : form;
  const fee = getMonthFeeOnSave(
    bill,
    { items: form, total: prevTotal },
    { items: next, total: next.length ? sumFeeItems(next) : total ?? prevTotal }
  );
  const before = { rent: getEffectiveRent(lease, YM), maintenanceFee: bill.maintenance_fee, vatMode: lease.vat_mode };
  const update = getBillingUpdateOnSave(
    before,
    { rent: getEffectiveRent({ ...lease, monthly_rent: rent }, YM), maintenanceFee: fee.maintenanceFee, vatMode },
    getBilledAmounts(lease, bill, YM) || before
  );
  return { update, items: fee.items?.map((f) => [f.name, f.amount]) ?? null };
}
const setAmount = (name, amount) => (form) => form.map((f) => (f.name === name ? { ...f, amount } : f));

const bill201 = makeBill(1200000, 100000); // 1,430,000원

test('201호 카드: 계약 임대료를 200만으로 올려도 12월은 청구된 임대료 120만으로 표시', () => {
  const lease = { monthly_rent: 2000000, maintenance_fee: 100000, vat_mode: 'separate' };
  const shown = getUnitBillingSummary(lease, bill201, YM);
  assert.deepEqual([shown.displayedRent, shown.displayedMaint, shown.totalAmount], [1200000, 100000, 1430000]);
  assert.equal(getUnitBillingSummary(lease, null, '2027-01').displayedRent, 2000000);
});

test("201호 카드: 내역 없는 12월 청구가 지금 계약 항목과 다르면 '관리비 확인 필요' 없음", () => {
  const lease = feeLease([item('공용관리비', 65000), item('전기', 0, true)]);
  assert.deepEqual(getPendingFeeNames(lease, bill201), []);
  assert.deepEqual(getPendingFeeNames(lease, null), ['전기']); // 청구 전 달은 그대로
  assert.deepEqual(getPendingFeeNames(lease, makeBill(1200000, 65000)), ['전기']); // 고정 항목만 청구된 달
});

test('201호: 관리비만 12만으로 고침 → 임대료는 청구된 120만 유지', () => {
  const { update } = save({ monthly_rent: 2000000, maintenance_fee: 100000, vat_mode: 'separate' }, bill201, { total: 120000 });
  assert.equal(update.total_amount, 1452000); // 예전: (200만 + 12만) × 1.1 = 2,332,000
  assert.equal(update.maintenance_fee, 120000);
});

test('201호: 임대료만 130만으로 고침 → 관리비는 청구된 10만 유지', () => {
  const { update } = save({ monthly_rent: 2000000, maintenance_fee: 150000, vat_mode: 'separate' }, bill201, { rent: 1300000 });
  assert.equal(update.total_amount, 1540000); // 예전: (130만 + 15만) × 1.1 = 1,595,000
  assert.equal(update.maintenance_fee, 100000);
});

test('201호: 부가세 방식만 고침 → 청구된 임대료·관리비 유지', () => {
  const { update } = save({ monthly_rent: 2000000, maintenance_fee: 150000, vat_mode: 'separate' }, bill201, { vatMode: 'inclusive' });
  assert.equal(update.total_amount, 1300000);
});

test('내역 있는 달: 전기만 고치면 고정 관리비는 그 달 금액 유지, 내역 합계도 청구와 일치', () => {
  const lease = feeLease([item('공용관리비', 65000), item('전기', 0, true)], { monthly_rent: 2000000 });
  const bill = makeBill(1200000, 91000, 'separate', history(['공용관리비', 50000], ['전기', 41000]));
  const { update, items } = save(lease, bill, { items: setAmount('전기', 45000) });
  assert.deepEqual(items, [['공용관리비', 50000], ['전기', 45000]]);
  assert.equal(update.maintenance_fee, 95000);
  assert.equal(update.total_amount, 1424500);
  assert.deepEqual(save(lease, bill), { update: null, items: null });
  // 폼 합계가 같아도(+4천, -4천) 그 달 금액 기준으로 반영
  const swapped = save(lease, bill, { items: (f) => setAmount('공용관리비', 69000)(setAmount('전기', 37000)(f)) });
  assert.equal(swapped.update.maintenance_fee, 106000);
});

test('내역 있는 달: 항목 추가·삭제·이름 변경', () => {
  const lease = feeLease([item('공용관리비', 65000), item('전기', 0, true)]);
  const bill = makeBill(1200000, 91000, 'separate', history(['공용관리비', 50000], ['전기', 41000]));
  assert.deepEqual(save(lease, bill, { items: (f) => [...f, item('수도', 9000)] }).items, [['공용관리비', 50000], ['전기', 41000], ['수도', 9000]]);
  assert.deepEqual(save(lease, bill, { items: (f) => f.slice(1) }).items, [['전기', 41000]]);
  const renamed = save(lease, bill, { items: (f) => [{ ...f[0], name: '공용비' }, f[1]] });
  assert.deepEqual(renamed.items, [['공용비', 50000], ['전기', 41000]]);
  assert.equal(renamed.update, null);
  // 다른 달에서 계약 항목 이름을 바꾼 뒤에도 같은 항목으로 보고 두 번 더하지 않음
  const renamedLease = feeLease([item('공용관리비', 65000), item('전기료', 0, true)]);
  assert.deepEqual(save(renamedLease, bill, { items: setAmount('전기료', 45000) }).items, [['공용관리비', 50000], ['전기료', 45000]]);
});

test('내역 있는 달: 나중에 계약에 추가된 고정 항목은 그 달 청구에 끼어들지 않음', () => {
  const lease = feeLease([item('공용관리비', 50000), item('전기', 0, true), item('주차', 30000)]);
  const bill = makeBill(1200000, 91000, 'separate', history(['공용관리비', 50000], ['전기', 41000]));
  assert.deepEqual(save(lease, bill, { items: setAmount('전기', 45000) }).items, [['공용관리비', 50000], ['전기', 45000]]);
});

test('내역 없는 달: 지금 항목과 합계가 같으면 내역까지 저장, 다르면 고친 차액만 반영', () => {
  const lease = feeLease([item('공용관리비', 65000), item('전기', 0, true)]);
  const same = save(lease, makeBill(1200000, 65000), { items: setAmount('전기', 40000) });
  assert.deepEqual(same.items, [['공용관리비', 65000], ['전기', 40000]]);
  assert.equal(same.update.maintenance_fee, 105000);
  const unknown = save(lease, bill201, { items: setAmount('공용관리비', 70000) });
  assert.equal(unknown.update.maintenance_fee, 105000);
  assert.equal(unknown.items, null);
});

test('청구 뒤 부가세 방식을 바꾼 계약: 청구 당시 방식으로 임대료를 풀이', () => {
  const asInclusive = { monthly_rent: 1200000, vat_mode: 'inclusive' };
  assert.deepEqual(getBilledAmounts(asInclusive, bill201, YM), { rent: 1200000, maintenanceFee: 100000, vatMode: 'separate' });
  const asSeparate = { monthly_rent: 2000000, vat_mode: 'separate' };
  assert.equal(getBilledAmounts(asSeparate, makeBill(900000, 100000, 'inclusive'), YM).rent, 900000);
  assert.equal(getBilledAmounts(asSeparate, { total_amount: 0, supply_amount: 0 }, YM), null);
});
