// 업데이트 소식 (☰ 메뉴 → 업데이트 소식)
// - 새 소식은 배열 맨 위에 추가. id 는 한 번 정하면 바꾸지 않음 (읽음 표시 기준)
// - date: YYYY-MM-DD (화면에는 'YYYY년 M월 D일'로 표시)
// - tag: '새 기능' | '개선' | '안내'
export const CHANGELOG = [
  {
    id: '2026-12-20-getting-started',
    date: '2026-12-20',
    tag: '개선',
    title: '처음 쓰는 분을 위한 안내 보강',
    items: [
      "'중개 매물' 탭 이름을 '부동산 기록'으로 바꾸고 입력 예시를 넣었습니다.",
      '건물·호실이 없는 계정에 3단계 시작 카드(건물 → 호실·계약 → 입금 계좌)를 보여 줍니다.',
      '☰ 메뉴에 자주 묻는 질문을 모은 이용 가이드를 추가했습니다.',
    ],
  },
  {
    id: '2026-12-20-notice-template',
    date: '2026-12-20',
    tag: '새 기능',
    title: '입주사 공지 문구 작성·저장',
    items: [
      '공지 문구를 직접 고쳐 계정에 저장하면 다른 기기에서도 같은 문구를 씁니다.',
      '{건물}·{월}·{대상호실} 낱말은 열 때마다 지금 건물·달로 자동으로 채워집니다.',
      '미리보기 글자를 드래그해 원하는 부분만 선택하거나, 작은 복사 버튼으로 한 번에 복사할 수 있습니다.',
    ],
  },
  {
    id: '2026-12-20-today-scroll',
    date: '2026-12-20',
    tag: '개선',
    title: "'오늘 할 일'에서 호실로 바로 이동",
    items: [
      '대상 목록에서 줄을 누르면 해당 달로 옮긴 뒤 그 호실 위치까지 자동으로 내려가고 잠깐 강조합니다.',
      '안내 문자 창도 Esc로 닫을 수 있습니다.',
    ],
  },
  {
    id: '2026-12-20-batch5',
    date: '2026-12-20',
    tag: '개선',
    title: '반복 설정 계정 저장 외 편의 개선',
    items: [
      '입금 계좌·기본 문자 템플릿·알림 기준일을 계정에 저장해 기기마다 다시 입력하지 않아도 됩니다.',
      '휴대폰 첫 화면을 줄여 호실 목록이 더 빨리 보입니다.',
      '리스트 보기에서도 문자·계산서 버튼을 바로 쓸 수 있습니다.',
      '상단 달력으로 달을 옮기면 필터가 전체로 돌아갑니다.',
    ],
  },
];

export const CHANGELOG_TAG_STYLES = {
  '새 기능': 'bg-blue-50 text-blue-700 border-blue-200',
  개선: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  안내: 'bg-slate-100 text-slate-700 border-slate-200',
};

// 최신순 (날짜 내림차순, 같은 날은 파일 순서 유지)
export function getSortedChangelog(list = CHANGELOG) {
  return list
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => (a.entry.date === b.entry.date ? a.index - b.index : a.entry.date < b.entry.date ? 1 : -1))
    .map(({ entry }) => entry);
}

export const LATEST_CHANGELOG_ID = getSortedChangelog()[0]?.id || '';
