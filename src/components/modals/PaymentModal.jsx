import React, { useMemo, useRef } from 'react';
import ModalNightHeader from './ModalNightHeader';
import PendingFeeNotice from '../PendingFeeNotice';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { RotateCcw, CalendarCheck, CheckCircle2, AlertTriangle } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import { formatKoreanAmountPreview, getPartialPaymentInfo } from '../../utils/leaseHelpers';
import {
  formatAmountInput,
  parseAmountInput,
  AMOUNT_INPUT_PROPS,
} from '../../utils/amountInput';
import { formatDateLong, formatMonthDay } from '../../utils/dateFormat';

// 3×2: 1행 증가, 2행 감소 (0원 아래로는 내려가지 않음 · adjustPaidAmount)
const PAID_AMOUNT_STEPS = [
  { label: '+10만', delta: 100000 },
  { label: '+5만', delta: 50000 },
  { label: '+1만', delta: 10000 },
  { label: '-10만', delta: -100000 },
  { label: '-5만', delta: -50000 },
  { label: '-1만', delta: -10000 },
];

function getScheduledDateStr(paymentModalItem) {
  const ym = paymentModalItem?.currentPayment?.year_month;
  const day = Number(paymentModalItem?.activeLease?.payment_day || 0);
  if (!ym || !day) return '';
  const parts = String(ym).split('-');
  if (parts.length !== 2) return '';
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!year || !month) return '';
  const lastDay = new Date(year, month, 0).getDate();
  const clampedDay = Math.min(Math.max(day, 1), lastDay);
  return `${year}-${String(month).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export default function PaymentModal({
  statusKey = null,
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
  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);
  const dialogRef = useRef(null);
  // Esc 닫기·Tab 순환·포커스 복귀. 저장 중에는 닫지 않음. 위에 확인창이 뜨면 확인창만 반응
  useDialogKeyboard(dialogRef, {
    onEscape: onClose,
    busy: savingPayment,
    inputValue: [paidDateInput, String(paidAmountInput)],
  });

  if (!paymentModalItem) return null;

  const isAlreadyPaid = Boolean(paymentModalItem.currentPayment?.is_paid);
  const expectedTotal = Number(paymentModalItem.currentPayment?.total_amount || 0);
  const numericPaidAmount = paidAmountInput === '' ? 0 : Number(paidAmountInput);
  const safePaidAmount = Number.isNaN(numericPaidAmount) ? 0 : numericPaidAmount;
  // 일부 입금된 달: 입력칸은 '이번 입금액', 저장 시 이전 입금액과 합산
  const partialInfo = getPartialPaymentInfo(paymentModalItem.currentPayment);
  const previousPaid = partialInfo?.paidAmount || 0;
  const diffAmount = previousPaid + safePaidAmount - expectedTotal;

  const moveInDate = paymentModalItem.activeLease?.move_in_date || '';
  const scheduledDate = getScheduledDateStr(paymentModalItem);

  const dateQuickPresets = [
    { label: '오늘', value: todayStr },
    ...(scheduledDate && scheduledDate !== todayStr
      ? [{ label: `약정일(${formatMonthDay(scheduledDate)})`, value: scheduledDate }]
      : []),
    ...(moveInDate && moveInDate !== todayStr && moveInDate !== scheduledDate
      ? [{ label: `입주일(${formatMonthDay(moveInDate)})`, value: moveInDate }]
      : []),
  ];

  // 입금액 상태는 number('' 허용)로 유지, 화면에는 천 단위 쉼표로 표시
  function adjustPaidAmount(delta) {
    setPaidAmountInput(Math.max(0, safePaidAmount + delta));
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        onSubmit={onConfirmPayment}
        className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto"
      >
        <ModalNightHeader
          eyebrow={`${APP_NAME} · 수납 처리`}
          title={`${paymentModalItem.unit_no} ${paymentModalItem.tenant?.company_name || ''}`}
          titleId="payment-modal-title"
          statusKey={statusKey}
          onClose={onClose}
        >
          <p className="text-sm text-[#A9B7D6] mt-0.5">
            {currentMonthLabel} 청구액{' '}
            <strong className="text-white">{expectedTotal.toLocaleString()}원</strong>
          </p>
          {paymentModalItem.statusLabel && (
            <p className="text-[13px] text-[#A9B7D6] mt-0.5">
              <span className="whitespace-nowrap">
                현재 상태 <strong className="text-white">{paymentModalItem.statusLabel}</strong>
              </span>
              {/* 날짜(12월 5일 등)가 중간에서 끊기지 않게 계산서 문구는 한 덩어리로 줄바꿈 */}
              {paymentModalItem.taxStatusText ? (
                <>
                  {' · '}
                  <span className="whitespace-nowrap">{paymentModalItem.taxStatusText}</span>
                </>
              ) : null}
            </p>
          )}
        </ModalNightHeader>

        <PendingFeeNotice names={paymentModalItem.pendingFeeNames} />

        <div className="space-y-3 text-[15px]">
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="payment-paid-date" className="font-semibold text-slate-700">입금 확인일 *</label>
              <span className="inline-flex items-center gap-1 text-[13px] text-slate-500">
                <CalendarCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>빠른 날짜 선택</span>
              </span>
            </div>

            <input
              id="payment-paid-date"
              type="date"
              value={paidDateInput}
              onChange={(e) => setPaidDateInput(e.target.value)}
              required
              className="min-h-[44px] w-full px-3 py-2 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {dateQuickPresets.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {dateQuickPresets.map((preset) => {
                  const active = paidDateInput === preset.value;
                  return (
                    <button
                      key={`${preset.label}-${preset.value}`}
                      type="button"
                      onClick={() => setPaidDateInput(preset.value)}
                      className={`min-h-[44px] px-2.5 py-1 rounded-lg text-[13px] font-semibold border transition cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50 hover:text-blue-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="payment-paid-amount" className="font-semibold text-slate-700">
                {partialInfo ? '이번 입금액 (원)' : '실제 입금액 (원)'}
              </label>
              <span className="text-sm font-bold text-blue-700 tabular-nums">
                {formatKoreanAmountPreview(paidAmountInput)}
              </span>
            </div>

            {partialInfo && (
              <p
                data-testid="payment-partial-info"
                className="text-[13px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 tabular-nums"
              >
                이전 일부 입금 {partialInfo.paidAmount.toLocaleString()}원
                {paymentModalItem.currentPayment?.paid_date
                  ? ` (${formatMonthDay(paymentModalItem.currentPayment.paid_date)})`
                  : ''}{' '}
                · 남은 금액 {partialInfo.balance.toLocaleString()}원
              </p>
            )}

            <div className="flex items-center gap-1.5">
              <input
                id="payment-paid-amount"
                {...AMOUNT_INPUT_PROPS}
                aria-label={partialInfo ? '이번 입금액 (원)' : '실제 입금액 (원)'}
                value={formatAmountInput(paidAmountInput)}
                onChange={(e) => setPaidAmountInput(parseAmountInput(e.target.value))}
                required
                className="min-h-[44px] w-full px-3 py-2 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setPaidAmountInput(partialInfo ? partialInfo.balance : expectedTotal)}
                title={partialInfo ? '남은 금액으로 맞추기' : '청구액으로 맞추기'}
                className="min-h-[44px] px-2 py-2 text-[13px] font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{partialInfo ? '남은 금액' : '청구액'}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {PAID_AMOUNT_STEPS.map((step) => (
                <button
                  key={step.label}
                  type="button"
                  onClick={() => adjustPaidAmount(step.delta)}
                  className={`min-h-[44px] px-2 py-1 rounded-md text-[13px] font-semibold border transition cursor-pointer ${
                    step.delta > 0
                      ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {step.label}
                </button>
              ))}
            </div>

            {/* 좁은 폭에서 단어 중간이 끊기지 않게: 라벨은 한 줄 고정, 오른쪽 문구는 단어 단위로 줄바꿈 */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[13px] pt-0.5">
              <span className="shrink-0 whitespace-nowrap text-slate-500">청구액 대비 차이</span>
              {diffAmount === 0 ? (
                <span className="inline-flex items-center gap-1 break-keep text-right font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>청구액과 일치</span>
                </span>
              ) : diffAmount > 0 ? (
                <span className="break-keep text-right font-semibold text-blue-700 tabular-nums">
                  +{diffAmount.toLocaleString()}원 초과 입금
                </span>
              ) : (
                <span className="break-keep text-right font-semibold text-amber-700 tabular-nums">
                  남은 금액 {Math.abs(diffAmount).toLocaleString()}원 · 일부 입금으로 기록
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 선청구 발행 호실 안내: 화면 하단 고정 대신 버튼 위 일반 흐름에 배치 (좁은 화면에서 버튼 가림 방지) */}
        {paymentModalItem.preBillingInfo?.isBilled && (
          <div className="bg-amber-900 text-amber-50 text-sm rounded-2xl px-4 py-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              이미 {formatDateLong(paymentModalItem.preBillingInfo.billedDate, undefined, '선발행일')}에{' '}
              <strong>청구 세금계산서</strong>가 발행된 건입니다. 입금 처리만 진행되며 계산서를 다시 발행하지 않습니다.
            </span>
          </div>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="submit"
            disabled={savingPayment}
            className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white text-[15px] font-bold rounded-xl transition cursor-pointer"
          >
            {savingPayment
              ? '저장 중...'
              : isAlreadyPaid
              ? '입금내역 수정 저장'
              : diffAmount < 0
              ? '일부 입금으로 기록하기'
              : '입금 완료로 기록하기'}
          </button>

          {(isAlreadyPaid || partialInfo) && (
            <button
              type="button"
              disabled={savingPayment}
              onClick={onCancelPayment}
              className="w-full min-h-[44px] py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-bold rounded-xl transition cursor-pointer"
            >
              {partialInfo ? '일부 입금 기록 취소 (입금 전 상태로 되돌리기)' : '입금 취소 (입금 전 상태로 되돌리기)'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}