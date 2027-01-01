import React, { useEffect, useRef, useState } from 'react';
import { Check, Megaphone, Sparkles, CheckCheck, ArrowUpDown, Search, X, ChevronRight } from 'lucide-react';
import { FILTER_HINTS } from '../data/termHints';

export default function FilterBar({
  buildingScopedUnits,
  summary,
  canEditData,
  currentMonthLabel,
  shortMonthLabel,
  bulkProcessing,
  copiedBroadcast,
  filter,
  setFilter,
  sortBy,
  setSortBy,
  onCopyAllNoticeList,
  onBulkGenerateSchedule,
  onBulkMarkPaid,
  viewToggle = null,
  isFutureMonth = false,
  searchQuery = '',
  onSearchChange = null,
  expiryLeadDays = 90,
}) {
  // 필터 칩이 화면보다 길면(주로 모바일) 오른쪽에 '더 있음' 힌트를 표시. 0건 칩은 숨기지 않고 흐리게 표시
  const chipsRef = useRef(null);
  const [canScrollRight, setCanScrollRight] = useState(false);
  useEffect(() => {
    const el = chipsRef.current;
    if (!el) return undefined;
    const update = () => setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    el.addEventListener('scroll', update, { passive: true });
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update); // 관찰을 시작하면 첫 크기로 한 번 호출됨
      ro.observe(el);
    } else {
      window.addEventListener('resize', update);
      requestAnimationFrame(update);
    }
    return () => {
      el.removeEventListener('scroll', update);
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', update);
    };
  }, []);

  const filterTabs = [
    { key: 'all', label: `전체 (${buildingScopedUnits.length})` },
    { key: 'overdue', label: `납부일 경과 (${summary.overdueCount})`, count: summary.overdueCount },
    { key: 'unpaid', label: `입금대기 (${summary.awaitingCount})`, count: summary.awaitingCount },
    { key: 'scheduled', label: `청구예정 (${summary.scheduledCount})`, count: summary.scheduledCount },
    { key: 'tax_needed', label: `계산서 발행필요 (${summary.taxNeededCount})`, count: summary.taxNeededCount },
    { key: 'expiring_90', label: `만기 ${expiryLeadDays}일내 (${summary.expiring90Count})`, count: summary.expiring90Count },
    { key: 'auto_renewed', label: `묵시적 갱신 (${summary.autoRenewedCount})`, count: summary.autoRenewedCount },
    { key: 'special', label: '인상예정·선청구' },
  ];

  return (
    <div className="space-y-2 sm:space-y-3">
      {/* 일괄 처리 & 공지 복사 액션 바 */}
      {buildingScopedUnits.length > 0 && (
        <div className="flex items-center justify-between gap-2 sm:gap-2.5 flex-wrap bg-white border border-slate-200 rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 text-sm">
          <div
            className={`text-slate-600 font-medium min-w-0 break-keep ${
              // 좁은 화면: 할 일이 없는 '준비 완료' 문구는 숨겨 호실 목록을 위로 당김
              canEditData && summary.missingScheduleCount === 0 ? 'hidden sm:block' : ''
            }`}
          >
            {canEditData ? (
              summary.missingScheduleCount > 0 ? (
                `미생성 청구 스케줄 ${summary.missingScheduleCount}건${
                  summary.missingScheduleCount > summary.editableMissingCount
                    ? ` (조회 전용 ${summary.missingScheduleCount - summary.editableMissingCount}건 포함)`
                    : ''
                }`
              ) : (
                `${currentMonthLabel} 청구 스케줄 준비 완료`
              )
            ) : (
              `${currentMonthLabel} 운영 현황`
            )}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={onCopyAllNoticeList}
              aria-label="입주사 공지 문구 작성·복사"
              className="min-h-[44px] inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
            >
              {copiedBroadcast ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>복사됨</span>
                </>
              ) : (
                <>
                  <Megaphone className="w-3.5 h-3.5 text-slate-600" />
                  <span className="sm:hidden">공지 문구</span>
                  <span className="hidden sm:inline">입주사 공지 문구</span>
                </>
              )}
            </button>

            {canEditData && summary.editableMissingCount > 0 && (
              <button
                type="button"
                onClick={onBulkGenerateSchedule}
                disabled={bulkProcessing}
                className="min-h-[44px] inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 transition disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{shortMonthLabel} 일괄 생성</span>
              </button>
            )}
            {canEditData && summary.editableUnpaidCount > 0 && (
              <button
                type="button"
                onClick={onBulkMarkPaid}
                disabled={bulkProcessing || isFutureMonth}
                title={
                  isFutureMonth
                    ? '아직 도래하지 않은 달은 일괄 입금할 수 없습니다. 해당 달이 되면 처리해 주세요.'
                    : undefined
                }
                aria-label="선택 호실 일괄 입금 기록"
                className="min-h-[44px] inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="sm:hidden">일괄 입금 기록</span>
                <span className="hidden sm:inline">선택 호실 일괄 입금 기록</span>
              </button>
            )}
            {canEditData && summary.editableUnpaidCount > 0 && isFutureMonth && (
              <span className="text-[13px] font-medium text-slate-500">
                미래 달은 일괄 입금 불가 · 해당 달이 되면 처리
              </span>
            )}
          </div>
        </div>
      )}

      {/* 필터 탭 & 정렬 전환 */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="relative min-w-0 max-w-full">
        <div
          ref={chipsRef}
          data-testid="filter-chips"
          className={`flex gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 sm:pb-1 no-scrollbar max-w-full ${
            canScrollRight
              ? '[mask-image:linear-gradient(to_right,black_calc(100%-56px),transparent)] [-webkit-mask-image:linear-gradient(to_right,black_calc(100%-56px),transparent)]'
              : ''
          }`}
        >
          {filterTabs.map((tab) => {
            // 0건 칩은 자리는 그대로 두고 흐리게·누를 수 없게. 지금 선택된 칩은 0건이어도 그대로 (전체로 돌아오는 동선 유지)
            const empty = tab.count === 0 && filter !== tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                aria-pressed={filter === tab.key}
                disabled={empty}
                data-empty={empty ? 'true' : undefined}
                title={empty ? '해당하는 호실이 없습니다' : undefined}
                className={`min-h-[44px] px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-sm font-semibold whitespace-nowrap transition ${
                  filter === tab.key
                    ? 'bg-slate-900 text-white'
                    : empty
                      ? 'bg-white text-slate-400 border border-dashed border-slate-300 cursor-default'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {canScrollRight && (
          <button
            type="button"
            data-testid="filter-chips-more"
            aria-label="필터 더 보기 (오른쪽으로 넘기기)"
            onClick={() => chipsRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
            className="absolute right-0 top-1/2 -translate-y-1/2 -mt-px w-11 h-11 rounded-full bg-white border border-slate-200 shadow-sm text-slate-500 inline-flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
        </div>

        {/* 검색 + 정렬 + 보기 방식(리스트|카드): 공간이 부족하면 필터 아래 줄로 내려감 */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap justify-end ml-auto w-full sm:w-auto">
        {onSearchChange && (
          <div className="relative w-full min-w-0 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="호실·상호·임차인 검색"
              aria-label="호실·상호·임차인 검색"
              autoComplete="off"
              className="w-full min-h-[44px] pl-9 pr-11 py-1.5 text-base bg-white border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="검색어 지우기"
                className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-full cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() =>
            setSortBy((prev) => (prev === 'unit_no' ? 'payment_day' : 'unit_no'))
          }
          className={`min-h-[44px] inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-sm font-semibold border transition shrink-0 ${
            sortBy === 'payment_day'
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
          title="호실 번호순 / 납부일·연체순 전환"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {/* 좁은 화면: 현재 정렬을 짧게 표시 */}
          <span className="sm:hidden">{sortBy === 'payment_day' ? '납부일순' : '호실순'}</span>
          <span className="hidden sm:inline">{sortBy === 'payment_day' ? '납부일·연체순' : '호실순'}</span>
        </button>
          {viewToggle}
        </div>
      </div>
      {FILTER_HINTS[filter] && (
        <p data-testid="filter-hint" className="text-sm text-slate-600 px-1">
          {FILTER_HINTS[filter]}
        </p>
      )}
    </div>
  );
}