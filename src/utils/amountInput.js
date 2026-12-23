// 금액 입력칸 공통 유틸 (상세 모달·수납 처리 모달·호실·계약 추가 모달)
// 표시는 천 단위 쉼표 문자열, 상태·저장값은 number('' 허용)로 유지한다.

// 숫자 → 천 단위 쉼표 문자열 (빈 값은 빈 칸)
export function formatAmountInput(value) {
  if (value === '' || value === null || value === undefined) return '';
  const num = Number(String(value).replace(/,/g, ''));
  if (Number.isNaN(num)) return '';
  return num.toLocaleString('ko-KR');
}

// 쉼표·문자 제거 후 숫자만 남김 (빈 값은 '')
export function toAmountDigits(rawValue) {
  return String(rawValue || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
}

// 입력값 → number (빈 값은 '')
export function parseAmountInput(rawValue) {
  const digits = toAmountDigits(rawValue);
  return digits === '' ? '' : Number(digits);
}

export const AMOUNT_INPUT_PROPS = { type: 'text', inputMode: 'numeric', autoComplete: 'off' };
