// 납부·세금계산서 상태 라벨 단일 기준 (카드·리스트·요약·필터칩·입금 모달 공통)
// 표시 라벨만 정하며 DB 값(is_paid, tax_invoice_status)이나 금액 계산은 바꾸지 않는다.
import {
  getPaymentScheduleInfo,
  getPreBillingInfo,
  getTaxInvoiceDisplayStatus,
  isPastMonthWithoutRecord,
  isFutureYearMonth,
  isBeforeLeaseStart,
  getLeaseStartYearMonth,
  getLeaseRenewalInfo,
  formatYearMonth,
  shiftYearMonth,
  compareUnitNo,
} from './leaseHelpers';
import { formatMonthDay } from './dateFormat';

export const PAYMENT_STATUS_LABELS = {
  no_record: '기록 없음', // 과거 달 + 청구 행 없음
  scheduled: '청구예정', // 청구(발행)일 전 또는 도래 전 달
  awaiting: '입금대기', // 청구 완료 후 납부일 전
  overdue: '납부일 경과', // 납부일 지남 + 미입금
  paid: '입금완료',
  before_start: '입주 전', // 입주일(없으면 계약 시작일)이 속한 월보다 앞선 달 (집계·알림·청구 대상 아님)
};

export const TAX_STATUS_LABELS = {
  none: '청구 내역 없음',
  before: '발행 예정일 전',
  needed: '발행필요',
  issued: '발행완료',
};


/**
 * 호실(계약)의 선택 월 납부 상태.
 * - overdue 판정은 기존 getPaymentScheduleInfo.isOverdue 를 그대로 사용 (요약 집계와 동일)
 * - 선청구 계약: 청구 계산서 발행(issued) 후 → 입금대기, 발행 전 → 청구예정
 * - 일반 계약: 청구 행이 있고 도래한 달(현재·과거) → 입금대기, 미래 달이거나 청구 행 없음 → 청구예정
 */
export function getPaymentStatus(lease, payment, yearMonth, year, month, todayStr) {
  if (!lease) return null;
  const scheduleInfo = getPaymentScheduleInfo(lease, payment, year, month, todayStr);
  const preBilling = getPreBillingInfo(lease, payment, year, month, todayStr);

  let key;
  if (isPastMonthWithoutRecord(lease, payment, yearMonth, todayStr)) key = 'no_record';
  else if (payment?.is_paid) key = 'paid';
  else if (scheduleInfo?.isOverdue) key = 'overdue';
  else if (preBilling) key = preBilling.isBilled ? 'awaiting' : 'scheduled';
  else if (!payment || isFutureYearMonth(yearMonth, todayStr)) key = 'scheduled';
  else key = 'awaiting';

  return {
    key,
    label: PAYMENT_STATUS_LABELS[key],
    overdueDays: key === 'overdue' ? scheduleInfo?.overdueDays || 0 : 0,
    scheduleInfo,
    preBilling,
  };
}

// '오늘 할 일' 납부일 경과 목록 순서: 오래 밀린 순, 같으면 호실 순
export function compareOverdueItems(a, b) {
  return Number(b.overdueDays || 0) - Number(a.overdueDays || 0) || compareUnitNo(a.unitNo, b.unitNo);
}

/**
 * 세금계산서 상태 (발행 기준 함께 표기).
 * - 일반 계약: 입금 확인 후 발행 → 미입금이면 '발행 예정일 전', 입금 후 미발행이면 '발행필요'
 * - 선청구 계약: 발행일(매월 N일) 전 '발행 예정일 전', 당일·이후 미발행 '발행필요'
 */
