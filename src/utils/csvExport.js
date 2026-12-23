// 수납 내역 CSV 내보내기 (엑셀 한글 호환: UTF-8 BOM + CRLF)
// - 내부 DB ID·연락처·이메일·사업자번호 등 민감·비공개 값은 넣지 않음
// - 수식 인젝션 방지: =, +, -, @, 탭, CR 로 시작하는 문자 셀은 앞에 ' 를 붙여 글자로 취급
import {
  compareUnitNo,
  getUnitBillingSummary,
  getPartialPaymentInfo,
  formatPartialBalanceText,
} from './leaseHelpers';
import { getMonthPaymentStatus, getMonthTaxStatus, isRecordlessStatusKey } from './statusLabels';

export const PAYMENT_CSV_HEADERS = [
  '청구월',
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

// 'YYYY-MM' 두 값 사이의 달 목록 (양 끝 포함, 순서가 뒤바뀌면 빈 배열)
export function listYearMonths(startYm, endYm) {
  const parse = (ym) => {
    const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
    return m ? { y: Number(m[1]), m: Number(m[2]) } : null;
  };
  const s = parse(startYm);
  const e = parse(endYm);
  if (!s || !e) return [];
  const out = [];
  let y = s.y;
  let mo = s.m;
  while (y < e.y || (y === e.y && mo <= e.m)) {
    out.push(`${y}-${String(mo).padStart(2, '0')}`);
    mo += 1;
    if (mo > 12) {
      mo = 1;
      y += 1;
    }
    if (out.length > 120) break; // 안전장치
  }
  return out;
}

export const CSV_MAX_MONTHS = 24;

// 'YYYY-MM' → 'YYYY년 M월'
export function formatYearMonthLabel(ym) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
  return m ? `${m[1]}년 ${Number(m[2])}월` : String(ym || '');
}

// units: 화면에 불러온 호실(buildingScopedUnits 와 같은 모양)
// yearMonths: 내보낼 달 목록('YYYY-MM'). 청구 기록은 이미 불러온 계약의 rent_invoices_payments 에서 찾음 (추가 조회 없음)
export function buildPaymentCsvRows({ units, yearMonths, todayStr }) {
  const sorted = [...units].sort((a, b) => {
    const byBuilding = String(a.buildings?.name || '').localeCompare(String(b.buildings?.name || ''), 'ko');
    return byBuilding || compareUnitNo(a.unit_no, b.unit_no);
  });

  const rows = [];
  for (const yearMonth of yearMonths) {
    const year = Number(yearMonth.slice(0, 4));
    const month = Number(yearMonth.slice(5, 7));
    for (const item of sorted) {
      const buildingName = item.buildings?.name || '';
      const lease = item.status === 'leased' ? item.activeLease : null;
      if (!lease) {
        rows.push([yearMonth, buildingName, item.unit_no || '', '공실', '', '', '', '', '', '', '공실', '', '', '', '']);
        continue;
      }
      const payment =
        (lease.rent_invoices_payments || []).find((p) => p.year_month === yearMonth) ||
        (item.currentPayment?.year_month === yearMonth ? item.currentPayment : null);
      const status = getMonthPaymentStatus(lease, payment, yearMonth, year, month, todayStr);
      const tax = getMonthTaxStatus(lease, payment, status?.key, status?.preBilling);
      const billing = getUnitBillingSummary(lease, payment, yearMonth);
      const recordless = isRecordlessStatusKey(status?.key);
      const isPaid = status?.key === 'paid';
      // 일부 입금: 상태 칸에 잔액을 덧붙이고 입금액·입금일 칸에 받은 금액 합계·마지막 입금일 기록 (열 구성은 그대로)
      const partial = recordless ? null : getPartialPaymentInfo(payment);
      const paidAmount = isPaid
        ? payment?.paid_amount != null
          ? payment.paid_amount
          : billing.totalAmount
        : partial
          ? partial.paidAmount
          : '';
      rows.push([
        yearMonth,
        buildingName,
        item.unit_no || '',
        item.tenant?.company_name || '',
        lease.start_date || lease.contract_date || '',
        lease.end_date || '',
        numOrBlank(lease.deposit),
        numOrBlank(billing.displayedRent),
        numOrBlank(billing.displayedMaint),
        recordless ? '' : numOrBlank(billing.totalAmount),
        partial ? `${status?.label || ''} · ${formatPartialBalanceText(partial)}` : status?.label || '',
        numOrBlank(paidAmount),
        isPaid || partial ? payment?.paid_date || '' : '',
        tax?.label || '',
        tax?.key === 'issued' ? payment?.tax_invoice_issued_date || '' : '',
      ]);
    }
  }

  return [PAYMENT_CSV_HEADERS, ...rows];
}

export function buildPaymentCsvFilename({ scopeName, startYm, endYm, isSample = false }) {
  const safeScope = String(scopeName || '전체').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || '전체';
  const period = !endYm || startYm === endYm ? startYm : `${startYm}_${endYm}`;
  return `${isSample ? '샘플_' : ''}임대체크_수납내역_${safeScope}_${period}.csv`;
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
