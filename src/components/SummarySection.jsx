import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, CalendarCheck, X, MousePointerClick } from 'lucide-react';
import DashboardFacade from './DashboardFacade';
import { formatMonthDay } from '../utils/dateFormat';

function formatTodayLabel(todayStr) {
  return formatMonthDay(todayStr);
}

// 호실을 고르지 않은 빈 미리보기 영역의 요약. 숫자는 '오늘 할 일'과 같은 집계(todaySummary)를 그대로 표시
function OverviewSummary({ todaySummary, onOpenTodayTask }) {
  const { overdueCount, overdueAmountSum, expiringCount, expiryLeadDays, nextDue, nextExpiry } = todaySummary;
  const rows = [
    {
      key: 'unpaid',
      label: '누적 미납 잔액',
      value: `${overdueAmountSum.toLocaleString()}원`,
      note: overdueCount > 0 ? `지난 달 포함 · 납부일 경과 ${overdueCount}건` : '납부일이 지난 미납이 없어요',
      onOpen:
        overdueCount > 0 && onOpenTodayTask
          ? () => onOpenTodayTask({ key: 'overdue', label: '납부일 경과' })
          : null,
      tone: overdueCount > 0 ? 'text-rose-700' : 'text-slate-900',
    },
    {
      key: 'due',
      label: '다음 납부일',
      value: nextDue ? formatMonthDay(nextDue.dateStr) : '없음',
      note: nextDue
        ? `${nextDue.dateStr === todaySummary.todayStr ? '오늘 · ' : ''}${nextDue.unitNos[0]}${
            nextDue.unitNos.length > 1 ? ` 외 ${nextDue.unitNos.length - 1}곳` : ''
          }`
        : '다음 달까지 예정된 납부일이 없어요',
      tone: 'text-slate-900',
    },
    {
      key: 'expiry',
      label: `만기 ${expiryLeadDays}일 이내`,
      value: `${expiringCount}건`,
      note:
        expiringCount > 0 && nextExpiry
          ? `가장 가까운 만기 ${nextExpiry.unitNo} · ${formatMonthDay(nextExpiry.dateStr)} (${nextExpiry.ddayLabel})`
          : '곧 끝나는 계약이 없어요',
      tone: expiringCount > 0 ? 'text-orange-700' : 'text-slate-900',
    },
  ];
  return (
    <div data-testid="dash-overview" className="w-full max-w-sm text-left">
      <p className="text-[13px] text-slate-500">
        <span className="tabular-nums">{formatTodayLabel(todaySummary.todayStr)}</span> 기준 · 선택한 달과 무관
      </p>
      <dl className="mt-1 divide-y divide-slate-200">
        {rows.map((r) => (
          <div
            key={r.key}
            className={`relative grid grid-cols-[1fr_auto] items-baseline gap-x-3 py-2.5 ${
              r.onOpen ? 'rounded-lg hover:bg-slate-100' : ''
            }`}
          >
            <dt className="text-sm font-semibold text-slate-600">{r.label}</dt>
            <dd className={`text-lg font-extrabold tabular-nums whitespace-nowrap ${r.tone}`}>{r.value}</dd>
            <dd className="col-span-2 text-[13px] text-slate-500 tabular-nums break-keep">
              {r.note}
              {r.onOpen && (
                // 버튼 영역을 줄 전체로 넓혀 어디를 눌러도 대상 목록이 열림
                <button
                  type="button"
                  data-testid="overview-overdue-open"
                  onClick={r.onOpen}
                  className="ml-1.5 font-bold text-blue-700 underline underline-offset-2 whitespace-nowrap cursor-pointer after:absolute after:inset-0 after:content-['']"
                >
                  대상 보기
                </button>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// 호실 목록 첫 줄(조건에 맞는 호실이 없으면 필터)을 상단 고정 헤더 바로 아래로 스크롤하고 포커스를 옮김
function scrollToUnitList() {
  const target =
    document.querySelector('[data-unit-id]') || document.querySelector('[data-testid="filter-chips"] button');
  if (!target) return;
  const headerBottom = Math.max(
    0,
    ...[...document.querySelectorAll('[data-notice-anchor]')].map((el) => el.getBoundingClientRect().bottom)
  );
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  target.focus({ preventScroll: true });
  window.scrollBy({
    top: target.getBoundingClientRect().top - headerBottom - 8,
    behavior: reduceMotion ? 'auto' : 'smooth',
  });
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
  renderUnitPreview,
  onSelectedUnitChange,
}) {
  // 건물 정면에서 고른 호실 (같은 창을 다시 누르면 닫힘). 달·건물이 바뀌어 목록에 없으면 표시하지 않음
  const [selectedUnitId, setSelectedUnitId] = useState(null);
  const selectedUnit = selectedUnitId ? units.find((u) => u.id === selectedUnitId) : null;
  // 카드가 뜨면 화면 밖에 있을 때만 보이도록 살짝 스크롤 (동작 줄이기 설정이면 바로 이동)
  const previewRef = useRef(null);
  useEffect(() => {
    if (!selectedUnitId || !previewRef.current) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    previewRef.current.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [selectedUnitId]);

  // 카드 닫기: 고른 건물 창 버튼으로 포커스를 돌려줌
  const closePreview = (returnFocus = true) => {
    const id = selectedUnitId;
    setSelectedUnitId(null);
    onSelectedUnitChange?.(null);
    if (!returnFocus || id == null) return;
    requestAnimationFrame(() => {
      const btn = document.querySelector(`[data-unit-window="${CSS.escape(String(id))}"]`);
      btn?.focus?.({ preventScroll: true });
    });
  };
  const closePreviewRef = useRef(closePreview);
  useEffect(() => {
    closePreviewRef.current = closePreview;
  });

  // Esc 로 인라인 카드 닫기. 위에 모달(확인창·상세·입금 창 등)이나 메뉴 서랍·달력·알림·건물 메뉴가
  // 떠 있으면 그쪽만 닫히도록 카드는 건드리지 않음 (모달 공통 훅은 capture 단계에서 이벤트를 멈추므로 여기까지 오지 않음)
  const isPreviewOpen = Boolean(selectedUnit && renderUnitPreview);
  useEffect(() => {
    if (!isPreviewOpen) return undefined;
    function handleKeyDown(e) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (
        document.querySelector(
          '[role="dialog"], [role="alertdialog"], [aria-modal="true"], [data-overlay-layer]'
        )
      ) {
        return;
      }
      closePreviewRef.current();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPreviewOpen]);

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
    <section aria-label="월별 임대 요약" className="space-y-2.5 sm:space-y-3">
      {/* 오늘 할 일: 선택 월과 무관하게 실제 오늘 날짜 기준 */}
      {todaySummary && (
        <div
          aria-label="오늘 할 일"
          className="bg-white rounded-3xl border border-slate-200 px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-2xs"
        >
          <div className="flex items-center justify-between gap-x-2 gap-y-0.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[15px] font-extrabold tracking-tight text-slate-900">
              <CalendarCheck className="w-4 h-4 text-blue-600" />
              오늘 할 일
            </span>
            <span className="text-[13px] text-slate-500">
              {formatTodayLabel(todaySummary.todayStr)} 기준 · 선택한 달과 무관
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 sm:gap-2 mt-2.5">
            {todayItems.map((it) => {
              const clickable = it.count > 0 && Boolean(onOpenTodayTask);
              const inner = (
                <>
                  <span className="inline-flex items-center gap-1.5 min-w-0 text-[13px] sm:text-sm font-semibold text-slate-600">
                    <span aria-hidden="true" className="w-2 h-2 rounded-sm shrink-0" style={{ background: it.dot }} />
                    <span className="leading-snug break-keep">{it.label}</span>
                  </span>
                  <span
                    className={`text-lg font-extrabold tabular-nums leading-none ${
                      it.count > 0 ? it.tone : 'text-slate-500'
                    }`}
                  >
                    {it.count}
                    <span className="text-[13px] font-bold ml-0.5">건</span>
                  </span>
                </>
              );
              const base = 'flex items-center justify-between gap-2 min-w-0 rounded-2xl border min-h-[48px] px-2.5 py-2 sm:px-3 sm:py-2.5 text-left';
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

      {/* 좁은 화면: 건물 정면을 지나 호실 목록으로 한 번에 이동 */}
      {units.length > 0 && (
        <button
          type="button"
          onClick={scrollToUnitList}
          data-testid="jump-to-unit-list"
          className="lg:hidden w-full min-h-12 inline-flex items-center justify-center gap-1.5 rounded-2xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-base font-bold text-blue-700 transition cursor-pointer"
        >
          호실 목록 보기
          <ArrowDown className="w-4 h-4" aria-hidden="true" />
        </button>
      )}

      {/* 선택 월 수납 현황: 건물 정면(호실별 창) + 고른 호실 카드 */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-2.5 sm:gap-3 lg:items-start">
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
          selectedUnitId={selectedUnit ? selectedUnitId : null}
          onSelectUnit={(id) => {
            const next = selectedUnitId === id ? null : id;
            setSelectedUnitId(next);
            onSelectedUnitChange?.(next);
          }}
        />
        {selectedUnit && renderUnitPreview ? (
          <div ref={previewRef} data-testid="dash-unit-preview" aria-live="polite" className="scroll-mt-24">
            {/* 닫기 버튼은 카드 위 별도 줄에 둠: 카드 오른쪽 위 톱니바퀴(상세) 버튼과 겹쳐 잘못 누르지 않도록 */}
            <div className="flex items-center justify-between gap-2 mb-1.5 pl-1">
              <span className="text-sm font-semibold text-slate-500">{selectedUnit.unit_no} 미리보기</span>
              <button
                type="button"
                onClick={() => closePreview()}
                aria-label={`${selectedUnit.unit_no} 카드 닫기`}
                data-testid="dash-unit-preview-close"
                className="inline-flex items-center gap-1 h-11 px-4 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                닫기
              </button>
            </div>
            {renderUnitPreview(selectedUnit)}
          </div>
        ) : (
          <div className="hidden lg:flex flex-col items-center justify-center gap-2 h-full min-h-[180px] rounded-3xl border border-dashed border-slate-300 text-center px-6 py-5 text-slate-500">
            {todaySummary && <OverviewSummary todaySummary={todaySummary} onOpenTodayTask={onOpenTodayTask} />}
            <MousePointerClick className="w-5 h-5 text-slate-500" />
            <p className="text-sm leading-relaxed">
              왼쪽 건물의 창을 누르면
              <br />그 호실 카드가 여기에 떠요
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
