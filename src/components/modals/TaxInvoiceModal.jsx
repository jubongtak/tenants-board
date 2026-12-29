import React, { useRef, useState } from 'react';
import ModalNightHeader from './ModalNightHeader';
import PendingFeeNotice from '../PendingFeeNotice';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { Copy, Check, AlertCircle } from 'lucide-react';
import { formatDateLong } from '../../utils/dateFormat';
import { TERM_HINTS } from '../../data/termHints';
import { needsIssuedDateAck } from '../../utils/actionGuards';

export default function TaxInvoiceModal(props) {
  if (!props.selectedInvoiceItem) return null;
  return <TaxInvoiceDialog {...props} />;
}

function TaxInvoiceDialog({
  statusKey = null,
  todayStr,
  selectedInvoiceItem,
  currentMonthLabel,
  editableTaxEmail,
  setEditableTaxEmail,
  issuedDateInput,
  setIssuedDateInput,
  copiedField,
  canEditData,
  submitting,
  onClose,
  onCopyField,
  onCopyAllPayload,
  onConfirmTaxIssued,
  onRevertTaxIssued,
}) {
  const isIssued = selectedInvoiceItem.currentPayment?.tax_invoice_status === 'issued';
  const issuedDate = selectedInvoiceItem.currentPayment?.tax_invoice_issued_date;
  // 아직 오지 않은 달: '입금 후 발행' 호실은 기록과 같이 복사도 잠금, 선청구 호실은 미리 준비할 수 있게 복사 허용
  const isFutureUnissued = selectedInvoiceItem.isFutureMonth && !isIssued;
  const isCopyBlocked = isFutureUnissued && !selectedInvoiceItem.preBillingInfo;
  // 미래 달 선청구: 예정 발행일과 다른 날짜면 확인 체크 전까지 복사·기록 잠금. 날짜를 다시 바꾸면 체크도 풀림
  const [ackedDate, setAckedDate] = useState(null);
  const scheduledIssueDate = selectedInvoiceItem.preBillingInfo?.scheduledIssueDate;
  const effectiveIssuedDate = issuedDateInput || todayStr;
  const showDateAck = needsIssuedDateAck({
    isFutureMonth: selectedInvoiceItem.isFutureMonth,
    alreadyIssued: isIssued,
    scheduledIssueDate,
    issuedDate: issuedDateInput,
    todayStr,
  });
  const isDateUnconfirmed = showDateAck && ackedDate !== effectiveIssuedDate;
  const dialogRef = useRef(null);
  // Esc 닫기(기록 중 제외)·Tab 순환·닫힐 때 포커스 복귀 (다른 창과 같은 방식)
  useDialogKeyboard(dialogRef, {
    onEscape: onClose,
    busy: submitting,
    inputValue: [editableTaxEmail, issuedDateInput],
  });

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="전자세금계산서 발행 준비"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <ModalNightHeader
          eyebrow={`${currentMonthLabel} 전자세금계산서 발행 준비`}
          title={`${selectedInvoiceItem.unit_no} · ${selectedInvoiceItem.tenant?.company_name ?? ''}`}
          statusKey={statusKey}
          onClose={onClose}
        />

        <PendingFeeNotice names={selectedInvoiceItem.pendingFeeNames} />

        <div className="bg-slate-50 rounded-2xl p-3.5 space-y-2.5 text-[15px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">사업자등록번호</span>
            <button
              type="button"
              onClick={() => onCopyField('reg', selectedInvoiceItem.tenant?.business_reg_no)}
              className="min-h-[44px] flex items-center gap-1 font-bold text-slate-900 hover:text-blue-600"
            >
              <span>{selectedInvoiceItem.tenant?.business_reg_no || '-'}</span>
              {copiedField === 'reg' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500">상호 / 대표자(담당)</span>
            <span className="font-semibold text-slate-900">
              {selectedInvoiceItem.tenant?.company_name} /{' '}
              {selectedInvoiceItem.tenant?.ceo_name || selectedInvoiceItem.tenant?.tenant_name}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="tax-invoice-email" className="text-slate-500">수신 이메일</label>
              {!editableTaxEmail && (
                <span className="flex items-center gap-1 text-[13px] text-amber-600 font-medium">
                  <AlertCircle className="w-3 h-3" /> 이메일 미등록 (입력 시 자동 저장)
                </span>
              )}
            </div>
            <input
              id="tax-invoice-email"
              type="email"
              value={editableTaxEmail}
              onChange={(e) => setEditableTaxEmail(e.target.value)}
              disabled={!canEditData}
              placeholder="예: tax@company.com"
              className="min-h-[44px] w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            />
          </div>

          {selectedInvoiceItem.preBillingInfo && (
            <div
              data-testid="tax-scheduled-issue-date"
              className="flex justify-between gap-2 px-3 py-2 rounded-xl bg-blue-50 border border-blue-100"
            >
              <span className="text-slate-600">예정 발행일 (선청구)</span>
              <span className="font-bold text-blue-700">
                {formatDateLong(selectedInvoiceItem.preBillingInfo.scheduledIssueDate)}
              </span>
            </div>
          )}

          {isIssued && (
            <div
              data-testid="tax-issued-badge"
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold"
            >
              <span className="shrink-0">발행완료</span>
              {issuedDate && <span className="text-right break-keep">{formatDateLong(issuedDate)}</span>}
            </div>
          )}
          <div className="space-y-1">
            <label htmlFor="tax-invoice-issued-date" className="block text-slate-500">계산서 발행 완료일</label>
            <input
              id="tax-invoice-issued-date"
              type="date"
              value={issuedDateInput}
              onChange={(e) => setIssuedDateInput(e.target.value)}
              disabled={!canEditData}
              className="min-h-[44px] w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            />
            {selectedInvoiceItem.preBillingInfo &&
              selectedInvoiceItem.isFutureMonth &&
              selectedInvoiceItem.currentPayment?.tax_invoice_status !== 'issued' && (
                <p data-testid="tax-future-hint" className="text-[13px] text-amber-700">
                  아직 오지 않은 달입니다. 기록하기 전에 예정 발행일과 한 번 더 확인합니다.
                </p>
              )}
            {showDateAck && (
              <label
                data-testid="tax-date-ack"
                className="min-h-[44px] flex items-start gap-2 px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-sm font-semibold text-amber-800 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={!isDateUnconfirmed}
                  onChange={(e) => setAckedDate(e.target.checked ? effectiveIssuedDate : null)}
                  className="w-5 h-5 accent-blue-600 shrink-0"
                />
                <span className="break-keep tabular-nums">
                  {effectiveIssuedDate === todayStr ? '오늘은' : '입력한 날짜는'}{' '}
                  <span className="whitespace-nowrap">{formatDateLong(effectiveIssuedDate)}</span>, 예정 발행일은{' '}
                  <span className="whitespace-nowrap">{formatDateLong(scheduledIssueDate)}입니다.</span> 이 날짜로 발행하는 것이 맞는지 확인했습니다.
                </span>
              </label>
            )}
          </div>

          <div className="border-t border-slate-200 pt-2 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">공급가액</span>
              <span className="font-semibold">
                {Number(selectedInvoiceItem.currentPayment?.supply_amount || 0).toLocaleString()}원
              </span>
            </div>
            <p className="text-[13px] text-slate-500">{TERM_HINTS.supply_amount}</p>
            <div className="flex justify-between">
              <span className="text-slate-500">부가세 (10%)</span>
              <span className="font-semibold">
                {Number(selectedInvoiceItem.currentPayment?.vat_amount || 0).toLocaleString()}원
              </span>
            </div>
            <div className="flex justify-between text-[15px] font-bold text-blue-700 pt-1">
              <span>합계금액</span>
              <span>
                {Number(selectedInvoiceItem.currentPayment?.total_amount || 0).toLocaleString()}원
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {selectedInvoiceItem.isFutureMonth && (
            <p
              data-testid="tax-copy-future-hint"
              id="tax-copy-future-hint"
              className="text-[13px] text-amber-700 leading-snug break-keep"
            >
              {isCopyBlocked
                ? '아직 오지 않은 달입니다 · 그 달 입금을 확인한 뒤 발행 정보를 복사할 수 있습니다.'
                : isFutureUnissued
                  ? `아직 오지 않은 달입니다 · 예정 발행일 ${formatDateLong(selectedInvoiceItem.preBillingInfo.scheduledIssueDate)}에 맞춰 발행하고, 홈택스에서 작성일자를 꼭 확인하세요.`
                  : '아직 오지 않은 달입니다 · 복사는 가능하며, 홈택스에서 작성일자를 꼭 확인하세요.'}
            </p>
          )}
          {isDateUnconfirmed && (
            <p role="status" data-testid="tax-date-ack-hint" className="text-[13px] font-semibold text-amber-800 break-keep">
              위 발행일 확인란을 체크하면 복사·기록할 수 있습니다.
            </p>
          )}
          <button
            type="button"
            onClick={() => onCopyAllPayload(selectedInvoiceItem)}
            disabled={isCopyBlocked || isDateUnconfirmed}
            aria-describedby={selectedInvoiceItem.isFutureMonth ? 'tax-copy-future-hint' : undefined}
            data-testid="tax-copy-all"
            className="w-full min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 disabled:cursor-not-allowed text-slate-800 text-sm font-semibold rounded-xl flex items-center justify-center gap-1.5 transition"
          >
            {copiedField === 'all' ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span>발행 정보 전체 복사됨!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>홈택스/발행용 정보 한 번에 복사</span>
              </>
            )}
          </button>

          {canEditData && selectedInvoiceItem.issueBlockReason && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl text-sm font-medium bg-amber-50 text-amber-800 border border-amber-200"
            >
              {selectedInvoiceItem.issueBlockReason}
            </div>
          )}
          {canEditData && selectedInvoiceItem.partialIssueInfo && (
            <div
              role="status"
              data-testid="partial-issue-warning"
              className="px-3.5 py-2.5 rounded-xl text-sm font-medium bg-amber-50 text-amber-800 border border-amber-200 break-keep"
            >
              일부 입금 상태입니다 (입금 {selectedInvoiceItem.partialIssueInfo.paidAmount.toLocaleString()}원 / 청구{' '}
              {selectedInvoiceItem.partialIssueInfo.totalAmount.toLocaleString()}원, 잔액{' '}
              {selectedInvoiceItem.partialIssueInfo.balance.toLocaleString()}원). 잔금을 받기 전에 계산서를 먼저 발행한
              경우에만 기록하세요. 영수·청구 구분은 세무 대리인에게 확인해 주세요.
            </div>
          )}
          {canEditData && (
            <button
              type="button"
              onClick={onConfirmTaxIssued}
              disabled={submitting || isDateUnconfirmed || Boolean(selectedInvoiceItem.issueBlockReason)}
              aria-disabled={submitting || isDateUnconfirmed || Boolean(selectedInvoiceItem.issueBlockReason)}
              className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 disabled:cursor-not-allowed text-white text-[15px] font-bold rounded-xl transition"
            >
              {submitting ? '저장 중...' : isIssued ? '발행일 수정 저장' : '세금계산서 발행 완료로 기록하기'}
            </button>
          )}
          {canEditData && isIssued && !selectedInvoiceItem.currentPayment?.isDraft && (
            <button
              type="button"
              data-testid="tax-revert-button"
              onClick={onRevertTaxIssued}
              disabled={submitting}
              className="w-full min-h-[44px] py-2.5 bg-white border border-rose-300 text-rose-700 text-[15px] font-semibold rounded-xl hover:bg-rose-50 disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              발행 전으로 되돌리기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}