export function getTaxStatus(lease, payment, paymentStatusKey, preBilling) {
  if (!lease) return null;
  if (paymentStatusKey === 'no_record') {
    return { key: 'none', label: TAX_STATUS_LABELS.none, basis: '' };
  }
  const display = getTaxInvoiceDisplayStatus(payment);
  if (display === 'issued') {
    const issuedDate = payment?.tax_invoice_issued_date || payment?.tax_invoice_billed_date || '';
    return { key: 'issued', label: TAX_STATUS_LABELS.issued, basis: formatMonthDay(issuedDate) };
  }
  if (display === 'needs_check') {
    // 과거 'prepaid_skip' 잔재(입금완료 행): 실제 발행 여부 확인 필요 → 발행필요로 집계
    return { key: 'needed', label: TAX_STATUS_LABELS.needed, basis: '확인' };
  }
  if (preBilling) {
    const basis = formatMonthDay(preBilling.scheduledIssueDate);
    return preBilling.isDueOrToday
      ? { key: 'needed', label: TAX_STATUS_LABELS.needed, basis: `${basis} 기준` }
      : { key: 'before', label: TAX_STATUS_LABELS.before, basis };
  }
  return payment?.is_paid
    ? { key: 'needed', label: TAX_STATUS_LABELS.needed, basis: '입금 후' }
    : { key: 'before', label: TAX_STATUS_LABELS.before, basis: '입금 후' };
}

/**
 * 화면·집계용 월 상태: 입주일(없으면 계약 시작일)이 속한 월 이전 달이면 '입주 전'(before_start), 아니면 getPaymentStatus 그대로.
 * getPaymentStatus 자체의 판정 규칙은 바꾸지 않고, 입주 전 달만 앞에서 걸러 낸다.
 */
export function getMonthPaymentStatus(lease, payment, yearMonth, year, month, todayStr) {
  if (!lease) return null;
  if (isBeforeLeaseStart(lease, yearMonth, payment)) {
    return {
      key: 'before_start',
      label: PAYMENT_STATUS_LABELS.before_start,
      overdueDays: 0,
      scheduleInfo: null,
      preBilling: null,
      startYearMonth: getLeaseStartYearMonth(lease),
    };
  }
  return getPaymentStatus(lease, payment, yearMonth, year, month, todayStr);
}

// 세금계산서 상태: 입주 전 달은 청구 대상이 아니므로 '입주 전'(none), 그 밖에는 getTaxStatus 그대로
export function getMonthTaxStatus(lease, payment, paymentStatusKey, preBilling) {
  if (!lease) return null;
  if (paymentStatusKey === 'before_start') {
    return { key: 'none', label: '입주 전 · 청구 없음', basis: '' };
  }
  return getTaxStatus(lease, payment, paymentStatusKey, preBilling);
}

// 개별 입금확인·계산서 창을 열 수 없는 달 (청구 행을 새로 만들지 않기 위해)
export function isRecordlessStatusKey(key) {
  return key === 'no_record' || key === 'before_start';
}

export function formatTaxStatusText(taxStatus) {
  if (!taxStatus) return '';
  if (taxStatus.key === 'none') return taxStatus.label;
  const text = `계산서 ${taxStatus.label}`;
  return taxStatus.basis ? `${text} · ${taxStatus.basis}` : text;
}

// 상태 배지 색상 (카드·리스트 공통)
export const PAYMENT_STATUS_TONE = {
  no_record: 'bg-slate-100 text-slate-500 border border-slate-200',
  scheduled: 'bg-sky-50 text-sky-700 border border-sky-200',
  awaiting: 'bg-amber-100/80 text-amber-800',
  overdue: 'bg-rose-100/80 text-rose-700',
  paid: 'bg-emerald-100/80 text-emerald-800',
  before_start: 'bg-slate-50 text-slate-400 border border-dashed border-slate-300',
};

/**
 * 호실 상세 요약의 최근 입금 내역 (읽기 전용). 이미 불러온 계약의 청구 행만 사용 (추가 조회 없음)
 * - 오늘이 속한 달까지, 최신순 limit개. 입주 전 달에 남은 행은 제외
 * - paidAmount: 입금완료면 기록된 입금액(없으면 청구액), 아니면 일부 입금액(없으면 0)
 */
