import React from 'react';
import { CalendarCheck } from 'lucide-react';
import DashboardFacade from './DashboardFacade';
import { formatMonthDay } from '../utils/dateFormat';

function formatTodayLabel(todayStr) {
  return formatMonthDay(todayStr);
}

export default function SummarySection({
  summary,
  todaySummary,
  currentMonthLabel,
  shortMonthLabel,
  onOpenTodayTask,
  units = [],
  currentYearMonth,
  selectedYear,
  selectedMonth,
  todayStr,
  showBuildingGroups = false,
  onSelectUnit,
}) {
  const todayItems = todaySummary
    ? [
        {
          key: 'overdue',
          label: '납부일 경과',
          count: todaySummary.overdueCount,
          tone: 'text-rose-700',
          dot: '#FB7185',
        },
        {
          key: 'due_soon',
          label:
            todaySummary.paymentLeadDays > 0
              ? `납부일 ${todaySummary.paymentLeadDays}일 이내`
              : '오늘 납부일',
          count: todaySummary.dueSoonCount,
          tone: 'text-amber-700',
          dot: '#FBBF24',
        },
        {
          key: 'tax',
          label: '계산서 발행필요',
          count: todaySummary.taxNeededCount,
          tone: 'text-indigo-700',
          dot: '#818CF8',
        },
        {
          key: 'expiry',
          label: `만기 ${todaySummary.expiryLeadDays}일 이내`,
          count: todaySummary.expiringCount,
          tone: 'text-orange-700',
          dot: '#FB923C',
        },
      ]
    : [];

  return (
    <section
      aria-label="월별 임대 요약"
      className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-2.5 sm:gap-3 lg:items-start"
    >
      {/* 선택 월 수납 현황: 건물 정면(호실별 창) */}
      <DashboardFacade
        units={units}
        summary={summary}
        currentYearMonth={currentYearMonth}
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        todayStr={todayStr}
        currentMonthLabel={currentMonthLabel}
        shortMonthLabel={shortMonthLabel}
        showBuildingGroups={showBuildingGroups}
        onSelectUnit={onSelectUnit}
      />

      {/* 오늘 할 일: 선택 월과 무관하게 실제 오늘 날짜 기준 */}
      {todaySummary && (
        <div
          aria-label="오늘 할 일"
          className="bg-white rounded-3xl border border-slate-200 px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold tracking-tight text-slate-900">
              <CalendarCheck className="w-4 h-4 text-blue-600" />
              오늘 할 일
            </span>
            <span className="text-[11px] text-slate-500">
              {formatTodayLabel(todaySummary.todayStr)} 기준 · 선택한 달과 무관
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 mt-2.5">
            {todayItems.map((it) => {
              const clickable = it.count > 0 && Boolean(onOpenTodayTask);
              const inner = (
                <>
                  <span className="inline-flex items-center gap-1.5 min-w-0 text-[11px] sm:text-xs font-semibold text-slate-600">
                    <span aria-hidden="true" className="w-2 h-2 rounded-sm shrink-0" style={{ background: it.dot }} />
                    <span className="truncate">{it.label}</span>
                  </span>
                  <span
                    className={`text-lg font-extrabold tabular-nums leading-none ${
                      it.count > 0 ? it.tone : 'text-slate-400'
                    }`}
                  >
                    {it.count}
                    <span className="text-[11px] font-bold ml-0.5">건</span>
                  </span>
                </>
              );
              const base = 'flex items-center justify-between gap-2 min-w-0 rounded-2xl border px-2.5 py-2 sm:px-3 sm:py-2.5 text-left';
              // 건수가 있을 때만 눌러서 대상 목록 창 열기 (0건은 표시만)
              return clickable ? (
                <button
                  key={it.key}
                  type="button"
                  onClick={() => onOpenTodayTask({ key: it.key, label: it.label })}
                  aria-label={`${it.label} ${it.count}건 대상 보기`}
                  className={`${base} border-amber-300 bg-amber-50/70 hover:bg-amber-50 cursor-pointer`}
                >
                  {inner}
                </button>
              ) : (
                <div key={it.key} className={`${base} border-slate-200`}>
                  {inner}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
