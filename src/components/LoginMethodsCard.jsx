import React from 'react';
import { KeyRound } from 'lucide-react';

// 설정 서랍 > 데이터 · 계정 > 로그인 수단 (읽기 전용)
// - 이미 받아 둔 로그인 정보만 표시해 추가 조회 없음. 체험 모드는 로그인 계정이 없어 안내 문구만 표시
export default function LoginMethodsCard({ isDemoMode = false, methods = [] }) {
  return (
    <div data-testid="login-methods-card" className="rounded-2xl border border-slate-200 px-3.5 py-3.5">
      <div className="flex items-start gap-2.5">
        <div className="theme-keep w-9 h-9 rounded-xl bg-[#0E1A33] text-[#7DD3FC] ring-1 ring-[#24345C] flex items-center justify-center shrink-0">
          <KeyRound className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-slate-900">연결된 로그인 수단</div>
          {methods.length > 0 ? (
            <ul aria-label="연결된 로그인 수단" className="mt-1.5 flex flex-wrap gap-1.5">
              {methods.map((label) => (
                <li
                  key={label}
                  className="px-2 py-1 rounded-full border border-slate-200 bg-slate-50 text-[13px] font-bold leading-none text-slate-700 whitespace-nowrap"
                >
                  {label}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-slate-500 mt-0.5 break-keep">
              {isDemoMode
                ? '체험 모드는 로그인 계정이 없어 연결된 로그인 수단이 없습니다.'
                : '로그인 수단을 확인하지 못했습니다. 다시 로그인하면 표시됩니다.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
