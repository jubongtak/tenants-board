import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { connectAppDialogHost } from '../utils/appDialog';

const AUTO_HIDE_MS = 4000;
const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const NOTICE_TONE = {
  error: { box: 'bg-rose-50 border-rose-200 text-rose-800', Icon: AlertTriangle, icon: 'text-rose-600' },
  warning: { box: 'bg-amber-50 border-amber-200 text-amber-900', Icon: AlertTriangle, icon: 'text-amber-600' },
  info: { box: 'bg-slate-900 border-slate-900 text-white', Icon: Info, icon: 'text-sky-300' },
  success: { box: 'bg-slate-900 border-slate-900 text-white', Icon: CheckCircle2, icon: 'text-emerald-300' },
};

// 확인 모달 1개: 포커스 이동·트랩·복귀, Esc 닫기, 처리 중 중복 클릭 방지, 텍스트 일치 확인
function ConfirmDialog({ request, onDone }) {
  const { options } = request;
  const {
    title = '확인',
    message = '',
    confirmLabel = '확인',
    cancelLabel = '취소',
    tone = 'default',
    requireText = '',
    requireTextLabel = '',
    action = null,
  } = options;
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef(null);
  const firstFieldRef = useRef(null);
  const busyRef = useRef(false);

  const textMatches = !requireText || typed.trim() === String(requireText).trim();
  const canConfirm = textMatches && !busy;

  const cancel = useCallback(() => {
    if (busyRef.current) return;
    onDone(false);
  }, [onDone]);

  const confirm = useCallback(async () => {
    if (busyRef.current || !textMatches) return;
    if (!action) {
      onDone(true);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    let result = true;
    try {
      const actionResult = await action();
      if (actionResult === false) result = false;
    } finally {
      busyRef.current = false;
      onDone(result);
    }
  }, [action, onDone, textMatches]);

  // 열릴 때 첫 입력칸(텍스트 확인) 또는 첫 버튼(취소)으로 포커스
  useEffect(() => {
    const target = firstFieldRef.current;
    if (target) target.focus();
  }, []);

  // 모바일 뒤로가기: 기록(history)을 새로 쌓지 않고, 열려 있는 동안 발생한 뒤로가기는 '취소'로 처리
  useEffect(() => {
    const onPopState = () => cancel();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [cancel]);

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancel();
      return;
    }
    if (e.key === 'Enter' && requireText && e.target?.tagName === 'INPUT') {
      e.preventDefault();
      if (canConfirm) confirm();
      return;
    }
    if (e.key !== 'Tab' || !dialogRef.current) return;
    // 배경으로 포커스가 나가지 않도록 대화상자 안에서 순환
    const nodes = [...dialogRef.current.querySelectorAll(FOCUSABLE)];
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  const isDanger = tone === 'danger';
  const titleId = `app-dialog-title-${request.id}`;
  const descId = `app-dialog-desc-${request.id}`;

  return (
    <div
      translate="no"
      className="fixed inset-0 z-[70] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onMouseDown={(e) => {
        // 바깥(배경) 클릭은 취소로 처리. 처리 중에는 무시
        if (e.target === e.currentTarget) cancel();
      }}
    >
      <div
        ref={dialogRef}
        role={isDanger ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        aria-busy={busy || undefined}
        onKeyDown={handleKeyDown}
        className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start gap-2.5">
          {isDanger && <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />}
          <h2 id={titleId} className="text-base font-bold text-slate-900">
            {title}
          </h2>
        </div>
        <p id={descId} className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
          {message}
        </p>

        {requireText && (
          <div className="space-y-1.5">
            <label htmlFor={`${titleId}-input`} className="block text-xs font-semibold text-slate-700">
              {requireTextLabel || `확인을 위해 "${requireText}"를 정확히 입력해 주세요.`}
            </label>
            <input
              id={`${titleId}-input`}
              ref={firstFieldRef}
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={busy}
              autoComplete="off"
              spellCheck={false}
              placeholder={String(requireText)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
            />
            {typed && !textMatches && (
              <p className="text-[11px] font-medium text-rose-600">입력한 내용이 일치하지 않습니다.</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            ref={requireText ? undefined : firstFieldRef}
            onClick={cancel}
            disabled={busy}
            className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold rounded-xl transition disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={!canConfirm}
            aria-disabled={!canConfirm}
            className={`min-h-[44px] py-2.5 text-white text-sm font-bold rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed ${
              isDanger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {busy ? '처리 중...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// 앱 루트에 한 번만 렌더링: 확인 모달(한 번에 하나, 대기열 순서대로)과 안내 배너
export default function AppDialogHost() {
  const [confirmQueue, setConfirmQueue] = useState([]);
  const [notices, setNotices] = useState([]);
  const returnFocusRef = useRef(new Map());
  const timersRef = useRef(new Map());

  const dismissNotice = useCallback((id) => {
    setNotices((prev) => prev.filter((n) => n.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    const disconnect = connectAppDialogHost((event) => {
      if (event.type === 'confirm') {
        // 닫힌 뒤 포커스를 돌려줄 원래 요소(대화상자를 연 버튼 등)
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        returnFocusRef.current.set(event.id, active);
        setConfirmQueue((prev) => [...prev, event]);
      } else if (event.type === 'notice') {
        // 같은 문구가 연달아 오면 하나만 표시
        setNotices((prev) =>
          prev.some((n) => n.message === event.message) ? prev : [...prev.slice(-2), event]
        );
        if (event.tone === 'info' || event.tone === 'success') {
          timers.set(
            event.id,
            setTimeout(() => {
              setNotices((prev) => prev.filter((n) => n.id !== event.id));
              timers.delete(event.id);
            }, AUTO_HIDE_MS)
          );
        }
      }
    });
    return () => {
      disconnect();
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const handleConfirmDone = useCallback((request, result) => {
    setConfirmQueue((prev) => prev.filter((r) => r.id !== request.id));
    const back = returnFocusRef.current.get(request.id);
    returnFocusRef.current.delete(request.id);
    request.resolve(result);
    if (back && typeof back.focus === 'function' && document.contains(back)) {
      setTimeout(() => back.focus(), 0);
    }
  }, []);

  const current = confirmQueue[0] || null;

  return (
    <>
      {current && (
        <ConfirmDialog
          key={current.id}
          request={current}
          onDone={(result) => handleConfirmDone(current, result)}
        />
      )}
      {notices.length > 0 && (
        <div
          className="fixed top-3 inset-x-3 sm:inset-x-auto sm:right-4 sm:w-96 z-[80] space-y-2"
          aria-live="assertive"
        >
          {notices.map((notice) => {
            const tone = NOTICE_TONE[notice.tone] || NOTICE_TONE.error;
            const { Icon } = tone;
            return (
              <div
                key={notice.id}
                role={notice.tone === 'error' || notice.tone === 'warning' ? 'alert' : 'status'}
                className={`flex items-start gap-2 px-3.5 py-3 rounded-2xl border shadow-lg text-sm ${tone.box}`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${tone.icon}`} aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  {notice.title && <div className="font-bold">{notice.title}</div>}
                  <div className="leading-relaxed whitespace-pre-line break-keep">{notice.message}</div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissNotice(notice.id)}
                  aria-label="안내 닫기"
                  className="p-1 -m-1 rounded-full opacity-70 hover:opacity-100 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
