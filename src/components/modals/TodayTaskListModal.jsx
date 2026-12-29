import React, { useRef } from 'react';
import { ChevronRight, ListChecks, X } from 'lucide-react';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { formatMonthDay } from '../../utils/dateFormat';

function formatYearMonthLabel(yearMonth, todayYm) {
  const [y, m] = String(yearMonth || '').split('-').map(Number);
  if (!y || !m) return '';
  const [ty] = String(todayYm || '').split('-').map(Number);
  return y === ty ? `${m}월분` : `${y}년 ${m}월분`;
}

// 오늘 할 일 건수를 눌렀을 때: 대상 [호실 / 월 / 상태] 목록, 줄을 누르면 해당 월·필터로 이동
export default function TodayTaskListModal({ task, items, todayStr, onClose, onSelectItem }) {
  if (!task) return null;
  return (
    <TodayTaskListDialog task={task} items={items || []} todayStr={todayStr} onClose={onClose} onSelectItem={onSelectItem} />
  );
}

function TodayTaskListDialog({ task, items, todayStr, onClose, onSelectItem }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  // 줄을 눌러 호실로 이동할 때는 닫힌 뒤 '오늘 할 일' 버튼으로 포커스를 되돌리지 않음 (호실로 이동)
  const restoreFocusRef = useRef(true);
  // Esc 닫기(포커스 위치 무관)·Tab 순환·첫 포커스(닫기)·닫힐 때 포커스 복귀
  useDialogKeyboard(dialogRef, { onEscape: onClose, initialFocusRef: closeRef, restoreFocusRef });
  const todayYm = String(todayStr || '').slice(0, 7);
  const titleId = `today-task-title-${task.key}`;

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
        aria-labelledby={titleId}
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="text-sm font-semibold text-blue-700">
              오늘 할 일 · {formatMonthDay(todayStr)} 기준
            </span>
            <h2 id={titleId} className="text-lg font-bold text-slate-900">
              {task.label} {items.length}건
            </h2>
          </div>
          <button
            type="button"
            ref={closeRef}
            onClick={onClose}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <p className="text-[15px] text-slate-500 bg-slate-50 rounded-xl px-3.5 py-3">
            지금 처리할 대상이 없습니다.
          </p>
        ) : (
          <>
            <p className="text-[13px] text-slate-500 break-keep shrink-0">
              줄을 누르면 해당 월로 이동해 대상 호실만 보여 줍니다.
              {task.key === 'overdue' && ' 오래 밀린 순서입니다.'}
            </p>
            <ul
              aria-label={`${task.label} 대상 목록`}
              className="border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-y-auto min-h-0"
            >
              {items.map((row) => (
                <li key={`${row.unitId}-${row.yearMonth}`}>
                  <button
                    type="button"
                    onClick={() => {
                      restoreFocusRef.current = false;
                      onSelectItem(row);
                    }}
                    className="min-h-[44px] w-full flex items-center gap-2 px-3.5 py-2.5 text-left hover:bg-slate-50 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <span className="text-[15px] font-bold text-slate-900 shrink-0">{row.unitNo}</span>
                        <span className="text-[13px] font-semibold text-blue-700 shrink-0">
                          {formatYearMonthLabel(row.yearMonth, todayYm)}
                        </span>
                        {row.companyName && (
                          <span className="text-[13px] text-slate-500 truncate">{row.companyName}</span>
                        )}
                      </div>
                      <div className="text-[13px] text-slate-600 break-keep tabular-nums">
                        {row.statusLabel}
                        {row.amount != null ? ` · ${Number(row.amount).toLocaleString()}원` : ''}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          className="shrink-0 min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[15px] font-bold rounded-xl transition inline-flex items-center justify-center gap-1.5"
        >
          <ListChecks className="w-4 h-4" />
          확인
        </button>
      </div>
    </div>
  );
}
