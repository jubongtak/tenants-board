import React from 'react';
import {
  Building2,
  Phone,
  MessageSquare,
  Settings,
  CheckCircle2,
  Clock,
  FileText,
} from 'lucide-react';
import {
  getUnitBillingSummary,
  getScheduledRentSyncInfo,
  formatPhoneDisplay,
  getPaymentScheduleInfo,
  getLeaseRenewalInfo,
  isLeasePrepaidForMonth,
} from '../utils/leaseHelpers';

function getCardPreBillingState(lease, payment, year, month, todayStr) {
  if (!lease || lease.invoice_timing !== 'pre_billing') return null;

  const rawDay = Number(lease.invoice_issue_day || 10);
  const lastDay = new Date(year, month, 0).getDate();
  const issueDay = Math.min(Math.max(rawDay, 1), lastDay);
  const mm = String(month).padStart(2, '0');
  const dd = String(issueDay).padStart(2, '0');
  const dueDateStr = `${year}-${mm}-${dd}`;

  const isBilled = payment?.tax_invoice_status === 'issued';
  const isPaid = Boolean(payment?.is_paid);
  const isDueOrToday = !isBilled && todayStr >= dueDateStr;
  const isOverdueIssue = !isBilled && todayStr > dueDateStr;

  let overdueIssueDays = 0;
  if (isOverdueIssue) {
    const msPerDay = 1000 * 60 * 60 * 24;
    overdueIssueDays = Math.max(
      1,
      Math.floor(
        (new Date(`${todayStr}T00:00:00`).getTime() - new Date(`${dueDateStr}T00:00:00`).getTime()) /
          msPerDay
      )
    );
  }

  return {
    issueDay,
    isBilled,
    isPaid,
    isDueOrToday,
    isOverdueIssue,
    overdueIssueDays,
    awaitingMonthEndPayment: isBilled && !isPaid,
  };
}

