// 수납 내역 CSV 내보내기 (엑셀 한글 호환: UTF-8 BOM + CRLF)
// - 내부 DB ID·연락처·이메일·사업자번호 등 민감·비공개 값은 넣지 않음
// - 수식 인젝션 방지: =, +, -, @, 탭, CR 로 시작하는 문자 셀은 앞에 ' 를 붙여 글자로 취급
import { compareUnitNo, getUnitBillingSummary } from './leaseHelpers';
import { getMonthPaymentStatus, getMonthTaxStatus, isRecordlessStatusKey } from './statusLabels';

export const PAYMENT_CSV_HEADERS = [
  '건물',
  '호실',
  '임차인',
  '계약 시작일',
  '계약 만기일',
  '보증금',
  '월세',
  '관리비',
  '청구 합계(VAT 포함)',
  '수납 상태',
  '실제 입금액',
  '입금일',
  '세금계산서 상태',
  '계산서 발행일',
];

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value) {
  if (value == null) return '';
  // 숫자는 그대로 (엑셀에서 합계 계산 가능). 음수 금액은 없지만 숫자형이면 수식으로 해석되지 않음
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  let text = String(value);
  if (FORMULA_PREFIX.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(rows) {
  return `\uFEFF${rows.map((row) => row.map(sanitizeCsvCell).join(',')).join('\r\n')}\r\n`;
}

function numOrBlank(value) {
  if (value == null || value === '') return '';
  const n = Number(value);
  return Number.isFinite(n) ? n : '';
}

// units: 화면에 불러온 호실(buildingScopedUnits 와 같은 모양)
export function buildPaymentCsvRows({ units, yearMonth, year, month, todayStr }) {
  const sorted = [...units].sort((a, b) => {
    const byBuilding = String(a.buildings?.name || '').localeCompare(String(b.buildings?.name || ''), 'ko');
    return byBuilding || compareUnitNo(a.unit_no, b.unit_no);
  });

  const rows = sorted.map((item) => {
    const buildingName = item.buildings?.name || '';
    const lease = item.status === 'leased' ? item.activeLease : null;
    if (!lease) {
      return [buildingName, item.unit_no || '', '공실', '', '', '', '', '', '', '공실', '', '', '', ''];
    }
    const payment = item.currentPayment || null;
    const status = getMonthPaymentStatus(lease, payment, yearMonth, year, month, todayStr);
    const tax = getMonthTaxStatus(lease, payment, status?.key, status?.preBilling);
    const billing = getUnitBillingSummary(lease, payment, yearMonth);
    const recordless = isRecordlessStatusKey(status?.key);
    const isPaid = status?.key === 'paid';
    const paidAmount = isPaid ? (payment?.paid_amount != null ? payment.paid_amount : billing.totalAmount) : '';
    return [
      buildingName,
      item.unit_no || '',
      item.tenant?.company_name || '',
      lease.start_date || lease.contract_date || '',
      lease.end_date || '',
      numOrBlank(lease.deposit),
      numOrBlank(billing.displayedRent),
      numOrBlank(billing.displayedMaint),
      recordless ? '' : numOrBlank(billing.totalAmount),
      status?.label || '',
      numOrBlank(paidAmount),
      isPaid ? payment?.paid_date || '' : '',
      tax?.label || '',
      tax?.key === 'issued' ? payment?.tax_invoice_issued_date || '' : '',
    ];
  });

  return [PAYMENT_CSV_HEADERS, ...rows];
}

export function buildPaymentCsvFilename({ scopeName, yearMonth, isSample = false }) {
  const safeScope = String(scopeName || '전체').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || '전체';
  return `${isSample ? '샘플_' : ''}임대체크_수납내역_${safeScope}_${yearMonth}.csv`;
}

export function downloadCsvFile(filename, csvText) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
