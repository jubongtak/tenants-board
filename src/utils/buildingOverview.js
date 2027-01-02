import { getMonthPaymentStatus } from './statusLabels.js';
import { STATUS_LIGHT } from './statusLight.js';

// 손볼 일이 있는 상태를 먼저 표시. '기록 없음'이 섞인 달을 '모두 입금완료'로 보여 주지 않음
const ATTENTION_KEYS = ['overdue', 'awaiting', 'scheduled', 'no_record'];

// 건물 하나의 선택 월 수납 요약. 호실 판정과 제외 기준(기록 없음·입주 전·공실)은 수납 현황 집계(summary)와 같음
export function getBuildingOverview(units, yearMonth, year, month, todayStr) {
  const counts = {};
  units.forEach((u) => {
    const key =
      u.status === 'leased' && u.activeLease
        ? getMonthPaymentStatus(u.activeLease, u.currentPayment, yearMonth, year, month, todayStr).key
        : 'vacant';
    counts[key] = (counts[key] || 0) + 1;
  });
  const n = (key) => counts[key] || 0;
  const paidCount = n('paid');
  const billedCount = paidCount + n('overdue') + n('awaiting') + n('scheduled');

  if (units.length === 0) return { billedCount, paidCount, statusKey: 'vacant', statusText: '호실 없음' };
  const attention = ATTENTION_KEYS.find((key) => n(key) > 0);
  if (attention) {
    return { billedCount, paidCount, statusKey: attention, statusText: `${STATUS_LIGHT[attention].label} ${n(attention)}곳`, attentionCount: n(attention) };
  }
  if (paidCount > 0) return { billedCount, paidCount, statusKey: 'paid', statusText: '모두 입금완료' };
  const statusKey = n('before_start') > 0 ? 'before_start' : 'vacant';
  return { billedCount, paidCount, statusKey, statusText: STATUS_LIGHT[statusKey].label };
}

// 이름 아래 보조 글: 보통은 호실 수, 이름이 같은 건물이 있으면 주소(없으면 호실 번호)로 구분
// 그래도 같으면 등록한 순서(buildings는 등록순)를 붙임
export function getBuildingHint(building, buildings, unitsData) {
  const hintOf = (b) => getBaseHint(b, unitsData.filter((u) => u.building_id === b.id));
  const sameName = buildings.filter((b) => b.name === building.name);
  if (sameName.length < 2) return `${unitsData.filter((u) => u.building_id === building.id).length}호실`;
  const hint = hintOf(building);
  const twins = sameName.filter((b) => hintOf(b) === hint);
  return twins.length < 2 ? hint : `${hint} · ${twins.indexOf(building) + 1}번째 등록`;
}

function getBaseHint(building, units) {
  const unitCount = `${units.length}호실`;
  if (building.address) return building.address;
  if (units.length === 0) return unitCount;
  return units.length === 1 ? units[0].unit_no : `${units[0].unit_no} 외 ${units.length - 1}곳`;
}