export function getRecentPaymentHistory(lease, todayStr, limit = 6) {
  const rows = lease?.rent_invoices_payments || [];
  const todayYm = String(todayStr || '').slice(0, 7);
  return rows
    .filter((p) => p?.year_month && p.year_month <= todayYm)
    .sort((a, b) => (a.year_month < b.year_month ? 1 : -1))
    .map((p) => {
      const [y, m] = p.year_month.split('-').map(Number);
      const status = getMonthPaymentStatus(lease, p, p.year_month, y, m, todayStr);
      const totalAmount = Number(p.total_amount || 0);
      const paidAmount = p.is_paid ? Number(p.paid_amount ?? totalAmount) : Number(p.paid_amount || 0);
      return {
        yearMonth: p.year_month,
        statusKey: status?.key || null,
        statusLabel: status?.label || '',
        paidAmount,
        totalAmount,
        partial: !p.is_paid && paidAmount > 0,
      };
    })
    .filter((x) => x.statusKey !== 'before_start')
    .slice(0, limit);
}

/**
 * 오늘 이후 납부일이 남은 미입금 청구 (이번 달·다음 달), 납부일 → 호실 순.
 * '오늘 할 일'의 납부일 N일 이내와 '다음 납부일' 요약이 함께 쓰는 단일 기준 (월말에 다음 달 초 납부일이 한쪽에서만 빠지지 않도록)
 */
export function getUpcomingDues(units, todayStr) {
  const [ty, tm] = todayStr.split('-').map(Number);
  const months = [{ year: ty, month: tm }, shiftYearMonth(ty, tm, 1)];
  const dues = [];
  units.forEach((item) => {
    const lease = item.activeLease;
    if (item.status !== 'leased' || !lease) return;
    months.forEach(({ year, month }) => {
      const yearMonth = formatYearMonth(year, month);
      const payment = (lease.rent_invoices_payments || []).find((r) => r.year_month === yearMonth) || null;
      const status = getMonthPaymentStatus(lease, payment, yearMonth, year, month, todayStr);
      const dueDateStr = status?.scheduleInfo?.dueDateStr;
      if (!dueDateStr || dueDateStr < todayStr || (status.key !== 'awaiting' && status.key !== 'scheduled')) return;
      dues.push({ item, yearMonth, payment, status, dueDateStr });
    });
  });
  return dues.sort((a, b) =>
    a.dueDateStr === b.dueDateStr
      ? compareUnitNo(a.item.unit_no, b.item.unit_no)
      : a.dueDateStr < b.dueDateStr
        ? -1
        : 1
  );
}

/**
 * 호실을 고르지 않았을 때 보여 줄 가장 가까운 납부일·만기 (읽기 전용). 새 계산 없이 기존 판정 결과에서 가장 이른 날짜만 고름
 * - nextDue: 이번 달·다음 달 미입금 호실의 납부일 중 오늘 이후 가장 빠른 날과 그 호실들
 * - nextExpiry: 만기가 가장 가까운 호실 하나 (묵시적 갱신이면 갱신된 만기)
 */
export function getNearestDates(units, todayStr) {
  const dues = getUpcomingDues(units, todayStr);
  const nextDue = dues.length
    ? {
        dateStr: dues[0].dueDateStr,
        unitNos: dues.filter((d) => d.dueDateStr === dues[0].dueDateStr).map((d) => d.item.unit_no),
      }
    : null;
  let nextExpiry = null;
  units.forEach((item) => {
    const lease = item.activeLease;
    if (item.status !== 'leased' || !lease) return;
    const renewal = getLeaseRenewalInfo(lease, todayStr);
    if (renewal && (!nextExpiry || renewal.diffDays < nextExpiry.diffDays)) {
      nextExpiry = {
        unitNo: item.unit_no,
        dateStr: renewal.effectiveEndStr,
        ddayLabel: renewal.ddayLabel,
        diffDays: renewal.diffDays,
      };
    }
  });
  return { nextDue, nextExpiry };
}
