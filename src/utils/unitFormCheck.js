// 호실·계약 추가 창: 단계별 필수 칸 검사 (화면 순서대로 반환 → 첫 칸으로 이동)
export const UNIT_FIELD_ERRORS = {
  building_id: '건물을 선택해 주세요.',
  unit_no: '호실 번호를 입력해 주세요. (예: 901호)',
  company_name: '임차인 상호명을 입력해 주세요.',
  tenant_name: '대표자/담당자 성명을 입력해 주세요.',
  monthly_rent: '월 임대료를 입력해 주세요.',
};

const isBlank = (value) => !String(value ?? '').trim();

export function getMissingUnitFields(form, step) {
  if (step === 1) return ['building_id', 'unit_no'].filter((key) => isBlank(form[key]));
  if (step === 2) return ['company_name', 'tenant_name'].filter((key) => isBlank(form[key]));
  if (step === 3) {
    return isBlank(form.monthly_rent) || Number(form.monthly_rent) < 0 ? ['monthly_rent'] : [];
  }
  return [];
}

export const NO_PAYMENT_DAY_NOTICE =
  "납부일을 정하지 않으면 월세가 늦어도 '납부일 경과'로 잡히지 않아요.";
