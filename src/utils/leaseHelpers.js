import { formatMonthDay } from './dateFormat.js';
import { getNewMonthFeeItems, sumFeeItems } from './feeItems.js';

export function formatYearMonth(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function shiftYearMonth(year, month, deltaMonths) {
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

export function formatDateYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addYearsToDateStr(dateStr, yearsToAdd) {
  const base = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(base.getTime())) return null;
  const targetYear = base.getFullYear() + yearsToAdd;
  const targetMonth = base.getMonth();
  const targetDay = base.getDate();

  // 윤년 2월 29일 등 말일 보정
  const candidate = new Date(targetYear, targetMonth, targetDay);
  if (candidate.getMonth() !== targetMonth) {
    return formatDateYmd(new Date(targetYear, targetMonth + 1, 0));
  }
  return formatDateYmd(candidate);
}

// 날짜 문자열에 개월 수를 더함 (말일 보정). 12의 배수는 addYearsToDateStr와 동일한 결과
export function addMonthsToDateStr(dateStr, monthsToAdd) {
  const base = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(base.getTime())) return null;
  const total = base.getFullYear() * 12 + base.getMonth() + Number(monthsToAdd || 0);
  const targetYear = Math.floor(total / 12);
  const targetMonth = total - targetYear * 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return formatDateYmd(new Date(targetYear, targetMonth, Math.min(base.getDate(), lastDay)));
}

// 계약 기간 만기일: 시작일부터 N개월 뒤 '같은 날의 전날' (예: 2022-05-26 + 1년 → 2023-05-25)
// - 그 달에 같은 날이 없으면 그 달 말일 (예: 2024-02-29 + 1년 → 2025-02-28, 2026-01-31 + 1개월 → 2026-02-28)
export function getTermEndDateStr(startStr, months) {
  const base = new Date(`${startStr}T00:00:00`);
  const n = Number(months || 0);
  if (Number.isNaN(base.getTime()) || n < 1) return null;
  const total = base.getFullYear() * 12 + base.getMonth() + n;
  const targetYear = Math.floor(total / 12);
  const targetMonth = total - targetYear * 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  if (base.getDate() > lastDay) return formatDateYmd(new Date(targetYear, targetMonth, lastDay));
  return formatDateYmd(new Date(targetYear, targetMonth, base.getDate() - 1));
}

// ─── 계약 기간(갱신 단위) ───────────────────────────────────────────
// - 스키마 변경 없이 leases.start_date(현재 계약 기간 시작일) ~ end_date(만기일)로 기간을 계산합니다.
// - start_date 가 비어 있는 기존 계약은 기본 1년(12개월)으로 봅니다. (기존 만기일·갱신 차수 유지)
export const DEFAULT_LEASE_TERM_MONTHS = 12;
export const LEASE_TERM_OPTIONS = [
  { key: '12', label: '1년', months: 12 },
  { key: '24', label: '2년', months: 24 },
  { key: 'custom', label: '직접 입력' },
];

