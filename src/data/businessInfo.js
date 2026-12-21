// 랜딩 하단 사업자 정보 (사업자등록증 기준). 값이 빈 항목은 화면에 표시하지 않음.
// 모두 비어 있으면 사업자 정보 줄 자체를 숨김 → 임의 값·자리표시자가 운영에 노출되지 않도록
export const BUSINESS_INFO = {
  companyName: '', // 상호명
  representative: '', // 대표자명
  businessRegNo: '', // 사업자등록번호 (000-00-00000)
  address: '', // 사업장 주소
  email: '', // 문의 이메일
};

export const BUSINESS_INFO_FIELDS = [
  { key: 'companyName', label: '상호' },
  { key: 'representative', label: '대표자' },
  { key: 'businessRegNo', label: '사업자등록번호' },
  { key: 'address', label: '주소' },
  { key: 'email', label: '문의', isEmail: true },
];
