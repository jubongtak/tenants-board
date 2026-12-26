// 관리비 항목 저장 (실제 모드: Supabase / 체험 모드: 메모리 — db 게이트웨이가 나눠 줌)
import { db } from '../lib/dataClient';
import { normalizeFeeItems } from './feeItems';

// 목록 전체를 새 목록으로 교체 (지우고 다시 넣기). 빈 목록이면 지우기만
async function replaceRows(table, key, keyValue, ownerUserId, items) {
  const { error: delError } = await db.from(table).delete().eq(key, keyValue);
  if (delError) return { error: delError };
  const rows = normalizeFeeItems(items).map((item) => {
    const row = { ...item, [key]: keyValue, user_id: ownerUserId };
    if (table === 'payment_fee_items') delete row.is_variable;
    return row;
  });
  if (rows.length === 0) return { error: null };
  const { error } = await db.from(table).insert(rows);
  return { error: error || null };
}

export function saveLeaseFeeItems(leaseId, ownerUserId, items) {
  return replaceRows('lease_fee_items', 'lease_id', leaseId, ownerUserId, items);
}

export function savePaymentFeeItems(paymentId, ownerUserId, items) {
  return replaceRows('payment_fee_items', 'payment_id', paymentId, ownerUserId, items);
}

// 새로 만든 달별 청구 기록에 계약 기본 항목을 복사 (그 달 고지 내역으로 보관)
// - 실패해도 청구 흐름은 막지 않음: 문자는 그 달 기록이 없으면 계약의 현재 항목을 씀
export async function copyLeaseFeeItemsToPayments(payments, leaseItemsByLeaseId) {
  const rows = [];
  for (const payment of payments || []) {
    const items = leaseItemsByLeaseId?.[payment?.lease_id];
    if (!payment?.id || !items?.length) continue;
    normalizeFeeItems([...items].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))).forEach(
      ({ name, amount, sort_order }) => rows.push({ payment_id: payment.id, user_id: payment.user_id, name, amount, sort_order })
    );
  }
  if (rows.length === 0) return { error: null };
  const { error } = await db.from('payment_fee_items').insert(rows);
  if (error) console.warn('관리비 항목을 이번 달 기록에 복사하지 못했습니다.', error.message || '');
  return { error: error || null };
}
