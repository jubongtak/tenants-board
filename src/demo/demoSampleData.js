// 체험(데모) 모드 전용 가상 샘플 데이터
// - 실제 임차인·건물 정보가 아닌 순수 가상 명칭/번호만 사용합니다.
// - 체험을 시작한 시점의 "이번 달" 기준으로 날짜를 만들어, 언제 열어도 비슷한 상태 구성이 보이게 합니다.
// - 4층 12개 호실 (청구 행은 이번 달에만 있음 → 지난 달은 '기록 없음', 다음 달 이후는 미생성 그대로)
//   1층 101 입금완료(갱신 1차) · 102 입금대기(선청구 발행) · 103 입금대기(인상적용중) · 104 공실(부동산 기록)
//   2층 201 납부일 경과 · 202 납부일 경과 + 일부 입금 · 203 입금완료(선청구)
//   3층 301 청구예정(선청구 발행 전) · 302 입금완료 · 계산서 발행필요 · 303 입금대기(2년 계약 → 묵시적 갱신 1년 단위)
//   4층 401 공실 · 402 입금완료
// - 납부일 경과는 이번 달 납부일이 오늘보다 앞서야 하므로 납부일을 오늘 기준으로 정함 (매월 1일에는 경과 호실이 없음)
import { calcBillingAmounts, formatDateYmd, formatYearMonth, shiftYearMonth } from '../utils/leaseHelpers';

export const DEMO_USER_ID = 'demo-user';
export const DEMO_SESSION = Object.freeze({
  user: Object.freeze({ id: DEMO_USER_ID, email: 'demo@example.com' }),
});

const BUILDING_ID = 'demo-building-1';

function ymd(year, month, day) {
  const lastDay = new Date(year, month, 0).getDate();
  return formatDateYmd(new Date(year, month - 1, Math.min(day, lastDay)));
}

function buildPayment({ id, leaseId, yearMonth, rent, maintenanceFee, vatMode, extra }) {
  const billed = calcBillingAmounts({ rent, maintenanceFee, vatMode });
  return {
    id,
    lease_id: leaseId,
    user_id: DEMO_USER_ID,
    year_month: yearMonth,
    is_paid: false,
    paid_date: null,
    paid_amount: null,
    supply_amount: billed.supplyAmount,
    vat_amount: billed.vatAmount,
    maintenance_fee: maintenanceFee,
    total_amount: billed.totalAmount,
    tax_invoice_status: 'unissued',
    tax_invoice_issued_date: null,
    tax_invoice_billed_date: null,
    ...extra,
  };
}

