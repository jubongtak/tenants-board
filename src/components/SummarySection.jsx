import React, { useState } from 'react';
import { CalendarCheck, ChevronDown } from 'lucide-react';
import { formatKoreanAmountPreview } from '../utils/leaseHelpers';
import { formatMonthDay } from '../utils/dateFormat';

function formatTodayLabel(todayStr) {
  return formatMonthDay(todayStr);
}

// 선택 월 핵심 숫자 타일
// 좁은 화면: 건수와 금액을 한 줄에 놓아 높이를 줄이고, 넓은 화면은 기존 3줄 배치 유지
function KpiTile({ label, count, amount, tone, sub }) {
  const detail = amount != null ? formatKoreanAmountPreview(amount) : sub || '\u00a0';
  return (
    <div className={`rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-0 ${tone}`}>
      <div className="text-[11px] font-semibold opacity-80 truncate">{label}</div>
      <div className="flex items-baseline justify-between sm:justify-start gap-1.5 sm:gap-1 sm:mt-0.5 min-w-0">
        <span className="inline-flex items-baseline gap-1 shrink-0">
          <span className="text-base sm:text-lg font-extrabold tabular-nums leading-tight">{count}</span>
          <span className="text-[11px] font-semibold">건</span>
        </span>
        <span className="sm:hidden text-[11px] tabular-nums truncate opacity-80">{detail}</span>
      </div>
      <div className="hidden sm:block text-[11px] tabular-nums truncate opacity-80">{detail}</div>
    </div>
  );
}

