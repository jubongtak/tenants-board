import React from 'react';
import { Building2, Wallet, TrendingUp, ClipboardCheck } from 'lucide-react';
import { formatKoreanAmountPreview } from '../utils/leaseHelpers';

export default function SummarySection({
  summary,
  currentMonthLabel,
  shortMonthLabel,
}) {
  const totalUnits = Number(summary.leasedCount || 0) + Number(summary.vacantCount || 0);
  const grandBilled =
    Number(summary.paidAmountSum || 0) +
    Number(summary.overdueAmountSum || 0) +
    Number(summary.scheduledAmountSum || 0);
  const collectionRate =
    grandBilled > 0 ? Math.round((Number(summary.paidAmountSum || 0) / grandBilled) * 100) : 0;

  return (
    <section aria-label="월별 임대 요약" className="space-y-3">
      {/* 2x2 핵심 요약 카드 그리드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        {/* 카드 1: 호실 현황 · 보증금 */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500">임대 현황 · 보증금</span>
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {totalUnits}개 호실
            </div>
            <div className="text-xs sm:text-sm font-bold text-blue-700 tabular-nums">
              보증금 {formatKoreanAmountPreview(summary.totalDeposit)}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>임대 {summary.leasedCount}개</span>
            <span>·</span>
            <span>공실 {summary.vacantCount}개</span>
            <span>·</span>
            <span>묵시적 갱신 {summary.autoRenewedCount}건</span>
          </div>
        </div>

        {/* 카드 2: 이번 달 월세·관리비 */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500">
              {currentMonthLabel} 월세
            </span>
            <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-indigo-700 tabular-nums">
            {formatKoreanAmountPreview(summary.currentTotalRent)}
          </div>
          <div className="text-[11px] text-slate-500">
            관리비 {formatKoreanAmountPreview(summary.currentTotalMaint)} ·{' '}
            {shortMonthLabel} 청구 기준
          </div>
        </div>

        {/* 카드 3: 수납 현황 & 진행 바 */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500">
              {shortMonthLabel} 수납 현황
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>수납률 {collectionRate}%</span>
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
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

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums">
            <span className="text-emerald-700 font-semibold">
              입금완료 {formatKoreanAmountPreview(summary.paidAmountSum)} ({summary.paidCount})
            </span>
            <span className="text-amber-700 font-medium">
              청구예정·입금대기 {formatKoreanAmountPreview(summary.scheduledAmountSum)} (
              {Number(summary.scheduledCount || 0) + Number(summary.awaitingCount || 0)})
            </span>
            <span className="text-rose-700 font-semibold">
              납부일 경과 {formatKoreanAmountPreview(summary.overdueAmountSum)} ({summary.overdueCount})
            </span>
          </div>
        </div>

        {/* 카드 4: 오늘 할 일 · 세금계산서 */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500">
              {shortMonthLabel} 할 일 · 세금계산서
            </span>
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-3 tabular-nums">
            <span className="text-xl sm:text-2xl font-extrabold text-slate-900">
              납부일 경과 {summary.overdueCount}건
            </span>
            <span className="text-sm font-extrabold text-amber-700">
              · 계산서 발행필요 {summary.taxNeededCount}건
            </span>
          </div>
          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>입금대기 {summary.awaitingCount}건</span>
            <span>·</span>
            <span>청구예정 {summary.scheduledCount}건</span>
            <span>·</span>
            <span>만기 90일내 {summary.expiring90Count}건</span>
            {summary.preBillingDueCount > 0 && (
              <>
                <span>·</span>
                <span className="text-indigo-700 font-semibold">
                  선청구 도래 {summary.preBillingDueCount}건
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}