// 상태 기반 안전 가드 모음 (문자 템플릿·미래 달 입금 등). DB 값과 상태 판정 함수 정의는 바꾸지 않는다.
import { getPartialPaymentInfo } from './leaseHelpers';

export const FUTURE_PAYMENT_BLOCK_MESSAGE =
  "미래 달 청구는 미리 입금 처리할 수 없습니다. 해당 달이 되면 [입금 완료로 기록]으로 기록해 주세요.";

// 입주 전·기록 없음 달: 입금확인·계산서 창을 열면 청구 행이 새로 생겨 '납부일 경과'로 잡히므로 차단
export function getRecordlessMonthBlockMessage(statusKey, { monthLabel = '', startYearMonth = '' } = {}) {
  if (statusKey === 'before_start') {
    const [sy, sm] = String(startYearMonth || '').split('-').map(Number);
    const startText = sy && sm ? ` (입주·계약 시작 ${sy}년 ${sm}월)` : '';
    return `${monthLabel ? `${monthLabel}은(는) ` : ''}입주 전 달입니다${startText}. 입주한 달부터 입금·계산서를 기록할 수 있습니다.`;
  }
  if (statusKey === 'no_record') {
    return `${monthLabel ? `${monthLabel}은(는) ` : ''}청구 기록이 없는 지난 달이라 입금·계산서를 기록할 수 없습니다. (기록 없는 달에 청구가 저절로 생기지 않도록 막아 두었습니다) 이 달 청구가 필요하면 [일괄 생성]에서 소급 사유를 적고 먼저 만들어 주세요.`;
  }
  return '';
}

// 입주 전·기록 없음 달: 보낼 청구 내용이 없으므로 개별 안내 문자 복사·발송 차단
export function getRecordlessSmsBlockMessage(statusKey, { monthLabel = '', startYearMonth = '' } = {}) {
  const head = monthLabel ? `${monthLabel}은(는) ` : '';
  if (statusKey === 'before_start') {
    const [sy, sm] = String(startYearMonth || '').split('-').map(Number);
    const startText = sy && sm ? ` (입주·계약 시작 ${sy}년 ${sm}월)` : '';
    return `${head}입주 전 달입니다${startText}. 보낼 청구 내용이 없어 안내 문자를 복사·발송할 수 없습니다.`;
  }
  if (statusKey === 'no_record') {
    return `${head}청구 기록이 없는 지난 달이라 안내 문자를 복사·발송할 수 없습니다.`;
  }
  return '';
}

// 완료형 안내 문자 가드: 사실과 다른 '완료' 문자가 나가지 않도록 호실 상태로 템플릿 사용 가능 여부를 판정
// - paid_tax('정상 입금 확인되었습니다'): 입금완료 호실에서만
// - pre_billing("'청구' 발행해 드렸습니다"): 세금계산서 발행완료 호실에서만
const SMS_TEMPLATE_BLOCK_RULES = {
  paid_tax: ({ isPaid, isPartial }) =>
    isPaid
      ? ''
      : `${isPartial ? '완납' : '입금'} 전 호실입니다. '정상 입금 확인되었습니다' 문구는 입금완료 처리 후에 보낼 수 있습니다.`,
  pre_billing: ({ isTaxIssued }) =>
    isTaxIssued
      ? ''
      : "세금계산서가 아직 발행완료 상태가 아닙니다. '청구 발행해 드렸습니다' 문구는 발행완료로 기록한 뒤에 보낼 수 있습니다.",
};

// 사용할 수 없으면 사유 문자열, 사용할 수 있으면 ''
export function getSmsTemplateBlockReason(templateKey, { isPaid = false, isPartial = false, isTaxIssued = false } = {}) {
  const rule = SMS_TEMPLATE_BLOCK_RULES[templateKey];
  return rule ? rule({ isPaid, isPartial, isTaxIssued }) : '';
}

// '달마다 변동' 관리비가 아직 0원인 호실의 문자: 금액이 들어가는 템플릿은 예정 금액임을 확인한 뒤에만 복사·발송
export function needsPendingFeeSmsAck(templateKey, pendingFeeNames) {
  return Boolean(pendingFeeNames?.length) && templateKey !== 'notice';
}

// '입금 확인 후 발행' 호실의 세금계산서 발행완료 기록 가드 (선청구 호실·이미 발행한 달은 해당 없음)
// - 미래 달, 입금액 0원: 잠금(blockReason)
// - 일부 입금: 잠그지 않고 partial(입금·청구·잔액)을 돌려줘 경고 후 기록 (계산서 선발행 후 잔금 수령 예외)
export function getAfterPaymentIssueGate({ isPreBilling, alreadyIssued, isFutureMonth, payment, monthLabel = '' }) {
  if (isPreBilling || alreadyIssued) return { blockReason: '', partial: null };
  if (isFutureMonth) {
    return {
      blockReason: `아직 도래하지 않은 ${monthLabel} 청구입니다. '입금 확인 후 발행' 호실은 해당 달 입금을 확인한 뒤에 발행완료로 기록할 수 있습니다.`,
      partial: null,
    };
  }
  if (payment?.is_paid) return { blockReason: '', partial: null };
  const partial = getPartialPaymentInfo(payment);
  if (partial) return { blockReason: '', partial };
  return {
    blockReason: "'입금 확인 후 발행' 호실인데 아직 입금 전입니다. 입금완료로 처리한 뒤에 발행완료로 기록할 수 있습니다.",
    partial: null,
  };
}

// 세금계산서 '발행 전으로 되돌리기' 저장 값 (앱 기록만 되돌림, 홈택스 발행 취소 아님)
// 선청구 청구일은 발행 기록 때 발행일로 함께 채워진 경우(발행일과 같음)에만 비움
export function buildTaxRevertFields(payment, isPreBilling) {
  const billed = payment?.tax_invoice_billed_date || null;
  const filledByIssue = isPreBilling && billed && billed === payment?.tax_invoice_issued_date;
  return {
    tax_invoice_status: 'unissued',
    tax_invoice_issued_date: null,
    tax_invoice_billed_date: filledByIssue ? null : billed,
  };
}

// 계산서 창 '계산서 발행 완료일' 입력 초기값: 기록된 발행일 → (선청구) 청구일 → 오늘
// 발행일을 수정한 뒤 다시 열 때 예전 청구일이 보이지 않도록 발행일을 먼저 씀
// 미래 달 선청구는 오늘 대신 예정 발행일(futureIssueDate)
export function getInitialIssuedDateInput(payment, todayStr, futureIssueDate = '') {
  return payment?.tax_invoice_issued_date || payment?.tax_invoice_billed_date || futureIssueDate || todayStr;
}

// 미래 달 선청구(미발행)의 발행일이 예정 발행일과 다르면(오늘로 바꾼 경우 등) 복사·기록 전에 확인 체크 필요
// 빈 칸은 저장할 때 오늘로 기록되므로 오늘과 같게 봄
export function needsIssuedDateAck({ isFutureMonth, alreadyIssued, scheduledIssueDate, issuedDate, todayStr }) {
  if (!isFutureMonth || alreadyIssued || !scheduledIssueDate) return false;
  return (issuedDate || todayStr) !== scheduledIssueDate;
}
