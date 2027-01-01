import { useState, useMemo, useCallback, useRef } from 'react';
import { APP_NAME } from '../lib/supabase';
import { db } from '../lib/dataClient';
import { EVENTS, trackEvent } from '../lib/trackEvent';
import useNotificationAcks from './useNotificationAcks';
import { showNotice, showConfirm } from '../utils/appDialog';
import {
  getMonthPaymentStatus,
  getMonthTaxStatus,
  formatTaxStatusText,
  isRecordlessStatusKey,
  getNearestDates,
  getUpcomingDues,
  compareOverdueItems,
} from '../utils/statusLabels';
import {
  formatYearMonth,
  getUnitBillingSummary,
  getScheduledRentSyncInfo,
  compareUnitNo,
  extractPhoneCandidate,
  getLeaseRenewalInfo,
  getPreBillingInfo,
  getPaymentScheduleInfo,
  getActiveTaxEventsForDate,
  isTaxInvoicePending,
  isPastMonthWithoutRecord,
  isFutureYearMonth,
  isBeforeLeaseStart,
  getPartialPaymentInfo,
  formatPartialBalanceText,
  getOutstandingAmount,
  getDefaultPaidDate,
} from '../utils/leaseHelpers';
import { formatDateLong, formatMonthDay } from '../utils/dateFormat';
import { copyLeaseFeeItemsToPayments } from '../utils/feeItemsDb';
import { getNewMonthFeeItems, getPendingFeeNames } from '../utils/feeItems';
import {
  FUTURE_PAYMENT_BLOCK_MESSAGE,
  getRecordlessMonthBlockMessage,
  getAfterPaymentIssueGate,
  buildTaxRevertFields,
  getInitialIssuedDateInput,
} from '../utils/actionGuards';
import { getEditableBuildings, getSaveFailure } from '../utils/editPermission';