// 시작일~만기일 사이 개월 수 (만기일이 'N개월 뒤 같은 날' 또는 '그 전날'이면 N개월). 1개월 미만이면 null
export function getTermMonthsBetween(startStr, endStr) {
  const start = new Date(`${startStr}T00:00:00`);
  const end = new Date(`${endStr}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return null;
  // 말일·전날 관례(예: 03-01 ~ 다음 해 02-28)까지 포함하도록 한 달 크게 잡고 줄여 나감
  let months =
    (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1;
  const dayAfterEnd = formatDateYmd(new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1));
  while (months > 0 && addMonthsToDateStr(startStr, months) > dayAfterEnd) months -= 1;
  return months >= 1 ? months : null;
}

// 계약 기간 판정
// 1) start_date ~ end_date (기간을 지정·저장한 계약)
// 2) start_date 가 없으면 contract_date ~ end_date 가 정확히 1년 또는 2년(전날 만기 포함)일 때만 그 기간으로 인정
//    (이전 화면에서 만기일만 2년으로 바꾼 계약 대응. 그 밖의 값은 만기일을 현재 기간 끝으로 관리한 것일 수 있어 제외)
// 3) start_date 가 없고 contract_date ~ end_date 가 그 밖의 '딱 떨어지는' 기간(예: 5년 = 60개월)이면
//    계약 기간은 실제 기간으로 표시 (source 'span')
// 4) 그 밖에는 기본 1년
// - months: 계약 기간(표시용), renewalMonths: 묵시적 갱신 계산 단위
// - 묵시적 갱신 단위는 계약 기간과 관계없이 1년 (상가건물 임대차보호법 제10조 제4항 '존속기간은 1년으로 본다').
//   2년 계약도 만기 후에는 1년씩 갱신으로 계산. 상가·오피스 기준 참고용 계산이며 화면에도 그렇게 안내
export const IMPLIED_RENEWAL_MONTHS = 12;
export const RENEWAL_REFERENCE_NOTE = '상가·오피스 기준 참고용';
export function getLeaseTermInfo(lease) {
  if (lease?.start_date && lease?.end_date) {
    const months = getTermMonthsBetween(lease.start_date, lease.end_date);
    if (months) return { months, renewalMonths: IMPLIED_RENEWAL_MONTHS, source: 'anchor' };
  }
  if (lease?.contract_date && lease?.end_date) {
    const months = getTermMonthsBetween(lease.contract_date, lease.end_date);
    if (months === 12 || months === 24) {
      return { months, renewalMonths: IMPLIED_RENEWAL_MONTHS, source: 'inferred' };
    }
    if (months && isExactTermSpan(lease.contract_date, lease.end_date, months)) {
      return { months, renewalMonths: IMPLIED_RENEWAL_MONTHS, source: 'span' };
    }
  }
  return {
    months: DEFAULT_LEASE_TERM_MONTHS,
    renewalMonths: IMPLIED_RENEWAL_MONTHS,
    source: 'default',
  };
}

// 만기일이 시작일 + N개월의 '같은 날' 또는 '전날(말일 보정 포함)'과 정확히 일치하는지
function isExactTermSpan(startStr, endStr, months) {
  return (
    addMonthsToDateStr(startStr, months) === endStr || getTermEndDateStr(startStr, months) === endStr
  );
}

export function getLeaseTermMonths(lease) {
  return getLeaseTermInfo(lease).months;
}

export function isPresetTermMonths(months) {
  return LEASE_TERM_OPTIONS.some((opt) => opt.months === Number(months));
}

// 만기일 입력칸 라벨: 1년/2년 선택 시 'N년 만기일', 직접 입력 시 '계약 만기일'
export function getEndDateLabel(termKey) {
  const preset = LEASE_TERM_OPTIONS.find((opt) => opt.key === termKey && opt.months);
  return preset ? `${preset.label} 만기일` : '계약 만기일';
}

export function formatLeaseTermLabel(months) {
  const m = Number(months) || DEFAULT_LEASE_TERM_MONTHS;
  if (m % 12 === 0) return `${m / 12}년`;
  if (m > 12) return `${Math.floor(m / 12)}년 ${m % 12}개월`;
  return `${m}개월`;
}

// 폼 초기값용: 계약의 기간을 '12' | '24' | 'custom' 으로 분류
export function getLeaseTermPresetKey(lease) {
  const months = getLeaseTermMonths(lease);
  if (months === 12) return '12';
  if (months === 24) return '24';
  return 'custom';
}

// ─── 세금계산서 상태 표시 ──────────────────────────────────────────
// 선입금 개념 제거 후 과거에 남은 'prepaid_skip' 값 처리:
// - 미납 행 → '미발행'으로 표시·집계 (선입금 버그 잔재)
// - 입금완료 행 → 실제 발행 여부를 알 수 없으므로 '확인 필요'로 표시하고 미발행 알림에 포함
export function getTaxInvoiceDisplayStatus(payment) {
  const status = payment?.tax_invoice_status || 'unissued';
  if (status === 'prepaid_skip') return payment?.is_paid ? 'needs_check' : 'unissued';
  return status;
}

// ─── 일부 입금 ─────────────────────────────────────────────────────
// 청구액보다 적게 받은 달은 is_paid=false 그대로 두고 paid_amount 에 지금까지 받은 금액 합계를 기록한다.
// (DB 스키마 변경 없음. 완납되면 is_paid=true) 상태 판정은 기존대로 입금대기·납부일 경과를 따르고,
// 화면·집계는 청구액 대신 잔액을 쓴다.
export function getPartialPaymentInfo(payment) {
  if (!payment || payment.is_paid) return null;
  const paidAmount = Number(payment.paid_amount || 0);
  if (!(paidAmount > 0)) return null;
  const totalAmount = Number(payment.total_amount || 0);
  return { paidAmount, totalAmount, balance: Math.max(0, totalAmount - paidAmount) };
}

// 미입금 달의 받을 금액: 일부 입금이 있으면 잔액, 없으면 청구액
export function getOutstandingAmount(payment, billedTotal) {
  const partial = getPartialPaymentInfo(payment);
  return partial ? partial.balance : Number(billedTotal || 0);
}

// 수납 창 기본 입금일: 입금완료 달을 고칠 때만 기록된 입금일, 미납·일부 입금 추가 수납은 오늘
// (입주일은 빠른 선택 버튼으로만 제공)
export function getDefaultPaidDate(payment, todayStr) {
  return payment?.is_paid && payment.paid_date ? payment.paid_date : todayStr;
}

export function formatPartialBalanceText(partial) {
  if (!partial) return '';
  return `일부 입금 잔액 ${partial.balance.toLocaleString()}원`;
}

export function isTaxInvoicePending(payment) {
  const status = getTaxInvoiceDisplayStatus(payment);
  return status === 'unissued' || status === 'needs_check';
}

export function calcBillingAmounts({ rent, maintenanceFee = 0, vatMode = 'separate' }) {
  const baseSum = Math.max(0, Number(rent || 0)) + Math.max(0, Number(maintenanceFee || 0));
  if (vatMode === 'inclusive') {
    const supplyAmount = Math.round(baseSum / 1.1);
    const vatAmount = Math.max(0, baseSum - supplyAmount);
    return {
      supplyAmount,
      vatAmount,
      totalAmount: baseSum,
    };
  }
  const supplyAmount = baseSum;
  const vatAmount = Math.round(supplyAmount * 0.1);
  return {
    supplyAmount,
    vatAmount,
    totalAmount: supplyAmount + vatAmount,
  };
}

export function getEffectiveRent(lease, currentYearMonth) {
  if (!lease) return 0;
  const isScheduledRentActive =
    lease.next_rent_agreed &&
    lease.next_rent_effective_date &&
    `${currentYearMonth}-01` >= lease.next_rent_effective_date;
  return Number(
    isScheduledRentActive ? lease.next_rent_amount || lease.monthly_rent : lease.monthly_rent || 0
  );
}

// 새로 만드는 달의 관리비 합계: '달마다 변동' 항목이 있으면 그 금액은 0원으로 봄
function getNewMonthMaintenance(lease) {
  const items = lease?.lease_fee_items || [];
  return items.some((item) => item.is_variable)
    ? sumFeeItems(getNewMonthFeeItems(items))
    : Number(lease?.maintenance_fee || 0);
}

// 이미 만든 청구에 실제로 들어간 임대료·관리비·부가세 방식 (지금 계약과 다를 수 있음). 금액이 없는 기록이면 null
// shortcut: DB에 청구 당시 임대료·부가세 방식이 없어 청구액에서 거꾸로 계산. 계약 방식으로 풀리지 않을 때만 다른 방식으로 봄.
//   청구 후 임대료와 부가세 방식을 둘 다 바꾸면 틀릴 수 있음. 확실히 하려면 청구 기록에 두 값을 저장하는 컬럼 추가 필요
export function getBilledAmounts(lease, payment, yearMonth) {
  const total = Number(payment?.total_amount || 0);
  const supply = Number(payment?.supply_amount || 0);
  if (!(total > 0) || !(supply > 0)) return null;
  const maintenanceFee = Number(payment.maintenance_fee || 0);
  const rentOf = (mode) => Math.max(0, (mode === 'inclusive' ? total : supply) - maintenanceFee);
  const leaseMode = lease?.vat_mode || 'separate';
  const otherMode = leaseMode === 'inclusive' ? 'separate' : 'inclusive';
  const leaseRent = getEffectiveRent(lease, yearMonth);
  const isOther =
    rentOf(leaseMode) !== leaseRent &&
    (rentOf(otherMode) === leaseRent ||
      (rentOf(leaseMode) % 1000 !== 0 && rentOf(otherMode) % 1000 === 0));
  const vatMode = isOther ? otherMode : leaseMode;
  return { rent: rentOf(vatMode), maintenanceFee, vatMode };
}

export function getUnitBillingSummary(lease, payment, currentYearMonth) {
  const isScheduledRentActive = Boolean(
    lease?.next_rent_agreed &&
      lease?.next_rent_effective_date &&
      `${currentYearMonth}-01` >= lease.next_rent_effective_date
  );
  // 청구가 있는 달은 지금 계약이 아니라 그 달 청구에 들어간 임대료
  const displayedRent =
    getBilledAmounts(lease, payment, currentYearMonth)?.rent ?? getEffectiveRent(lease, currentYearMonth);
  const displayedMaint = payment ? Number(payment.maintenance_fee || 0) : getNewMonthMaintenance(lease);
  const vatMode = lease?.vat_mode || 'separate';
  const computed = calcBillingAmounts({
    rent: displayedRent,
    maintenanceFee: displayedMaint,
    vatMode,
  });

  return {
    isScheduledRentActive,
    displayedRent,
    displayedMaint,
    vatMode,
    supplyAmount: payment ? Number(payment.supply_amount || 0) : computed.supplyAmount,
    vatAmount: payment ? Number(payment.vat_amount || 0) : computed.vatAmount,
    totalAmount: payment ? Number(payment.total_amount || 0) : computed.totalAmount,
  };
}

// 호실 상세 저장 시 보고 있는 달의 미납 청구를 다시 쓸 값. 청구에 들어가는 값이 그대로면 null (청구 유지)
// - 지난 달 청구는 지금 계약 금액과 다를 수 있으므로, 청구액이 아니라 '저장 전 값과 저장할 값'을 비교
// - 고친 값만 새 값으로 바꾸고, 안 고친 값은 그 달 청구에 들어간 값(billed)을 그대로 씀
// - before/after/billed: { rent(그 달에 적용되는 임대료), maintenanceFee, vatMode }
export function getBillingUpdateOnSave(before, after, billed = before) {
  const rentChanged = Number(before.rent || 0) !== Number(after.rent || 0);
  const maintChanged = Number(before.maintenanceFee || 0) !== Number(after.maintenanceFee || 0);
  const vatChanged = before.vatMode !== after.vatMode;
  if (!rentChanged && !maintChanged && !vatChanged) return null;
  const maintenanceFee = Number((maintChanged ? after : billed).maintenanceFee || 0);
  const next = calcBillingAmounts({
    rent: (rentChanged ? after : billed).rent,
    maintenanceFee,
    vatMode: (vatChanged ? after : billed).vatMode,
  });
  return {
    supply_amount: next.supplyAmount,
    vat_amount: next.vatAmount,
    maintenance_fee: maintenanceFee,
    total_amount: next.totalAmount,
  };
}

// 인상 적용 월인데 이미 생성된 미납 청구 금액이 인상 전 금액으로 남아 있는지 확인
export function getScheduledRentSyncInfo(lease, payment, currentYearMonth) {
  if (!lease || !payment) return null;
  if (payment.is_paid || payment.tax_invoice_status === 'issued') return null;
  const isScheduledRentActive = Boolean(
    lease.next_rent_agreed &&
      lease.next_rent_effective_date &&
      `${currentYearMonth}-01` >= lease.next_rent_effective_date
  );
  if (!isScheduledRentActive) return null;

  const expected = calcBillingAmounts({
    rent: getEffectiveRent(lease, currentYearMonth),
    maintenanceFee: Number(payment.maintenance_fee || 0),
    vatMode: lease.vat_mode || 'separate',
  });
  const storedTotal = Number(payment.total_amount || 0);
  if (expected.totalAmount === storedTotal) return null;

  return {
    storedTotal,
    expectedSupplyAmount: expected.supplyAmount,
    expectedVatAmount: expected.vatAmount,
    expectedTotal: expected.totalAmount,
  };
}

export function compareUnitNo(a, b) {
  return String(a || '').localeCompare(String(b || ''), 'ko', {
    numeric: true,
    sensitivity: 'base',
  });
}

export function extractPhoneCandidate(rawPhone, fallbackNote) {
  const direct = (rawPhone || '').trim();
  if (direct) return direct;
  if (!fallbackNote) return '';
  const matched = String(fallbackNote).match(/01[016789][-\s]?\d{3,4}[-\s]?\d{4}/);
  return matched ? matched[0].replace(/\s+/g, '') : '';
}

export function formatPhoneDisplay(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return phone || '';
}

/**
 * 입력 중/초기 세팅 시 휴대폰·전화번호 하이픈 포맷 (010-0000-0000)
 */
export function formatPhoneInput(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length < 4) return digits;
  if (digits.startsWith('02')) {
    if (digits.length < 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    if (digits.length < 10) {
      return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
    }
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }
  if (digits.length < 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  if (digits.length < 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

/**
 * 입력 중/초기 세팅 시 사업자등록번호 하이픈 포맷 (000-00-00000)
 */
export function formatBusinessRegNoInput(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 10);
  if (digits.length < 4) return digits;
  if (digits.length < 6) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
}

export function getInspectionStageLabel(stage) {
  if (stage === 'move_in') return '입실 시';
  if (stage === 'move_out') return '퇴실 점검';
  if (stage === 'contract') return '계약서·특약';
  return '수리·복구';
}

export function getPaymentScheduleInfo(lease, payment, selectedYear, selectedMonth, todayStr) {
  if (!lease) return null;
  const payDay = Number(lease.payment_day || 0);
  const isPaid = Boolean(payment?.is_paid);

  if (!payDay || payDay < 1 || payDay > 31) {
    return {
      hasPayDay: false,
      payDay: null,
      dueDateStr: null,
      isPaid,
      isOverdue: false,
      overdueDays: 0,
      statusLabel: isPaid ? '완납' : '미납',
    };
  }

  const lastDayOfMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const clampedDay = Math.min(payDay, lastDayOfMonth);
  const dueDateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;

  if (isPaid) {
    return {
      hasPayDay: true,
      payDay,
      dueDateStr,
      isPaid: true,
      isOverdue: false,
      overdueDays: 0,
      statusLabel: `매월 ${payDay}일`,
    };
  }

  // 납부일이 실제 시작 기준일(입주일, 없으면 계약 시작일)보다 앞서면 경과로 보지 않음
  const startDateStr = getLeaseStartDateStr(lease);
  const isDueBeforeStart = Boolean(startDateStr && dueDateStr < startDateStr);

  const dueDateObj = new Date(`${dueDateStr}T00:00:00`);
  const todayObj = new Date(`${todayStr}T00:00:00`);
  const diffDays = Math.floor((todayObj.getTime() - dueDateObj.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays > 0 && !isDueBeforeStart) {
    return {
      hasPayDay: true,
      payDay,
      dueDateStr,
      isPaid: false,
      isOverdue: true,
      overdueDays: diffDays,
      statusLabel: `${diffDays}일 경과`,
    };
  }

  return {
    hasPayDay: true,
    payDay,
    dueDateStr,
    isPaid: false,
    isOverdue: false,
    overdueDays: 0,
    statusLabel: `매월 ${payDay}일`,
  };
}

export function getLeaseRenewalInfo(lease, todayStr) {
  if (!lease) return null;

  // 최초 만기일(baseEndStr)부터 묵시적 갱신 1년 단위로 이어서 계산
  // termMonths: 묵시적 갱신 계산 단위(항상 1년), contractTermMonths: 표시용 계약 기간
  const {
    months: contractTermMonths,
    renewalMonths: termMonths,
    source: termSource,
  } = getLeaseTermInfo(lease);
  const baseEndStr =
    lease.end_date ||
    (lease.contract_date ? addMonthsToDateStr(lease.contract_date, contractTermMonths) : null);

  if (!baseEndStr) return null;

  const baseEndDate = new Date(`${baseEndStr}T00:00:00`);
  const todayDate = new Date(`${todayStr}T00:00:00`);
  if (Number.isNaN(baseEndDate.getTime()) || Number.isNaN(todayDate.getTime())) return null;

  let renewalCount = 0;
  let effectiveEndStr = baseEndStr;

  if (lease.status === 'active') {
    while (true) {
      const currentEndObj = new Date(`${effectiveEndStr}T00:00:00`);
      if (currentEndObj >= todayDate) break;
      renewalCount += 1;
      const nextEnd = addMonthsToDateStr(baseEndStr, renewalCount * termMonths);
      if (!nextEnd || nextEnd === effectiveEndStr) break;
      effectiveEndStr = nextEnd;
    }
  }

  const effectiveEndObj = new Date(`${effectiveEndStr}T00:00:00`);
  const diffDays = Math.ceil(
    (effectiveEndObj.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  let tier = null;
  if (diffDays <= 30) tier = 'd30';
  else if (diffDays <= 60) tier = 'd60';
  else if (diffDays <= 90) tier = 'd90';

  const ddayLabel =
    diffDays > 0 ? `D-${diffDays}` : diffDays === 0 ? 'D-Day' : `만기 +${Math.abs(diffDays)}일`;

  return {
    baseEndStr,
    effectiveEndStr,
    renewalCount,
    termMonths,
    termLabel: formatLeaseTermLabel(termMonths),
    termSource,
    contractTermMonths,
    contractTermLabel: formatLeaseTermLabel(contractTermMonths),
    isPresetTerm: isPresetTermMonths(termMonths),
    isAutoRenewed: renewalCount > 0,
    diffDays,
    tier,
    ddayLabel,
  };
}

/**
 * 금액 입력 가독성을 위한 한글 단위 환산 (예: 350000 -> "35만 원")
 */
export function formatKoreanAmountPreview(rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) return '0원';
  const num = Number(rawValue);
  if (Number.isNaN(num) || num <= 0) return '0원';

  const eok = Math.floor(num / 100000000);
  const man = Math.floor((num % 100000000) / 10000);
  const rest = num % 10000;

  const parts = [];
  if (eok > 0) parts.push(`${eok.toLocaleString()}억`);
  if (man > 0) parts.push(`${man.toLocaleString()}만`);
  if (rest > 0) parts.push(`${rest.toLocaleString()}`);

  return `${parts.join(' ')}원`;
}

function getChargeLabel(maintenanceFee) {
  return Number(maintenanceFee || 0) > 0 ? '임대료·관리비' : '임대료';
}

// 안내 문자 폴백: 치환되지 않은 {변수명} 형태가 본문에 남지 않도록 제거하고 공백 정리
export function stripUnresolvedPlaceholders(text) {
  return String(text || '')
    .replace(/\{[A-Za-z_$][\w$]*\}/g, '')
    .split('\n')
    .map((line) => line.replace(/ {2,}/g, ' ').replace(/ +([,.)])/g, '$1'))
    .join('\n');
}

// 일부 입금이 있으면 청구 금액·입금 확인·남은 금액 3줄, 없으면 기존 1줄
function buildSmsAmountLines({ totalAmount, partialPaidAmount = 0, label = '합계 금액' }) {
  const total = Number(totalAmount || 0);
  const paid = Number(partialPaidAmount || 0);
  if (!(paid > 0)) return [`• ${label}: ${total.toLocaleString()}원 (VAT 포함)`];
  return [
    `• 청구 금액: ${total.toLocaleString()}원 (VAT 포함)`,
    `• 입금 확인: ${paid.toLocaleString()}원`,
    `• 남은 금액: ${Math.max(0, total - paid).toLocaleString()}원`,
  ];
}

const RAW_SMS_TEMPLATES = [
  {
    key: 'upcoming',
    label: '청구·납부 일정 공유',
    build: ({
      buildingName,
      unitNo,
      companyName,
      monthLabel,
      totalAmount,
      maintenanceFee = 0,
      payDay,
      bankAccount = '',
      partialPaidAmount = 0,
      feeItemsLine = null,
      isTaxIssued = false,
      preBillingIssueLine = '',
    }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const dayText = payDay ? `매월 ${payDay}일` : '이번 달 약정일';
      const chargeLabel = getChargeLabel(maintenanceFee);
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `${monthLabel}분 ${chargeLabel} 청구 내역과 일정 공유드립니다.`,
        ...buildSmsAmountLines({ totalAmount, partialPaidAmount, label: '합계 금액' }),
        ...(feeItemsLine ? [feeItemsLine] : []),
        `• 약정 납부일: ${dayText}`,
        ...(bankAccount ? [`• 입금 계좌: ${bankAccount}`] : []),
        `${isTaxIssued ? '전자세금계산서는 이미 발행해 드렸습니다.' : preBillingIssueLine || '입금 확인 후 전자세금계산서 바로 발행해 드리겠습니다.'} 늘 번창하세요. 감사합니다.`,
      ].join('\n');
    },
  },
  {
    key: 'pre_billing',
    label: '선청구 계산서 일정 공유',
    build: ({
      buildingName,
      unitNo,
      companyName,
      monthLabel,
      totalAmount,
      maintenanceFee = 0,
      issueDay,
      payDay,
      bankAccount = '',
      partialPaidAmount = 0,
      feeItemsLine = null,
    }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const issueText = issueDay ? `매월 ${issueDay}일` : '약정일';
      const payText = payDay ? `매월 ${payDay}일` : '월말';
      const chargeLabel = getChargeLabel(maintenanceFee);
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `${monthLabel}분 ${chargeLabel} ${Number(totalAmount || 0).toLocaleString()}원(VAT 포함) 전자세금계산서를 ${issueText} 기준으로 '청구' 발행해 드렸습니다.`,
        ...(partialPaidAmount > 0 ? buildSmsAmountLines({ totalAmount, partialPaidAmount }) : []),
        ...(feeItemsLine ? [feeItemsLine] : []),
        ...(bankAccount ? [`• 입금 계좌: ${bankAccount}`] : []),
        `내역 확인 부탁드리며, 약정된 ${payText} 일정에 맞춰 편하실 때 입금 부탁드립니다. 감사합니다.`,
      ].join('\n');
    },
  },
  {
    key: 'overdue',
    label: '입금 확인·일정 리마인드',
    build: ({
      buildingName,
      unitNo,
      companyName,
      monthLabel,
      totalAmount,
      maintenanceFee = 0,
      payDay,
      bankAccount = '',
      partialPaidAmount = 0,
      feeItemsLine = null,
    }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const vatAndDay = payDay ? `(VAT 포함, 약정일 매월 ${payDay}일)` : '(VAT 포함)';
      const chargeLabel = getChargeLabel(maintenanceFee);
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `바쁘신 중에 정산 일정 확인차 연락드립니다.`,
        ...(partialPaidAmount > 0
          ? [
              `${monthLabel}분 ${chargeLabel} 일부 입금 감사드리며, 남은 금액 내역 공유드리니 확인 후 편하실 때 처리 부탁드립니다.${
                payDay ? ` (약정일 매월 ${payDay}일)` : ''
              }`,
              ...buildSmsAmountLines({ totalAmount, partialPaidAmount }),
            ]
          : [
              `${monthLabel}분 ${chargeLabel} 합계 ${Number(totalAmount || 0).toLocaleString()}원${vatAndDay} 내역 공유드리니 확인 후 편하실 때 처리 부탁드립니다.`,
            ]),
        ...(feeItemsLine ? [feeItemsLine] : []),
        ...(bankAccount ? [`• 입금 계좌: ${bankAccount}`] : []),
        `혹시 이미 입금하셨다면 번거로우시겠지만 짧은 회신 주시면 바로 확인하겠습니다. 감사합니다.`,
      ].join('\n');
    },
  },
  {
    key: 'paid_tax',
    label: '입금 확인·계산서 발행 안내',
    build: ({
      buildingName,
      unitNo,
      companyName,
      monthLabel,
      totalAmount,
      maintenanceFee = 0,
      feeItemsLine = null,
      isTaxIssued = false,
    }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const chargeLabel = getChargeLabel(maintenanceFee);
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `${monthLabel}분 ${chargeLabel} ${Number(totalAmount || 0).toLocaleString()}원 정상 입금 확인되었습니다.`,
        ...(feeItemsLine ? [feeItemsLine] : []),
        `${isTaxIssued ? '전자세금계산서는 이미 발행해 드렸습니다.' : '등록된 이메일로 전자세금계산서 발행해 드리겠습니다.'} 감사합니다.`,
      ].join('\n');
    },
  },
  {
    key: 'notice',
    label: '건물 점검·일정 공지',
    build: ({ buildingName, unitNo, companyName }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `건물 관리 및 점검 일정 공유드립니다.`,
        `• 일시: `,
        `• 내용: `,
        `협조해 주셔서 늘 감사합니다.`,
      ].join('\n');
    },
  },
];

export const SMS_TEMPLATES = RAW_SMS_TEMPLATES.map((tmpl) => ({
  ...tmpl,
  build: (params) => stripUnresolvedPlaceholders(tmpl.build(params)),
}));

export const NOTIFICATION_SETTINGS_KEY = 'imdaecheck_notification_settings_v1';

export const DEFAULT_NOTIFICATION_SETTINGS = {
  propertyTax: true,    // 보유세 (재산세 7·9월, 종합부동산세 11·12월)
  filingTax: true,      // 신고·납부 세금 (부가가치세 1·7월, 종합소득세 5월)
  monthlyBilling: true, // 월세 입금·연체·선청구 계산서 발행 알림
  leaseExpiry: true,    // 계약 만기 90일 이내 알림
};

export const NOTIFICATION_LABELS = {
  propertyTax: '보유세 알림',
  filingTax: '신고·납부 세금 알림',
  monthlyBilling: '월세·선청구 발행 알림',
  leaseExpiry: '계약 만기 알림',
};

// 매년 돌아오는 주요 세금 시즌 (실제 과세 대상·세법 개정에 따라 지자체/홈택스 안내 확인 필요)
export const ANNUAL_TAX_EVENTS = [
  {
    code: 'vat_2',
    category: 'filing', // 'property' | 'filing'
    title: '부가가치세 (제2기 확정)',
    periodLabel: '매년 1월 1일 ~ 1월 25일',
    alertStartMmDd: '01-05',
    dueMmDd: '01-25',
    agency: '국세 · 홈택스',
  },
  {
    code: 'income_tax',
    category: 'filing',
    title: '종합소득세',
    periodLabel: '매년 5월 1일 ~ 5월 31일',
    alertStartMmDd: '05-01',
    dueMmDd: '05-31',
    agency: '국세 · 홈택스',
  },
  {
    code: 'vat_1',
    category: 'filing',
    title: '부가가치세 (제1기 확정)',
    periodLabel: '매년 7월 1일 ~ 7월 25일',
    alertStartMmDd: '07-05',
    dueMmDd: '07-25',
    agency: '국세 · 홈택스',
  },
  {
    code: 'prop_tax_7',
    category: 'property',
    title: '재산세 (건축물·주택 1기)',
    periodLabel: '매년 7월 16일 ~ 7월 31일',
    alertStartMmDd: '07-05',
    dueMmDd: '07-31',
    agency: '지방세 · 위택스',
  },
  {
    code: 'prop_tax_9',
    category: 'property',
    title: '재산세 (토지·주택 2기)',
    periodLabel: '매년 9월 16일 ~ 9월 30일',
    alertStartMmDd: '09-05',
    dueMmDd: '09-30',
    agency: '지방세 · 위택스',
  },
  {
    code: 'comp_real_estate',
    category: 'property',
    title: '종합부동산세',
    periodLabel: '매년 12월 1일 ~ 12월 15일',
    alertStartMmDd: '11-20',
    dueMmDd: '12-15',
    agency: '국세 · 홈택스',
  },
];

export const createInitialNewUnitForm = (todayStr) => ({
  building_id: '',
  unit_no: '',
  unit_status: 'leased',
  unit_memo: '',
  company_name: '',
  tenant_name: '',
  tenant_phone: '',
  business_reg_no: '',
  tax_email: '',
  contact_note: '',
  contract_date: todayStr,
  end_date: getTermEndDateStr(todayStr, DEFAULT_LEASE_TERM_MONTHS) || '',
  move_in_date: '',
  payment_day: '',
  deposit: '',
  monthly_rent: '',
  maintenance_fee: '',
  direct_maintenance_fee: false,
  fee_items: [], // 관리비 항목별 내역 (선택)
  notice_fee_items: false,
  vat_mode: 'separate',
  contract_term: '12', // '12' | '24' | 'custom' (만기일 직접 입력)
  invoice_timing: 'after_payment',
  invoice_issue_day: '10',
});

export const INITIAL_BROKER_FORM = {
  listing_type: 'lease',
  broker_name: '',
  broker_contact: '',
  asking_deposit: '',
  asking_rent: '',
  asking_price: '',
  memo: '',
};

export function loadNotificationSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_NOTIFICATION_SETTINGS };
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      propertyTax:
        typeof parsed?.propertyTax === 'boolean'
          ? parsed.propertyTax
          : DEFAULT_NOTIFICATION_SETTINGS.propertyTax,
      filingTax:
        typeof parsed?.filingTax === 'boolean'
          ? parsed.filingTax
          : DEFAULT_NOTIFICATION_SETTINGS.filingTax,
      monthlyBilling:
        typeof parsed?.monthlyBilling === 'boolean'
          ? parsed.monthlyBilling
          : DEFAULT_NOTIFICATION_SETTINGS.monthlyBilling,
      leaseExpiry:
        typeof parsed?.leaseExpiry === 'boolean'
          ? parsed.leaseExpiry
          : DEFAULT_NOTIFICATION_SETTINGS.leaseExpiry,
    };
  } catch (_) {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

export function getActiveTaxEventsForDate(todayStr) {
  if (!todayStr || todayStr.length < 10) return [];
  const year = Number(todayStr.slice(0, 4));
  const mmDd = todayStr.slice(5, 10);

  return ANNUAL_TAX_EVENTS.filter(
    (ev) => mmDd >= ev.alertStartMmDd && mmDd <= ev.dueMmDd
  ).map((ev) => ({
    ...ev,
    year,
    dueDateStr: `${year}-${ev.dueMmDd}`,
  }));
}

export function detectEmailVerifiedFromUrl() {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return (
    searchParams.get('verified') === '1' ||
    hashParams.get('type') === 'signup' ||
    hashParams.get('type') === 'email'
  );
}

export function detectPasswordResetFromUrl() {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return searchParams.get('reset') === '1' || hashParams.get('type') === 'recovery';
}

export const AUTH_NETWORK_ERROR_MESSAGE =
  '서버에 연결하지 못했습니다. 인터넷 연결(와이파이·데이터)을 확인한 뒤 다시 시도해 주세요.';

// 아이디·비밀번호와 무관한 연결·서버 장애인지 (Supabase 는 연결 실패·일부 서버 오류를 AuthRetryableFetchError 로 알려 줌)
export function isAuthNetworkError(error) {
  if (!error) return false;
  const status = Number(error.status || 0);
  if (error.name === 'AuthRetryableFetchError' || status >= 500) return true;
  const msg = String(error.message || error).toLowerCase();
  return ['failed to fetch', 'networkerror', 'network request failed', 'load failed'].some((s) =>
    msg.includes(s)
  );
}

// 운영 Supabase Auth 의 비밀번호 조건과 같아야 함 (서버 설정을 바꾸면 함께 수정)
export const PASSWORD_RULE_TEXT = '영문 대문자, 소문자, 숫자, !@# 같은 특수문자를 모두 넣어 6자 이상';
const PASSWORD_RULES = [
  [/[A-Z]/, '영문 대문자'],
  [/[a-z]/, '영문 소문자'],
  [/[0-9]/, '숫자'],
  [/[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/, '!@# 같은 특수문자'],
];

// 새 비밀번호가 조건에 맞으면 '', 아니면 빠진 것을 알려 주는 안내
export function getPasswordProblem(password) {
  const missing = PASSWORD_RULES.filter(([pattern]) => !pattern.test(password)).map(([, name]) => name);
  if (password.length < 6) missing.push('6자 이상의 길이');
  return missing.length ? `비밀번호에 빠진 것이 있어요: ${missing.join(', ')}` : '';
}

const WEAK_PASSWORD_MESSAGE =
  '비밀번호가 안전 조건에 맞지 않습니다. 더 길고 추측하기 어려운 비밀번호로 바꿔 주세요.';

// 서버가 비밀번호 조건 때문에 거절했으면 안내 문구, 아니면 ''
export function getWeakPasswordError(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  return error?.code === 'weak_password' || msg.startsWith('password should') ? WEAK_PASSWORD_MESSAGE : '';
}

export function isEmailNotConfirmedError(error) {
  return String(error?.message || error || '').toLowerCase().includes('email not confirmed');
}

// 같은 주소로 너무 빨리 다시 요청했을 때 서버가 알려 주는 남은 시간(초). 그 오류가 아니면 0
export function getEmailRetrySeconds(error) {
  const match = /request this after (\d+) seconds?/i.exec(String(error?.message || error || ''));
  return match ? Number(match[1]) : 0;
}

// 인증 메일을 보내지 못한 이유. 메일 발송 문제가 아니면 ''
export function getEmailSendError(error) {
  const retrySeconds = getEmailRetrySeconds(error);
  if (retrySeconds) return `방금 인증 메일을 보냈습니다. ${retrySeconds}초 뒤에 다시 시도해 주세요.`;
  const msg = String(error?.message || error || '').toLowerCase();
  if (error?.code === 'over_email_send_rate_limit' || msg.includes('email rate limit')) {
    return '지금은 인증 메일을 더 보낼 수 없습니다. 한 시간쯤 뒤에 다시 시도하거나 구글, 네이버, 카카오 버튼으로 시작해 주세요.';
  }
  if (error?.code === 'email_address_not_authorized' || msg.includes('not authorized')) {
    return '지금은 이 이메일 주소로 인증 메일을 보낼 수 없습니다. 구글, 네이버, 카카오 버튼으로 시작해 주세요.';
  }
  return '';
}

// error: Supabase 오류 객체 또는 오류 문구
export function getFriendlyAuthError(error = '', mode = 'login') {
  if (isAuthNetworkError(error)) return AUTH_NETWORK_ERROR_MESSAGE;
  const msg = String(error?.message || error || '').toLowerCase();

  const emailSendError = mode === 'signup' && getEmailSendError(error);
  if (emailSendError) return emailSendError;
  if (msg.includes('rate limit')) {
    return '짧은 시간에 요청이 많아 인증 메일 발송이 일시 제한되었습니다. 잠시 후 다시 시도하거나, 이미 가입된 계정이라면 로그인 탭을 이용해 주세요.';
  }
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return '이미 가입된 이메일 계정입니다. 로그인 탭에서 이메일과 비밀번호로 로그인해 주세요.';
  }
  if (isEmailNotConfirmedError(error)) {
    return '이메일 인증이 아직 완료되지 않았습니다. 받은편지함이나 스팸함에 있는 인증 링크를 먼저 눌러 주세요.';
  }
  if (msg.includes('invalid login credentials')) {
    return '이메일 또는 비밀번호가 일치하지 않습니다. 입력 내용을 다시 확인해 주세요.';
  }
  const weakPassword = getWeakPasswordError(error);
  if (mode === 'signup' && weakPassword) return weakPassword;
  if (mode === 'login') {
    return '로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }
  return '처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

export function getPreBillingInfo(lease, payment, year, month, todayStr) {
  if (!lease || lease.invoice_timing !== 'pre_billing') return null;

  const issueDay = Number(lease.invoice_issue_day || 10);
  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const clampedDay = Math.min(Math.max(issueDay, 1), lastDayOfMonth);
  const scheduledIssueDate = formatDateYmd(new Date(year, month - 1, clampedDay));

  const isBilled = payment?.tax_invoice_status === 'issued';
  const billedDate = payment?.tax_invoice_billed_date || payment?.tax_invoice_issued_date || null;
  const isPaid = Boolean(payment?.is_paid);

  const isDueOrToday = !isBilled && todayStr >= scheduledIssueDate;
  const isOverdueIssue = !isBilled && todayStr > scheduledIssueDate;

  let overdueIssueDays = 0;
  if (isOverdueIssue) {
    const msPerDay = 1000 * 60 * 60 * 24;
    const dueMs = new Date(`${scheduledIssueDate}T00:00:00`).getTime();
    const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
    overdueIssueDays = Math.max(1, Math.floor((todayMs - dueMs) / msPerDay));
  }

  return {
    issueDay: clampedDay,
    scheduledIssueDate,
    isBilled,
    billedDate,
    isPaid,
    isDueOrToday,
    isOverdueIssue,
    overdueIssueDays,
    awaitingMonthEndPayment: isBilled && !isPaid,
  };
}
// 현재 달(YYYY-MM)보다 이전 달인데 해당 월 청구 행(rent_invoices_payments)이 없는 경우.
// 미납/납부일 경과로 보지 않고 '기록 없음'(중립)으로 표시·집계 제외할 때 사용한다.
// 청구 행이 존재하는 과거 달(is_paid=false 포함)과 현재·미래 달에는 해당하지 않는다.
export function isPastMonthWithoutRecord(lease, payment, yearMonth, todayStr) {
  if (!lease || payment || !yearMonth || !todayStr) return false;
  return yearMonth < todayStr.slice(0, 7);
}

// 선택 월(YYYY-MM)이 오늘이 속한 달보다 이후인지 (아직 도래하지 않은 청구 월)
export function isFutureYearMonth(yearMonth, todayStr) {
  if (!yearMonth || !todayStr) return false;
  return yearMonth > todayStr.slice(0, 7);
}

// 실제 시작 기준일(YYYY-MM-DD): 입주일이 있으면 입주일, 없으면 계약 시작일.
// start_date 가 비어 있거나 계약일과 다른 기존 계약이 있어, 입주일이 없으면 계약일·기간 시작일 중 이른 값을 쓴다.
// 세 값이 모두 없으면 null(제외 안 함).
export function getLeaseStartDateStr(lease) {
  if (!lease) return null;
  const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d);
  if (isDate(lease.move_in_date)) return lease.move_in_date.slice(0, 10);
  const dates = [lease.contract_date, lease.start_date]
    .filter(isDate)
    .map((d) => d.slice(0, 10))
    .sort();
  return dates[0] || null;
}

// 실제 시작 기준일이 속한 달(YYYY-MM)
export function getLeaseStartYearMonth(lease) {
  return getLeaseStartDateStr(lease)?.slice(0, 7) || null;
}

// 선택 월이 시작 기준 월보다 앞선 '입주 전' 달인지 (청구 생성·경과·오늘 할 일·알림·공지 대상에서 제외)
// - 계약 후 입주 전에 이미 입금(일부 포함)·계산서 발행을 기록한 달은 받은 돈이 집계에서 사라지지 않게 그대로 둔다.
export function isBeforeLeaseStart(lease, yearMonth, payment = null) {
  const startYm = getLeaseStartYearMonth(lease);
  if (!startYm || !yearMonth || yearMonth >= startYm) return false;
  const contractYm = getLeaseStartYearMonth({ ...lease, move_in_date: null });
  const hasRecord = Boolean(
    payment &&
      (payment.is_paid ||
        Number(payment.paid_amount || 0) > 0 ||
        payment.tax_invoice_status === 'issued')
  );
  return !(hasRecord && contractYm && yearMonth >= contractYm);
}

// 선청구 미발행 호실의 '청구·납부 일정 공유' 문자용 발행 안내 (선청구가 아니면 '')
// 예정 발행일 → 지났으면 그 달 납부일 → 둘 다 지났으면 날짜 없이 (지난 날짜를 예정이라고 안내하지 않도록)
export function getPreBillingSmsIssueLine(lease, payment, year, month, todayStr) {
  const preBilling = getPreBillingInfo(lease, payment, year, month, todayStr);
  if (!preBilling) return '';
  const dueDateStr = getPaymentScheduleInfo(lease, payment, year, month, todayStr)?.dueDateStr;
  const issueDate = [preBilling.scheduledIssueDate, dueDateStr].find((d) => d && d >= todayStr);
  return `${issueDate ? `${formatMonthDay(issueDate)}에 ` : ''}전자세금계산서를 발행해 드릴 예정입니다.`;
}
