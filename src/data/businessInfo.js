// 랜딩 하단 사업자 정보 (사업자등록증 기준). 값이 빈 항목은 화면에 표시하지 않음.
// 모두 비어 있으면 사업자 정보 줄 자체를 숨김 → 임의 값·자리표시자가 운영에 노출되지 않도록
// 주소·통신판매업 신고번호는 확정 전까지 추정하지 않고 빈칸으로 둔다
export const BUSINESS_INFO = {
  companyName: '주경C&C', // 상호명
  representative: '최주경', // 대표자명 (개인정보 보호책임자 겸임)
  businessRegNo: '243-67-00444', // 사업자등록번호 (000-00-00000)
  address: '', // 사업장 주소
  mailOrderNo: '', // 통신판매업 신고번호
  email: 'imdaecheck@gmail.com', // 문의 이메일 (개인정보 보호책임자 연락처)
};

export const BUSINESS_INFO_FIELDS = [
  { key: 'companyName', label: '상호' },
  { key: 'representative', label: '대표자' },
  { key: 'businessRegNo', label: '사업자등록번호' },
  { key: 'address', label: '주소' },
  { key: 'mailOrderNo', label: '통신판매업 신고번호' },
  { key: 'email', label: '문의', isEmail: true },
];

// 값이 있는 항목만, 정해진 순서로
export function getBusinessInfoRows() {
  return BUSINESS_INFO_FIELDS.map((f) => ({
    ...f,
    value: String(BUSINESS_INFO[f.key] || '').trim(),
  })).filter((f) => f.value);
}
