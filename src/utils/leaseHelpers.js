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

export function getUnitBillingSummary(lease, payment, currentYearMonth) {
  const isScheduledRentActive = Boolean(
    lease?.next_rent_agreed &&
      lease?.next_rent_effective_date &&
      `${currentYearMonth}-01` >= lease.next_rent_effective_date
  );
  const displayedRent = getEffectiveRent(lease, currentYearMonth);
  const displayedMaint = Number(
    payment ? payment.maintenance_fee || 0 : lease?.maintenance_fee || 0
  );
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

  const dueDateObj = new Date(`${dueDateStr}T00:00:00`);
  const todayObj = new Date(`${todayStr}T00:00:00`);
  const diffDays = Math.floor((todayObj.getTime() - dueDateObj.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays > 0) {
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

  const baseEndStr =
    lease.end_date ||
    (lease.contract_date ? addYearsToDateStr(lease.contract_date, 1) : null);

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
      const nextEnd = addYearsToDateStr(baseEndStr, renewalCount);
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

export const SMS_TEMPLATES = [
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
    }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const dayText = payDay ? `매월 ${payDay}일` : '이번 달 약정일';
      const chargeLabel = getChargeLabel(maintenanceFee);
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `${monthLabel}분 ${chargeLabel} 청구 내역과 일정 공유드립니다.`,
        `• 합계 금액: ${Number(totalAmount || 0).toLocaleString()}원 (VAT 포함)`,
        `• 약정 납부일: ${dayText}`,
        `입금 확인 후 전자세금계산서 바로 발행해 드리겠습니다. 늘 번창하세요. 감사합니다.`,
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
    }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const issueText = issueDay ? `매월 ${issueDay}일` : '약정일';
      const payText = payDay ? `매월 ${payDay}일` : '월말';
      const chargeLabel = getChargeLabel(maintenanceFee);
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `${monthLabel}분 ${chargeLabel} ${Number(totalAmount || 0).toLocaleString()}원(VAT 포함) 전자세금계산서를 ${issueText} 기준으로 '청구' 발행해 드렸습니다.`,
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
    }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const dayPart = payDay ? `(약정일 매월 ${payDay}일) ` : '';
      const chargeLabel = getChargeLabel(maintenanceFee);
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `바쁘신 중에 정산 일정 확인차 연락드립니다.`,
        `${monthLabel}분 ${chargeLabel} 합계 ${Number(totalAmount || 0).toLocaleString()}원(VAT 포함)${dayPart}내역 공유드리니 확인 후 편하실 때 처리 부탁드립니다.`,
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
    }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const chargeLabel = getChargeLabel(maintenanceFee);
      return [
        `안녕하세요, ${bPrefix}${unitNo} ${companyName} 대표님.`,
        `${monthLabel}분 ${chargeLabel} ${Number(totalAmount || 0).toLocaleString()}원 정상 입금 확인되었습니다.`,
        `등록된 이메일로 전자세금계산서 발행해 드리겠습니다. 이번 달도 고생 많으셨습니다. 감사합니다.`,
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