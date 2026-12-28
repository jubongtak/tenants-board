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

// 새로 만드는 달의 항목: '달마다 변동' 항목은 이름만 넘기고 금액은 0원 (지난달 금액이 그대로 청구되지 않게)
export function getNewMonthFeeItems(leaseItems) {
  return sortItems(leaseItems).map((item) => (item?.is_variable ? { ...item, amount: 0 } : item));
}

// 계약 항목을 그 달 기준으로: 고정 항목은 계약 금액, 변동 항목은 그 달 기록 금액 (청구 전이면 0원)
export function getLeaseFeeItemsForMonth(lease, payment) {
  const items = sortItems(lease?.lease_fee_items);
  const carried = getNewMonthFeeItems(items);
  if (!payment) return carried;
  const monthItems = payment.payment_fee_items || [];
  if (monthItems.length === 0) {
    // 그 달 내역이 없는 기록: 청구액이 변동 항목을 뺀 합계와 같으면 아직 입력 전
    return Number(payment.maintenance_fee || 0) === sumFeeItems(carried) ? carried : items;
  }
  return items.map((item) => {
    if (!item.is_variable) return item;
    const sameName = monthItems.filter((m) => m.name === item.name);
    const found = sameName.find((m) => m.sort_order === item.sort_order) || sameName[0];
    // 그 달에 없던 항목: 입금완료 달은 계약 금액을 보여 주고, 미입금 달은 청구에 안 들어갔으므로 0원
    return { ...item, amount: found ? found.amount : payment.is_paid ? item.amount : 0 };
  });
}

// 미납 달 청구에 항목 내역이 없고, 청구된 관리비가 지금 계약 항목으로 설명되지 않는 달
// (어떤 항목이 얼마씩 청구됐는지 알 수 없으므로 '확인 필요'로 보지 않음)
export function isMonthFeeBreakdownUnknown(lease, payment) {
  if (!payment || payment.is_paid || payment.payment_fee_items?.length) return false;
  if (!lease?.lease_fee_items?.length) return false;
  return Number(payment.maintenance_fee || 0) !== sumFeeItems(getLeaseFeeItemsForMonth(lease, payment));
}

// items[i]와 같은 항목을 list에서 찾음: 이름(같은 자리 우선), 없으면 같은 자리에서 이름만 바뀐 항목
function findSameItem(items, i, list) {
  const sameName = list.filter((x) => x.name === items[i].name);
  if (sameName.length) return sameName.find((x) => list.indexOf(x) === i) || sameName[0];
  const at = list[i];
  return at && !items.some((x) => x.name === at.name) ? at : null;
}

// 호실 상세 저장 시 미납 달 청구의 관리비: 고친 항목만 반영하고 나머지는 그 달에 청구된 금액 유지
// - before/after: 수정 폼의 { items, total } (저장 전 / 저장할 값)
// - 반환 items: 그 달 내역으로 저장할 항목. null이면 그 달 내역을 건드리지 않음
export function getMonthFeeOnSave(payment, before, after) {
  const billed = Number(payment?.maintenance_fee || 0);
  const history = normalizeFeeItems(sortItems(payment?.payment_fee_items));
  const prev = normalizeFeeItems(before.items);
  const next = normalizeFeeItems(after.items);
  if (JSON.stringify(prev) === JSON.stringify(next) && before.total === after.total) {
    return { maintenanceFee: billed, items: null };
  }
  // 총액만 쓰는 계약: 총액을 고쳤으면 그 금액
  if (next.length === 0) {
    const maintenanceFee = before.total === after.total ? billed : after.total;
    return { maintenanceFee, items: maintenanceFee === after.total ? [] : null };
  }
  // 그 달 내역이 있으면 고친 항목만 바꿈
  if (history.length && prev.length && sumFeeItems(history) === billed) {
    const inForm = prev.map((_, i) => findSameItem(prev, i, history));
    const items = next.flatMap((item, i) => {
      const old = findSameItem(next, i, prev);
      if (!old || old.amount !== item.amount) return [item];
      const month = inForm[prev.indexOf(old)];
      return month ? [{ ...item, amount: month.amount }] : []; // 그 달에 청구되지 않은 항목
    });
    items.push(...history.filter((h) => !inForm.includes(h)));
    return { maintenanceFee: sumFeeItems(items), items };
  }
  if (billed === before.total) return { maintenanceFee: after.total, items: next };
  // 항목별 청구액을 알 수 없는 달: 고친 차액만 더하고, 합계가 맞지 않게 된 내역은 비움
  const maintenanceFee = Math.max(0, billed + after.total - before.total);
  return { maintenanceFee, items: maintenanceFee !== billed && history.length ? [] : null };
}

// 금액을 아직 넣지 않은 '달마다 변동' 항목 이름 (입금완료 달은 제외)
// shortcut: DB에 '확인함' 표시가 없어 실제 사용액이 0원인 달도 확인 필요로 보임. 구분하려면 payment_fee_items 컬럼 추가 필요
export function getPendingFeeNames(lease, payment) {
  if (payment?.is_paid || isMonthFeeBreakdownUnknown(lease, payment)) return [];
  return getLeaseFeeItemsForMonth(lease, payment)
    .filter((item) => item.is_variable && toAmount(item.amount) === 0)
    .map((item) => item.name);
}

// 안내 문자에 넣을 항목: [항목별 내역 포함]을 켠 계약만. 그 달 기록에 복사된 항목이 있으면 그것을 씀
// 복사본이 없으면 계약의 현재 항목은 그 달 청구액과 맞을 때만 씀
// (입금완료 달이거나, 그 달 관리비가 현재 항목 합계와 다르면 예전 금액 문자에 새 항목이 섞이므로 붙이지 않음)
export function pickNoticeFeeItems(lease, payment) {
  if (!lease?.notice_fee_items) return [];
  const monthItems = payment?.payment_fee_items;
  if (monthItems?.length) return sortItems(monthItems);
  const items = getLeaseFeeItemsForMonth(lease, payment);
  if (payment) {
    if (payment.is_paid) return [];
    if (Number(payment.maintenance_fee || 0) !== sumFeeItems(items)) return [];
  }
  return items;
}

const VAT_NOTE = { separate: '(부가세 별도)', inclusive: '(부가세 포함)' };

export function buildFeeItemsSmsLine(items, vatMode = 'separate') {
  const list = (items || []).filter((item) => String(item?.name ?? '').trim());
  if (list.length === 0) return null;
  const body = list.map((item) => `${String(item.name).trim()} ${toAmount(item.amount).toLocaleString()}원`).join(' · ');
  return `• 관리비 내역${VAT_NOTE[vatMode] || ''}: ${body}`;
}
