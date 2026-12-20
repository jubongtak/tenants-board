import React from 'react';
import { FlaskConical, ArrowRight, LogOut } from 'lucide-react';

// 체험(데모) 모드 상단 고정 배너
export default function DemoModeBanner({ onStartSignup, onExit }) {
  return (
    <div
      role="status"
      className="theme-keep bg-amber-400 text-amber-950 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
    >
      <div className="flex items-center gap-1.5 font-bold min-w-0">
        <FlaskConical className="w-4 h-4 shrink-0" />
        <span>체험 모드입니다. 변경 내용은 저장되지 않습니다.</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onStartSignup}
          className="min-h-[34px] inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
        >
          <span>무료로 시작하기</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onExit}
          className="min-h-[34px] inline-flex items-center gap-1 px-3 py-1.5 bg-white/80 hover:bg-white text-amber-950 text-xs font-bold rounded-lg border border-amber-600/30 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>나가기</span>
        </button>
      </div>
    </div>
  );
}
