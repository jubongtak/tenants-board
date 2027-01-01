// 호실 상세 저장 시 지난 미납 청구 보호 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcBillingAmounts, getBillingUpdateOnSave, getEffectiveRent } from '../src/utils/leaseHelpers.js';

// 201호: 12월 미납 청구 1,430,000원 (임대료 120만 + 관리비 10만, 부가세 별도)
const YM = '2026-12';
const DEC_TOTAL = 1430000;
const lease201 = { monthly_rent: 1200000, vat_mode: 'separate' };
const values = (lease, maintenanceFee) => ({
  rent: getEffectiveRent(lease, YM),
  maintenanceFee,
  vatMode: lease.vat_mode,
});
// 저장 후 12월 청구액: 다시 쓸 값이 없으면 기존 청구 유지
const decAfter = (before, after) => getBillingUpdateOnSave(before, after)?.total_amount ?? DEC_TOTAL;

test('201호: 12월 청구액 기준값', () => {
  assert.equal(calcBillingAmounts(values(lease201, 100000)).totalAmount, DEC_TOTAL);
});

test('201호: 1월에 임대료를 200만 원으로 올린 뒤 12월 메모만 저장 → 12월 청구 유지', () => {
  const now = values({ ...lease201, monthly_rent: 2000000 }, 100000);
  assert.equal(calcBillingAmounts(now).totalAmount, 2310000); // 예전에 덮어쓰던 금액
  assert.equal(getBillingUpdateOnSave(now, { ...now }), null);
  assert.equal(decAfter(now, { ...now }), DEC_TOTAL);
});

test('201호: 2월에 고정 관리비를 올린 뒤(변동 0원) 12월 메모만 저장 → 12월 청구 유지', () => {
  const now = values(lease201, 65000);
  assert.equal(calcBillingAmounts(now).totalAmount, 1391500); // 예전에 덮어쓰던 금액
  assert.equal(decAfter(now, { ...now }), DEC_TOTAL);
});

test('임대료·관리비·부가세를 실제로 고치면 다시 계산', () => {
  const before = values(lease201, 100000);
  assert.equal(decAfter(before, { ...before, rent: 1300000 }), 1540000);
  assert.deepEqual(getBillingUpdateOnSave(before, { ...before, maintenanceFee: 120000 }), {
    supply_amount: 1320000,
    vat_amount: 132000,
    maintenance_fee: 120000,
    total_amount: 1452000,
  });
  assert.equal(decAfter(before, { ...before, vatMode: 'inclusive' }), 1300000);
});

test('그 달에 적용되지 않는 인상 합의를 새로 넣어도 청구 유지, 적용 중인 인상을 해제하면 다시 계산', () => {
  const before = values(lease201, 100000);
  const agreed = (from) => ({ ...lease201, next_rent_agreed: true, next_rent_amount: 1500000, next_rent_effective_date: from });
  assert.equal(getBillingUpdateOnSave(before, values(agreed('2027-03-01'), 100000)), null);
  assert.equal(decAfter(values(agreed('2026-12-01'), 100000), before), DEC_TOTAL);
  assert.notEqual(getBillingUpdateOnSave(values(agreed('2026-12-01'), 100000), before), null);
});

test('호실 상세 저장은 청구를 이 기준으로만 고침', () => {
  const src = readFileSync(new URL('../src/hooks/useUnitDetailModal.js', import.meta.url), 'utf8');
  const updates = src.match(/from\('rent_invoices_payments'\)\s*\.update\([^)]*\)/g) || [];
  assert.equal(updates.length, 1);
  assert.match(updates[0], /update\(billingUpdate, \{ count: 'exact' \}\)/);
  assert.match(src, /if \(billingUpdate\) \{/);
});
