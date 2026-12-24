import React from 'react';
import { Building2, ShieldCheck } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../lib/supabase';

export default function LoginLoadingScreen({
  statusText = '건물·호실 및 월세 수납 현황을 불러오고 있습니다.',
}) {
  return (
    <div
      translate="no"
      aria-busy="true"
      aria-live="polite"
      className="min-h-screen bg-slate-50 bg-[radial-gradient(ellipse_at_top,_rgba(219,234,254,0.72),_transparent_58%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.16),_transparent_58%)] text-slate-900 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-white/95 backdrop-blur rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-5 animate-fade-up">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-xs animate-pulse-soft shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-extrabold text-slate-900 truncate">
                {APP_NAME}
              </div>
              <div className="inline-flex items-center gap-1 text-[13px] font-medium text-blue-600 truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{APP_TAGLINE}</span>
              </div>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[13px] font-bold shrink-0">
            동기화 중
          </span>
        </div>

        <div className="space-y-1">
          <p className="text-sm sm:text-[15px] font-semibold text-slate-800">
            업무 보드를 준비하고 있어요
          </p>
          <p className="text-sm text-slate-500 leading-relaxed">
            {statusText}
          </p>
        </div>

        <div className="space-y-2.5 pt-0.5">
          <div className="h-2 w-full rounded-full overflow-hidden bg-slate-100">
            <div className="h-full w-full animate-shimmer rounded-full" />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3 space-y-2">
              <div className="h-2.5 w-14 rounded-md animate-shimmer" />
              <div className="h-4 w-20 rounded-md animate-shimmer" />
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3 space-y-2">
              <div className="h-2.5 w-16 rounded-md animate-shimmer" />
              <div className="h-4 w-16 rounded-md animate-shimmer" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}