export default function UnitCard({
  item,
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
  onSyncScheduledRent,
}) {
  const lease = item.activeLease;
  const tenant = item.tenant;
  const payment = item.currentPayment;
  const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
  const scheduleInfo = getPaymentScheduleInfo(
    lease,
    payment,
    selectedYear,
    selectedMonth,
    todayStr
  );
  const preBilling =
    item.preBillingInfo ||
    getCardPreBillingState(lease, payment, selectedYear, selectedMonth, todayStr);

  // 인상 기준일 반영 금액은 leaseHelpers 공통 계산을 사용
  const {
    isScheduledRentActive,
    displayedRent,
    displayedMaint,
    totalAmount: displayedTotalWithVat,
  } = getUnitBillingSummary(lease, payment, currentYearMonth);
  const scheduledRentSync = getScheduledRentSyncInfo(lease, payment, currentYearMonth);

  // 청구 행이 없을 때만 선납 기간(prepaid_until_month)으로 완납 여부를 추정
  const prepaidThisMonth = isLeasePrepaidForMonth(lease, currentYearMonth);
  const isPaid = payment ? Boolean(payment.is_paid) : prepaidThisMonth;
  const taxStatus =
    payment?.tax_invoice_status || (prepaidThisMonth ? 'prepaid_skip' : 'unissued');

  const ddayBadgeClass =
    renewalInfo?.tier === 'd30'
      ? 'bg-rose-50 text-rose-700 border border-rose-200'
      : renewalInfo?.tier === 'd60'
      ? 'bg-amber-50 text-amber-800 border border-amber-200'
      : 'bg-orange-50 text-orange-700 border border-orange-200';

  const cleanTelHref = item.resolvedPhone
    ? `tel:${item.resolvedPhone.replace(/[^0-9+]/g, '')}`
    : '';

  const showBuildingName =
    selectedBuildingId === 'all' && buildingsCount > 1 && item.buildings?.name;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-3.5">
      <div className="space-y-3">
        {showBuildingName && (
          <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 min-w-0">
            <Building2 className="w-3 h-3 shrink-0" />
            <span className="truncate">{item.buildings.name}</span>
          </div>
        )}

        {/* 카드 상단: 좌측 호실·상호·배지 / 우측 아이콘 버튼 1열 (전화·문자·상세) */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-base font-extrabold text-slate-900 shrink-0 whitespace-nowrap">
                {item.unit_no}
              </span>
              <span className="text-sm font-bold text-slate-800 truncate">
                {tenant?.company_name || '공실'}
              </span>
              {tenant?.tenant_name && (
                <span className="text-xs text-slate-500 shrink-0 whitespace-nowrap">
                  · {tenant.tenant_name}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
              {preBilling?.isDueOrToday && (
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md border shrink-0 whitespace-nowrap ${
                    preBilling.isOverdueIssue
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}
                >
                  {preBilling.isOverdueIssue
                    ? `${preBilling.issueDay}일 청구 +${preBilling.overdueIssueDays}일 지연`
                    : `${preBilling.issueDay}일 청구 발행 필요`}
                </span>
              )}
              {preBilling && !preBilling.isDueOrToday && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-indigo-50/70 text-indigo-700 border border-indigo-200/70 shrink-0 whitespace-nowrap">
                  {preBilling.awaitingMonthEndPayment
                    ? '청구완료 · 입금대기'
                    : `매월 ${preBilling.issueDay}일 선청구`}
                </span>
              )}
              {scheduleInfo?.isOverdue && !preBilling?.awaitingMonthEndPayment && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-rose-50 text-rose-700 border border-rose-200 shrink-0 whitespace-nowrap">
                  미납 {scheduleInfo.overdueDays}일 경과
                </span>
              )}
              {scheduleInfo?.hasPayDay && !scheduleInfo.isOverdue && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-slate-100 text-slate-700 shrink-0 whitespace-nowrap">
                  매월 {scheduleInfo.payDay}일
                </span>
              )}
              {renewalInfo?.isAutoRenewed && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-teal-50 text-teal-700 border border-teal-200 shrink-0 whitespace-nowrap">
                  묵시적 갱신 ({renewalInfo.renewalCount}차)
                </span>
              )}
              {renewalInfo && renewalInfo.tier && (
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md shrink-0 whitespace-nowrap ${ddayBadgeClass}`}
                >
                  만기 {renewalInfo.ddayLabel}
                </span>
              )}
              {lease?.is_prepaid && (
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-purple-50 text-purple-700 rounded-md shrink-0 whitespace-nowrap">
                  선입금
                </span>
              )}
              {lease?.next_rent_agreed && (
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-blue-700 rounded-md shrink-0 whitespace-nowrap">
                  {isScheduledRentActive ? '인상적용중' : '인상예정'}
                </span>
              )}
              {!lease && (
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-md shrink-0 whitespace-nowrap">
                  공실
                </span>
              )}
            </div>
          </div>

          {/* 우측 상단 아이콘 액션 그룹: 전화 · 안내 문자 · 호실 상세 */}
          <div className="flex items-center gap-1.5 shrink-0">
            {lease &&
              (cleanTelHref ? (
                <a
                  href={cleanTelHref}
                  aria-label={`전화 걸기 (${formatPhoneDisplay(item.resolvedPhone)})`}
                  title={`전화 걸기 (${formatPhoneDisplay(item.resolvedPhone)})`}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80 transition"
                >
                  <Phone className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenDetailModal(item, 'info')}
                  aria-label="연락처 등록"
                  title="연락처 미등록 (클릭하여 등록)"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-400 border border-dashed border-slate-200 transition cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </button>
              ))}

            {lease && (
              <button
                type="button"
                onClick={() => onOpenSmsModal(item)}
                aria-label="안내 문자 모달 열기"
                title="안내 문자 보내기"
                className={`w-9 h-9 inline-flex items-center justify-center rounded-xl border transition cursor-pointer ${
                  scheduleInfo?.isOverdue
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'
                    : 'bg-blue-50 hover:bg-blue-100 text-blue-600 border-blue-200/80'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenDetailModal(item, 'info')}
              aria-label="호실 상세 및 설정 모달 열기"
              title="호실 상세·사진·중개 관리"
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200 transition cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 중단 금액 & 수납 상태 요약 */}
        {lease ? (
          <div className="bg-slate-50 rounded-xl p-3 flex items-center justify-between gap-2 border border-slate-100">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500">
                {shortMonthLabel} 합계 (VAT 포함)
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5 tabular-nums whitespace-nowrap">
                {Number(displayedTotalWithVat || 0).toLocaleString()}원
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
                임대료 {(displayedRent / 10000).toLocaleString()}만 · 관리비{' '}
                {(displayedMaint / 10000).toLocaleString()}만
              </div>
            </div>

            <div className="text-right shrink-0 space-y-1">
              {isPaid ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100/80 text-emerald-800 whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>입금완료</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100/80 text-amber-800 whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{preBilling?.awaitingMonthEndPayment ? '입금대기' : '미납'}</span>
                </span>
              )}
              <div className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                {taxStatus === 'issued'
                  ? preBilling?.isBilled
                    ? '청구 발행완료'
                    : '계산서 발행완료'
                  : taxStatus === 'prepaid_skip'
                  ? '선입금 처리'
                  : preBilling
                  ? `${preBilling.issueDay}일 청구 예정`
                  : '계산서 미발행'}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-500 border border-slate-100">
            현재 진행 중인 임대 계약이 없는 공실입니다. 우측 톱니바퀴 버튼으로 사진·중개 매물을 관리할 수 있습니다.
          </div>
        )}

        {/* 인상 적용 월인데 기존 미납 청구액이 인상 전 금액인 경우 갱신 안내 */}
        {scheduledRentSync && (
          <div className="bg-blue-50 rounded-xl p-2.5 border border-blue-100 flex items-center justify-between gap-2">
            <div className="text-[11px] text-blue-800 min-w-0">
              <div className="font-bold">인상 금액이 청구액에 반영되지 않았습니다</div>
              <div className="tabular-nums truncate">
                현재 {scheduledRentSync.storedTotal.toLocaleString()}원 → 인상 반영{' '}
                {scheduledRentSync.expectedTotal.toLocaleString()}원
              </div>
            </div>
            {canEditData && onSyncScheduledRent && (
              <button
                type="button"
                onClick={() => onSyncScheduledRent(item)}
                className="min-h-[32px] px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-lg shrink-0 whitespace-nowrap cursor-pointer transition"
              >
                청구액 갱신
              </button>
            )}
          </div>
        )}

        {tenant?.contact_note && (
          <div className="text-[11px] text-amber-700 line-clamp-1">
            • {tenant.contact_note}
          </div>
        )}
        {item.memo && (
          <div className="text-[11px] text-slate-500 line-clamp-1">
            메모: {item.memo}
          </div>
        )}
      </div>

      {/* 하단 핵심 액션 버튼 */}
      {lease && canEditData && (
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onOpenPaymentModal(item)}
            className={`min-h-[44px] px-3 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              isPaid
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {isPaid ? '입금내역 수정' : '입금확인 처리'}
          </button>

          <button
            type="button"
            onClick={() => onOpenTaxModal(item)}
            className={`min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-bold border transition whitespace-nowrap cursor-pointer ${
              taxStatus === 'issued'
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                : preBilling?.isDueOrToday
                ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>
              {taxStatus === 'issued'
                ? '계산서 확인'
                : preBilling
                ? '선청구 발행'
                : '세금계산서'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}