export default function useBillingAndDashboard({
  session,
  selectedYear,
  selectedMonth,
  currentYearMonth,
  currentMonthLabel,
  todayStr,
  notificationSettings,
  showToast,
  expiryLeadDays = 90,
  paymentLeadDays = 3,
}) {
  const currentUserId = session?.user?.id || null;

  const [buildings, setBuildings] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState('all');
  const [unitsData, setUnitsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false); // 건물·호실을 못 불러옴 (건물이 없는 것과 구분)

  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkPaidPreview, setBulkPaidPreview] = useState(null);
  const [paymentModalItem, setPaymentModalItem] = useState(null);
  const [paidDateInput, setPaidDateInput] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const [selectedInvoiceItem, setSelectedInvoiceItem] = useState(null);
  const [editableTaxEmail, setEditableTaxEmail] = useState('');
  const [issuedDateInput, setIssuedDateInput] = useState(todayStr);
  const [copiedField, setCopiedField] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchSeqRef = useRef(0);
  const bulkProcessingRef = useRef(false);

  const resetDashboardState = useCallback(() => {
    setBuildings([]);
    setMemberships([]);
    setUnitsData([]);
    setSelectedBuildingId('all');
    setPaymentModalItem(null);
    setSelectedInvoiceItem(null);
    setHasLoadedOnce(false);
  }, []);

  const fetchDashboardData = useCallback(async () => {
    if (!session?.user?.id) return [];
    const reqId = ++fetchSeqRef.current;
    setLoading(true);
    const targetYm = formatYearMonth(selectedYear, selectedMonth);

    const [buildingsRes, membersRes, unitsRes] = await Promise.all([
      db
        .from('buildings')
        .select('id, user_id, name, address')
        .order('created_at', { ascending: true }),
      db
        .from('building_members')
        .select('id, building_id, owner_user_id, member_user_id, member_email, role, created_at')
        .order('created_at', { ascending: true }),
      db
        .from('units')
        .select(`
          id,
          user_id,
          building_id,
          unit_no,
          status,
          memo,
          buildings ( id, user_id, name, address ),
          leases (
            id,
            status,
            contract_date,
            start_date,
            end_date,
            move_in_date,
            payment_day,
            deposit,
            tenant_phone,
            monthly_rent,
            maintenance_fee,
            vat_mode,
            invoice_timing,
            invoice_issue_day,
            next_rent_amount,
            next_rent_effective_date,
            next_rent_agreed,
            special_terms,
            notice_fee_items,
            lease_fee_items ( id, name, amount, is_variable, sort_order ),
            tenants (
              id,
              tenant_name,
              contact_note,
              company_name,
              business_reg_no,
              ceo_name,
              tax_email,
              business_type,
              business_item
            ),
            rent_invoices_payments (
              id,
              year_month,
              is_paid,
              paid_date,
              paid_amount,
              supply_amount,
              vat_amount,
              maintenance_fee,
              total_amount,
              tax_invoice_status,
              tax_invoice_issued_date,
              tax_invoice_billed_date,
              payment_fee_items ( id, name, amount, sort_order )
            )
          )
        `),
    ]);

    if (reqId !== fetchSeqRef.current) return [];

    let formatted = [];
    if (!buildingsRes.error && buildingsRes.data) {
      const nextBuildings = buildingsRes.data;
      setBuildings(nextBuildings);
      setSelectedBuildingId((prev) => {
        if (nextBuildings.length === 0) return 'all';
        if (prev !== 'all' && nextBuildings.some((b) => b.id === prev)) return prev;
        return nextBuildings.length === 1 ? nextBuildings[0].id : 'all';
      });
    }

    if (!membersRes.error && membersRes.data) {
      setMemberships(membersRes.data);
    }

    if (!unitsRes.error && unitsRes.data) {
      formatted = [...unitsRes.data]
        .sort((a, b) => compareUnitNo(a.unit_no, b.unit_no))
        .map((unit) => {
          const activeLease = unit.leases?.find((l) => l.status === 'active') || null;
          const currentPayment =
            activeLease?.rent_invoices_payments?.find((p) => p.year_month === targetYm) || null;
          const resolvedPhone = extractPhoneCandidate(
            activeLease?.tenant_phone,
            activeLease?.tenants?.contact_note
          );
          const preBillingInfo = getPreBillingInfo(
            activeLease,
            currentPayment,
            selectedYear,
            selectedMonth,
            todayStr
          );
          // 입주 전·기록 없음 달은 청구 대상이 아니므로 관리비 확인 표시 없음
          const pendingFeeNames =
            isBeforeLeaseStart(activeLease, targetYm, currentPayment) ||
            isPastMonthWithoutRecord(activeLease, currentPayment, targetYm, todayStr)
              ? []
              : getPendingFeeNames(activeLease, currentPayment);
          return {
            ...unit,
            activeLease,
            tenant: activeLease?.tenants || null,
            currentPayment,
            resolvedPhone,
            preBillingInfo,
            pendingFeeNames,
          };
        });
      setUnitsData(formatted);
    }

    setLoadFailed(Boolean(buildingsRes.error || unitsRes.error));
    setHasLoadedOnce(true);
    setLoading(false);
    return formatted;
  }, [session?.user?.id, selectedYear, selectedMonth, todayStr]);

  const activeBuilding = useMemo(() => {
    if (buildings.length === 0) return null;
    if (selectedBuildingId === 'all') {
      return buildings.length === 1 ? buildings[0] : null;
    }
    return buildings.find((b) => b.id === selectedBuildingId) || buildings[0];
  }, [buildings, selectedBuildingId]);

  const ownedBuildings = useMemo(() => {
    if (!currentUserId) return [];
    return buildings.filter((b) => b.user_id === currentUserId);
  }, [buildings, currentUserId]);

  const delegatedBuildings = useMemo(() => {
    if (!currentUserId) return [];
    return buildings.filter((b) => b.user_id !== currentUserId);
  }, [buildings, currentUserId]);

  const isDelegatedActiveBuilding = useMemo(() => {
    if (!currentUserId || buildings.length === 0) return false;
    if (activeBuilding) return activeBuilding.user_id !== currentUserId;
    return buildings.some((b) => b.user_id !== currentUserId);
  }, [activeBuilding, buildings, currentUserId]);

  const currentRole = useMemo(() => {
    if (!currentUserId) return 'viewer';
    if (activeBuilding) {
      if (activeBuilding.user_id === currentUserId) return 'owner';
      const found = memberships.find(
        (m) => m.building_id === activeBuilding.id && m.member_user_id === currentUserId
      );
      return found?.role || 'viewer';
    }
    if (ownedBuildings.length > 0) return 'owner';
    const anyStaff = memberships.some(
      (m) => m.member_user_id === currentUserId && m.role === 'staff'
    );
    return anyStaff ? 'staff' : 'viewer';
  }, [activeBuilding, currentUserId, memberships, ownedBuildings.length]);

  const canEditData = currentRole === 'owner' || currentRole === 'staff';
  const isViewerOnly =
    currentRole === 'viewer' &&
    buildings.length > 0 &&
    ownedBuildings.length === 0 &&
    memberships.some((m) => m.member_user_id === currentUserId && m.role === 'viewer');

  // canEditData는 화면 전체 기준이라 '전체' 보기에서는 조회 전용 건물이 섞임 → 호실별 동작은 canEditUnit으로 판단
  const editableBuildings = useMemo(
    () => getEditableBuildings(buildings, memberships, currentUserId),
    [buildings, memberships, currentUserId]
  );
  const canEditUnit = useCallback(
    (unit) => editableBuildings.some((b) => b.id === unit?.building_id),
    [editableBuildings]
  );

  const buildingScopedUnits = useMemo(() => {
    if (selectedBuildingId === 'all') return unitsData;
    return unitsData.filter((u) => u.building_id === selectedBuildingId);
  }, [unitsData, selectedBuildingId]);

  const summary = useMemo(() => {
    let leasedCount = 0;
    let vacantCount = 0;
    let totalDeposit = 0;
    let currentTotalRent = 0;
    let currentTotalMaint = 0;
    let paidAmountSum = 0;
    let overdueAmountSum = 0;
    let scheduledAmountSum = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let overdueCount = 0;
    let unissuedTaxCount = 0;
    let preBillingDueCount = 0;
    let expiring90Count = 0;
    let autoRenewedCount = 0;
    let missingScheduleCount = 0;
    let editableMissingCount = 0;
    let editableUnpaidCount = 0;
    let noRecordCount = 0;
    let scheduledCount = 0;
    let awaitingCount = 0;
    let taxNeededCount = 0;
    let beforeStartCount = 0;
    let partialCount = 0;

    buildingScopedUnits.forEach((item) => {
      if (item.status === 'leased' && item.activeLease) {
        leasedCount += 1;
        const lease = item.activeLease;
        // 입주 전 달: 청구·납부·계산서 집계에서 모두 제외 (보증금·만기 정보만 유지)
        if (isBeforeLeaseStart(lease, currentYearMonth, item.currentPayment)) {
          beforeStartCount += 1;
          totalDeposit += Number(lease.deposit || 0);
          const renewalBefore = getLeaseRenewalInfo(lease, todayStr);
          if (renewalBefore?.isAutoRenewed) autoRenewedCount += 1;
          if (renewalBefore && renewalBefore.diffDays <= expiryLeadDays) expiring90Count += 1;
          return;
        }
        const { displayedRent, displayedMaint, totalAmount: totalBilled } = getUnitBillingSummary(
          lease,
          item.currentPayment,
          currentYearMonth
        );

        totalDeposit += Number(lease.deposit || 0);
        currentTotalRent += displayedRent;
        currentTotalMaint += displayedMaint;

        // 납부·계산서 상태는 카드·리스트·필터칩과 같은 단일 헬퍼로 판정
        const status = getMonthPaymentStatus(
          lease,
          item.currentPayment,
          currentYearMonth,
          selectedYear,
          selectedMonth,
          todayStr
        );
        const isNoRecord = status.key === 'no_record';
        const preBilling = status.preBilling;

        if (!isNoRecord && preBilling?.isDueOrToday) {
          preBillingDueCount += 1;
        }

        const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
        if (renewalInfo?.isAutoRenewed) autoRenewedCount += 1;
        if (renewalInfo && renewalInfo.diffDays <= expiryLeadDays) expiring90Count += 1;

        if (!item.currentPayment) {
          missingScheduleCount += 1;
          if (canEditUnit(item)) editableMissingCount += 1;
        }

        if (status.key === 'no_record') {
          noRecordCount += 1;
        } else if (status.key === 'paid') {
          paidCount += 1;
          paidAmountSum +=
            item.currentPayment?.paid_amount != null
              ? Number(item.currentPayment.paid_amount)
              : totalBilled;
        } else {
          unpaidCount += 1;
          if (canEditUnit(item)) editableUnpaidCount += 1;
          // 일부 입금: 받은 금액은 입금 금액에, 잔액만 경과·예정 금액에 더함 (청구 합계는 그대로)
          const partial = getPartialPaymentInfo(item.currentPayment);
          if (partial) {
            partialCount += 1;
            paidAmountSum += partial.paidAmount;
          }
          const outstanding = partial ? partial.balance : totalBilled;
          if (status.key === 'overdue') {
            overdueCount += 1;
            overdueAmountSum += outstanding;
          } else {
            if (status.key === 'awaiting') awaitingCount += 1;
            else scheduledCount += 1;
            scheduledAmountSum += outstanding;
          }
        }

        if (
          item.currentPayment?.is_paid &&
          isTaxInvoicePending(item.currentPayment)
        ) {
          unissuedTaxCount += 1;
        }

        if (getMonthTaxStatus(lease, item.currentPayment, status.key, preBilling)?.key === 'needed') {
          taxNeededCount += 1;
        }
      } else {
        vacantCount += 1;
      }
    });

    const grandBilled = paidAmountSum + overdueAmountSum + scheduledAmountSum;
    const paidPct = grandBilled > 0 ? Math.round((paidAmountSum / grandBilled) * 100) : 0;
    const overduePct = grandBilled > 0 ? Math.round((overdueAmountSum / grandBilled) * 100) : 0;
    // 청구 합계가 0(기록 없음만 있는 달 등)이면 막대를 채우지 않음
    const scheduledPct = grandBilled > 0 ? Math.max(0, 100 - paidPct - overduePct) : 0;
    // 수납률: 청구가 하나도 없거나 '기록 없음' 호실이 섞인 달은 계산하지 않음(—).
    // 기록 없는 호실을 빼고 나머지만으로 나누면 100%처럼 보여 실제와 다르게 읽히기 때문
    // 아직 오지 않은 달에 청구 기록이 하나도 없으면(미생성) 0% 대신 계산하지 않음(—)
    const isFutureUncreated =
      isFutureYearMonth(currentYearMonth, todayStr) && missingScheduleCount === leasedCount - beforeStartCount;
    const collectionRate =
      grandBilled > 0 && noRecordCount === 0 && !isFutureUncreated
        ? Math.round((paidAmountSum / grandBilled) * 100)
        : null;

    return {
      leasedCount,
      vacantCount,
      totalDeposit,
      currentTotalRent,
      currentTotalMaint,
      paidAmountSum,
      overdueAmountSum,
      scheduledAmountSum,
      paidPct,
      overduePct,
      scheduledPct,
      paidCount,
      unpaidCount,
      overdueCount,
      unissuedTaxCount,
      preBillingDueCount,
      expiring90Count,
      autoRenewedCount,
      missingScheduleCount,
      editableMissingCount,
      editableUnpaidCount,
      noRecordCount,
      scheduledCount,
      awaitingCount,
      taxNeededCount,
      beforeStartCount,
      partialCount,
      collectionRate,
      isFutureUncreated,
    };
  }, [buildingScopedUnits, currentYearMonth, selectedYear, selectedMonth, todayStr, expiryLeadDays, canEditUnit]);

  const activeTaxAlerts = useMemo(() => {
    const rawAlerts = getActiveTaxEventsForDate(todayStr);
    return rawAlerts.filter((ev) =>
      ev.category === 'property' ? notificationSettings.propertyTax : notificationSettings.filingTax
    );
  }, [todayStr, notificationSettings.propertyTax, notificationSettings.filingTax]);

  // '오늘 할 일': 상단 달력의 선택 월과 무관하게 실제 오늘 날짜 기준으로 집계
  // - 이미 불러온 계약별 전체 청구 행을 사용 (추가 조회 없음)
  // - 지난 달의 실제 청구 행(미입금·계산서 발행필요)과 이번 달 상태를 함께 본다
  const todaySummary = useMemo(() => {
    const todayYm = todayStr.slice(0, 7);
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const limit = new Date(ty, tm - 1, td + Number(paymentLeadDays || 0));
    const dueLimitStr = `${limit.getFullYear()}-${String(limit.getMonth() + 1).padStart(2, '0')}-${String(
      limit.getDate()
    ).padStart(2, '0')}`;

    let overdueCount = 0;
    let overdueAmountSum = 0;
    let taxNeededCount = 0;
    let expiringCount = 0;
    // 건수를 눌렀을 때 보여 줄 대상 목록 [호실 / 월 / 상태] (건수와 같은 조건에서 함께 수집)
    const overdueItems = [];
    const taxNeededItems = [];
    const expiringItems = [];

    buildingScopedUnits.forEach((item) => {
      if (item.status !== 'leased' || !item.activeLease) return;
      const lease = item.activeLease;
      const base = {
        unitId: item.id,
        unitNo: item.unit_no,
        companyName: item.tenant?.company_name || '',
      };
      const rows = lease.rent_invoices_payments || [];
      const months = new Set(rows.filter((r) => r.year_month < todayYm).map((r) => r.year_month));
      months.add(todayYm);

      months.forEach((ym) => {
        const [y, m] = ym.split('-').map(Number);
        const payment = rows.find((r) => r.year_month === ym) || null;
        // 입주 전 달(입주일, 없으면 계약 시작일이 속한 월 이전)에 남은 청구 행은 경과·발행필요로 세지 않음
        const st = getMonthPaymentStatus(lease, payment, ym, y, m, todayStr);
        if (!st || isRecordlessStatusKey(st.key)) return;
        // 일부 입금된 달은 잔액만 경과 금액으로 셈
        const partial = getPartialPaymentInfo(payment);
        const partialText = partial ? ` · ${formatPartialBalanceText(partial)}` : '';
        if (st.key === 'overdue') {
          overdueCount += 1;
          const amount = partial
            ? partial.balance
            : getUnitBillingSummary(lease, payment, ym).totalAmount;
          overdueAmountSum += amount;
          overdueItems.push({
            ...base,
            yearMonth: ym,
            overdueDays: st.overdueDays,
            statusLabel: `${
              st.overdueDays > 0 ? `납부일 경과 ${st.overdueDays}일` : '납부일 경과'
            }${partialText}`,
            // 일부 입금은 상태 글자에 잔액이 이미 들어 있어 금액을 따로 표시하지 않음
            amount: partial ? null : amount,
          });
        }
        const taxStatus = getMonthTaxStatus(lease, payment, st.key, st.preBilling);
        if (taxStatus?.key === 'needed') {
          taxNeededCount += 1;
          taxNeededItems.push({
            ...base,
            yearMonth: ym,
            statusLabel: `${st.label} · ${formatTaxStatusText(taxStatus)}`,
          });
        }
      });

      const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
      if (renewalInfo && renewalInfo.diffDays <= expiryLeadDays) {
        expiringCount += 1;
        expiringItems.push({
          ...base,
          yearMonth: todayYm,
          statusLabel: `만기 ${formatMonthDay(renewalInfo.effectiveEndStr)}${
            renewalInfo.ddayLabel ? ` (${renewalInfo.ddayLabel})` : ''
          }`,
        });
      }
    });

    // 납부일 N일 이내: '다음 납부일' 요약과 같은 목록에서 기한 안의 것만 (월말에는 다음 달 초 납부일 포함)
    const dueSoonItems = getUpcomingDues(buildingScopedUnits, todayStr)
      .filter((d) => d.dueDateStr <= dueLimitStr)
      .map(({ item, yearMonth, payment, status, dueDateStr }) => {
        const partial = getPartialPaymentInfo(payment);
        return {
          unitId: item.id,
          unitNo: item.unit_no,
          companyName: item.tenant?.company_name || '',
          yearMonth,
          statusLabel: `${status.label} · 납부일 ${formatMonthDay(dueDateStr)}${
            partial ? ` · ${formatPartialBalanceText(partial)}` : ''
          }`,
        };
      });

    const byMonthThenUnit = (a, b) =>
      a.yearMonth === b.yearMonth
        ? compareUnitNo(a.unitNo, b.unitNo)
        : a.yearMonth < b.yearMonth
          ? -1
          : 1;
    overdueItems.sort(compareOverdueItems);
    taxNeededItems.sort(byMonthThenUnit);
    expiringItems.sort((a, b) => compareUnitNo(a.unitNo, b.unitNo));

    return {
      todayStr,
      overdueCount,
      overdueAmountSum,
      dueSoonCount: dueSoonItems.length,
      taxNeededCount,
      expiringCount,
      paymentLeadDays,
      expiryLeadDays,
      ...getNearestDates(buildingScopedUnits, todayStr),
      items: {
        overdue: overdueItems,
        due_soon: dueSoonItems,
        tax: taxNeededItems,
        expiry: expiringItems,
      },
    };
  }, [buildingScopedUnits, todayStr, paymentLeadDays, expiryLeadDays]);

  // 만기 N일(설정, 기본 90일) 이내 계약별 알림 키 (요약 카드 건수와 같은 조건, 키에 현재 유효 만기일 포함)
  const expiringNotificationKeys = useMemo(() => {
    const keys = [];
    buildingScopedUnits.forEach((item) => {
      if (item.status !== 'leased' || !item.activeLease) return;
      const renewalInfo = getLeaseRenewalInfo(item.activeLease, todayStr);
      if (renewalInfo && renewalInfo.diffDays <= expiryLeadDays) {
        keys.push(`expiry:${item.activeLease.id}:${renewalInfo.effectiveEndStr}`);
      }
    });
    return keys;
  }, [buildingScopedUnits, todayStr, expiryLeadDays]);

  const { ackedKeys, acknowledgeKeys } = useNotificationAcks(currentUserId);

  const notificationItems = useMemo(() => {
    const items = [];

    // 종 알림 건수는 선택한 달과 무관하게 '오늘 할 일'(todaySummary)과 같은 오늘 날짜 기준 누적 정의를 쓴다
    if (notificationSettings.monthlyBilling) {
      items.push(
        {
          key: 'overdue',
          taskKey: 'overdue',
          title: '납부일 경과',
          subtitle: '오늘 기준 · 지난 달 미입금 포함',
          count: todaySummary.overdueCount,
        },
        {
          key: 'due_soon',
          taskKey: 'due_soon',
          title:
            todaySummary.paymentLeadDays > 0
              ? `납부일 ${todaySummary.paymentLeadDays}일 이내`
              : '오늘 납부일',
          subtitle: '입금 전 호실 · 월말에는 다음 달 초 납부일 포함',
          count: todaySummary.dueSoonCount,
        },
        {
          key: 'tax_needed',
          taskKey: 'tax',
          title: '세금계산서 발행 필요',
          subtitle: '오늘 기준 · 입금 후 발행필요·선청구 발행일 도래 포함',
          count: todaySummary.taxNeededCount,
        }
      );
    }

    if (notificationSettings.leaseExpiry) {
      items.push({
        key: 'expiring_90',
        taskKey: 'expiry',
        title: `계약 만기 ${expiryLeadDays}일 이내`,
        subtitle: '갱신·협의 안내가 필요한 계약',
        count: todaySummary.expiringCount,
      });
    }

    activeTaxAlerts.forEach((ev) => {
      items.push({
        key: `tax_${ev.code}`,
        actionType: 'tax_settings',
        title: `${ev.title} (${formatMonthDay(ev.dueDateStr)})`,
        subtitle: `${ev.agency} · ${ev.periodLabel}`,
        count: 1,
        ackKeys: [`tax:${ev.code}:${ev.dueDateStr}`],
      });
    });

    // 확인(읽음) 처리용 키: 만기는 계약별, 나머지는 '월 + 건수' 단위 (내용이 바뀌면 다시 표시)
    const acked = new Set(ackedKeys);
    return items.map((item) => {
      const ackKeys =
        item.ackKeys ||
        (item.key === 'expiring_90'
          ? expiringNotificationKeys
          : [`${item.key}:${todayStr.slice(0, 7)}:${Number(item.count || 0)}`]);
      const count = Number(item.count || 0);
      const unreadCount =
        item.key === 'expiring_90'
          ? ackKeys.filter((k) => !acked.has(k)).length
          : ackKeys.every((k) => acked.has(k))
          ? 0
          : count;
      return { ...item, ackKeys, unreadCount: count > 0 ? unreadCount : 0 };
    });
  }, [
    notificationSettings.monthlyBilling,
    notificationSettings.leaseExpiry,
    todaySummary,
    expiryLeadDays,
    activeTaxAlerts,
    ackedKeys,
    expiringNotificationKeys,
    todayStr,
  ]);

  // 종 아이콘 배지: 확인하지 않은 알림 건수만 합산
  const unreadNotificationCount = useMemo(
    () => notificationItems.reduce((acc, item) => acc + Number(item.unreadCount || 0), 0),
    [notificationItems]
  );

  const acknowledgeNotification = useCallback(
    (itemKey) => {
      const target = notificationItems.find((item) => item.key === itemKey);
      if (target) acknowledgeKeys(target.ackKeys);
    },
    [notificationItems, acknowledgeKeys]
  );

  const acknowledgeAllNotifications = useCallback(() => {
    acknowledgeKeys(
      notificationItems.filter((item) => Number(item.count || 0) > 0).flatMap((item) => item.ackKeys)
    );
  }, [notificationItems, acknowledgeKeys]);

  const preBillingDueItems = useMemo(() => {
    if (!notificationSettings.monthlyBilling) return [];
    // 요약·필터칩과 같은 기준: 과거 달 '기록 없음' 호실은 선청구 발행 대상에서 제외
    return buildingScopedUnits.filter(
      (u) =>
        u.activeLease &&
        u.preBillingInfo?.isDueOrToday &&
        !isPastMonthWithoutRecord(u.activeLease, u.currentPayment, currentYearMonth, todayStr) &&
        !isBeforeLeaseStart(u.activeLease, currentYearMonth, u.currentPayment)
    );
  }, [buildingScopedUnits, notificationSettings.monthlyBilling, currentYearMonth, todayStr]);

  // 새 청구 행 값 (현재 선택한 달 기준): 실제 생성과 미래 달 임시값이 같은 계산을 쓰도록 공용화
  const buildNewPaymentRow = useCallback(
    (item) => {
      const ownerUserId = item.user_id || item.buildings?.user_id || session?.user?.id;
      const lease = item.activeLease;
      const { displayedMaint, supplyAmount, vatAmount, totalAmount } = getUnitBillingSummary(
        lease,
        null,
        currentYearMonth
      );
      return {
        user_id: ownerUserId,
        lease_id: lease.id,
        year_month: currentYearMonth,
        is_paid: false,
        paid_date: null,
        paid_amount: null,
        supply_amount: supplyAmount,
        vat_amount: vatAmount,
        maintenance_fee: displayedMaint,
        total_amount: totalAmount,
        tax_invoice_status: 'unissued',
      };
    },
    [session?.user?.id, currentYearMonth]
  );

  const ensurePaymentRecord = useCallback(
    async (item) => {
      if (item.currentPayment) return item.currentPayment;
      if (!item.activeLease?.id || !session?.user?.id) return null;
      // 입주 전 달·기록 없는 지난 달에는 청구 행을 새로 만들지 않음 (열었다 닫기만 해도 '경과'로 잡히던 문제)
      if (
        isBeforeLeaseStart(item.activeLease, currentYearMonth) ||
        isPastMonthWithoutRecord(item.activeLease, null, currentYearMonth, todayStr)
      ) {
        return null;
      }

      const { data, error } = await db
        .from('rent_invoices_payments')
        .insert(buildNewPaymentRow(item))
        .select()
        .single();

      if (error || !data) return null;
      // 관리비 항목이 있으면 이번 달 기록에 복사 (실패해도 청구는 진행)
      await copyLeaseFeeItemsToPayments([data], {
        [item.activeLease.id]: getNewMonthFeeItems(item.activeLease.lease_fee_items),
      });
      return data;
    },
    [session?.user?.id, currentYearMonth, todayStr, buildNewPaymentRow]
  );

  // 입금·계산서 창용: 방금 만든 청구를 목록이 아직 몰라 다시 만들려다 거절되면(유일 제약) 이미 있는 청구를 불러옴
  // (일괄 입금은 다른 기기의 입금 기록을 덮어쓸 수 있어 ensurePaymentRecord를 그대로 사용)
  const ensureLatestPayment = useCallback(
    async (item) => {
      const payment = await ensurePaymentRecord(item);
      if (payment || !item.activeLease?.id) return payment;
      const { data } = await db
        .from('rent_invoices_payments')
        .select('*')
        .eq('lease_id', item.activeLease.id)
        .eq('year_month', currentYearMonth)
        .retry(false) // 인터넷이 끊기면 자동 재시도(약 7초)를 기다리지 않고 바로 안내
        .maybeSingle();
      return data || null;
    },
    [ensurePaymentRecord, currentYearMonth]
  );

  // 미래 달 세금계산서 창: 열기만으로는 DB에 행을 만들지 않고 화면용 임시 청구값만 사용
  // (금액은 실제 생성 때와 같은 계산). '발행완료 기록'을 확정할 때 한 번에 생성한다.
  const buildDraftPaymentRecord = useCallback(
    (item) => {
      if (!item.activeLease?.id || !session?.user?.id) return null;
      return { ...buildNewPaymentRow(item), id: null, isDraft: true };
    },
    [session?.user?.id, buildNewPaymentRow]
  );

  const runBulkGenerate = useCallback(async (targets) => {
    if (bulkProcessingRef.current) return false;
    bulkProcessingRef.current = true;
    setBulkProcessing(true);
    const rows = targets.map((item) => {
      const lease = item.activeLease;
      const ownerUserId = item.user_id || item.buildings?.user_id || session.user.id;
      const { displayedMaint, supplyAmount, vatAmount, totalAmount } = getUnitBillingSummary(
        lease,
        null,
        currentYearMonth
      );
      return {
        user_id: ownerUserId,
        lease_id: lease.id,
        year_month: currentYearMonth,
        is_paid: false,
        paid_date: null,
        paid_amount: null,
        supply_amount: supplyAmount,
        vat_amount: vatAmount,
        maintenance_fee: displayedMaint,
        total_amount: totalAmount,
        tax_invoice_status: 'unissued',
      };
    });

    const { data: insertedRows, error } = await db.from('rent_invoices_payments').insert(rows).select('id, lease_id, user_id');
    if (!error) {
      const itemsByLease = Object.fromEntries(
        targets.map((item) => [item.activeLease.id, getNewMonthFeeItems(item.activeLease.lease_fee_items)])
      );
      await copyLeaseFeeItemsToPayments(insertedRows, itemsByLease);
    }
    bulkProcessingRef.current = false;
    setBulkProcessing(false);
    if (error) {
      showNotice('청구 스케줄을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return false;
    }
    return true;
  }, [session?.user?.id, currentYearMonth]);

  const handleBulkGenerateSchedule = useCallback(async () => {
    if (!canEditData || !session?.user?.id) return;
    const targets = buildingScopedUnits.filter(
      (u) =>
        canEditUnit(u) &&
        u.status === 'leased' &&
        u.activeLease &&
        !u.currentPayment &&
        !isBeforeLeaseStart(u.activeLease, currentYearMonth, u.currentPayment)
    );
    if (targets.length === 0) {
      showNotice(`${currentMonthLabel} 청구 스케줄을 새로 만들 임대 호실이 없습니다.`, { tone: 'info' });
      return;
    }
    if (bulkProcessingRef.current) return;

    // 확인 후 생성이 끝날 때까지 대화상자를 유지(버튼 비활성)해 중복 생성 방지. 취소 시 아무 것도 하지 않음
    let created = false;
    // 지난 달 소급 생성: 만든 청구는 미납이면 '납부일 경과'·'계산서 발행필요'로 집계·오늘 할 일에 바로 잡힘
    const isPastMonth = currentYearMonth < String(todayStr || '').slice(0, 7);
    // 지난 달은 생성 전에 대상·총액·납부일을 보여 주고 소급 사유를 받음
    const previewRows = isPastMonth
      ? targets.map((item) => {
          const dueDateStr = getPaymentScheduleInfo(item.activeLease, null, selectedYear, selectedMonth, todayStr)?.dueDateStr;
          const pendingFees = getPendingFeeNames(item.activeLease, null);
          return {
            key: item.id,
            label: item.unit_no,
            note: [
              dueDateStr ? `납부일 ${formatMonthDay(dueDateStr)}` : '납부일 미지정',
              pendingFees.length > 0 ? `${pendingFees.join('·')} 0원, 생성 후 입력` : '',
            ]
              .filter(Boolean)
              .join(' · '),
            amount: getUnitBillingSummary(item.activeLease, null, currentYearMonth).totalAmount,
          };
        })
      : null;
    await showConfirm({
      title: isPastMonth ? '지난 달 청구 스케줄 소급 생성' : '청구 스케줄 일괄 생성',
      message: isPastMonth
        ? `${currentMonthLabel}은(는) 이미 지난 달입니다. 청구 항목이 없는 ${targets.length}개 임대 호실의 월세\u2060·\u2060관리비 스케줄을 소급해서 생성할까요?\n\n⚠ 생성된 청구는 수납률 등 집계와 오늘 할 일에 바로 반영됩니다. 입금 기록이 없으면 '납부일 경과'로 표시되니, 실제로 받은 달이라면 생성 후 입금 기록도 함께 남겨 주세요.`
        : `${currentMonthLabel} 기준으로 청구 항목이 없는 ${targets.length}개 임대 호실의 월세·관리비 스케줄을 한 번에 생성할까요?`,
      confirmLabel: `${targets.length}건 생성`,
      preview: previewRows && {
        summary: `대상 ${previewRows.length}개 호실 · 총 ${previewRows
          .reduce((sum, row) => sum + row.amount, 0)
          .toLocaleString()}원 (VAT 포함)`,
        rows: previewRows,
      },
      // shortcut: 사유를 남길 DB 컬럼이 없어 생성 전 확인용으로만 받음. 영구 저장하려면 컬럼 추가 승인 필요
      requireReason: isPastMonth
        ? {
            label: '소급 사유 (필수)',
            placeholder: '예: 11월 청구를 앱에 늦게 등록',
            hint: '생성 전 확인용이며, 사유는 아직 기록으로 저장되지 않습니다.',
          }
        : null,
      action: async () => {
        created = await runBulkGenerate(targets);
        return created;
      },
    });
    if (!created) return;
    await fetchDashboardData();
    showToast(`${currentMonthLabel} 청구 스케줄 ${targets.length}건이 생성되었습니다.`);
  }, [
    canEditData,
    canEditUnit,
    session?.user?.id,
    buildingScopedUnits,
    currentMonthLabel,
    currentYearMonth,
    selectedYear,
    selectedMonth,
    todayStr,
    runBulkGenerate,
    fetchDashboardData,
    showToast,
  ]);


  // 인상 적용 월의 기존 미납 청구액을 인상 금액으로 갱신 (사용자 확인 후)
  const handleSyncScheduledRent = useCallback(
    async (item) => {
      if (!canEditUnit(item) || !item?.currentPayment?.id) return;
      const syncInfo = getScheduledRentSyncInfo(
        item.activeLease,
        item.currentPayment,
        currentYearMonth
      );
      if (!syncInfo) return;
      let updated = false;
      await showConfirm({
        title: '인상 청구액 갱신',
        message:
          `${currentMonthLabel} 청구액을 인상 금액 기준으로 갱신할까요?\n` +
          `현재 ${syncInfo.storedTotal.toLocaleString()}원 → 갱신 ${syncInfo.expectedTotal.toLocaleString()}원`,
        confirmLabel: '갱신',
        action: async () => {
          const result = await db
            .from('rent_invoices_payments')
            .update({
              supply_amount: syncInfo.expectedSupplyAmount,
              vat_amount: syncInfo.expectedVatAmount,
              total_amount: syncInfo.expectedTotal,
            }, { count: 'exact' })
            .eq('id', item.currentPayment.id);
          const failure = getSaveFailure(result, '청구액을 갱신하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          if (failure) {
            showNotice(failure);
            return false;
          }
          updated = true;
          return true;
        },
      });
      if (!updated) return;
      await fetchDashboardData();
      showToast(`${currentMonthLabel} 청구액이 인상 금액으로 갱신되었습니다.`);
    },
    [canEditUnit, currentYearMonth, currentMonthLabel, fetchDashboardData, showToast]
  );

  // 일괄 입금 대상 (선택한 달 기준): 임대 중 + 입금 전, '기록 없음'(과거 달 + 청구 행 없음) 제외
  const getBulkPaidTargets = useCallback(
    () =>
      buildingScopedUnits.filter(
        (u) =>
          canEditUnit(u) &&
          u.status === 'leased' &&
          u.activeLease &&
          (!u.currentPayment || !u.currentPayment.is_paid) &&
          !isPastMonthWithoutRecord(u.activeLease, u.currentPayment, currentYearMonth, todayStr) &&
          !isBeforeLeaseStart(u.activeLease, currentYearMonth, u.currentPayment)
      ),
    [buildingScopedUnits, canEditUnit, currentYearMonth, todayStr]
  );

  // 1단계: 대상 확인 모달 열기 (브라우저 확인창 대신 화면 안 모달)
  const handleBulkMarkPaid = useCallback(() => {
    if (!canEditData || !session?.user?.id) return;
    // 미래 달은 일괄 입금 불가 (다음 달 청구를 실수로 한꺼번에 입금 처리하는 것 방지)
    if (isFutureYearMonth(currentYearMonth, todayStr)) {
      showToast(`${currentMonthLabel}은(는) 아직 도래하지 않은 달이라 일괄 입금할 수 없습니다.`, { tone: 'warning' });
      return;
    }
    const targets = getBulkPaidTargets();
    if (targets.length === 0) {
      showToast(`${currentMonthLabel} 입금 처리할 호실이 없습니다.`, { tone: 'warning' });
      return;
    }
    // 금액: 청구 행이 있으면 그 청구액(일부 입금 호실은 잔액), 없으면 청구 행 생성 때와 같은 계산(getUnitBillingSummary)
    const items = targets.map((u) => {
      const status = getMonthPaymentStatus(
        u.activeLease,
        u.currentPayment,
        currentYearMonth,
        selectedYear,
        selectedMonth,
        todayStr
      );
      return {
        id: u.id,
        unitNo: u.unit_no,
        companyName: u.tenant?.company_name || '임차인',
        statusLabel: status?.label || '',
        amount: getOutstandingAmount(
          u.currentPayment,
          getUnitBillingSummary(u.activeLease, u.currentPayment, currentYearMonth).totalAmount
        ),
        isPartial: Boolean(getPartialPaymentInfo(u.currentPayment)),
        // '전체 선택' 대상: 납부일이 지났거나 오늘인 호실만 (납부일 전은 개별 체크)
        isDue: status?.key === 'overdue' || status?.scheduleInfo?.dueDateStr === todayStr,
        pendingFeeNames: u.pendingFeeNames,
      };
    });
    setBulkPaidPreview({
      yearMonth: currentYearMonth,
      monthLabel: currentMonthLabel,
      items,
      totalAmount: items.reduce((sum, row) => sum + row.amount, 0),
    });
  }, [
    canEditData,
    session?.user?.id,
    currentYearMonth,
    currentMonthLabel,
    selectedYear,
    selectedMonth,
    todayStr,
    getBulkPaidTargets,
    showToast,
  ]);

  const handleCancelBulkMarkPaid = useCallback(() => {
    if (bulkProcessing) return;
    setBulkPaidPreview(null);
  }, [bulkProcessing]);

  // 2단계: 확인한 대상만 처리 (모달을 연 뒤 달이 바뀌었거나 그사이 입금된 호실은 제외)
  const handleConfirmBulkMarkPaid = useCallback(async (selectedUnitIds) => {
    if (!canEditData || !session?.user?.id || !bulkPaidPreview) return;
    if (bulkPaidPreview.yearMonth !== currentYearMonth) {
      setBulkPaidPreview(null);
      showToast('선택한 달이 바뀌어 일괄 입금을 취소했습니다. 다시 시도해 주세요.', { tone: 'warning' });
      return;
    }
    // 모달에서 체크한 호실만 처리 (창은 체크 없이 열림)
    const selectedIds = Array.isArray(selectedUnitIds)
      ? selectedUnitIds
      : bulkPaidPreview.items.map((row) => row.id);
    const previewIds = new Set(
      bulkPaidPreview.items.map((row) => row.id).filter((id) => selectedIds.includes(id))
    );
    if (previewIds.size === 0) return;
    const unpaidItems = getBulkPaidTargets().filter((u) => previewIds.has(u.id));

    setBulkProcessing(true);
    let doneCount = 0;
    let savedAny = false;
    for (const item of unpaidItems) {
      const payment = await ensurePaymentRecord(item);
      if (payment) {
        // count: 권한이 없으면 오류 없이 0건 저장되므로, 실제로 바뀐 행이 있을 때만 완료로 셈
        const { error, count } = await db
          .from('rent_invoices_payments')
          .update({ is_paid: true, paid_date: todayStr, paid_amount: payment.total_amount }, { count: 'exact' })
          .eq('id', payment.id);
        if (!getSaveFailure({ error, count }, 'error')) doneCount += 1;
        if (!error && count > 0) savedAny = true;
      }
    }
    if (savedAny) trackEvent(EVENTS.PAYMENT_RECORDED);
    setBulkProcessing(false);
    setBulkPaidPreview(null);
    await fetchDashboardData();
    showToast(
      doneCount === unpaidItems.length
        ? `${doneCount}개 호실이 입금완료 처리되었습니다.`
        : `${unpaidItems.length}개 중 ${doneCount}개 호실만 처리되었습니다. 나머지는 다시 시도해 주세요.`,
      { tone: doneCount === unpaidItems.length ? 'success' : 'warning' }
    );
  }, [
    canEditData,
    session?.user?.id,
    bulkPaidPreview,
    currentYearMonth,
    todayStr,
    getBulkPaidTargets,
    ensurePaymentRecord,
    fetchDashboardData,
    showToast,
  ]);

  const handleOpenPaymentModal = useCallback(
    async (item) => {
      if (!canEditUnit(item)) return;
      // 미래 달 미입금 건은 입금 처리 불가: 브라우저 확인창(일부 환경에서 표시되지 않아 무반응처럼 보임) 대신
      // 화면 안 안내로 사유를 보여 주고, 청구 행도 만들지 않음
      if (isFutureYearMonth(currentYearMonth, todayStr) && !item.currentPayment?.is_paid) {
        showToast(FUTURE_PAYMENT_BLOCK_MESSAGE, { tone: 'warning' });
        return;
      }
      // 창을 열 수 있는 달인지는 청구 행 자동 생성 전 기준으로 판정
      const status = getMonthPaymentStatus(
        item.activeLease,
        item.currentPayment,
        currentYearMonth,
        selectedYear,
        selectedMonth,
        todayStr
      );
      // 입주 전·기록 없는 달: 창을 열지 않고(청구 행도 만들지 않고) 사유만 안내
      if (isRecordlessStatusKey(status?.key)) {
        showToast(
          getRecordlessMonthBlockMessage(status.key, {
            monthLabel: currentMonthLabel,
            startYearMonth: status.startYearMonth,
          }),
          { tone: 'warning' }
        );
        return;
      }
      const payment = await ensureLatestPayment(item);
      if (!payment) {
        showNotice('이번 달 청구 기록을 만들지 못해 입금 창을 열 수 없습니다. 인터넷 연결을 확인하고 새로고침한 뒤 다시 시도해 주세요.');
        return;
      }
      // 표시할 상태는 창 머리 배지와 같게, 불러온 청구 기준으로 판정
      const latestStatus = getMonthPaymentStatus(
        item.activeLease,
        payment,
        currentYearMonth,
        selectedYear,
        selectedMonth,
        todayStr
      );
      const preBilling = getPreBillingInfo(
        item.activeLease,
        payment,
        selectedYear,
        selectedMonth,
        todayStr
      );
      setPaymentModalItem({
        ...item,
        currentPayment: payment,
        preBillingInfo: preBilling,
        statusLabel: latestStatus?.label || '',
        taxStatusText: formatTaxStatusText(
          getMonthTaxStatus(item.activeLease, payment, latestStatus?.key, latestStatus?.preBilling)
        ),
      });
      setPaidDateInput(getDefaultPaidDate(payment, todayStr));
      // 일부 입금된 달은 남은 금액을 '이번 입금액' 기본값으로
      const partialInfo = getPartialPaymentInfo(payment);
      setPaidAmountInput(
        partialInfo
          ? partialInfo.balance
          : payment.paid_amount != null
            ? Number(payment.paid_amount)
            : Number(payment.total_amount || 0)
      );
    },
    [
      canEditUnit,
      ensureLatestPayment,
      selectedYear,
      selectedMonth,
      todayStr,
      currentYearMonth,
      currentMonthLabel,
      showToast,
    ]
  );

  // 세금계산서 창 상태 설정 (처음 열 때, 충돌 후 최신 기록을 다시 불러올 때 공용)
  const presentTaxModal = useCallback(
    (item, payment) => {
      const preBilling = getPreBillingInfo(
        item.activeLease,
        payment,
        selectedYear,
        selectedMonth,
        todayStr
      );
      // '입금 확인 후 발행' 호실: 입금액 0원·미래 달은 발행완료 기록 차단, 일부 입금은 경고 후 허용 (선청구 호실은 기존 흐름 유지)
      const { blockReason: issueBlockReason, partial: partialIssueInfo } = getAfterPaymentIssueGate({
        isPreBilling: item.activeLease?.invoice_timing === 'pre_billing',
        alreadyIssued: payment?.tax_invoice_status === 'issued',
        isFutureMonth: isFutureYearMonth(currentYearMonth, todayStr),
        payment,
        monthLabel: currentMonthLabel,
      });
      setSelectedInvoiceItem({
        ...item,
        currentPayment: payment,
        preBillingInfo: preBilling,
        issueBlockReason,
        partialIssueInfo,
        // 선청구 호실의 미래 달 기록은 막지 않고, 저장 직전 확인 창으로 한 번 더 확인
        isFutureMonth: isFutureYearMonth(currentYearMonth, todayStr),
        monthLabel: currentMonthLabel,
      });
      setEditableTaxEmail(item.tenant?.tax_email || '');
      setIssuedDateInput(
        getInitialIssuedDateInput(
          payment,
          todayStr,
          isFutureYearMonth(currentYearMonth, todayStr) ? preBilling?.scheduledIssueDate : ''
        )
      );
      setCopiedField('');
    },
    [selectedYear, selectedMonth, todayStr, currentYearMonth, currentMonthLabel]
  );

  const openTaxModal = useCallback(
    async (item) => {
      // 입주 전·기록 없는 달: 계산서 창도 열지 않음 (창을 열면 청구 행이 생겨 '경과'로 잡히던 문제,
      // 입주 전 달에 예전에 만들어진 청구 행이 남아 있어도 발행 기록 대상이 아님)
      const st = getMonthPaymentStatus(
        item.activeLease,
        item.currentPayment,
        currentYearMonth,
        selectedYear,
        selectedMonth,
        todayStr
      );
      if (isRecordlessStatusKey(st?.key)) {
        showToast(
          getRecordlessMonthBlockMessage(st.key, {
            monthLabel: currentMonthLabel,
            startYearMonth: st.startYearMonth,
          }),
          { tone: 'warning' }
        );
        return;
      }
      const payment =
        !item.currentPayment && isFutureYearMonth(currentYearMonth, todayStr)
          ? buildDraftPaymentRecord(item)
          : await ensureLatestPayment(item);
      if (!payment) {
        showNotice('이번 달 청구 기록을 만들지 못해 세금계산서 창을 열 수 없습니다. 인터넷 연결을 확인하고 새로고침한 뒤 다시 시도해 주세요.');
        return;
      }
      presentTaxModal(item, payment);
    },
    [
      ensureLatestPayment,
      buildDraftPaymentRecord,
      presentTaxModal,
      selectedYear,
      selectedMonth,
      todayStr,
      currentYearMonth,
      currentMonthLabel,
      showToast,
    ]
  );

  const handleConfirmPayment = useCallback(
    async (e) => {
      e.preventDefault();
      if (!paymentModalItem?.currentPayment || !paidDateInput) return;

      const currentPayment = paymentModalItem.currentPayment;
      const billedTotal = Number(currentPayment.total_amount || 0);
      // 일부 입금된 달: 입력값은 '이번 입금액'이고 이전 입금액과 합산해 저장
      const partialBefore = getPartialPaymentInfo(currentPayment);
      const enteredAmount =
        paidAmountInput !== '' && !Number.isNaN(Number(paidAmountInput))
          ? Number(paidAmountInput)
          : partialBefore
            ? partialBefore.balance
            : billedTotal;
      if (!(enteredAmount > 0) && billedTotal > 0) {
        showNotice('0원보다 큰 입금액을 입력해 주세요.', { title: '입금액을 확인해 주세요' });
        return;
      }
      const finalPaidAmount = (partialBefore?.paidAmount || 0) + enteredAmount;
      // 청구액 이상이면 입금완료, 모자라면 일부 입금(is_paid=false 유지, 받은 금액 합계 기록)
      const isFullyPaid = finalPaidAmount >= billedTotal;
      const remaining = Math.max(0, billedTotal - finalPaidAmount);

      // 이미 입금완료인 달을 청구액보다 적게 고치면 일부 입금으로 바뀜 → 확인 후 진행
      if (currentPayment.is_paid && !isFullyPaid) {
        const ok = await showConfirm({
          title: '일부 입금으로 바꿀까요?',
          message: [
            `입금액 ${finalPaidAmount.toLocaleString()}원이 청구액 ${billedTotal.toLocaleString()}원보다 적습니다.`,
            `저장하면 입금완료가 해제되고 남은 금액 ${remaining.toLocaleString()}원이 입금대기·납부일 경과에 다시 잡힙니다.`,
          ].join('\n'),
          confirmLabel: '일부 입금으로 저장',
          cancelLabel: '다시 확인',
          tone: 'warning',
        });
        if (!ok) return;
      }

      setSavingPayment(true);

      const alreadyBilled = currentPayment.tax_invoice_status === 'issued';
      const shouldOpenTax =
        isFullyPaid && !alreadyBilled && currentPayment.tax_invoice_status === 'unissued';
      const targetUnitId = paymentModalItem.id;
      const targetUnitNo = paymentModalItem.unit_no;

      const { error, count } = await db
        .from('rent_invoices_payments')
        .update({ is_paid: isFullyPaid, paid_date: paidDateInput, paid_amount: finalPaidAmount }, { count: 'exact' })
        .eq('id', currentPayment.id);

      setSavingPayment(false);
      // 이미 입금완료인 기록의 '수정 저장'은 새 입금 기록이 아니므로 제외
      if (!error && count > 0 && !currentPayment.is_paid) trackEvent(EVENTS.PAYMENT_RECORDED);
      const failure = getSaveFailure({ error, count }, '입금 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      if (failure) {
        showNotice(failure);
      } else {
        setPaymentModalItem(null);
        const refreshedUnits = await fetchDashboardData();
        showToast(
          isFullyPaid
            ? `${targetUnitNo} 입금이 확인되었습니다.`
            : `${targetUnitNo} 일부 입금 ${enteredAmount.toLocaleString()}원을 기록했습니다. 남은 금액 ${remaining.toLocaleString()}원`
        );
        if (shouldOpenTax) {
          const latestItem =
            refreshedUnits.find((u) => u.id === targetUnitId) || {
              ...paymentModalItem,
              currentPayment: {
                ...paymentModalItem.currentPayment,
                is_paid: true,
                paid_date: paidDateInput,
                paid_amount: finalPaidAmount,
              },
            };
          openTaxModal(latestItem);
        }
      }
    },
    [paymentModalItem, paidDateInput, paidAmountInput, fetchDashboardData, showToast, openTaxModal]
  );

  const handleCancelPayment = useCallback(async () => {
    if (!paymentModalItem?.currentPayment) return;
    setSavingPayment(true);
    const targetUnitNo = paymentModalItem.unit_no;
    const result = await db
      .from('rent_invoices_payments')
      .update({ is_paid: false, paid_date: null, paid_amount: null }, { count: 'exact' })
      .eq('id', paymentModalItem.currentPayment.id);
    setSavingPayment(false);
    const failure = getSaveFailure(result, '입금 처리를 취소하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    if (failure) {
      showNotice(failure);
    } else {
      setPaymentModalItem(null);
      await fetchDashboardData();
      showToast(`${targetUnitNo} 입금 처리가 취소되었습니다.`);
    }
  }, [paymentModalItem, fetchDashboardData, showToast]);

  const copyText = useCallback(
    (label, text) => {
      if (!text) return;
      const copied = navigator.clipboard.writeText(String(text));
      // 발행 정보 전체 복사만 집계 (사업자등록번호만 복사한 경우는 제외)
      if (label === 'all') copied.then(() => trackEvent(EVENTS.INVOICE_INFO_COPIED));
      setCopiedField(label);
      if (label !== 'all') {
        showToast('클립보드에 복사되었습니다.');
      }
      setTimeout(() => setCopiedField(''), 1500);
    },
    [showToast]
  );

  const copyAllTaxPayload = useCallback(
    (item) => {
      const t = item.tenant;
      const p = item.currentPayment;
      const isPreBilling = item.activeLease?.invoice_timing === 'pre_billing';
      const buildingLabel = item.buildings?.name ? `[${item.buildings.name}] ` : '';
      const summaryText = [
        `[${APP_NAME} 전자세금계산서 발행정보 - ${buildingLabel}${item.unit_no}]`,
        `발행방식: ${isPreBilling ? '청구 (선발행 후 입금)' : '영수 (입금 후 발행)'}`,
        `상호: ${t?.company_name || ''}`,
        `사업자등록번호: ${t?.business_reg_no || ''}`,
        `성명(대표/담당): ${t?.ceo_name || t?.tenant_name || ''}`,
        `이메일: ${editableTaxEmail || '(미입력)'}`,
        `품목: 부동산 임대료·관리비 (${currentYearMonth}분)`,
        `공급가액: ${Number(p?.supply_amount || 0).toLocaleString()}원`,
        `세액(VAT): ${Number(p?.vat_amount || 0).toLocaleString()}원`,
        `합계금액: ${Number(p?.total_amount || 0).toLocaleString()}원`,
      ].join('\n');
      copyText('all', summaryText);
      showToast(`${item.unit_no} 세금계산서 발행 정보가 복사되었습니다.`);
    },
    [editableTaxEmail, currentYearMonth, copyText, showToast]
  );

  const handleConfirmTaxIssued = useCallback(async () => {
    if (!selectedInvoiceItem?.currentPayment || !canEditUnit(selectedInvoiceItem)) return;
    if (selectedInvoiceItem.issueBlockReason) return;

    // 선청구 호실의 미래 달: 예정 발행일과 입력한 발행일을 보여 주고 확인 후 기록
    const preBillingInfo = selectedInvoiceItem.preBillingInfo;
    const alreadyIssued = selectedInvoiceItem.currentPayment.tax_invoice_status === 'issued';
    if (preBillingInfo && selectedInvoiceItem.isFutureMonth && !alreadyIssued) {
      const ok = await showConfirm({
        title: '미래 달 계산서 발행 기록',
        message: [
          `${selectedInvoiceItem.monthLabel || '선택한 달'}분 선청구 계산서를 발행완료로 기록합니다.`,
          `• 예정 발행일: ${formatDateLong(preBillingInfo.scheduledIssueDate)}`,
          `• 입력한 발행일: ${formatDateLong(issuedDateInput || todayStr)}`,
          '실제 홈택스 발행일과 일치하는지 확인 후 기록해 주세요.',
        ].join('\n'),
        confirmLabel: '발행완료로 기록',
        cancelLabel: '다시 확인',
        tone: 'warning',
      });
      if (!ok) return;
    }

    // '입금 확인 후 발행' 호실의 일부 입금 달: 잔금 전 선발행인지 한 번 더 확인 후 기록 (입금 상태는 그대로)
    const partialIssueInfo = selectedInvoiceItem.partialIssueInfo;
    if (partialIssueInfo) {
      const ok = await showConfirm({
        title: '일부 입금 상태에서 발행 기록',
        message: [
          `${selectedInvoiceItem.monthLabel || '선택한 달'}은(는) 아직 일부 입금 상태입니다.`,
          `• 입금 ${partialIssueInfo.paidAmount.toLocaleString()}원 / 청구 ${partialIssueInfo.totalAmount.toLocaleString()}원 (잔액 ${partialIssueInfo.balance.toLocaleString()}원)`,
          `• 입력한 발행일: ${formatDateLong(issuedDateInput || todayStr)}`,
          '잔금을 받기 전에 계산서를 먼저 발행한 경우에만 기록해 주세요. 입금 상태는 일부 입금으로 그대로 남습니다.',
        ].join('\n'),
        confirmLabel: '발행완료로 기록',
        cancelLabel: '다시 확인',
        tone: 'warning',
      });
      if (!ok) return;
    }

    setSubmitting(true);
    const targetUnitNo = selectedInvoiceItem.unit_no;
    let emailFailed = false;

    if (
      selectedInvoiceItem.tenant?.id &&
      editableTaxEmail.trim() !== (selectedInvoiceItem.tenant.tax_email || '')
    ) {
      const emailResult = await db
        .from('tenants')
        .update({ tax_email: editableTaxEmail.trim() || null }, { count: 'exact' })
        .eq('id', selectedInvoiceItem.tenant.id);
      emailFailed = Boolean(getSaveFailure(emailResult, 'error'));
    }

    const finalIssuedDate = issuedDateInput || todayStr;
    const isPreBilling = selectedInvoiceItem.activeLease?.invoice_timing === 'pre_billing';

    const issuedFields = {
      tax_invoice_status: 'issued',
      tax_invoice_issued_date: finalIssuedDate,
      tax_invoice_billed_date: isPreBilling
        ? selectedInvoiceItem.currentPayment.tax_invoice_billed_date || finalIssuedDate
        : selectedInvoiceItem.currentPayment.tax_invoice_billed_date || null,
    };

    let error = null;
    let savedCount = null;
    if (selectedInvoiceItem.currentPayment.isDraft) {
      // 미래 달 임시 청구값: 저장을 확정한 지금 처음으로 행 생성 (발행 정보 포함, INSERT 1회)
      const draftRow = { ...selectedInvoiceItem.currentPayment };
      delete draftRow.id;
      delete draftRow.isDraft;
      let insertedRow = null;
      ({ data: insertedRow, error } = await db
        .from('rent_invoices_payments')
        .insert({ ...draftRow, ...issuedFields })
        .select()
        .single());
      if (!error && insertedRow) {
        savedCount = 1;
        const lease = selectedInvoiceItem.activeLease;
        await copyLeaseFeeItemsToPayments([insertedRow], { [lease?.id]: getNewMonthFeeItems(lease?.lease_fee_items) });
      }
      if (error) {
        // 그 사이 다른 기기·일괄 생성으로 같은 달 행이 먼저 생긴 경우(유일 제약): 덮어쓰지 않고 최신 기록을 다시 불러옴
        const { data: latest } = await db
          .from('rent_invoices_payments')
          .select('*')
          .eq('lease_id', draftRow.lease_id)
          .eq('year_month', draftRow.year_month)
          .maybeSingle();
        setSubmitting(false);
        if (latest) {
          presentTaxModal(selectedInvoiceItem, latest);
          // 사용자가 입력한 이메일·발행일은 유지 (이미 발행 기록된 최신 행이면 그 발행일을 보여 줌)
          setEditableTaxEmail(editableTaxEmail);
          if (latest.tax_invoice_status !== 'issued') setIssuedDateInput(finalIssuedDate);
          fetchDashboardData();
          showToast('이미 만들어진 최신 청구 기록을 불러왔습니다. 내용을 확인한 뒤 다시 기록해 주세요.', { tone: 'warning' });
        } else {
          showNotice('발행 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        }
        return;
      }
    } else {
      ({ error, count: savedCount } = await db
        .from('rent_invoices_payments')
        .update(issuedFields, { count: 'exact' })
        .eq('id', selectedInvoiceItem.currentPayment.id));
    }

    setSubmitting(false);
    // '발행일 수정 저장'은 새 발행 기록이 아니므로 제외
    if (!error && savedCount > 0 && !alreadyIssued) trackEvent(EVENTS.INVOICE_MARKED_ISSUED);
    const failure = getSaveFailure(
      { error, count: savedCount },
      '발행 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'
    );
    if (failure) {
      showNotice(failure);
    } else {
      setSelectedInvoiceItem(null);
      await fetchDashboardData();
      const doneMessage = alreadyIssued
        ? `${targetUnitNo} 세금계산서 발행일이 ${formatDateLong(finalIssuedDate)}로 수정되었습니다.`
        : `${targetUnitNo} 세금계산서 발행이 기록되었습니다.`;
      if (emailFailed) showToast(`${doneMessage} 바꾼 이메일은 저장되지 않았습니다.`, { tone: 'warning' });
      else showToast(doneMessage);
    }
  }, [
    selectedInvoiceItem,
    canEditUnit,
    editableTaxEmail,
    issuedDateInput,
    todayStr,
    fetchDashboardData,
    showToast,
    presentTaxModal,
  ]);

  // 발행완료 기록을 발행 전으로 되돌리기 (확인 창 후 앱 기록만 변경, 입금·청구 금액은 그대로)
  const handleRevertTaxIssued = useCallback(async () => {
    const payment = selectedInvoiceItem?.currentPayment;
    if (!payment?.id || payment.isDraft || payment.tax_invoice_status !== 'issued' || !canEditUnit(selectedInvoiceItem)) return;
    const ok = await showConfirm({
      title: '발행 전으로 되돌리기',
      message: [
        `${selectedInvoiceItem.unit_no} ${selectedInvoiceItem.monthLabel || '선택한 달'} 세금계산서 기록을 발행 전으로 되돌립니다.`,
        payment.tax_invoice_issued_date ? `• 기록된 발행일: ${formatDateLong(payment.tax_invoice_issued_date)}` : '',
        '앱 기록만 되돌리며, 홈택스에서 이미 발행한 계산서가 취소되지는 않습니다.',
      ]
        .filter(Boolean)
        .join('\n'),
      confirmLabel: '발행 전으로 되돌리기',
      cancelLabel: '취소',
      tone: 'warning',
    });
    if (!ok) return;
    setSubmitting(true);
    const isPreBilling = selectedInvoiceItem.activeLease?.invoice_timing === 'pre_billing';
    const result = await db
      .from('rent_invoices_payments')
      .update(buildTaxRevertFields(payment, isPreBilling), { count: 'exact' })
      .eq('id', payment.id);
    setSubmitting(false);
    const failure = getSaveFailure(result, '발행 기록을 되돌리지 못했습니다. 잠시 후 다시 시도해 주세요.');
    if (failure) {
      showNotice(failure);
      return;
    }
    const targetUnitNo = selectedInvoiceItem.unit_no;
    setSelectedInvoiceItem(null);
    await fetchDashboardData();
    showToast(`${targetUnitNo} 세금계산서 기록을 발행 전으로 되돌렸습니다.`);
  }, [selectedInvoiceItem, canEditUnit, fetchDashboardData, showToast]);

  return {
    ensurePaymentRecord,
    currentUserId,
    buildings,
    memberships,
    selectedBuildingId,
    setSelectedBuildingId,
    unitsData,
    loading,
    setLoading,
    hasLoadedOnce,
    loadFailed,
    fetchDashboardData,
    resetDashboardState,
    activeBuilding,
    ownedBuildings,
    delegatedBuildings,
    isDelegatedActiveBuilding,
    currentRole,
    canEditData,
    editableBuildings,
    canEditUnit,
    isViewerOnly,
    buildingScopedUnits,
    summary,
    todaySummary,
    notificationItems,
    unreadNotificationCount,
    acknowledgeNotification,
    acknowledgeAllNotifications,
    preBillingDueItems,
    bulkProcessing,
    bulkPaidPreview,
    handleCancelBulkMarkPaid,
    handleConfirmBulkMarkPaid,
    handleBulkGenerateSchedule,
    handleBulkMarkPaid,
    paymentModalItem,
    setPaymentModalItem,
    paidDateInput,
    setPaidDateInput,
    paidAmountInput,
    setPaidAmountInput,
    savingPayment,
    handleOpenPaymentModal,
    handleConfirmPayment,
    handleCancelPayment,
    selectedInvoiceItem,
    setSelectedInvoiceItem,
    editableTaxEmail,
    setEditableTaxEmail,
    issuedDateInput,
    setIssuedDateInput,
    copiedField,
    submitting,
    openTaxModal,
    copyText,
    copyAllTaxPayload,
    handleConfirmTaxIssued,
    handleRevertTaxIssued,
    handleSyncScheduledRent,
  };
}