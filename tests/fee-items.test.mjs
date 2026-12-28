// 관리비 항목별 내역 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FEE_ITEMS_MAX,
  sumFeeItems,
  validateFeeItems,
  normalizeFeeItems,
  buildFeeItemsSmsLine,
  pickNoticeFeeItems,
  getNewMonthFeeItems,
  getLeaseFeeItemsForMonth,
  getPendingFeeNames,
} from '../src/utils/feeItems.js';

test('합계는 금액을 더하고, 빈 값·음수는 0으로 본다', () => {
  assert.equal(sumFeeItems([{ amount: 50000 }, { amount: '32,000' }, { amount: '' }]), 82000);
  assert.equal(sumFeeItems([]), 0);
  assert.equal(sumFeeItems(null), 0);
  assert.equal(sumFeeItems([{ amount: -5 }]), 0);
});

test('검사: 이름 비었음·30자 초과·10개 초과면 안내 문구', () => {
  assert.equal(validateFeeItems([{ name: '공용관리비', amount: 50000 }]), null);
  assert.match(validateFeeItems([{ name: '  ', amount: 1 }]), /항목 이름/);
  assert.match(validateFeeItems([{ name: 'ㄱ'.repeat(31), amount: 1 }]), /30자/);
  const many = Array.from({ length: FEE_ITEMS_MAX + 1 }, (_, i) => ({ name: `항목${i}`, amount: 1 }));
  assert.match(validateFeeItems(many), /10개/);
  assert.equal(validateFeeItems([]), null);
});

test('저장용 정리: 이름 앞뒤 공백 제거, 금액 정수, 순서 번호', () => {
  assert.deepEqual(normalizeFeeItems([{ name: ' 전기 ', amount: '32,000', is_variable: true }, { name: '수도', amount: 0 }]), [
    { name: '전기', amount: 32000, is_variable: true, sort_order: 0 },
    { name: '수도', amount: 0, is_variable: false, sort_order: 1 },
  ]);
});

test('문자 내역 줄: 부가세 방식에 따라 괄호 문구', () => {
  const items = [{ name: '공용관리비', amount: 50000 }, { name: '전기', amount: 32000 }];
  assert.equal(buildFeeItemsSmsLine(items, 'separate'), '• 관리비 내역(부가세 별도): 공용관리비 50,000원 · 전기 32,000원');
  assert.equal(buildFeeItemsSmsLine(items, 'inclusive'), '• 관리비 내역(부가세 포함): 공용관리비 50,000원 · 전기 32,000원');
  assert.equal(buildFeeItemsSmsLine(items, 'exempt'), '• 관리비 내역: 공용관리비 50,000원 · 전기 32,000원');
  assert.equal(buildFeeItemsSmsLine([], 'separate'), null);
});

test('문자에 넣을 항목: 옵션을 켠 계약만, 그 달 기록 우선', () => {
  const lease = { notice_fee_items: true, lease_fee_items: [{ name: '현재', amount: 1, sort_order: 0 }] };
  const payment = { payment_fee_items: [{ name: '그달', amount: 2, sort_order: 0 }] };
  assert.deepEqual(pickNoticeFeeItems(lease, payment).map((i) => i.name), ['그달']);
  assert.deepEqual(pickNoticeFeeItems(lease, { is_paid: false, maintenance_fee: 1, payment_fee_items: [] }).map((i) => i.name), ['현재']);
  assert.deepEqual(pickNoticeFeeItems({ ...lease, notice_fee_items: false }, payment), []);
  assert.deepEqual(pickNoticeFeeItems(null, payment), []);
});

test('문자에 넣을 항목은 순서 번호대로 정렬', () => {
  const lease = { notice_fee_items: true, lease_fee_items: [{ name: 'B', amount: 1, sort_order: 1 }, { name: 'A', amount: 1, sort_order: 0 }] };
  assert.deepEqual(pickNoticeFeeItems(lease, null).map((i) => i.name), ['A', 'B']);
});

test('안내 문자: 내역 줄을 넘긴 경우에만 금액 줄 아래에 붙고, 없으면 문구가 그대로', async () => {
  const { SMS_TEMPLATES } = await import('../src/utils/leaseHelpers.js');
  const base = { unitNo: '101호', companyName: '가나', monthLabel: '12월', totalAmount: 1100000, maintenanceFee: 100000, payDay: 10 };
  const line = '• 관리비 내역(부가세 별도): 공용관리비 50,000원 · 전기 50,000원';
  for (const key of ['upcoming', 'pre_billing', 'overdue', 'paid_tax']) {
    const tmpl = SMS_TEMPLATES.find((t) => t.key === key);
    const plain = tmpl.build(base);
    const withLine = tmpl.build({ ...base, feeItemsLine: line });
    assert.equal(tmpl.build({ ...base, feeItemsLine: null }), plain, key);
    assert.ok(!plain.includes('관리비 내역'), key);
    assert.ok(withLine.includes(line), key);
    assert.equal(withLine.split('\n').length, plain.split('\n').length + 1, key);
  }
});

