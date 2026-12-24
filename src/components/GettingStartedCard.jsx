import React from 'react';
import { Building2, CheckCircle2, ChevronRight, DoorOpen, Landmark, Rocket, X } from 'lucide-react';

const ICONS = { building: Building2, lease: DoorOpen, account: Landmark };

// 신규 사용자 3단계 시작 카드: 각 단계를 누르면 해당 창이 열리고, 모두 끝나면 자동으로 사라짐
export default function GettingStartedCard({ steps, onDismiss }) {
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <section
      aria-labelledby="getting-started-title"
      className="bg-white border border-blue-200 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="getting-started-title" className="inline-flex items-center gap-1.5 text-[15px] font-extrabold text-slate-900">
            <Rocket className="w-4 h-4 text-blue-600 shrink-0" />
            3단계로 시작하기
          </h2>
          <p className="text-[13px] text-slate-500 mt-0.5">
            {doneCount}/{steps.length} 완료 · 단계를 누르면 바로 입력 창이 열립니다. 모두 끝나면 이 안내는 사라집니다.
          </p>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="시작 안내 닫기"
            title="다시 보지 않기"
            className="w-11 h-11 -m-2 inline-flex items-center justify-center text-slate-500 hover:text-slate-600 rounded-lg shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div
        className="h-1.5 rounded-full bg-slate-100 overflow-hidden"
        role="progressbar"
        aria-label="시작 단계 진행"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={doneCount}
      >
        <div className="h-full bg-blue-600 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {steps.map((step, i) => {
          const Icon = ICONS[step.key] || ChevronRight;
          return (
            <li key={step.key}>
              <button
                type="button"
                onClick={step.onClick}
                disabled={step.disabled || step.done}
                aria-label={`${i + 1}단계 ${step.label}${step.done ? ' (완료)' : ''}`}
                className={`w-full h-full min-h-[52px] flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition disabled:cursor-default ${
                  step.done
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : step.disabled
                    ? 'bg-slate-50 border-slate-200 opacity-60'
                    : 'bg-blue-50/60 border-blue-200 hover:bg-blue-100/70'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-sm font-extrabold ${
                    step.done ? 'bg-emerald-600 text-white' : 'bg-white text-blue-700 border border-blue-200'
                  }`}
                >
                  {step.done ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`flex items-center gap-1 text-sm font-bold ${step.done ? 'text-emerald-800 line-through decoration-emerald-400' : 'text-slate-900'}`}>
                    <Icon className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    {step.label}
                  </span>
                  <span className="block text-[13px] text-slate-500 leading-snug">
                    {step.done ? '완료' : step.disabled ? step.disabledHint : step.desc}
                  </span>
                </span>
                {!step.done && !step.disabled && <ChevronRight className="w-4 h-4 text-blue-500 shrink-0" />}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