export default function SummarySection({
  summary,
  todaySummary,
  currentMonthLabel,
  shortMonthLabel,
  onOpenTodayTask,
}) {
  // 수납률: 집계 훅(summary.collectionRate)과 같은 기준. 청구가 없거나 '기록 없음' 호실이 섞인 달은 —
  const collectionRate = summary.collectionRate;
  const noRecordCount = Number(summary.noRecordCount || 0);
  const beforeStartCount = Number(summary.beforeStartCount || 0);
  const excludedNote = [
    noRecordCount > 0 ? `기록 없음 ${noRecordCount}건` : '',
    beforeStartCount > 0 ? `입주 전 ${beforeStartCount}건` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const collectionRateTitle =
    collectionRate == null
      ? noRecordCount > 0
        ? `기록 없음 ${noRecordCount}건이 있어 수납률을 계산하지 않습니다.`
        : '이 달 청구 내역이 없어 수납률을 계산하지 않습니다.'
      : undefined;
  // 이 달 청구 기록이 아직 없는 호실 수(입주 전 달 제외) — 수납 숫자 옆에 함께 표시
  const missingCount = Number(summary.missingScheduleCount || 0);
  const awaitingTotal = Number(summary.awaitingCount || 0) + Number(summary.scheduledCount || 0);
  // 좁은 화면에서는 월세·관리비·보증금 합계 줄을 접어 두고 [합계]로 펼침
  const [showMeta, setShowMeta] = useState(false);

  const todayItems = todaySummary
    ? [
        {
          key: 'overdue',
          label: '납부일 경과',
          count: todaySummary.overdueCount,
          tone: 'text-rose-700',
        },
        {
          key: 'due_soon',
          label:
            todaySummary.paymentLeadDays > 0
              ? `납부일 ${todaySummary.paymentLeadDays}일 이내`
              : '오늘 납부일',
          count: todaySummary.dueSoonCount,
          tone: 'text-amber-700',
        },
        {
          key: 'tax',
          label: '계산서 발행필요',
          count: todaySummary.taxNeededCount,
          tone: 'text-indigo-700',
        },
        {
          key: 'expiry',
          label: `만기 ${todaySummary.expiryLeadDays}일 이내`,
          count: todaySummary.expiringCount,
          tone: 'text-orange-700',
        },
      ]
    : [];

  return (
    <section aria-label="월별 임대 요약" className="space-y-2 sm:space-y-2.5">
      {/* 오늘 할 일: 선택 월과 무관하게 실제 오늘 날짜 기준 */}
      {todaySummary && (
        <div
          aria-label="오늘 할 일"
          className="bg-white rounded-2xl border border-slate-200 px-3.5 py-2 sm:py-2.5 shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <CalendarCheck className="w-3.5 h-3.5 text-blue-600" />
              오늘 할 일
            </span>
            <span className="text-[11px] text-slate-500">
              {formatTodayLabel(todaySummary.todayStr)} 기준 · 선택한 달과 무관
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 sm:gap-y-1 mt-1 sm:mt-1.5">
            {todayItems.map((it) => {
              const clickable = it.count > 0 && Boolean(onOpenTodayTask);
              const inner = (
                <>
                  <span className="text-[11px] text-slate-600 truncate">{it.label}</span>
                  <span
                    className={`text-sm font-extrabold tabular-nums ${
                      it.count > 0 ? it.tone : 'text-slate-400'
                    } ${clickable ? 'underline decoration-dotted underline-offset-2' : ''}`}
                  >
                    {it.count}건
                  </span>
                </>
              );
              // 건수가 있을 때만 눌러서 대상 목록 창 열기 (0건은 표시만)
              return clickable ? (
                <button
                  key={it.key}
                  type="button"
                  onClick={() => onOpenTodayTask({ key: it.key, label: it.label })}
                  aria-label={`${it.label} ${it.count}건 대상 보기`}
                  className="flex items-baseline justify-between gap-2 min-w-0 -mx-1 px-1 py-0.5 rounded-md hover:bg-slate-50 text-left cursor-pointer"
                >
                  {inner}
                </button>
              ) : (
                <div key={it.key} className="flex items-baseline justify-between gap-2 min-w-0 py-0.5">
                  {inner}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 선택 월 핵심 숫자 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700">{shortMonthLabel} 수납 현황</span>
          <span className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMeta((v) => !v)}
              aria-expanded={showMeta}
              className="sm:hidden inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-700"
            >
              합계
              <ChevronDown className={`w-3 h-3 transition-transform ${showMeta ? 'rotate-180' : ''}`} />
            </button>
            <span
              data-testid="collection-rate"
              title={collectionRateTitle}
              aria-label={collectionRate == null ? `수납률 계산 안 함. ${collectionRateTitle}` : undefined}
              className={`text-xs font-extrabold tabular-nums ${
                collectionRate == null ? 'text-slate-400' : 'text-emerald-700'
              }`}
            >
              수납률 {collectionRate == null ? '—' : `${collectionRate}%`}
            </span>
            {missingCount > 0 && (
              <span
                data-testid="missing-bill-count"
                title={`${shortMonthLabel} 청구 기록이 아직 만들어지지 않은 호실 ${missingCount}건`}
                className="text-[11px] font-bold tabular-nums text-slate-500"
              >
                미생성 {missingCount}건
              </span>
            )}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
          <KpiTile
            label="납부일 경과"
            count={summary.overdueCount}
            amount={summary.overdueAmountSum}
            tone="bg-rose-50/70 border-rose-100 text-rose-800"
          />
          <KpiTile
            label="입금대기 · 청구예정"
            count={awaitingTotal}
            amount={summary.scheduledAmountSum}
            tone="bg-amber-50/70 border-amber-100 text-amber-800"
          />
          <KpiTile
            label="입금완료"
            count={summary.paidCount}
            amount={summary.paidAmountSum}
            tone="bg-emerald-50/70 border-emerald-100 text-emerald-800"
          />
          <KpiTile
            label="계산서 발행필요"
            count={summary.taxNeededCount}
            sub={`입금대기 ${summary.awaitingCount} · 청구예정 ${summary.scheduledCount}`}
            tone="bg-indigo-50/70 border-indigo-100 text-indigo-800"
          />
        </div>

        {excludedNote && (
          <p data-testid="excluded-note" className="text-[11px] text-slate-500 leading-snug">
            {excludedNote}은(는) 건수·수납률에서 제외했습니다.
          </p>
        )}

        {/* 수납률을 계산하지 않는 달(—)은 진행 막대를 채우지 않고 회색 빈 막대로 표시 */}
        {collectionRate == null ? (
          <div
            data-testid="collection-bar"
            data-empty="true"
            title={collectionRateTitle}
            className="w-full h-1.5 rounded-full bg-slate-100 border border-dashed border-slate-300"
          />
        ) : (
        <div data-testid="collection-bar" className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden flex">
          <div
            style={{ width: `${summary.paidPct}%` }}
            className="bg-emerald-500 h-full transition-all duration-300"
          />
          <div
            style={{ width: `${summary.scheduledPct}%` }}
            className="bg-amber-400 h-full transition-all duration-300"
          />
          <div
            style={{ width: `${summary.overduePct}%` }}
            className="bg-rose-500 h-full transition-all duration-300"
          />
        </div>
        )}

        <div className={`text-[11px] text-slate-500 flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums ${showMeta ? "flex" : "hidden sm:flex"}`}>
          <span>
            {currentMonthLabel} 월세 {formatKoreanAmountPreview(summary.currentTotalRent)}
          </span>
          <span>·</span>
          <span>관리비 {formatKoreanAmountPreview(summary.currentTotalMaint)}</span>
          <span>·</span>
          <span>보증금 {formatKoreanAmountPreview(summary.totalDeposit)}</span>
          <span>·</span>
          <span>
            임대 {summary.leasedCount} · 공실 {summary.vacantCount}
          </span>
          {summary.autoRenewedCount > 0 && (
            <>
              <span>·</span>
              <span>묵시적 갱신 {summary.autoRenewedCount}</span>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
