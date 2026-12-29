import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { connectAppDialogHost } from '../utils/appDialog';
import useDialogKeyboard from '../hooks/useDialogKeyboard';

const AUTO_HIDE_MS = 4000;

// 안내 배너는 화면 위에 떠 있으므로 라이트·다크 모두 불투명 배경 사용.
// theme-keep: 다크 자동 변환(반투명 틴트)에서 제외하고 아래 dark: 색을 직접 지정
const NOTICE_TONE = {
  error: {
    box: 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950 dark:border-rose-700 dark:text-rose-100',
    Icon: AlertTriangle,
    icon: 'text-rose-600 dark:text-rose-300',
  },
  warning: {
    box: 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950 dark:border-amber-700 dark:text-amber-100',
    Icon: AlertTriangle,
    icon: 'text-amber-600 dark:text-amber-300',
  },
  info: {
    box: 'bg-slate-900 border-slate-900 text-white dark:bg-slate-800 dark:border-slate-600',
    Icon: Info,
    icon: 'text-sky-300',
  },
  success: {
    box: 'bg-slate-900 border-slate-900 text-white dark:bg-slate-800 dark:border-slate-600',
    Icon: CheckCircle2,
    icon: 'text-emerald-300',
  },
};

const NOTICE_GAP_PX = 8;

// 화면 상단에 고정된 헤더(data-notice-anchor) 중 가장 아래 끝 위치 → 배너가 헤더를 덮지 않게 그 아래에 띄움
function getNoticeTop() {
  let bottom = 0;
  document.querySelectorAll('[data-notice-anchor]').forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.height > 0 && rect.top < window.innerHeight) bottom = Math.max(bottom, rect.bottom);
  });
  return Math.max(0, Math.round(bottom)) + NOTICE_GAP_PX;
}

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
    preview = null,
    requireReason = null,
    action = null,
  } = options;
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef(null);
  const firstFieldRef = useRef(null);
  const busyRef = useRef(false);

  const textMatches = !requireText || typed.trim() === String(requireText).trim();
  const inputReady = textMatches && (!requireReason || Boolean(reason.trim()));
  const canConfirm = inputReady && !busy;

  const cancel = useCallback(() => {
    if (busyRef.current) return;
    onDone(false);
  }, [onDone]);

  const confirm = useCallback(async () => {
    if (busyRef.current || !inputReady) return;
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
  }, [action, onDone, inputReady]);

  // Esc·휴대폰 뒤로가기(포커스 위치 무관, 처리 중 제외)·Tab 순환·첫 포커스(입력칸 또는 취소)·닫힐 때 포커스 복귀
  useDialogKeyboard(dialogRef, { onEscape: cancel, busy, initialFocusRef: firstFieldRef });

  function handleKeyDown(e) {
    // 문구 입력칸에서 Enter: 일치할 때만 확인
    if (e.key === 'Enter' && requireText && e.target?.tagName === 'INPUT') {
      e.preventDefault();
      if (canConfirm) confirm();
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
        <p id={descId} className={`text-[15px] leading-relaxed text-slate-700 whitespace-pre-line ${preview ? 'break-keep' : ''}`}>
          {message}
        </p>

        {preview && (
          <div data-testid="confirm-preview" className="border border-slate-200 rounded-2xl overflow-hidden">
            <p className="px-3.5 py-2.5 bg-slate-50 text-[15px] font-bold text-slate-900 tabular-nums break-keep">
              {preview.summary}
            </p>
            <ul
              tabIndex={0}
              aria-label="대상 미리보기"
              className="max-h-36 overflow-y-auto divide-y divide-slate-100 border-t border-slate-200"
            >
              {preview.rows.map((row) => (
                <li key={row.key} className="px-3.5 py-2 flex items-baseline justify-between gap-3 tabular-nums">
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold text-slate-900">{row.label}</span>
                    <span className="block text-[13px] text-slate-500 break-keep">{row.note}</span>
                  </span>
                  <span className="shrink-0 text-[15px] font-semibold text-slate-900 whitespace-nowrap">
                    {row.amount.toLocaleString()}원
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {requireReason && (
          <div className="space-y-1.5">
            <label htmlFor={`${titleId}-reason`} className="block text-sm font-semibold text-slate-700">
              {requireReason.label}
            </label>
            <textarea
              id={`${titleId}-reason`}
              data-testid="confirm-reason"
              rows={2}
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={busy}
              required
              aria-describedby={`${titleId}-reason-hint`}
              placeholder={requireReason.placeholder}
              className="min-h-[44px] w-full px-3 py-2.5 border border-slate-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            />
            <p id={`${titleId}-reason-hint`} className="text-[13px] text-slate-500 break-keep">
              {requireReason.hint}
            </p>
          </div>
        )}

        {requireText && (
          <div className="space-y-1.5">
            <label htmlFor={`${titleId}-input`} className="block text-sm font-semibold text-slate-700">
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
              className="min-h-[44px] w-full px-3 py-2.5 border border-slate-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
            />
            {typed && !textMatches && (
              <p className="text-[13px] font-medium text-rose-600">입력한 내용이 일치하지 않습니다.</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            ref={requireText ? undefined : firstFieldRef}
            onClick={cancel}
            disabled={busy}
            className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[15px] font-bold rounded-xl transition disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={!canConfirm}
            aria-disabled={!canConfirm}
            className={`min-h-[44px] py-2.5 text-white text-[15px] font-bold rounded-xl transition disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 disabled:cursor-not-allowed ${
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
  const timersRef = useRef(new Map());
  const noticeStackRef = useRef(null);
  const hasNotices = notices.length > 0;

  // 배너가 떠 있는 동안 헤더 높이·스크롤·화면 크기 변화에 맞춰 위치 갱신
  useLayoutEffect(() => {
    if (!hasNotices) return undefined;
    let frame = 0;
    // 상태 대신 DOM 스타일을 직접 갱신 (첫 페인트 전에 위치를 맞춰 헤더 위에 잠깐 겹치는 일 없음)
    const apply = () => {
      if (noticeStackRef.current) noticeStackRef.current.style.top = `${getNoticeTop()}px`;
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    document.querySelectorAll('[data-notice-anchor]').forEach((el) => observer?.observe(el));
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [hasNotices]);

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
    request.resolve(result);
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
          className="fixed inset-x-3 sm:inset-x-auto sm:right-4 sm:w-96 z-[80] space-y-2"
          ref={noticeStackRef}
          style={{ top: 12 }}
          data-testid="app-notice-stack"
          aria-live="assertive"
        >
          {notices.map((notice) => {
            const tone = NOTICE_TONE[notice.tone] || NOTICE_TONE.error;
            const { Icon } = tone;
            return (
              <div
                key={notice.id}
                role={notice.tone === 'error' || notice.tone === 'warning' ? 'alert' : 'status'}
                className={`theme-keep flex items-start gap-2 px-3.5 py-3 rounded-2xl border shadow-lg text-[15px] ${tone.box}`}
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
                  className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-1 -m-1 rounded-full opacity-70 hover:opacity-100 shrink-0"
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
