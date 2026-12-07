import React from 'react';
import {
  Building2,
  Briefcase,
  Phone,
  MessageSquare,
  SlidersHorizontal,
  Calendar,
  TrendingUp,
  CheckCircle2,
  Clock,
  Check,
  FileText,
} from 'lucide-react';
import {
  getLeaseRenewalInfo,
  getPaymentScheduleInfo,
  getUnitBillingSummary,
  formatPhoneDisplay,
} from '../utils/leaseHelpers';

export default function UnitCard({
  item,
  currentUserId,
  selectedBuildingId,
  buildingsCount,
  currentYearMonth,
  selectedYear,
  selectedMonth,
  todayStr,
  shortMonthLabel,
  canEditData,
  onOpenDetailModal,
  onOpenSmsModal,
  onOpenPaymentModal,
  onOpenTaxModal,
}) {
  const lease = item.activeLease;
  const tenant = item.tenant;
  const payment = item.currentPayment;
  const isItemDelegated = item.user_id && item.user_id !== currentUserId;

  const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
  const scheduleInfo = getPaymentScheduleInfo(
    lease,
    payment,
    selectedYear,
    selectedMonth,
    todayStr
  );
  const {
    isScheduledRentActive,
    displayedRent,
    displayedMaint,
    vatMode,
    totalAmount: displayedTotalWithVat,
  } = getUnitBillingSummary(lease, payment, currentYearMonth);

  const ddayBadgeClass =
    renewalInfo?.tier === 'd30'
      ? 'bg-rose-50 text-rose-700 border border-rose-200'
      : renewalInfo?.tier === 'd60'
      ? 'bg-amber-50 text-amber-800 border border-amber-200'
      : 'bg-orange-50 text-orange-700 border border-orange-200';

  const cleanTelHref = item.resolvedPhone
    ? `tel:${item.resolvedPhone.replace(/[^0-9+]/g, '')}`
    : '';

  const showBuildingHeader =
    (selectedBuildingId === 'all' && buildingsCount > 1 && item.buildings?.name) ||
    isItemDelegated;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-3.5">
      <div className="space-y-3">
        {showBuildingHeader && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            {selectedBuildingId === 'all' && buildingsCount > 1 && item.buildings?.name ? (
              <span className="font-medium text-slate-400 flex items-center gap-1 truncate">
                <Building2 className="w-3 h-3 shrink-0" />
                <span className="truncate">{item.buildings.name}</span>
              </span>
            ) : (
              <span />
            )}
            {isItemDelegated && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-indigo-50 text-indigo-700 shrink-0">
                <Briefcase className="w-2.5 h-2.5" />
                <span>업무 대행 중</span>
              </span>
            )}
          </div>
        )}

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-base font-extrabold text-slate-900 shrink-0">
                {item.unit_no}
              </span>
              <span className="text-sm font-bold text-slate-800 truncate">
                {tenant?.company_name || '공실'}
              </span>
              {tenant?.tenant_name && (
                <span className="text-xs text-slate-500 truncate">· {tenant.tenant_name}</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
              {scheduleInfo?.isOverdue && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                  미납 {scheduleInfo.overdueDays}일 경과
                </span>
              )}
              {scheduleInfo?.hasPayDay && !scheduleInfo.isOverdue && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-slate-100 text-slate-700">
                  매월 {scheduleInfo.payDay}일
                </span>
              )}
              {renewalInfo?.isAutoRenewed && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-teal-50 text-teal-700 border border-teal-200">
                  묵시적 갱신 ({renewalInfo.renewalCount}차)
                </span>
              )}
              {renewalInfo && renewalInfo.tier && (
                <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md ${ddayBadgeClass}`}>
                  만기 {renewalInfo.ddayLabel}
                </span>
              )}
              {lease?.is_prepaid && (
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-purple-50 text-purple-700 rounded-md">
                  선입금
                </span>
              )}
              {lease?.next_rent_agreed && (
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-blue-700 rounded-md">
                  {isScheduledRentActive ? '인상적용중' : '인상예정'}
                </span>
              )}
              {!lease && (
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-md">
                  공실
                </span>
              )}
            </div>

            {lease && (
              <div className="flex items-center gap-1.5 flex-wrap mt-2">
                {cleanTelHref ? (
                  <a
                    href={cleanTelHref}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                    title={formatPhoneDisplay(item.resolvedPhone)}
                  >
                    <Phone className="w-3 h-3 text-slate-600" />
                    <span>전화</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenDetailModal(item, 'info')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 hover:bg-slate-100 text-slate-400 border border-dashed border-slate-200 transition"
                  >
                    <Phone className="w-3 h-3" />
                    <span>연락처 등록</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenSmsModal(item)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    scheduleInfo?.isOverdue
                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-700'
                  }`}
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>안내 문자</span>
                </button>
              </div>
            )}

            {tenant?.contact_note && (
              <div className="text-[11px] text-amber-700 mt-1.5 line-clamp-1">
                * {tenant.contact_note}
              </div>
            )}
            {item.memo && (
              <div className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                메모: {item.memo}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenDetailModal(item, 'info')}
            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>상세</span>
          </button>
        </div>

        {lease && (
          <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <span className="text-slate-500 shrink-0">
                월세 ({vatMode === 'inclusive' ? 'VAT 포함' : 'VAT 별도'})
              </span>
              <div className="text-right">
                <span className="font-extrabold text-sm text-slate-900">
                  {(displayedRent / 10000).toLocaleString()}만 원
                </span>
                {displayedMaint > 0 && (
                  <span className="text-slate-600 font-semibold">
                    {' '}
                    + 관리비 {(displayedMaint / 10000).toLocaleString()}만
                  </span>
                )}
                <span className="text-slate-400 font-normal block sm:inline">
                  {' '}
                  ({displayedTotalWithVat.toLocaleString()}원)
                </span>
              </div>
            </div>

            {Number(lease.deposit || 0) > 0 && (
              <div className="flex items-center justify-between text-slate-500">
                <span>보증금</span>
                <span className="font-semibold text-slate-700">
                  {(Number(lease.deposit) / 10000).toLocaleString()}만 원
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-slate-500 flex-wrap gap-1 pt-0.5">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>
                  계약 {lease.contract_date} ~{' '}
                  {renewalInfo?.effectiveEndStr || lease.end_date || '-'}
                </span>
              </span>
              {lease.move_in_date && (
                <span className="text-purple-700 font-medium">입주 {lease.move_in_date}</span>
              )}
            </div>

            {renewalInfo?.isAutoRenewed && (
              <div className="text-[11px] text-teal-700 font-medium pt-0.5">
                1년 단위 자동연장 적용 중 (최초 만기 {renewalInfo.baseEndStr})
              </div>
            )}

            {lease.next_rent_agreed && (
              <div className="flex items-center gap-1.5 text-blue-700 font-medium pt-1.5 border-t border-slate-200/70">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span className="line-clamp-1">
                  {lease.next_rent_effective_date}부터{' '}
                  {(lease.next_rent_amount / 10000).toLocaleString()}만 원 인상 합의
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {lease && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onOpenPaymentModal(item)}
            disabled={!canEditData}
            className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
              payment?.is_paid
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
            } disabled:opacity-60`}
          >
            {payment?.is_paid ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {lease?.is_prepaid
                    ? `선입금 완료 (${payment.paid_date || ''})`
                    : `입금완료 (${payment.paid_date || '완료'})`}
                </span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 shrink-0" />
                <span className="truncate">{shortMonthLabel} 입금확인</span>
              </>
            )}
          </button>

          {payment?.tax_invoice_status === 'issued' ? (
            <button
              type="button"
              onClick={() => onOpenTaxModal(item)}
              className="min-h-[42px] flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
            >
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">
                계산서 완료 ({payment.tax_invoice_issued_date})
              </span>
            </button>
          ) : payment?.tax_invoice_status === 'prepaid_skip' ? (
            <button
              type="button"
              onClick={() => onOpenTaxModal(item)}
              className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
            >
              <span className="truncate">선입금 정산 (계산서 확인)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenTaxModal(item)}
              className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                payment?.is_paid
                  ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {payment?.is_paid ? '세금계산서 발행' : '계산서 정보 확인'}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}