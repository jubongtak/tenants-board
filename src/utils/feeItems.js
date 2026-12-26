// 관리비 항목별 내역 (lease_fee_items: 계약 기본 항목 / payment_fee_items: 달별 청구 기록)
// - maintenance_fee는 계속 "합계"이고, 항목은 그 내역. 항목이 있으면 저장 시 합계를 항목 합계로 맞춤
// - 부가세는 계약의 vat_mode를 합계에 그대로 적용 (항목별 과세 구분 없음)
export const FEE_ITEMS_MAX = 10;
export const FEE_ITEM_NAME_MAX = 30;

function toAmount(value) {
  const n = Number(String(value ?? '').replace(/[^\d-]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function sumFeeItems(items) {
  return (items || []).reduce((sum, item) => sum + toAmount(item?.amount), 0);
}

// 저장 전 검사. 문제가 없으면 null
export function validateFeeItems(items) {
  const list = items || [];
  if (list.length > FEE_ITEMS_MAX) return `관리비 항목은 최대 ${FEE_ITEMS_MAX}개까지 넣을 수 있어요.`;
  for (const item of list) {
    const name = String(item?.name ?? '').trim();
    if (!name) return '관리비 항목 이름을 입력해 주세요.';
    if (name.length > FEE_ITEM_NAME_MAX) return `관리비 항목 이름은 ${FEE_ITEM_NAME_MAX}자 이내로 입력해 주세요.`;
  }
  return null;
}

export function normalizeFeeItems(items) {
  return (items || []).map((item, index) => ({
    name: String(item?.name ?? '').trim(),
    amount: toAmount(item?.amount),
    is_variable: Boolean(item?.is_variable),
    sort_order: index,
  }));
}

function sortItems(items) {
  return [...(items || [])].sort((a, b) => Number(a?.sort_order || 0) - Number(b?.sort_order || 0));
}

// 안내 문자에 넣을 항목: [항목별 내역 포함]을 켠 계약만. 그 달 기록에 복사된 항목이 있으면 그것을 씀
// 복사본이 없으면 계약의 현재 항목은 그 달 청구액과 맞을 때만 씀
// (입금완료 달이거나, 그 달 관리비가 현재 항목 합계와 다르면 예전 금액 문자에 새 항목이 섞이므로 붙이지 않음)
export function pickNoticeFeeItems(lease, payment) {
  if (!lease?.notice_fee_items) return [];
  const monthItems = payment?.payment_fee_items;
  if (monthItems?.length) return sortItems(monthItems);
  if (payment) {
    if (payment.is_paid) return [];
    if (Number(payment.maintenance_fee || 0) !== sumFeeItems(lease.lease_fee_items)) return [];
  }
  return sortItems(lease.lease_fee_items);
}

const VAT_NOTE = { separate: '(부가세 별도)', inclusive: '(부가세 포함)' };

export function buildFeeItemsSmsLine(items, vatMode = 'separate') {
  const list = (items || []).filter((item) => String(item?.name ?? '').trim());
  if (list.length === 0) return null;
  const body = list.map((item) => `${String(item.name).trim()} ${toAmount(item.amount).toLocaleString()}원`).join(' · ');
  return `• 관리비 내역${VAT_NOTE[vatMode] || ''}: ${body}`;
}
