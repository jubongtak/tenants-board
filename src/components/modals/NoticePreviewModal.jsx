import React, { useRef, useState } from 'react';
import { Copy, Megaphone, X } from 'lucide-react';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';

// 입주사 공지 문구: 바로 복사하지 않고 미리보기에서 확인·수정한 뒤 [복사]
export default function NoticePreviewModal({ preview, onClose, onCopy }) {
  if (!preview) return null;
  return <NoticePreviewDialog preview={preview} onClose={onClose} onCopy={onCopy} />;
}

function NoticePreviewDialog({ preview, onClose, onCopy }) {
  const dialogRef = useRef(null);
  const textRef = useRef(null);
  const [text, setText] = useState(preview.text || '');
  const [copying, setCopying] = useState(false);
  useDialogKeyboard(dialogRef, { onEscape: onClose, busy: copying, initialFocusRef: textRef });

  async function handleCopy() {
    if (copying) return;
    setCopying(true);
    try {
      await onCopy?.(text);
    } finally {
      setCopying(false);
    }
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !copying) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notice-preview-title"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
              <Megaphone className="w-3.5 h-3.5" />
              입주사 공지 문구 미리보기
            </span>
            <h2 id="notice-preview-title" className="text-lg font-bold text-slate-900">
              대상 입주사 {preview.count}곳
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={copying}
            aria-label="닫기"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[11px] text-slate-500 shrink-0">
          일시·내용을 채운 뒤 복사할 수 있습니다. 여기서 고친 내용은 복사에만 쓰이고 저장되지 않습니다.
        </p>
        <label htmlFor="notice-preview-text" className="sr-only">
          공지 문구
        </label>
        <textarea
          id="notice-preview-text"
          ref={textRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          className="w-full min-h-0 flex-1 px-3 py-2.5 text-sm leading-relaxed bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />

        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={copying}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={copying || !text.trim()}
            className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            <Copy className="w-4 h-4" />
            {copying ? '복사 중...' : '복사'}
          </button>
        </div>
      </div>
    </div>
  );
}
