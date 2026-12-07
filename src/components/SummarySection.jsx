import React from 'react';

export default function SummarySection({ summary, currentMonthLabel, shortMonthLabel }) {
  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex sm:block items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-slate-500">임대 현황 · 보증금</div>
            <div className="text-lg sm:text-xl font-extrabold mt-0.5 sm:mt-1">
              {summary.leasedCount}개 호실
              {summary.totalDeposit > 0 && (
                <span className="text-xs sm:text-sm font-bold text-slate-600 ml-1.5">
                  · 보증금 {(summary.totalDeposit / 10000).toLocaleString()}만
                </span>
              )}
            </div>
          </div>
          <div className="text-xs text-emerald-600 font-semibold sm:mt-1 text-right sm:text-left">
            공실 {summary.vacantCount}개 · 묵시적갱신 {summary.autoRenewedCount}개
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex sm:block items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-slate-500">{currentMonthLabel} 월세</div>
            <div className="text-lg sm:text-xl font-extrabold mt-0.5 sm:mt-1 text-blue-700">
              {(summary.currentTotalRent / 10000).toLocaleString()}만 원
            </div>
          </div>
          <div className="text-xs text-slate-500 font-medium sm:mt-1 text-right sm:text-left">
            관리비 {(summary.currentTotalMaint / 10000).toLocaleString()}만 원 별도
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex sm:block items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-slate-500">{shortMonthLabel} 할 일</div>
            <div className="text-lg sm:text-xl font-extrabold mt-0.5 sm:mt-1 text-amber-600">
              미납 {summary.unpaidCount} · 발행 {summary.unissuedTaxCount}
            </div>
          </div>
          <div className="text-xs text-slate-400 sm:mt-1 text-right sm:text-left">
            {summary.overdueCount > 0 ? (
              <span className="text-rose-600 font-bold">
                납부일 경과 {summary.overdueCount}건
              </span>
            ) : (
              `만기 90일내 ${summary.expiring90Count}개`
            )}
          </div>
        </div>
      </div>

      {summary.leasedCount > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700">
              {currentMonthLabel} 수납 현황 (VAT 포함 청구 기준)
            </span>
            <span className="font-bold text-emerald-700">
              수납률 {summary.paidPct}% ({summary.paidCount}/{summary.leasedCount}호실)
            </span>
          </div>

          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
            {summary.paidPct > 0 && (
              <div
                style={{ width: `${summary.paidPct}%` }}
                className="bg-emerald-500 h-full transition-all"
              />
            )}
            {summary.scheduledPct > 0 && (
              <div
                style={{ width: `${summary.scheduledPct}%` }}
                className="bg-amber-400 h-full transition-all"
              />
            )}
            {summary.overduePct > 0 && (
              <div
                style={{ width: `${summary.overduePct}%` }}
                className="bg-rose-500 h-full transition-all"
              />
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] pt-0.5">
            <div className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span>완납</span>
              <strong className="text-slate-900">
                {(summary.paidAmountSum / 10000).toLocaleString()}만
              </strong>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              <span>예정·대기</span>
              <strong className="text-slate-900">
                {(summary.scheduledAmountSum / 10000).toLocaleString()}만
              </strong>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              <span>납부일 경과</span>
              <strong className="text-rose-700">
                {(summary.overdueAmountSum / 10000).toLocaleString()}만
              </strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}