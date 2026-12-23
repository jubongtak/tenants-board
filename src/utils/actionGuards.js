// 상태 기반 안전 가드 모음 (문자 템플릿·미래 달 입금 등). DB 값과 상태 판정 함수 정의는 바꾸지 않는다.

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
    return `${monthLabel ? `${monthLabel}은(는) ` : ''}청구 기록이 없는 지난 달이라 입금·계산서를 기록할 수 없습니다. (기록 없는 달에 청구가 새로 생기지 않도록 막아 두었습니다)`;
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
  paid_tax: ({ isPaid }) =>
    isPaid
      ? ''
      : "입금 전 호실입니다. '정상 입금 확인되었습니다' 문구는 입금완료 처리 후에 보낼 수 있습니다.",
  pre_billing: ({ isTaxIssued }) =>
    isTaxIssued
      ? ''
      : "세금계산서가 아직 발행완료 상태가 아닙니다. '청구 발행해 드렸습니다' 문구는 발행완료로 기록한 뒤에 보낼 수 있습니다.",
};

// 사용할 수 없으면 사유 문자열, 사용할 수 있으면 ''
export function getSmsTemplateBlockReason(templateKey, { isPaid = false, isTaxIssued = false } = {}) {
  const rule = SMS_TEMPLATE_BLOCK_RULES[templateKey];
  return rule ? rule({ isPaid, isTaxIssued }) : '';
}