export function createDemoTables(baseDate = new Date()) {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth() + 1;
  const thisYm = formatYearMonth(year, month);
  const prev = shiftYearMonth(year, month, -1);
  const contractYear = year - 1;
  const createdAt = new Date(year, month - 1, 1).toISOString();

  const buildings = [
    {
      id: BUILDING_ID,
      user_id: DEMO_USER_ID,
      name: '샘플빌딩',
      address: '가상시 예시구 체험로 101',
      created_at: createdAt,
    },
  ];

  const units = [
    { id: 'demo-unit-101', unit_no: '101호', status: 'leased', memo: '시스템에어컨 리모컨 2개 지급' },
    { id: 'demo-unit-102', unit_no: '102호', status: 'leased', memo: null },
    { id: 'demo-unit-103', unit_no: '103호', status: 'leased', memo: null },
    { id: 'demo-unit-104', unit_no: '104호', status: 'vacant', memo: '공실 · 내부 도배 완료' },
    { id: 'demo-unit-201', unit_no: '201호', status: 'leased', memo: null },
    { id: 'demo-unit-202', unit_no: '202호', status: 'leased', memo: null },
    { id: 'demo-unit-203', unit_no: '203호', status: 'leased', memo: null },
    { id: 'demo-unit-301', unit_no: '301호', status: 'leased', memo: null },
    { id: 'demo-unit-302', unit_no: '302호', status: 'leased', memo: '주차 1대 포함' },
    { id: 'demo-unit-303', unit_no: '303호', status: 'leased', memo: null },
    { id: 'demo-unit-401', unit_no: '401호', status: 'vacant', memo: '공실 · 원상복구 점검 예정' },
    { id: 'demo-unit-402', unit_no: '402호', status: 'leased', memo: null },
  ].map((u) => ({ ...u, user_id: DEMO_USER_ID, building_id: BUILDING_ID, created_at: createdAt }));

  const tenants = [
    {
      id: 'demo-tenant-101',
      company_name: '가나상사',
      tenant_name: '김가나',
      business_reg_no: '000-00-00101',
      tax_email: 'tax-101@example.com',
      contact_note: '매월 5일 자동이체',
    },
    {
      id: 'demo-tenant-102',
      company_name: '다라디자인',
      tenant_name: '이다라',
      business_reg_no: '000-00-00102',
      tax_email: 'tax-102@example.com',
      contact_note: '매월 10일 청구 발행 후 월말 입금',
    },
    {
      id: 'demo-tenant-103',
      company_name: '마바커피',
      tenant_name: '박마바',
      business_reg_no: '000-00-00103',
      tax_email: 'tax-103@example.com',
      contact_note: null,
    },
    { id: 'demo-tenant-201', company_name: '사아물산', tenant_name: '최사아', contact_note: '납부일 경과 시 문자 먼저' },
    { id: 'demo-tenant-202', company_name: '자차스튜디오', tenant_name: '정자차', contact_note: '나눠서 입금하는 편' },
    { id: 'demo-tenant-203', company_name: '카타랩', tenant_name: '한카타', contact_note: '매월 5일 청구 발행' },
    { id: 'demo-tenant-301', company_name: '파하세무회계', tenant_name: '오파하', contact_note: '매월 28일 청구 발행' },
    { id: 'demo-tenant-302', company_name: '거너북스', tenant_name: '윤거너', contact_note: null },
    { id: 'demo-tenant-303', company_name: '더러필라테스', tenant_name: '장더러', contact_note: '2년 계약 만기 후 묵시적 갱신' },
    { id: 'demo-tenant-402', company_name: '머버소프트', tenant_name: '임머버', contact_note: null },
  ].map((t) => ({
    business_reg_no: `000-00-00${t.id.replace('demo-tenant-', '')}`,
    tax_email: `tax-${t.id.replace('demo-tenant-', '')}@example.com`,
    ...t,
    user_id: DEMO_USER_ID,
    ceo_name: null,
    business_type: null,
    business_item: null,
    created_at: createdAt,
  }));

  const leaseBase = {
    user_id: DEMO_USER_ID,
    status: 'active',
    next_rent_agreed: false,
    next_rent_amount: null,
    next_rent_effective_date: null,
    special_terms: null,
    created_at: createdAt,
  };

  // 납부일 경과 호실의 납부일: 오늘보다 앞선 날 (오늘이 23일이면 10일·15일)
  const today = baseDate.getDate();
  const overdueDayA = Math.max(1, Math.min(10, today - 3));
  const overdueDayB = Math.max(1, Math.min(15, today - 1));
  // 303호: 24개월 전에 시작해 9개월 전에 끝난 2년 계약
  const renewalEnd = shiftYearMonth(year, month, -9);
  const renewalStart = shiftYearMonth(year, month, -33);

  function makeLease(no, fields) {
    return {
      ...leaseBase,
      id: `demo-lease-${no}`,
      unit_id: `demo-unit-${no}`,
      tenant_id: `demo-tenant-${no}`,
      move_in_date: fields.contract_date,
      tenant_phone: `010-0000-0${no}`,
      vat_mode: 'separate',
      invoice_timing: 'after_payment',
      invoice_issue_day: null,
      ...fields,
    };
  }

  const leases = [
    {
      ...leaseBase,
      id: 'demo-lease-101',
      unit_id: 'demo-unit-101',
      tenant_id: 'demo-tenant-101',
      contract_date: ymd(contractYear, month, 1),
      end_date: ymd(year, month, 1),
      move_in_date: ymd(contractYear, month, 1),
      payment_day: 5,
      deposit: 20000000,
      tenant_phone: '010-0000-0101',
      monthly_rent: 1500000,
      maintenance_fee: 150000,
      vat_mode: 'separate',
      invoice_timing: 'after_payment',
      invoice_issue_day: null,
    },
    {
      ...leaseBase,
      id: 'demo-lease-102',
      unit_id: 'demo-unit-102',
      tenant_id: 'demo-tenant-102',
      contract_date: ymd(contractYear, month + 2 > 12 ? 12 : month + 2, 1),
      end_date: ymd(year + 1, month + 2 > 12 ? 12 : month + 2, 1),
      move_in_date: null,
      payment_day: 28,
      deposit: 30000000,
      tenant_phone: '010-0000-0102',
      monthly_rent: 2200000,
      maintenance_fee: 0,
      vat_mode: 'inclusive',
      invoice_timing: 'pre_billing',
      invoice_issue_day: 10,
    },
    {
      ...leaseBase,
      id: 'demo-lease-103',
      unit_id: 'demo-unit-103',
      tenant_id: 'demo-tenant-103',
      contract_date: ymd(contractYear, prev.month, 1),
      end_date: ymd(year + 1, prev.month, 1),
      move_in_date: ymd(contractYear, prev.month, 1),
      payment_day: 25,
      deposit: 25000000,
      tenant_phone: '010-0000-0103',
      monthly_rent: 1800000,
      maintenance_fee: 120000,
      vat_mode: 'separate',
      invoice_timing: 'after_payment',
      invoice_issue_day: null,
      next_rent_agreed: true,
      next_rent_amount: 1900000,
      next_rent_effective_date: ymd(prev.year, prev.month, 1),
      special_terms: '갱신 시 월 임대료 190만 원으로 인상 합의',
    },
    makeLease('201', {
      contract_date: ymd(contractYear, month, 10),
      end_date: ymd(year + 1, month, 9),
      start_date: ymd(contractYear, month, 10),
      payment_day: overdueDayA,
      deposit: 15000000,
      monthly_rent: 1200000,
      maintenance_fee: 100000,
    }),
    makeLease('202', {
      contract_date: ymd(contractYear, month, 15),
      end_date: ymd(year + 1, month, 14),
      start_date: ymd(contractYear, month, 15),
      payment_day: overdueDayB,
      deposit: 20000000,
      monthly_rent: 1600000,
      maintenance_fee: 100000,
    }),
    makeLease('203', {
      contract_date: ymd(contractYear, month, 5),
      end_date: ymd(year + 1, month, 4),
      start_date: ymd(contractYear, month, 5),
      payment_day: 10,
      deposit: 30000000,
      monthly_rent: 2500000,
      maintenance_fee: 0,
      vat_mode: 'inclusive',
      invoice_timing: 'pre_billing',
      invoice_issue_day: 5,
    }),
    makeLease('301', {
      contract_date: ymd(contractYear, month, 28),
      end_date: ymd(year + 1, month, 27),
      start_date: ymd(contractYear, month, 28),
      payment_day: 28,
      deposit: 25000000,
      monthly_rent: 2000000,
      maintenance_fee: 150000,
      invoice_timing: 'pre_billing',
      invoice_issue_day: 28,
    }),
    makeLease('302', {
      contract_date: ymd(contractYear, month, 3),
      end_date: ymd(year + 1, month, 2),
      start_date: ymd(contractYear, month, 3),
      payment_day: 3,
      deposit: 10000000,
      monthly_rent: 950000,
      maintenance_fee: 80000,
    }),
    // 2년 계약이 9개월 전에 끝남 → 묵시적 갱신 1차(1년 단위), 만기 약 3개월 남음 (2년 단위였다면 1년 9개월 남음)
    makeLease('303', {
      contract_date: ymd(renewalStart.year, renewalStart.month, 15),
      start_date: ymd(renewalStart.year, renewalStart.month, 15),
      end_date: ymd(renewalEnd.year, renewalEnd.month, 14),
      move_in_date: ymd(renewalStart.year, renewalStart.month, 15),
      payment_day: 27,
      deposit: 20000000,
      monthly_rent: 1400000,
      maintenance_fee: 120000,
    }),
    makeLease('402', {
      contract_date: ymd(contractYear, month, 1),
      end_date: ymd(year + 2, month, 1),
      start_date: ymd(contractYear, month, 1),
      payment_day: 1,
      deposit: 40000000,
      monthly_rent: 3000000,
      maintenance_fee: 200000,
    }),
  ];

  const rent_invoices_payments = [
    buildPayment({
      id: 'demo-pay-101',
      leaseId: 'demo-lease-101',
      yearMonth: thisYm,
      rent: 1500000,
      maintenanceFee: 150000,
      vatMode: 'separate',
      extra: {
        is_paid: true,
        paid_date: ymd(year, month, 5),
        tax_invoice_status: 'issued',
        tax_invoice_issued_date: ymd(year, month, 5),
      },
    }),
    buildPayment({
      id: 'demo-pay-102',
      leaseId: 'demo-lease-102',
      yearMonth: thisYm,
      rent: 2200000,
      maintenanceFee: 0,
      vatMode: 'inclusive',
      extra: {
        tax_invoice_status: 'issued',
        tax_invoice_billed_date: ymd(year, month, 10),
        tax_invoice_issued_date: ymd(year, month, 10),
      },
    }),
    buildPayment({
      id: 'demo-pay-103',
      leaseId: 'demo-lease-103',
      yearMonth: thisYm,
      rent: 1900000,
      maintenanceFee: 120000,
      vatMode: 'separate',
    }),
  ];
  const leaseById = Object.fromEntries(leases.map((l) => [l.id, l]));
  const addPayment = (no, extra = {}) => {
    const lease = leaseById[`demo-lease-${no}`];
    rent_invoices_payments.push(
      buildPayment({
        id: `demo-pay-${no}`,
        leaseId: lease.id,
        yearMonth: thisYm,
        rent: lease.monthly_rent,
        maintenanceFee: lease.maintenance_fee,
        vatMode: lease.vat_mode,
        extra,
      })
    );
  };
  addPayment('201');
  // 일부 입금: 청구액의 절반쯤을 받고 잔액이 남은 상태 (is_paid=false, paid_amount=받은 금액)
  addPayment('202', { paid_amount: 900000, paid_date: ymd(year, month, overdueDayB) });
  addPayment('203', {
    is_paid: true,
    paid_date: ymd(year, month, Math.min(10, today)),
    tax_invoice_status: 'issued',
    tax_invoice_billed_date: ymd(year, month, 5),
    tax_invoice_issued_date: ymd(year, month, 5),
  });
  addPayment('301');
  addPayment('302', { is_paid: true, paid_date: ymd(year, month, 3) });
  addPayment('303');
  addPayment('402', {
    is_paid: true,
    paid_date: ymd(year, month, 1),
    tax_invoice_status: 'issued',
    tax_invoice_issued_date: ymd(year, month, 1),
  });
  // 입금완료 호실의 입금액은 청구 합계와 동일
  rent_invoices_payments
    .filter((p) => p.is_paid)
    .forEach((p) => {
      p.paid_amount = p.total_amount;
    });

  const broker_listings = [
    {
      id: 'demo-listing-104',
      user_id: DEMO_USER_ID,
      unit_id: 'demo-unit-104',
      broker_name: '햇살공인중개사(예시)',
      broker_contact: '02-0000-0104',
      listing_type: 'lease',
      asking_deposit: 20000000,
      asking_rent: 1600000,
      asking_price: null,
      status: 'active',
      memo: '가상 예시 · 카페·사무실 문의 2건, 렌트프리 1개월 요청 받음',
      created_at: createdAt,
      updated_at: createdAt,
    },
  ];

  return {
    buildings,
    building_members: [],
    units,
    tenants,
    leases,
    rent_invoices_payments,
    unit_inspections: [],
    broker_listings,
    profiles: [],
  };
}
