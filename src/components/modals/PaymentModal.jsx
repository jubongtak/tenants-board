import React from 'react';
import { X } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';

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

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={onConfirmPayment}
        className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-emerald-600">
              {APP_NAME} · {currentMonthLabel} 월세 수납 처리
            </span>
            <h2 className="text-lg font-bold text-slate-900">
              {paymentModalItem.unit_no} · {paymentModalItem.tenant?.company_name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl space-y-1">
          <div>
            청구 기준 합계:{' '}
            <strong className="text-slate-900">
              {Number(paymentModalItem.currentPayment?.total_amount || 0).toLocaleString()}원
            </strong>{' '}
            (공급가{' '}
            {Number(paymentModalItem.currentPayment?.supply_amount || 0).toLocaleString()}원 + VAT{' '}
            {Number(paymentModalItem.currentPayment?.vat_amount || 0).toLocaleString()}원)
          </div>
          {paymentModalItem.activeLease?.payment_day && (
            <div className="text-slate-600">
              약정 납부일: 매월 {paymentModalItem.activeLease.payment_day}일
            </div>
          )}
          {paymentModalItem.activeLease?.move_in_date && (
            <div className="text-purple-700">
              입주일 참고: {paymentModalItem.activeLease.move_in_date}
            </div>
          )}
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              실제 입금일 선택 (입주일·과거 날짜 지정 가능)
            </label>
            <input
              type="date"
              value={paidDateInput}
              onChange={(e) => setPaidDateInput(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">실제 입금액 (원)</label>
            <input
              type="number"
              value={paidAmountInput}
              onChange={(e) => setPaidAmountInput(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="submit"
            disabled={savingPayment}
            className="w-full min-h-[44px] py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition"
          >
            {savingPayment ? '저장 중...' : '입금완료 저장하기'}
          </button>

          {paymentModalItem.currentPayment?.is_paid && (
            <button
              type="button"
              onClick={onCancelPayment}
              disabled={savingPayment}
              className="w-full min-h-[40px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-xl transition"
            >
              입금대기 상태로 되돌리기
            </button>
          )}
        </div>
      </form>
    </div>
  );
}