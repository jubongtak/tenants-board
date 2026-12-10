import React from 'react';

export default function LoadingDashboardSkeleton({ currentMonthLabel }) {
  return (
    <div
      className="space-y-4 sm:space-y-5"
      aria-busy="true"
      aria-label={`${currentMonthLabel} 데이터 불러오는 중`}
    >
      <div className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 px-4 py-3 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
          <span className="font-semibold text-slate-700">
            {currentMonthLabel} 임대·수납 현황을 불러오고 있습니다...
          </span>
        </div>
        <span className="text-[11px] text-slate-400 hidden sm:inline">잠시만 기다려 주세요</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 animate-pulse"
          >
            <div className="h-3 w-24 bg-slate-200 rounded-md" />
            <div className="h-6 w-32 bg-slate-200 rounded-lg" />
            <div className="h-2.5 w-full bg-slate-100 rounded-full" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 animate-pulse"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="h-5 w-14 bg-slate-200 rounded-md" />
                <div className="h-5 w-16 bg-slate-100 rounded-full" />
              </div>
              <div className="h-7 w-7 bg-slate-100 rounded-xl" />
            </div>

            <div className="space-y-1.5">
              <div className="h-4 w-36 bg-slate-200 rounded-md" />
              <div className="h-3 w-20 bg-slate-100 rounded-md" />
            </div>

            <div className="bg-slate-50 rounded-xl p-3 space-y-2">
              <div className="flex justify-between">
                <div className="h-3.5 w-24 bg-slate-200 rounded-md" />
                <div className="h-4 w-24 bg-slate-200 rounded-md" />
              </div>
              <div className="h-3 w-40 bg-slate-100 rounded-md" />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div className="h-10 bg-slate-200 rounded-xl" />
              <div className="h-10 bg-slate-100 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}