test('문자 항목: 그 달 기록에 복사본이 없을 때 입금완료 달은 내역을 붙이지 않음', () => {
  const lease = { notice_fee_items: true, lease_fee_items: [{ name: '공용관리비', amount: 50000 }, { name: '전기', amount: 32000 }] };
  assert.deepEqual(pickNoticeFeeItems(lease, { is_paid: true, maintenance_fee: 150000, payment_fee_items: [] }), []);
  assert.deepEqual(pickNoticeFeeItems(lease, { is_paid: true, maintenance_fee: 82000 }), []);
});

test('문자 항목: 미납 달도 기록의 관리비가 계약 항목 합계와 다르면 내역을 붙이지 않음', () => {
  const lease = { notice_fee_items: true, lease_fee_items: [{ name: '공용관리비', amount: 50000 }, { name: '전기', amount: 32000 }] };
  assert.deepEqual(pickNoticeFeeItems(lease, { is_paid: false, maintenance_fee: 150000, payment_fee_items: [] }), []);
  assert.equal(pickNoticeFeeItems(lease, { is_paid: false, maintenance_fee: 82000, payment_fee_items: [] }).length, 2);
});

test('문자 항목: 그 달 복사본이 있으면 입금완료 달도 그 복사본을 씀', () => {
  const lease = { notice_fee_items: true, lease_fee_items: [{ name: '현재', amount: 1 }] };
  const payment = { is_paid: true, maintenance_fee: 2, payment_fee_items: [{ name: '그달', amount: 2 }] };
  assert.deepEqual(pickNoticeFeeItems(lease, payment).map((i) => i.name), ['그달']);
});

const variableLease = {
  monthly_rent: 1000000,
  maintenance_fee: 82000,
  vat_mode: 'separate',
  notice_fee_items: true,
  lease_fee_items: [
    { name: '전기', amount: 32000, is_variable: true, sort_order: 1 },
    { name: '공용관리비', amount: 50000, is_variable: false, sort_order: 0 },
  ],
};
const amounts = (items) => items.map((i) => [i.name, i.amount]);

test("'달마다 변동': 새 달은 이름만 넘기고 0원, 계약 항목 원본은 그대로", () => {
  assert.deepEqual(amounts(getNewMonthFeeItems(variableLease.lease_fee_items)), [['공용관리비', 50000], ['전기', 0]]);
  assert.equal(variableLease.lease_fee_items[0].amount, 32000);
  assert.deepEqual(getPendingFeeNames(variableLease, null), ['전기']);
  assert.deepEqual(amounts(pickNoticeFeeItems(variableLease, null)), [['공용관리비', 50000], ['전기', 0]]);
});

test("'달마다 변동': 청구 전 달의 청구액에서 변동 금액만 빠지고, 이미 만든 달·변동 없는 계약은 그대로", async () => {
  const { getUnitBillingSummary } = await import('../src/utils/leaseHelpers.js');
  assert.equal(getUnitBillingSummary(variableLease, null, '2027-01').totalAmount, 1155000); // (100만 + 5만) × 1.1
  const made = { maintenance_fee: 82000, supply_amount: 1082000, vat_amount: 108200, total_amount: 1190200 };
  assert.equal(getUnitBillingSummary(variableLease, made, '2026-12').totalAmount, 1190200);
  const fixedLease = { ...variableLease, lease_fee_items: variableLease.lease_fee_items.map((i) => ({ ...i, is_variable: false })) };
  assert.equal(getUnitBillingSummary(fixedLease, null, '2027-01').totalAmount, 1190200);
  assert.equal(getUnitBillingSummary({ ...variableLease, lease_fee_items: [] }, null, '2027-01').totalAmount, 1190200);
});

test("'달마다 변동': 그 달 기록 금액을 쓰고, 0원인 미입금 달만 확인 필요", () => {
  const month = (electric, extra = {}) => ({
    maintenance_fee: 50000 + electric,
    payment_fee_items: [{ name: '공용관리비', amount: 50000, sort_order: 0 }, { name: '전기', amount: electric, sort_order: 1 }],
    ...extra,
  });
  assert.deepEqual(amounts(getLeaseFeeItemsForMonth(variableLease, month(41000))), [['공용관리비', 50000], ['전기', 41000]]);
  assert.deepEqual(getPendingFeeNames(variableLease, month(41000)), []);
  assert.deepEqual(getPendingFeeNames(variableLease, month(0)), ['전기']);
  assert.deepEqual(getPendingFeeNames(variableLease, month(0, { is_paid: true })), []);
  // 내역 복사가 안 된 달: 청구액이 변동 항목을 뺀 합계면 확인 필요, 예전처럼 합계 전체면 그대로
  assert.deepEqual(getPendingFeeNames(variableLease, { maintenance_fee: 50000 }), ['전기']);
  assert.deepEqual(getPendingFeeNames(variableLease, { maintenance_fee: 82000 }), []);
});
