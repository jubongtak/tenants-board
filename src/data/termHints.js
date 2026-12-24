// 어려운 용어 설명 한 줄 (사용자 승인 문구, 2026-12-24)
export const TERM_HINTS = {
  vat_separate: '입력한 금액에 부가세 10%를 더해 청구해요',
  vat_inclusive: '입력한 금액에 부가세가 이미 들어 있어요',
  after_payment: '입금을 확인한 뒤에 계산서를 발행해요',
  pre_billing: '입금 전, 정한 날에 계산서를 먼저 발행해요',
  renewal: '만기 때 별말 없으면 1년씩 이어진다고 봐요',
  rent_increase: '합의한 새 월세를 정한 달부터 청구해요',
  special_terms: '계약서에 따로 적은 약속을 적어 두세요',
  supply_amount: '부가세를 뺀 금액이에요. 계산서에 적어요',
};

// 대시보드 필터 키 → 고른 필터 아래에 보이는 설명
export const FILTER_HINTS = {
  unpaid: '청구한 월세의 입금을 기다리는 중이에요',
  overdue: '납부일이 지났는데 월세를 다 받지 못했어요',
  scheduled: '아직 청구 전이거나 청구 기록이 없는 달이에요',
  tax_needed: '홈택스에서 계산서를 발행할 차례인 호실이에요',
};
