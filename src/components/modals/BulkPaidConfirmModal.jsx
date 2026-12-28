import React, { useRef, useState } from 'react';
import { X, CheckCheck } from 'lucide-react';
import { formatDateLong } from '../../utils/dateFormat';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';

// 일괄 입금 대상 확인: 실행 전에 대상 호실·건수·합계 금액을 보여 주고 확인을 받는다.
// (브라우저 확인창 대신 화면 안 모달 — 일부 환경에서 확인창이 뜨지 않아 버튼이 무반응처럼 보이는 문제 방지)
export default function BulkPaidConfirmModal({ preview, ...rest }) {
  if (!preview) return null;
  // 창을 열 때마다 선택 상태를 새로 시작 (체크 없음)
  return (
    <BulkPaidConfirmDialog
      key={`${preview.yearMonth}:${preview.items.map((row) => row.id).join(',')}`}
      preview={preview}
      {...rest}
    />
  );
}

function BulkPaidConfirmDialog({ preview, processing, todayStr, onCancel, onConfirm }) {
  const { monthLabel, items } = preview;
  // 호실별 체크: 통장을 확인하지 않은 호실이 기록되지 않도록 체크 없이 시작. 체크한 호실만 건수·합계·처리 대상에 반영
  const [selectedIds, setSelectedIds] = useState([]);
  const selectedSet = new Set(selectedIds);
  const selectedItems = items.filter((row) => selectedSet.has(row.id));
  const selectedCount = selectedItems.length;
  const selectedTotal = selectedItems.reduce((sum, row) => sum + row.amount, 0);
  // 전체 선택은 납부일이 지났거나 오늘인 호실만. 납부일 전 호실은 하나씩 체크
  const dueIds = items.filter((row) => row.isDue).map((row) => row.id);
  const dueSelectedCount = dueIds.filter((id) => selectedSet.has(id)).length;
  const allSelected = dueIds.length > 0 && dueSelectedCount === dueIds.length;
  const toggleOne = (id) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  const toggleAll = () => setSelectedIds((prev) => (allSelected ? [] : [...new Set([...prev, ...dueIds])]));
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  // Esc(포커스 위치 무관, 처리 중에는 닫지 않음)·Tab 순환·첫 포커스 '취소'·닫힐 때 포커스 복귀
  useDialogKeyboard(dialogRef, { onEscape: onCancel, busy: processing, initialFocusRef: cancelRef });

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="일괄 입금 대상 확인"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-sm font-semibold text-emerald-700 break-keep">{monthLabel} 선택 호실 일괄 입금 기록</span>
            <h2 className="text-lg font-bold text-slate-900">입금 처리 대상 확인</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="bg-emerald-50 rounded-2xl py-2.5">
            <div className="text-[13px] font-semibold text-emerald-700">선택 호실</div>
            <div
              className="text-lg font-extrabold text-emerald-900 tabular-nums"
              data-testid="bulk-paid-count"
              aria-live="polite"
            >
              {selectedCount}개
              {selectedCount !== items.length && (
                <span className="text-sm font-bold text-emerald-700"> / {items.length}</span>
              )}
            </div>
          </div>
          <div className="bg-emerald-50 rounded-2xl py-2.5">
            <div className="text-[13px] font-semibold text-emerald-700">합계 금액</div>
            <div
              className="text-lg font-extrabold text-emerald-900 tabular-nums"
              data-testid="bulk-paid-total"
              aria-live="polite"
            >
              {selectedTotal.toLocaleString()}원
            </div>
          </div>
        </div>

        <p className="text-[15px] leading-snug font-semibold text-slate-800 break-keep">
          통장에서 입금을 확인한 호실만 체크해 주세요.
        </p>

        <div className="space-y-1.5">
          <label className="min-h-[44px] flex items-center gap-2 px-1 text-sm font-bold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allSelected}
              ref={(el) => {
                if (el) el.indeterminate = selectedCount > 0 && !allSelected;
              }}
              onChange={toggleAll}
              disabled={processing || dueIds.length === 0}
              aria-label="납부일 경과·당일 호실 전체 선택"
              className="w-5 h-5 accent-emerald-600 cursor-pointer"
            />
            <span className="break-keep">
              전체 선택 <span className="whitespace-nowrap">(납부일 경과·당일만)</span>
            </span>
            <span className="font-semibold text-slate-500 tabular-nums whitespace-nowrap">
              {dueSelectedCount}/{dueIds.length}
            </span>
          </label>
          <p data-testid="bulk-paid-select-hint" className="px-1 text-[13px] text-slate-600 break-keep">
            {dueIds.length === 0 ? '납부일이 지났거나 오늘인 호실이 없습니다. ' : ''}
            납부일 전 호실은 하나씩 체크해 주세요.
          </p>
          <ul
            aria-label="일괄 입금 대상 호실"
            className="break-keep border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-[34vh] overflow-y-auto"
          >
            {items.map((row) => {
              const checked = selectedSet.has(row.id);
              return (
                <li key={row.id}>
                  <label
                    className={`min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm cursor-pointer ${
                      checked ? 'bg-emerald-50' : ''
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOne(row.id)}
                        disabled={processing}
                        aria-label={`${row.unitNo} ${row.companyName} 선택`}
                        className="w-5 h-5 shrink-0 accent-emerald-600 cursor-pointer"
                      />
                      <span className="min-w-0">
                        <span className="block font-bold break-words text-slate-900">
                          {row.unitNo} · {row.companyName}
                        </span>
                        <span className="block text-[13px] text-slate-500">
                          {row.statusLabel}
                          {row.isPartial ? ' · 일부 입금 잔액' : ''}
                        </span>
                        {row.pendingFeeNames?.length > 0 && (
                          <span className="block text-[13px] font-semibold text-amber-800">
                            관리비 확인 필요: {row.pendingFeeNames.join('·')} 0원
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="font-bold whitespace-nowrap tabular-nums text-slate-900">
                      {row.amount.toLocaleString()}원
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="text-[13px] leading-relaxed text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 tabular-nums break-keep">
          입금일은 오늘({formatDateLong(todayStr)}), 입금액은 각 호실의 남은 금액(일부 입금 호실은{' '}
          <span className="whitespace-nowrap">잔액)으로</span>{' '}
          기록됩니다. 처음에는 체크된 호실이 없고, 체크한 호실만 처리됩니다.{' '}
          <span className="whitespace-nowrap">'기록 없음'·입주 전 호실</span>과 이미 입금완료된 호실은 대상에서 제외했습니다.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            ref={cancelRef}
            onClick={onCancel}
            disabled={processing}
            className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[15px] font-bold rounded-xl transition disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => onConfirm(selectedIds)}
            disabled={processing || selectedCount === 0}
            className="min-h-[44px] px-2 py-2.5 leading-tight break-keep bg-emerald-700 hover:bg-emerald-800 text-white text-[15px] font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700"
          >
            <CheckCheck className="w-4 h-4 shrink-0" />
            <span>{processing
                ? '처리 중...'
                : selectedCount === 0
                ? '호실을 선택하세요'
                : `${selectedCount}개 호실 입금 완료로 기록`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
