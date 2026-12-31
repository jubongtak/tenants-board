import React from 'react';
import { Settings, CheckCircle2, Clock, Building2, MessageSquare, FileText } from 'lucide-react';
import {
  getUnitBillingSummary,
  getPartialPaymentInfo,
  formatPartialBalanceText,
  getScheduledRentSyncInfo,
  getLeaseRenewalInfo,
  isFutureYearMonth,
  getTaxInvoiceDisplayStatus,
} from '../utils/leaseHelpers';
import { getCardPreBillingState } from '../utils/preBilling';
import { FUTURE_PAYMENT_BLOCK_MESSAGE, getRecordlessMonthBlockMessage } from '../utils/actionGuards';
import {
  getMonthPaymentStatus,
  getMonthTaxStatus,
  isRecordlessStatusKey,
  formatTaxStatusText,
  PAYMENT_STATUS_TONE,
} from '../utils/statusLabels';
import { getStatusLampStyle, getStatusLight } from '../utils/statusLight';

// 리스트(컴팩트) 보기 헤더: PC 폭에서만 표시, 각 열 너비는 UnitListRow 와 동일
export function UnitListHeader({ shortMonthLabel }) {
  return (
    <div className="hidden lg:flex items-center gap-3 pl-4 pr-3 py-2 text-[13px] font-semibold text-slate-500 bg-slate-50 border-b border-slate-200">
      <div className="flex-1 min-w-0">호실 · 상호 / 주요 상태</div>
      <div className="w-28 text-right">{shortMonthLabel} 합계</div>
      <div className="w-44 text-center">납부 · 계산서</div>
      <div className="w-[306px] text-right">관리</div>
    </div>
  );
}

