import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import { formatKoreanAmountPreview } from '../../utils/leaseHelpers';

const PAID_AMOUNT_STEPS = [
  { label: '+10만', delta: 100000 },
  { label: '+1만', delta: 10000 },
  { label: '-1만', delta: -10000 },
];

export default function PaymentModal({
  paymentModalItem,
  currentMonthLabel,
  paidDateInput,
  setPaidDateInput,
  paidAmountInput,
  setPaidAmountInput,
  savingPayment,
  onClose,
  onConfirmPayment,
  onCancelPayment,
}) {
  if (!paymentModalItem) return null;

  const isAlreadyPaid = Boolean(paymentModalItem.currentPayment?.is_paid);
  const expectedTotal = Number(paymentModalItem.currentPayment?.total_amount || 0);

  function adjustPaidAmount(delta) {
    const current = Number(paidAmountInput || 0);
    const safeCurrent = Number.isNaN(current) ? 0 : current;
    setPaidAmountInput(String(Math.max(0, safeCurrent + delta)));
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={onConfirmPayment}
        className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-blue-600">{APP_NAME} · 수납 처리</span>
            <h2 className="text-lg font-bold text-slate-900">
              {paymentModalItem.unit_no} {paymentModalItem.tenant?.company_name || ''}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentMonthLabel} 청구액 {expectedTotal.toLocaleString()}원
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">입금 확인일 *</label>
            <input
              type="date"
              value={paidDateInput}
              onChange={(e) => setPaidDateInput(e.target.value)}
              required
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-slate-700">실제 입금액 (원)</label>
              <span className="text-xs font-bold text-blue-700 tabular-nums">
                {formatKoreanAmountPreview(paidAmountInput)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="0"
                step="1000"
                value={paidAmountInput}
                onChange={(e) => setPaidAmountInput(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setPaidAmountInput(String(expectedTotal))}
                title="청구액으로 맞추기"
                className="px-2 py-2 text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>청구액</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              {PAID_AMOUNT_STEPS.map((step) => (
                <button
                  key={step.label}
                  type="button"
                  onClick={() => adjustPaidAmount(step.delta)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
                    step.delta > 0
                      ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {step.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="submit"
            disabled={savingPayment}
            className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition cursor-pointer"
          >
            {savingPayment
              ? '저장 중...'
              : isAlreadyPaid
              ? '입금내역 수정 저장'
              : '입금완료 처리하기'}
          </button>

          {isAlreadyPaid && (
            <button
              type="button"
              disabled={savingPayment}
              onClick={onCancelPayment}
              className="w-full min-h-[40px] py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              입금 취소 (미납으로 되돌리기)
            </button>
          )}
        </div>
      </form>
    </div>
  );
}