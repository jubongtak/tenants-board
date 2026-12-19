import React from 'react';
import { Settings, CheckCircle2, Clock, Building2 } from 'lucide-react';
import {
  getUnitBillingSummary,
  getScheduledRentSyncInfo,
  getPaymentScheduleInfo,
  getLeaseRenewalInfo,
  getTaxInvoiceDisplayStatus,
  isPastMonthWithoutRecord,
} from '../utils/leaseHelpers';
import { getCardPreBillingState } from '../utils/preBilling';

// 리스트(컴팩트) 보기 헤더: PC 폭에서만 표시, 각 열 너비는 UnitListRow 와 동일
export function UnitListHeader({ shortMonthLabel }) {
  return (
    <div className="hidden sm:flex items-center gap-3 px-3 py-2 text-[11px] font-semibold text-slate-500 bg-slate-50 border-b border-slate-200">
      <div className="flex-1 min-w-0">호실 · 상호 / 주요 상태</div>
      <div className="w-28 text-right">{shortMonthLabel} 합계</div>
      <div className="w-28 text-center">납부 · 계산서</div>
      <div className="w-[136px] text-right">관리</div>
    </div>
  );
}

const BADGE_BASE = 'px-1.5 py-0.5 text-[10px] font-bold rounded-md shrink-0 whitespace-nowrap';

export default function UnitListRow({
  item,
  selectedBuildingId,
  buildingsCount,
  currentYearMonth,
  selectedYear,
  selectedMonth,
  todayStr,
  canEditData,
  onOpenDetailModal,
  onOpenPaymentModal,
}) {
  const lease = item.activeLease;
  const tenant = item.tenant;
  const payment = item.currentPayment;
  // 금액·상태 계산은 카드 보기와 동일한 공통 함수 사용
  const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
  // 과거 달 + 청구 행 없음: 미납·납부일 경과·청구 지연 대신 '기록 없음'(중립) 표시
  const isNoRecord = isPastMonthWithoutRecord(lease, payment, currentYearMonth, todayStr);
  const scheduleInfo = isNoRecord
    ? null
    : getPaymentScheduleInfo(lease, payment, selectedYear, selectedMonth, todayStr);
  const preBilling = isNoRecord
    ? null
    : item.preBillingInfo ||
      getCardPreBillingState(lease, payment, selectedYear, selectedMonth, todayStr);
  const { isScheduledRentActive, totalAmount } = getUnitBillingSummary(
    lease,
    payment,
    currentYearMonth
  );
  const scheduledRentSync = getScheduledRentSyncInfo(lease, payment, currentYearMonth);
  const isPaid = Boolean(payment?.is_paid);
  const taxStatus = getTaxInvoiceDisplayStatus(payment);

  const taxLabel = isNoRecord
    ? '청구 내역 없음'
    : taxStatus === 'issued'
      ? preBilling?.isBilled
        ? '청구 발행완료'
        : '계산서 발행완료'
      : taxStatus === 'needs_check'
      ? '계산서 확인 필요'
      : preBilling
      ? `${preBilling.issueDay}일 청구 예정`
      : '계산서 미발행';

  const showBuildingName =
    selectedBuildingId === 'all' && buildingsCount > 1 && item.buildings?.name;

  const openDetail = () => onOpenDetailModal(item, 'info');

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={openDetail}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openDetail();
        }
      }}
      aria-label={`${item.unit_no} ${tenant?.company_name || '공실'} 상세 열기`}
      className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 px-3 py-2.5 hover:bg-slate-50 focus:outline-none focus-visible:bg-blue-50/60 cursor-pointer transition"
    >
      {/* 호실·상호 / 주요 배지 */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-sm font-extrabold text-slate-900 shrink-0 whitespace-nowrap">
            {item.unit_no}
          </span>
          <span className="text-sm font-semibold text-slate-700 truncate">
            {tenant?.company_name || '공실'}
          </span>
          {showBuildingName && (
            <span className="hidden sm:inline-flex items-center gap-0.5 text-[11px] text-slate-400 truncate">
              <Building2 className="w-3 h-3 shrink-0" />
              {item.buildings.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 flex-wrap mt-1 empty:hidden">
          {!lease && <span className={`${BADGE_BASE} bg-slate-100 text-slate-600`}>공실</span>}
          {preBilling?.isDueOrToday && (
            <span
              className={`${BADGE_BASE} border ${
                preBilling.isOverdueIssue
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
              }`}
            >
              {preBilling.isOverdueIssue
                ? `청구 +${preBilling.overdueIssueDays}일 지연`
                : `${preBilling.issueDay}일 청구 필요`}
            </span>
          )}
          {scheduleInfo?.isOverdue && !preBilling?.awaitingMonthEndPayment && (
            <span className={`${BADGE_BASE} bg-rose-50 text-rose-700 border border-rose-200`}>
              미납 {scheduleInfo.overdueDays}일
            </span>
          )}
          {lease?.next_rent_agreed && (
            <span className={`${BADGE_BASE} bg-blue-50 text-blue-700`}>
              {isScheduledRentActive ? '인상적용중' : '인상예정'}
            </span>
          )}
          {scheduledRentSync && (
            <span className={`${BADGE_BASE} bg-blue-50 text-blue-800 border border-blue-200`}>
              청구액 갱신 필요
            </span>
          )}
          {renewalInfo?.isAutoRenewed && (
            <span className={`${BADGE_BASE} bg-teal-50 text-teal-700 border border-teal-200`}>
              갱신 {renewalInfo.renewalCount}차
            </span>
          )}
          {renewalInfo?.tier && (
            <span
              className={`${BADGE_BASE} border ${
                renewalInfo.tier === 'd30'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : renewalInfo.tier === 'd60'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-orange-50 text-orange-700 border-orange-200'
              }`}
            >
              만기 {renewalInfo.ddayLabel}
            </span>
          )}
        </div>
      </div>

      {/* 금액 · 상태 · 버튼: 모바일은 한 줄(좌 금액·상태 / 우 버튼), PC는 열 정렬 */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 sm:shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="sm:w-28 text-left sm:text-right text-sm font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
            {lease ? `${Number(totalAmount || 0).toLocaleString()}원` : '-'}
          </div>
          <div className="sm:w-28 flex flex-col items-start sm:items-center gap-0.5 min-w-0">
            {lease ? (
              <>
                {isNoRecord ? (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 whitespace-nowrap">
                    기록 없음
                  </span>
                ) : isPaid ? (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100/80 text-emerald-800 whitespace-nowrap">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    입금완료
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-100/80 text-amber-800 whitespace-nowrap">
                    <Clock className="w-3 h-3 shrink-0" />
                    {preBilling?.awaitingMonthEndPayment ? '입금대기' : '미납'}
                  </span>
                )}
                <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">
                  {taxLabel}
                </span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 shrink-0 sm:w-[136px]">
          {/* viewer(열람 전용)는 카드 보기와 같이 입금 처리 버튼을 표시하지 않음 */}
          {lease && canEditData && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPaymentModal(item);
              }}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                isPaid
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {isPaid ? '입금수정' : '입금확인'}
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openDetail();
            }}
            aria-label="호실 상세 및 설정 모달 열기"
            title="호실 상세·사진·중개 관리"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
