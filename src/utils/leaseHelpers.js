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
  const diffDays = Math.ceil((effectiveEndObj.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));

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

export const SMS_TEMPLATES = [
  {
    key: 'overdue',
    label: '미납 안내',
    build: ({ buildingName, unitNo, companyName, monthLabel, totalAmount, payDay, overdueDays }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const duePart = payDay
        ? `약정 납부일(매월 ${payDay}일)${overdueDays > 0 ? `로부터 ${overdueDays}일이 경과하여` : ' 기준'}`
        : '';
      return `안녕하세요, ${bPrefix}${unitNo} ${companyName} 담당자님.\n${monthLabel}분 임대료·관리비 합계 ${totalAmount.toLocaleString()}원(VAT포함)이 ${duePart} 아직 입금 확인되지 않아 안내드립니다.\n확인 후 입금 부탁드리며, 이미 입금하셨다면 회신 부탁드립니다. 감사합니다.`;
    },
  },
  {
    key: 'upcoming',
    label: '납부일 사전 안내',
    build: ({ buildingName, unitNo, companyName, monthLabel, totalAmount, payDay }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const dayText = payDay ? `매월 ${payDay}일` : '이번 달 납부일';
      return `안녕하세요, ${bPrefix}${unitNo} ${companyName} 담당자님.\n${monthLabel}분 임대료·관리비 청구 내역 안내드립니다.\n• 청구금액: ${totalAmount.toLocaleString()}원 (VAT포함)\n• 약정 납부일: ${dayText}\n입금 확인 후 전자세금계산서를 발행해 드리겠습니다. 감사합니다.`;
    },
  },
  {
    key: 'paid_tax',
    label: '입금확인·계산서 안내',
    build: ({ buildingName, unitNo, companyName, monthLabel, totalAmount }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      return `안녕하세요, ${bPrefix}${unitNo} ${companyName} 담당자님.\n${monthLabel}분 임대료·관리비 ${totalAmount.toLocaleString()}원 입금 확인되었습니다.\n등록된 이메일로 전자세금계산서 발행 진행하겠습니다. 감사합니다.`;
    },
  },
  {
    key: 'notice',
    label: '건물 점검·공지',
    build: ({ buildingName, unitNo, companyName }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      return `안녕하세요, ${bPrefix}${unitNo} ${companyName} 담당자님.\n건물 시설 점검 및 관리 안내드립니다.\n• 일시: \n• 내용: \n협조해 주셔서 감사합니다.`;
    },
  },
];