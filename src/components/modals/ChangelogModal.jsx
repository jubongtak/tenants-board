import React, { useRef } from 'react';
import { Sparkles, X } from 'lucide-react';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { formatDateLong } from '../../utils/dateFormat';
import { CHANGELOG_TAG_STYLES, getSortedChangelog } from '../../data/changelog';

const MENU_BUTTON_SELECTOR = 'button[data-nav-menu-button]';

// 업데이트 소식 (주요 소식만, 최신순). 메뉴에서 열기 때문에 닫히면 ☰ 메뉴 버튼으로 포커스를 돌려줌
export default function ChangelogModal({ open, onClose }) {
  if (!open) return null;
  return <ChangelogDialog onClose={onClose} />;
}

function ChangelogDialog({ onClose }) {
  const dialogRef = useRef(null);
  const entries = getSortedChangelog();
  useDialogKeyboard(dialogRef, {
    onEscape: onClose,
    returnFocusFallback: () => document.querySelector(MENU_BUTTON_SELECTOR),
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
        aria-labelledby="changelog-modal-title"
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <h2 id="changelog-modal-title" className="inline-flex items-center gap-1.5 text-lg font-bold text-slate-900">
            <Sparkles className="w-5 h-5 text-blue-600" />
            업데이트 소식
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

        <p className="shrink-0 text-sm text-slate-500">알아 두면 좋은 주요 소식만 모았어요.</p>

        <ol className="min-h-0 overflow-y-auto space-y-2.5 pr-0.5" aria-label="업데이트 소식 목록 (최신순)">
          {entries.map((entry) => (
            <li key={entry.id} className="border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 flex-wrap text-[13px]">
                <span
                  className={`px-2 py-0.5 rounded-full border font-bold ${
                    CHANGELOG_TAG_STYLES[entry.tag] || CHANGELOG_TAG_STYLES['안내']
                  }`}
                >
                  {entry.tag}
                </span>
                <time dateTime={entry.date} className="text-slate-500">
                  {formatDateLong(entry.date)}
                </time>
              </div>
              <h3 className="text-[15px] font-bold text-slate-900 break-words">{entry.title}</h3>
              <ul className="space-y-1 text-[15px] text-slate-600 leading-relaxed list-disc pl-4">
                {entry.items.map((line) => (
                  <li key={line} className="break-words">
                    {line}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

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
