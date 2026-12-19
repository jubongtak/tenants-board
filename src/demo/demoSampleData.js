// 체험(데모) 모드 전용 가상 샘플 데이터
// - 실제 임차인·건물 정보가 아닌 순수 가상 명칭/번호만 사용합니다.
// - 체험을 시작한 시점의 "이번 달" 기준으로 날짜를 만들어, 언제 열어도 같은 4가지 상태가 보이게 합니다.
//   101호 입금완료 · 102호 입금대기(선청구 발행) · 103호 인상적용중 · 104호 공실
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
  ].map((t) => ({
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
    is_prepaid: false,
    prepaid_until_month: null,
    next_rent_agreed: false,
    next_rent_amount: null,
    next_rent_effective_date: null,
    special_terms: null,
    created_at: createdAt,
  };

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
  // 입금완료 호실의 입금액은 청구 합계와 동일
  rent_invoices_payments[0].paid_amount = rent_invoices_payments[0].total_amount;

  const broker_listings = [
    {
      id: 'demo-listing-104',
      user_id: DEMO_USER_ID,
      unit_id: 'demo-unit-104',
      broker_name: '샘플공인중개사',
      broker_contact: '02-0000-0104',
      listing_type: 'lease',
      asking_deposit: 20000000,
      asking_rent: 1600000,
      asking_price: null,
      status: 'active',
      memo: '가상 중개 매물 예시',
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
