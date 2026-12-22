// 호실 '창 불빛' 색: 랜딩 예시 건물과 같은 값. 라이트·다크 모두 같은 색(인라인 스타일·theme-keep 영역에서 사용)
// 판정은 statusLabels(getMonthPaymentStatus)의 key 를 그대로 쓰고, 여기서는 색과 라벨만 정한다.
export const STATUS_LIGHT = {
  paid: { label: '입금완료', fill: '#34D399', glow: 'rgba(52,211,153,0.55)', text: '#0E1A33' },
  awaiting: { label: '입금대기', fill: '#FBBF24', glow: 'rgba(251,191,36,0.55)', text: '#0E1A33' },
  scheduled: { label: '청구예정', fill: '#7DD3FC', glow: 'rgba(125,211,252,0.45)', text: '#0E1A33' },
  overdue: { label: '납부일 경과', fill: '#FB7185', glow: 'rgba(251,113,133,0.7)', text: '#0E1A33' },
  no_record: { label: '기록 없음', fill: '#3A4A70', glow: null, text: '#C9D4EC' },
  before_start: { label: '입주 전', fill: '#2A3A60', glow: null, text: '#A9B7D6' },
  vacant: { label: '공실', fill: null, glow: null, text: '#7F8FB3' },
};

// 상태 key → 불빛 정보 (계약이 없으면 공실)
export function getStatusLight(statusKey) {
  return STATUS_LIGHT[statusKey] || STATUS_LIGHT.vacant;
}

// 호실 카드·리스트 왼쪽 세로 띠 스타일
export function getStatusLampStyle(statusKey) {
  const light = getStatusLight(statusKey);
  if (!light.fill) {
    return { background: 'repeating-linear-gradient(180deg,#CBD5E1 0 6px,transparent 6px 10px)' };
  }
  return { background: light.fill };
}

// 호실 번호로 층 구하기: '101호'→'1층', '1203'→'12층', 'B101'→'지하 1층', 그 밖은 '기타'
export function getFloorKey(unitNo) {
  const raw = String(unitNo || '').trim();
  const basement = raw.match(/^(?:B|지하\s*)(\d+)/i);
  if (basement) {
    const d = basement[1];
    const n = d.length >= 3 ? Number(d.slice(0, -2)) : Number(d);
    return { key: `B${n}`, label: `지하 ${n}층`, order: -n };
  }
  const m = raw.match(/^(\d+)/);
  if (m && m[1].length >= 3) {
    const n = Number(m[1].slice(0, -2));
    return { key: String(n), label: `${n}층`, order: n };
  }
  return { key: 'etc', label: '기타', order: -1000 };
}
