import React, { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { getBuildingHint, getBuildingOverview } from '../utils/buildingOverview';
import { getStatusLight } from '../utils/statusLight';

const COLLAPSED_COUNT = 6;

const STATUS_TEXT_TONE = {
  paid: 'text-emerald-700',
  awaiting: 'text-amber-700',
  scheduled: 'text-sky-700',
  overdue: 'text-rose-700',
};

// 누른 버튼이 사라지므로 바뀐 화면의 짝 버튼으로 포커스를 옮김
function focusAfterSwitch(selector) {
  requestAnimationFrame(() => document.querySelector(selector)?.focus());
}

// 건물이 2채 이상일 때: '전체'에서는 건물별 선택 월 수납 요약, 건물 하나를 볼 때는 전체로 돌아가는 버튼
export default function BuildingOverview({
  isDataReady,
  buildings,
  unitsData,
  selectedBuildingId,
  setSelectedBuildingId,
  currentYearMonth,
  selectedYear,
  selectedMonth,
  todayStr,
  shortMonthLabel,
}) {
  const [showAll, setShowAll] = useState(false);
  if (!isDataReady || buildings.length < 2) return null;

  if (selectedBuildingId !== 'all') {
    return (
      <button
        type="button"
        data-testid="back-to-all-buildings"
        onClick={() => {
          // 접힌 줄의 건물이면 펼쳐서, 보던 건물 줄로 포커스가 돌아가게 함
          if (buildings.findIndex((b) => b.id === selectedBuildingId) >= COLLAPSED_COUNT) setShowAll(true);
          setSelectedBuildingId('all');
          focusAfterSwitch(`[data-building-row="${CSS.escape(String(selectedBuildingId))}"]`);
        }}
        className="w-full min-h-12 inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-base font-bold text-slate-700 transition cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        전체 건물로 돌아가기
      </button>
    );
  }

  const hiddenCount = buildings.length - COLLAPSED_COUNT;
  const overviewOf = (b) =>
    getBuildingOverview(
      unitsData.filter((u) => u.building_id === b.id),
      currentYearMonth,
      selectedYear,
      selectedMonth,
      todayStr
    );
  const hiddenOverdueCount = showAll
    ? 0
    : buildings
        .slice(COLLAPSED_COUNT)
        .map(overviewOf)
        .reduce((sum, o) => sum + (o.statusKey === 'overdue' ? o.attentionCount : 0), 0);
  const shown = showAll ? buildings : buildings.slice(0, COLLAPSED_COUNT);

  return (
    <section
      data-testid="building-overview"
      aria-label={`건물별 ${shortMonthLabel} 수납`}
      className="bg-white rounded-3xl border border-slate-200 px-3 py-3 sm:px-4 sm:py-3.5 shadow-2xs"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 px-0.5 mb-2 break-keep">
        <h2 className="text-base font-extrabold tracking-tight text-slate-900">건물별 {shortMonthLabel} 수납</h2>
        <span className="text-[13px] text-slate-500">누르면 그 건물만 보여요</span>
      </div>
      <ul className="grid lg:grid-cols-2 gap-1.5 lg:gap-2">
        {shown.map((b) => {
          const { billedCount, paidCount, statusKey, statusText } = overviewOf(b);
          return (
            <li key={b.id}>
              <button
                type="button"
                data-building-row={b.id}
                onClick={() => {
                  setSelectedBuildingId(b.id);
                  focusAfterSwitch('[data-testid="back-to-all-buildings"]');
                }}
                className="w-full min-h-[60px] flex items-center gap-2 text-left rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 pl-3 pr-2 py-1.5 transition cursor-pointer"
              >
                <span className="flex-1 min-w-0 break-keep wrap-anywhere">
                  <span className="block text-base font-extrabold text-slate-900 leading-snug">{b.name}</span>
                  <span className="block text-sm text-slate-500">{getBuildingHint(b, buildings, unitsData)}</span>
                </span>
                <span className="shrink-0 text-right whitespace-nowrap tabular-nums">
                  {billedCount > 0 && (
                    <span className="block text-base font-extrabold text-slate-900">
                      {billedCount}곳 중 {paidCount}곳 입금
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1.5 text-[15px] font-bold ${STATUS_TEXT_TONE[statusKey] || 'text-slate-600'}`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ background: getStatusLight(statusKey).fill || '#94A3B8' }}
                    />
                    {statusText}
                  </span>
                </span>
                <ChevronRight className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {hiddenCount > 0 && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
          className="mt-1.5 w-full min-h-[44px] rounded-xl text-[15px] font-bold text-blue-700 hover:bg-blue-50 transition cursor-pointer"
        >
          {showAll ? '접기' : `건물 ${hiddenCount}개 더 보기`}
          {hiddenOverdueCount > 0 && (
            <span className="ml-2 inline-flex items-center gap-1.5 text-rose-700 whitespace-nowrap">
              <span aria-hidden="true" className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: getStatusLight('overdue').fill }} />
              납부일 경과 {hiddenOverdueCount}곳
            </span>
          )}
        </button>
      )}
    </section>
  );
}
