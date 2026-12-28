// 입주사 공지 문구 틀: 저장은 치환어가 들어간 틀로, 보여 줄 때 지금 건물·월·대상 호실로 채움
// (매달 다시 쓰지 않아도 되도록)

export const UNITS_TOKEN = '{대상호실}';

export const NOTICE_PLACEHOLDERS = [
  { token: '{건물}', label: '건물', desc: '선택한 건물 이름' },
  { token: '{월}', label: '월', desc: '보고 있는 달 (예: 2026년 12월)' },
  { token: UNITS_TOKEN, label: '대상 호실', desc: '임대 중인 호실(상호) 목록' },
  { token: '{대상수}', label: '대상 수', desc: '대상 입주사 수' },
];

export const DEFAULT_NOTICE_TEMPLATE = [
  '[{건물}] {월} 입주사 안내 공지',
  '• 일시: ',
  '• 내용: ',
  '',
  '대상 호실: {대상호실}',
].join('\n');

// 저장된 틀이 없으면 기본 문구
export function getNoticeTemplate(saved) {
  return saved && saved.trim() ? saved : DEFAULT_NOTICE_TEMPLATE;
}

// 대상 호실 목록을 뺄 때(공지 창 기본값): 목록만 있는 줄은 줄째 빼고, 다른 문구와 섞인 줄은 목록만 뺌
function removeUnitsList(template) {
  return template
    .split('\n')
    .flatMap((line) => {
      if (!line.includes(UNITS_TOKEN)) return [line];
      const rest = line.replaceAll(UNITS_TOKEN, '').trim();
      return !rest || findEmptyNoticeFields(rest).length > 0 ? [] : [rest];
    })
    .join('\n')
    .trimEnd();
}

export function renderNoticeTemplate(template, { buildingName = '', monthLabel = '', unitsText = '', count = 0, omitUnits = false } = {}) {
  const values = {
    '{건물}': buildingName,
    '{월}': monthLabel,
    '{대상호실}': unitsText,
    '{대상수}': String(count),
  };
  const source = omitUnits ? removeUnitsList(String(template ?? '')) : String(template ?? '');
  let text = source.replace(/\{(건물|월|대상호실|대상수)\}/g, (m) => values[m] ?? m);
  // 건물 이름이 없을 때(전체 건물 보기 등) 남는 빈 괄호 '[] ' 정리
  if (!buildingName) text = text.replace(/\[\s*\]\s?/g, '');
  return text;
}

// 채운 문구에서 '• 일시: ' 처럼 이름표 뒤가 비어 있는 줄의 이름표 목록 (복사 전 주의 안내용)
export function findEmptyNoticeFields(text) {
  const labels = [];
  String(text ?? '')
    .split('\n')
    .forEach((line) => {
      const m = line.match(/^\s*(?:[•·\-*]\s*)?([^:：\n]{1,12}?)\s*[:：]\s*$/);
      if (m && m[1].trim()) labels.push(m[1].trim());
    });
  return labels;
}

// 채운 문구에 남은 '{계좌}' 같은 지원하지 않는 낱말 목록 (자동으로 채워지지 않으므로 복사 전 안내)
export function findUnfilledNoticeTokens(text) {
  const found = String(text ?? '').match(/\{[^{}\n]{1,12}\}/g) || [];
  return [...new Set(found)];
}
