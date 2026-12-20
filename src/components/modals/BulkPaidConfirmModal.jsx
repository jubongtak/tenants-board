import React, { useRef } from 'react';
import { X, CheckCheck } from 'lucide-react';
import { formatDateLong } from '../../utils/dateFormat';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';

// 일괄 입금 대상 확인: 실행 전에 대상 호실·건수·합계 금액을 보여 주고 확인을 받는다.
// (브라우저 확인창 대신 화면 안 모달 — 일부 환경에서 확인창이 뜨지 않아 버튼이 무반응처럼 보이는 문제 방지)
export default function BulkPaidConfirmModal({ preview, ...rest }) {
  if (!preview) return null;
  return <BulkPaidConfirmDialog preview={preview} {...rest} />;
}

function BulkPaidConfirmDialog({ preview, processing, todayStr, onCancel, onConfirm }) {
  const { monthLabel, items, totalAmount } = preview;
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
            <span className="text-xs font-semibold text-emerald-700">{monthLabel} 일괄 입금</span>
            <h2 className="text-lg font-bold text-slate-900">입금 처리 대상 확인</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            aria-label="닫기"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="bg-emerald-50 rounded-2xl py-2.5">
            <div className="text-[11px] font-semibold text-emerald-700">대상 호실</div>
            <div className="text-lg font-extrabold text-emerald-900" data-testid="bulk-paid-count">
              {items.length}개
            </div>
          </div>
          <div className="bg-emerald-50 rounded-2xl py-2.5">
            <div className="text-[11px] font-semibold text-emerald-700">합계 금액</div>
            <div className="text-lg font-extrabold text-emerald-900" data-testid="bulk-paid-total">
              {totalAmount.toLocaleString()}원
            </div>
          </div>
        </div>

        <ul
          aria-label="일괄 입금 대상 호실"
          className="border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-[40vh] overflow-y-auto"
        >
          {items.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">
                  {row.unitNo} · {row.companyName}
                </div>
                <div className="text-[11px] text-slate-500">{row.statusLabel}</div>
              </div>
              <div className="font-bold text-slate-900 whitespace-nowrap">
                {row.amount.toLocaleString()}원
              </div>
            </li>
          ))}
        </ul>

        <p className="text-[11px] leading-relaxed text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5">
          입금일은 오늘({formatDateLong(todayStr)}), 입금액은 각 호실의 청구 금액으로 기록됩니다. '기록
          없음' 호실과 이미 입금완료된 호실은 대상에서 제외했습니다.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            ref={cancelRef}
            onClick={onCancel}
            disabled={processing}
            className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold rounded-xl transition disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={processing}
            className="min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
          >
            <CheckCheck className="w-4 h-4" />
            <span>{processing ? '처리 중...' : `${items.length}개 호실 입금완료`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