const BADGE_BASE = 'px-1.5 py-0.5 text-[13px] font-bold rounded-md shrink-0 whitespace-nowrap';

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
  onOpenSmsModal,
  onOpenTaxModal,
  highlighted = false,
  selected = false,
}) {
  const lease = item.activeLease;
  const tenant = item.tenant;
  const payment = item.currentPayment;
  // 금액·상태 계산은 카드 보기와 동일한 공통 함수 사용
  const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
  // 납부 상태 라벨은 요약·필터칩과 같은 단일 헬퍼(statusLabels)로 판정
  const status = getMonthPaymentStatus(
    lease,
    payment,
    currentYearMonth,
    selectedYear,
    selectedMonth,
    todayStr
  );
  const lampKey = lease ? status?.key || 'scheduled' : 'vacant';
  // 기록 없음·입주 전 달은 같은 중립 표시 (납부일·선청구 정보 숨김, 입금확인·계산서 창 차단)
  const isNoRecord = isRecordlessStatusKey(status?.key);
  // 청구 기록이 없는 달의 금액은 실제 청구가 아니라 현재 계약으로 계산한 참고 금액
  const isReferenceAmount = isNoRecord && !payment;
  const isOverdue = status?.key === 'overdue';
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
  // 일부 입금: 상태(입금대기·납부일 경과)는 그대로, 잔액을 함께 표시
  const partialText = formatPartialBalanceText(getPartialPaymentInfo(payment));
  // 미래 달 미입금: 버튼은 눌리되(무반응 방지) 입금 처리 대신 사유 안내
  const isFutureUnpaid = !isPaid && isFutureYearMonth(currentYearMonth, todayStr);
  // 입주 전·기록 없음 달: 입금확인을 눌러도 청구 행을 만들지 않고 사유만 안내 (버튼은 흐리게)
  const recordlessBlockMessage =
    !isPaid && isNoRecord
      ? getRecordlessMonthBlockMessage(status.key, { startYearMonth: status.startYearMonth })
      : '';
  const isPaymentBlocked = isFutureUnpaid || Boolean(recordlessBlockMessage);
  // 문자도 같은 기준: 입주 전·기록 없음 달은 흐리게 표시 (눌러도 창에서 이유만 보여 주고 복사·발송 불가)
  const isSmsBlocked = Boolean(recordlessBlockMessage);
  const paymentBlockTitle = recordlessBlockMessage || (isFutureUnpaid ? FUTURE_PAYMENT_BLOCK_MESSAGE : undefined);
  const taxLabel = formatTaxStatusText(
    getMonthTaxStatus(lease, payment, status?.key, status?.preBilling)
  );

  // 문자·계산서 버튼: 카드 보기와 같은 조건·같은 처리 함수(4차 가드 포함)를 사용
  const taxDisplay = getTaxInvoiceDisplayStatus(payment);
  const taxButtonLabel =
    taxDisplay === 'issued' ? '계산서 확인' : preBilling ? '발행 정보 확인' : '세금계산서';
  const showSms = Boolean(lease && onOpenSmsModal);
  const showTax = Boolean(lease && canEditData && onOpenTaxModal);
  const renderSecondaryActions = (compact) => (
    <>
      {showSms && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenSmsModal(item);
          }}
          aria-label="안내 문자 보내기"
          aria-disabled={isSmsBlocked || undefined}
          title={isSmsBlocked ? '이 달은 보낼 청구 내용이 없어 문자를 보낼 수 없습니다' : '안내 문자 보내기'}
          className={`w-[52px] h-12 lg:w-11 lg:h-11 inline-flex flex-col items-center justify-center gap-0.5 rounded-lg border transition cursor-pointer shrink-0 ${
            isSmsBlocked
              ? 'bg-slate-50 text-slate-300 border-dashed border-slate-300'
              : isOverdue
              ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
              : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200/80'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="text-[15px] lg:text-[13px] font-bold leading-none">문자</span>
        </button>
      )}
      {showTax && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenTaxModal(item);
          }}
          aria-label={taxButtonLabel}
          title={`${taxButtonLabel} 창 열기`}
          className={`min-h-12 lg:min-h-[44px] ${compact ? 'px-2' : 'px-2.5'} inline-flex items-center gap-1 rounded-lg text-[13px] font-bold border whitespace-nowrap transition cursor-pointer shrink-0 ${
            taxDisplay === 'issued'
              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
              : preBilling?.isDueOrToday
              ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
              : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>{compact ? (preBilling && taxDisplay !== 'issued' ? '발행 정보' : '계산서') : taxButtonLabel}</span>
        </button>
      )}
    </>
  );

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
      data-unit-id={item.id}
      data-status={lampKey}
      aria-current={selected || undefined}
      className={`relative flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-3 pl-4 pr-3 py-2.5 hover:bg-slate-50 focus:outline-none focus-visible:bg-blue-50/60 cursor-pointer transition-[background-color,box-shadow] duration-500 scroll-mt-24 ${
        highlighted
          ? 'bg-blue-50 ring-2 ring-inset ring-blue-400'
          : selected
          ? 'bg-blue-50 ring-1 ring-inset ring-blue-400'
          : ''
      }`}
    >
      {/* 왼쪽 세로 띠: 대시보드 건물 정면의 그 호실 창 색 */}
      <span
        aria-hidden="true"
        data-testid="unit-status-lamp"
        title={getStatusLight(lampKey).label}
        className="theme-keep absolute left-0 inset-y-1.5 w-1 rounded-r"
        style={getStatusLampStyle(lampKey)}
      />
      {/* 호실·상호 / 주요 배지 */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-[15px] font-extrabold text-slate-900 shrink-0 whitespace-nowrap">
            {item.unit_no}
          </span>
          <span className="min-w-0 text-[15px] leading-snug lg:leading-normal font-semibold text-slate-700 break-keep wrap-anywhere lg:truncate">
            {tenant?.company_name || '공실'}
          </span>
          {showBuildingName && (
            <span className="hidden lg:inline-flex items-center gap-0.5 text-[13px] text-slate-500 truncate">
              <Building2 className="w-3 h-3 shrink-0" />
              {item.buildings.name}
            </span>
          )}
          {/* 좁은 화면: 문자·계산서 버튼을 호실 줄 오른쪽에 (줄 수 늘리지 않음) */}
          {(showSms || showTax) && (
            <span className="lg:hidden ml-auto inline-flex items-center gap-1 self-center shrink-0">
              {renderSecondaryActions(true)}
            </span>
          )}
        </div>
        <div className="max-lg:flex max-lg:flex-wrap max-lg:mt-1 items-center gap-1">
        {/* 좁은 화면: 납부 상태를 배지 줄 맨 앞에 크게. 납부일 경과는 지난 날수까지 하나로 표시 */}
        {lease && status && (
          <span
            data-testid="unit-status-mobile"
            className={`lg:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-base font-bold whitespace-nowrap ${
              PAYMENT_STATUS_TONE[status.key]
            }`}
          >
            {status.key === 'paid' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : !isNoRecord ? (
              <Clock className="w-3.5 h-3.5 shrink-0" />
            ) : null}
            {isOverdue ? `${status.label} ${status.overdueDays}일` : status.label}
          </span>
        )}
        <div className="contents lg:flex items-center gap-1 flex-wrap lg:mt-1 empty:hidden">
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
                ? `청구 발행 ${preBilling.overdueIssueDays}일 지연`
                : `${preBilling.issueDay}일 청구 발행필요`}
            </span>
          )}
          {isOverdue && (
            <span className={`${BADGE_BASE} hidden lg:inline bg-rose-50 text-rose-700 border border-rose-200`}>
              납부일 경과 {status.overdueDays}일
            </span>
          )}
          {partialText && (
            <span
              data-testid="unit-partial-balance"
              className={`${BADGE_BASE} bg-amber-50 text-amber-800 border border-amber-200 tabular-nums`}
            >
              {partialText}
            </span>
          )}
          {item.pendingFeeNames?.length > 0 && (
            <span
              data-testid="unit-pending-fee"
              title={`${item.pendingFeeNames.join('·')} 금액이 0원입니다`}
              className={`${BADGE_BASE} bg-amber-50 text-amber-800 border border-amber-200`}
            >
              관리비 확인 필요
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
        {/* 좁은 화면: 계산서 상태는 금액·버튼 줄과 겹치지 않게 한 줄로 따로 표시 */}
        {lease && (
          <div className="lg:hidden mt-1 text-[13px] font-semibold text-slate-500 leading-snug">{taxLabel}</div>
        )}
      </div>

      {/* 금액 · 상태 · 버튼: 모바일은 한 줄(좌 금액·상태 / 우 버튼), PC는 열 정렬 */}
      <div className="flex items-center justify-between gap-2 lg:gap-3 lg:shrink-0">
        <div className="flex items-center lg:gap-3 min-w-0">
          <div className="lg:w-28 text-left lg:text-right text-base font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
            {lease ? `${Number(totalAmount || 0).toLocaleString()}원` : '-'}
            {isReferenceAmount && (
              <span data-testid="unit-reference-amount" className="block text-[13px] font-semibold text-slate-500">
                참고 금액
              </span>
            )}
          </div>
          <div className="hidden lg:flex w-44 flex-col items-center gap-0.5 min-w-0">
            {lease ? (
              <>
                {status && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[13px] font-bold whitespace-nowrap ${
                      PAYMENT_STATUS_TONE[status.key]
                    }`}
                  >
                    {status.key === 'paid' ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                    ) : !isNoRecord ? (
                      <Clock className="w-3 h-3 shrink-0" />
                    ) : null}
                    {status.label}
                  </span>
                )}
                <span className="block text-[13px] font-semibold text-slate-500 text-center leading-snug break-keep">
                  {taxLabel}
                </span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 shrink-0 lg:w-[306px]">
          {(showSms || showTax) && (
            <span className="hidden lg:inline-flex items-center gap-1.5">
              {renderSecondaryActions(false)}
            </span>
          )}
          {/* viewer(열람 전용)는 카드 보기와 같이 입금 처리 버튼을 표시하지 않음 */}
          {lease && canEditData && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPaymentModal(item);
              }}
              aria-disabled={isPaymentBlocked || undefined}
              title={paymentBlockTitle}
              className={`min-h-12 lg:min-h-[44px] px-2.5 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition cursor-pointer ${
                isPaid
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                  : isPaymentBlocked
                  ? 'bg-slate-100 text-slate-400 border border-dashed border-slate-300 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {isPaid ? '입금 수정' : '입금 기록'}
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openDetail();
            }}
            aria-label="호실 상세·설정 열기"
            title="호실 상세·사진·부동산 기록 관리"
            className="w-[52px] h-12 lg:w-11 lg:h-11 inline-flex flex-col items-center justify-center gap-0.5 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-[15px] lg:text-[13px] font-bold leading-none">상세</span>
          </button>
        </div>
      </div>
    </div>
  );
}
