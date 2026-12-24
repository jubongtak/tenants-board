import React, { useRef } from 'react';
import { BookOpen, X } from 'lucide-react';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { GUIDE_SECTIONS } from '../../data/guide';

export default function GuideModal({ open, onClose }) {
  if (!open) return null;
  return <GuideDialog onClose={onClose} />;
}

function GuideDialog({ onClose }) {
  const dialogRef = useRef(null);
  useDialogKeyboard(dialogRef, {
    onEscape: onClose,
    // 메뉴 서랍 안 항목은 닫힐 때 사라지므로 ☰ 메뉴 버튼으로 포커스를 돌려줌
    returnFocusFallback: () => document.querySelector('button[data-nav-menu-button]'),
  });
  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-modal-title"
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <h2 id="guide-modal-title" className="inline-flex items-center gap-1.5 text-lg font-bold text-slate-900">
            <BookOpen className="w-5 h-5 text-blue-600" />
            이용 가이드
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto space-y-4 pr-0.5">
          {GUIDE_SECTIONS.map((section, sectionIndex) => (
            <section
              key={section.id}
              data-testid={`guide-section-${section.id}`}
              aria-labelledby={`guide-section-${section.id}-title`}
              className="space-y-2"
            >
              <h3
                id={`guide-section-${section.id}-title`}
                className="text-sm font-extrabold text-blue-700 tracking-tight"
              >
                {sectionIndex + 1}. {section.title}
              </h3>
              {section.items.map((item) => (
                <article key={item.q} className="border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
                  <h4 className="text-[15px] font-bold text-slate-900">Q. {item.q}</h4>
                  <ul className="space-y-1 text-[15px] text-slate-600 leading-relaxed list-disc pl-4">
                    {item.a.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </section>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 w-full min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-[15px] font-bold text-slate-700"
        >
          확인
        </button>
      </div>
    </div>
  );
}
