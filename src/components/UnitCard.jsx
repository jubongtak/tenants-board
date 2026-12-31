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
  getPartialPaymentInfo,
  formatPartialBalanceText,
  getScheduledRentSyncInfo,
  formatPhoneDisplay,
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
  onRegisterLease,
  highlighted = false,
  selected = false,
  isPreview = false,
}) {
  const lease = item.activeLease;
  const tenant = item.tenant;
  const payment = item.currentPayment;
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
  // 기록 없음·입주 전 달은 같은 중립 표시 (납부일·선청구 정보 숨김, 입금확인·계산서 창 차단)
  const isNoRecord = isRecordlessStatusKey(status?.key);
  // 청구 기록이 없는 달의 금액은 실제 청구가 아니라 현재 계약으로 계산한 참고 금액
  const isReferenceAmount = isNoRecord && !payment;
  const isOverdue = status?.key === 'overdue';
  const scheduleInfo = isNoRecord ? null : status?.scheduleInfo;
  const preBilling = isNoRecord
    ? null
    : item.preBillingInfo ||
      getCardPreBillingState(lease, payment, selectedYear, selectedMonth, todayStr);

  // 인상 기준일 반영 금액은 leaseHelpers 공통 계산을 사용
  const {
    isScheduledRentActive,
    displayedRent,
    displayedMaint,
    totalAmount: displayedTotalWithVat,
  } = getUnitBillingSummary(lease, payment, currentYearMonth);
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
  // 과거 'prepaid_skip' 값은 getTaxInvoiceDisplayStatus 에서 정리됨
  const taxDisplay = getTaxInvoiceDisplayStatus(payment);
  const taxStatusText = formatTaxStatusText(
    getMonthTaxStatus(lease, payment, status?.key, status?.preBilling)
  );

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

  const lampKey = lease ? status?.key || 'scheduled' : 'vacant';

  return (
    <div
      data-unit-id={isPreview ? undefined : item.id}
      data-testid={isPreview ? 'dash-unit-preview-card' : undefined}
      tabIndex={-1}
      aria-label={`${item.unit_no} ${item.tenant?.company_name || '공실'}`}
      data-status={lampKey}
      aria-current={selected || undefined}
      className={`relative overflow-hidden bg-white rounded-3xl border p-4 pl-5 shadow-xs flex flex-col justify-between gap-3.5 scroll-mt-24 focus:outline-none transition-[background-color,border-color,box-shadow] duration-500 ${
        highlighted ? 'border-blue-400 ring-2 ring-blue-400 bg-blue-50/40' : selected ? 'border-blue-400 ring-1 ring-blue-400' : 'border-slate-200'
      }`}
    >
      {/* 왼쪽 세로 띠: 대시보드 건물 정면의 그 호실 창 색 */}
      <span
        aria-hidden="true"
        data-testid="unit-status-lamp"
        title={getStatusLight(lampKey).label}
        className="theme-keep absolute left-0 inset-y-0 w-1.5"
        style={getStatusLampStyle(lampKey)}
      />
      <div className="space-y-3">
        {showBuildingName && (
          <div className="flex items-center gap-1 text-[13px] font-medium text-slate-500 min-w-0">
            <Building2 className="w-3 h-3 shrink-0" />
            <span className="truncate">{item.buildings.name}</span>
          </div>
        )}

        {/* 카드 상단: 좌측 호실·상호·배지 / 우측 아이콘 버튼 1열 (전화·문자·상세) */}
        {/* 좁은 화면: 배지는 호실·버튼 줄 아래에 카드 폭 전체로 (버튼이 커져도 좁아지지 않게) */}
        <div className="flex flex-wrap lg:flex-nowrap items-start justify-between gap-2">
          <div className="contents lg:block min-w-0 flex-1">
            <div className="flex-1 min-w-0 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-lg font-extrabold tracking-tight text-slate-900 shrink-0 whitespace-nowrap">
                {item.unit_no}
              </span>
              <span className="text-[15px] font-bold text-slate-800 truncate">
                {tenant?.company_name || '공실'}
              </span>
              {tenant?.tenant_name && (
                <span className="text-sm text-slate-500 shrink-0 whitespace-nowrap">
                  · {tenant.tenant_name}
                </span>
              )}
            </div>

            <div className="order-last lg:order-none w-full max-lg:empty:hidden flex items-center gap-1.5 flex-wrap lg:mt-1.5">
              {preBilling?.isDueOrToday && (
                <span
                  className={`px-2 py-0.5 text-[13px] font-bold rounded-md border shrink-0 whitespace-nowrap ${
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
              {preBilling && !preBilling.isDueOrToday && (
                <span className="px-2 py-0.5 text-[13px] font-semibold rounded-md bg-indigo-50/70 text-indigo-700 border border-indigo-200/70 shrink-0 whitespace-nowrap">
                  {`매월 ${preBilling.issueDay}일 선청구`}
                </span>
              )}
              {isOverdue && (
                <span className="hidden lg:inline px-2 py-0.5 text-[13px] font-bold rounded-md bg-rose-50 text-rose-700 border border-rose-200 shrink-0 whitespace-nowrap">
                  납부일 경과 {status.overdueDays}일
                </span>
              )}
              {scheduleInfo?.hasPayDay && !isOverdue && (
                <span className="px-2 py-0.5 text-[13px] font-semibold rounded-md bg-slate-100 text-slate-700 shrink-0 whitespace-nowrap">
                  매월 {scheduleInfo.payDay}일
                </span>
              )}
              {renewalInfo?.isAutoRenewed && (
                <span className="px-2 py-0.5 text-[13px] font-bold rounded-md bg-teal-50 text-teal-700 border border-teal-200 shrink-0 whitespace-nowrap">
                  묵시적 갱신 (
                  {renewalInfo.termMonths !== 12 ? `${renewalInfo.termLabel} 단위 · ` : ''}
                  {renewalInfo.renewalCount}차)
                </span>
              )}
              {renewalInfo && renewalInfo.tier && (
                <span
                  className={`px-2 py-0.5 text-[13px] font-bold rounded-md shrink-0 whitespace-nowrap ${ddayBadgeClass}`}
                >
                  만기 {renewalInfo.ddayLabel}
                </span>
              )}
              {lease?.next_rent_agreed && (
                <span className="px-2 py-0.5 text-[13px] font-semibold bg-blue-50 text-blue-700 rounded-md shrink-0 whitespace-nowrap">
                  {isScheduledRentActive ? '인상적용중' : '인상예정'}
                </span>
              )}
              {!lease && (
                <span className="px-2 py-0.5 text-[13px] font-semibold bg-slate-100 text-slate-600 rounded-md shrink-0 whitespace-nowrap">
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
                  className="w-11 h-12 lg:h-11 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80 transition"
                >
                  <Phone className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenDetailModal(item, 'info')}
                  aria-label="연락처 등록"
                  title="연락처 미등록 (클릭하여 등록)"
                  className="w-11 h-12 lg:h-11 inline-flex items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 border border-dashed border-slate-200 transition cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </button>
              ))}

            {lease && (
              <button
                type="button"
                onClick={() => onOpenSmsModal(item)}
                aria-label="안내 문자 보내기"
                aria-disabled={isSmsBlocked || undefined}
                title={isSmsBlocked ? '이 달은 보낼 청구 내용이 없어 문자를 보낼 수 없습니다' : '안내 문자 보내기'}
                className={`w-[52px] h-12 lg:w-11 lg:h-11 inline-flex flex-col items-center justify-center gap-0.5 rounded-xl border transition cursor-pointer ${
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

            <button
              type="button"
              onClick={() => onOpenDetailModal(item, 'info')}
              aria-label="호실 상세·설정 열기"
              title="호실 상세·사진·부동산 기록 관리"
              className="w-[52px] h-12 lg:w-11 lg:h-11 inline-flex flex-col items-center justify-center gap-0.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200 transition cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-[15px] lg:text-[13px] font-bold leading-none">상세</span>
            </button>
          </div>
        </div>

        {/* 중단 금액 & 수납 상태 요약 */}
        {lease ? (
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-slate-500">
                {shortMonthLabel} {isReferenceAmount ? '참고 금액' : '합계'} (VAT 포함)
              </div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums whitespace-nowrap">
                {Number(displayedTotalWithVat || 0).toLocaleString()}원
              </div>
            </div>

            <div className="text-right shrink-0 space-y-1">
              {status && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-base lg:text-sm font-bold whitespace-nowrap ${
                    PAYMENT_STATUS_TONE[status.key]
                  }`}
                >
                  {status.key === 'paid' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : !isNoRecord ? (
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                  ) : null}
                  <span>
                    {status.label}
                    {isOverdue && <span className="lg:hidden"> {status.overdueDays}일</span>}
                  </span>
                </span>
              )}
              {partialText && (
                <div
                  data-testid="unit-partial-balance"
                  className="text-[13px] font-bold text-amber-800 whitespace-nowrap tabular-nums"
                >
                  {partialText}
                </div>
              )}
            </div>
            </div>
            {/* 임대료·관리비와 계산서 상태: 금액이 잘리지 않게 아래 줄에 표시, 좁으면 두 줄로 */}
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[13px] text-slate-500">
              <span className="tabular-nums">
                임대료 {(displayedRent / 10000).toLocaleString()}만 · 관리비{' '}
                {(displayedMaint / 10000).toLocaleString()}만
              </span>
              <span className="font-semibold">{taxStatusText}</span>
            </div>
            {item.pendingFeeNames?.length > 0 && (
              <div data-testid="unit-pending-fee" className="mt-1 text-[13px] font-bold text-amber-800 break-keep">
                관리비 확인 필요: {item.pendingFeeNames.join('·')} 0원
              </div>
            )}
          </div>
        ) : (
          <div className="bg-slate-50 rounded-xl p-3 text-sm text-slate-500 border border-slate-100 break-keep">
            현재 진행 중인 임대 계약이 없는 공실입니다. 우측 톱니바퀴 버튼으로{' '}
            <span className="whitespace-nowrap">사진·부동산 기록을</span> 관리할 수 있습니다.
          </div>
        )}

        {/* 인상 적용 월인데 기존 미납 청구액이 인상 전 금액인 경우 갱신 안내 */}
        {scheduledRentSync && (
          <div className="bg-blue-50 rounded-xl p-2.5 border border-blue-100 flex items-center justify-between gap-2">
            <div className="text-[13px] text-blue-800 min-w-0">
              <div className="font-bold">인상 금액이 청구액에 반영되지 않았습니다</div>
              <div className="tabular-nums">
                현재 {scheduledRentSync.storedTotal.toLocaleString()}원 → 인상 반영{' '}
                {scheduledRentSync.expectedTotal.toLocaleString()}원
              </div>
            </div>
            {canEditData && onSyncScheduledRent && (
              <button
                type="button"
                onClick={() => onSyncScheduledRent(item)}
                className="min-h-[44px] px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-bold rounded-lg shrink-0 whitespace-nowrap cursor-pointer transition"
              >
                청구액 갱신
              </button>
            )}
          </div>
        )}

        {tenant?.contact_note && (
          <div className="text-[13px] text-amber-700 line-clamp-1">
            • {tenant.contact_note}
          </div>
        )}
        {item.memo && (
          <div className="text-[13px] text-slate-500 line-clamp-1">
            메모: {item.memo}
          </div>
        )}
      </div>

      {/* 공실: 자주 쓰는 두 곳으로 바로가기 (조회 전용은 부동산 기록만) */}
      {!lease && (
        <div className={`grid gap-2 pt-0.5 ${canEditData ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <button
            type="button"
            onClick={() => onOpenDetailModal(item, 'brokers')}
            data-testid="vacant-open-brokers"
            className="min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-bold border bg-white hover:bg-slate-50 text-slate-800 border-slate-300 transition whitespace-nowrap cursor-pointer"
          >
            부동산 기록
          </button>
          {canEditData && (
            <button
              type="button"
              onClick={() => onRegisterLease(item)}
              data-testid="vacant-register-lease"
              className="min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white transition whitespace-nowrap cursor-pointer"
            >
              새 계약 등록
            </button>
          )}
        </div>
      )}

      {/* 하단 핵심 액션 버튼 */}
      {lease && canEditData && (
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onOpenPaymentModal(item)}
            aria-disabled={isPaymentBlocked || undefined}
            title={paymentBlockTitle}
            className={`min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-bold transition whitespace-nowrap cursor-pointer ${
              isPaid
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                : isPaymentBlocked
                ? 'bg-slate-100 text-slate-400 border border-dashed border-slate-300 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {isPaid ? '입금내역 수정' : '입금 완료로 기록'}
          </button>

          <button
            type="button"
            onClick={() => onOpenTaxModal(item)}
            className={`min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-sm font-bold border transition whitespace-nowrap cursor-pointer ${
              taxDisplay === 'issued'
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                : preBilling?.isDueOrToday
                ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>
              {taxDisplay === 'issued'
                ? '계산서 확인'
                : preBilling
                ? '발행 정보 확인'
                : '세금계산서'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}