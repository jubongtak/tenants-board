import React, { useRef } from 'react';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { X, Copy, Check, AlertCircle } from 'lucide-react';
import { formatDateLong } from '../../utils/dateFormat';

export default function TaxInvoiceModal(props) {
  if (!props.selectedInvoiceItem) return null;
  return <TaxInvoiceDialog {...props} />;
}

function TaxInvoiceDialog({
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
}) {
  const dialogRef = useRef(null);
  // Esc 닫기(기록 중 제외)·Tab 순환·닫힐 때 포커스 복귀 (다른 창과 같은 방식)
  useDialogKeyboard(dialogRef, { onEscape: onClose, busy: submitting });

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
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-blue-600">
              {currentMonthLabel} 전자세금계산서 발행 준비
            </span>
            <h2 className="text-lg font-bold text-slate-900">
              {selectedInvoiceItem.unit_no} · {selectedInvoiceItem.tenant?.company_name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 rounded-2xl p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">사업자등록번호</span>
            <button
              type="button"
              onClick={() => onCopyField('reg', selectedInvoiceItem.tenant?.business_reg_no)}
              className="flex items-center gap-1 font-bold text-slate-900 hover:text-blue-600"
            >
              <span>{selectedInvoiceItem.tenant?.business_reg_no || '-'}</span>
              {copiedField === 'reg' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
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
              <span className="text-slate-500">수신 이메일</span>
              {!editableTaxEmail && (
                <span className="flex items-center gap-1 text-[11px] text-amber-600 font-medium">
                  <AlertCircle className="w-3 h-3" /> 이메일 미등록 (입력 시 자동 저장)
                </span>
              )}
            </div>
            <input
              type="email"
              value={editableTaxEmail}
              onChange={(e) => setEditableTaxEmail(e.target.value)}
              disabled={!canEditData}
              placeholder="예: tax@company.com"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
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

          <div className="space-y-1">
            <label className="block text-slate-500">계산서 발행 완료일</label>
            <input
              type="date"
              value={issuedDateInput}
              onChange={(e) => setIssuedDateInput(e.target.value)}
              disabled={!canEditData}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            />
            {selectedInvoiceItem.preBillingInfo &&
              selectedInvoiceItem.isFutureMonth &&
              selectedInvoiceItem.currentPayment?.tax_invoice_status !== 'issued' && (
                <p data-testid="tax-future-hint" className="text-[11px] text-amber-700">
                  아직 오지 않은 달입니다. 기록하기 전에 예정 발행일과 한 번 더 확인합니다.
                </p>
              )}
          </div>

          <div className="border-t border-slate-200 pt-2 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">공급가액</span>
              <span className="font-semibold">
                {Number(selectedInvoiceItem.currentPayment?.supply_amount || 0).toLocaleString()}원
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">부가세 (10%)</span>
              <span className="font-semibold">
                {Number(selectedInvoiceItem.currentPayment?.vat_amount || 0).toLocaleString()}원
              </span>
            </div>
            <div className="flex justify-between text-sm font-bold text-blue-700 pt-1">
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
              className="text-[11px] text-amber-700 leading-snug"
            >
              아직 오지 않은 달입니다 · 복사는 가능하며, 홈택스에서 작성일자를 꼭 확인하세요.
            </p>
          )}
          <button
            type="button"
            onClick={() => onCopyAllPayload(selectedInvoiceItem)}
            className="w-full min-h-[42px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition"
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
              className="px-3.5 py-2.5 rounded-xl text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200"
            >
              {selectedInvoiceItem.issueBlockReason}
            </div>
          )}
          {canEditData && (
            <button
              type="button"
              onClick={onConfirmTaxIssued}
              disabled={submitting || Boolean(selectedInvoiceItem.issueBlockReason)}
              aria-disabled={submitting || Boolean(selectedInvoiceItem.issueBlockReason)}
              className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition"
            >
              {submitting ? '저장 중...' : '세금계산서 발행 완료로 기록하기'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}