import React from 'react';
import { Building2, Loader2 } from 'lucide-react';
import { APP_NAME } from '../lib/supabase';

export default function LoadingDashboardSkeleton({ currentMonthLabel }) {
  return (
    <div
      className="space-y-4 sm:space-y-5"
      aria-busy="true"
      aria-label={`${currentMonthLabel} 데이터 불러오는 중`}
    >
      {/* 상단 브랜드 로딩 배너 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 px-4 sm:px-5 py-3.5 shadow-2xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900 truncate">
              <span>{APP_NAME}</span>
              <span className="text-slate-300">·</span>
              <span className="text-blue-600">{currentMonthLabel}</span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate">
              건물·호실 수납 및 세금계산서 현황을 동기화하고 있습니다.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold shrink-0">
          <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin" />
          <span>불러오는 중</span>
        </div>
      </div>

      {/* KPI 요약 쉬머 카드 (3개) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-3 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded-md animate-shimmer" />
              <div className="h-5 w-12 rounded-full animate-shimmer" />
            </div>
            <div className="h-6 w-32 rounded-lg animate-shimmer" />
            <div className="h-2 w-full rounded-full animate-shimmer" />
          </div>
        ))}
      </div>

      {/* 필터 바 쉬머 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 flex items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-1.5 overflow-hidden">
          <div className="h-8 w-16 rounded-xl animate-shimmer shrink-0" />
          <div className="h-8 w-20 rounded-xl animate-shimmer shrink-0" />
          <div className="h-8 w-20 rounded-xl animate-shimmer shrink-0" />
          <div className="h-8 w-24 rounded-xl animate-shimmer shrink-0 hidden sm:block" />
        </div>
        <div className="h-8 w-24 rounded-xl animate-shimmer shrink-0" />
      </div>

      {/* 호실 카드 쉬머 그리드 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-3.5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="h-5 w-14 rounded-md animate-shimmer" />
                <div className="h-5 w-16 rounded-full animate-shimmer" />
              </div>
              <div className="h-8 w-8 rounded-xl animate-shimmer" />
            </div>

            <div className="space-y-1.5">
              <div className="h-4 w-40 rounded-md animate-shimmer" />
              <div className="h-3 w-20 rounded-md animate-shimmer" />
            </div>

            <div className="bg-slate-50/90 border border-slate-100 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-24 rounded-md animate-shimmer" />
                <div className="h-4 w-24 rounded-md animate-shimmer" />
              </div>
              <div className="h-3 w-44 rounded-md animate-shimmer" />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div className="h-11 rounded-xl animate-shimmer" />
              <div className="h-11 rounded-xl animate-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}