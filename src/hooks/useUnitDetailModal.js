import { useState, useMemo, useCallback, useRef } from 'react';
import { db } from '../lib/dataClient';
import { getLeaseFeeItemsForMonth, getMonthFeeOnSave, sumFeeItems, validateFeeItems } from '../utils/feeItems';
import { saveLeaseFeeItems, savePaymentFeeItems } from '../utils/feeItemsDb';
import { showNotice, showConfirm } from '../utils/appDialog';
import { getSaveFailure } from '../utils/editPermission';
import {
  INSPECTION_BUCKET,
  attachSignedPhotoUrls,
  removeInspectionFiles,
} from '../utils/inspectionPhotos';
import {
  validatePhotoSelection,
  prepareInspectionPhoto,
  getPhotoExtension,
  canUploadPdfForStage,
  isPdfFile,
  isPdfStoragePath,
} from '../utils/photoUpload';
import {
  getBilledAmounts,
  getBillingUpdateOnSave,
  getEffectiveRent,
  formatPhoneInput,
  formatBusinessRegNoInput,
  getLeaseRenewalInfo,
  getLeaseTermPresetKey,
  getLeaseTermInfo,
  INITIAL_BROKER_FORM,
} from '../utils/leaseHelpers';

const INITIAL_EDIT_FORM = {
  company_name: '',
  tenant_name: '',
  tenant_phone: '',
  business_reg_no: '',
  tax_email: '',
  contact_note: '',
  payment_day: '',
  deposit: 0,
  monthly_rent: 0,
  maintenance_fee: 0,
  direct_maintenance_fee: false,
  vat_mode: 'separate',
  invoice_timing: 'after_payment',
  invoice_issue_day: '10',
  contract_date: '',
  move_in_date: '',
  end_date: '',
  // 계약 기간(갱신 단위): '12' | '24' | 'custom'
  contract_term: '12',
  // start_date 가 이미 있는 계약인지
  has_term_anchor: false,
  // 저장된 계약 기준 기간(개월)과 판정 근거('anchor' | 'inferred' | 'default')
  base_term_months: 12,
  base_renewal_months: 12,
  base_term_source: 'default',
  // 이번 수정에서 기간·만기일을 바꿨는지. true 일 때만 start_date 를 저장
  term_dirty: false,
  special_terms: '',
  unit_memo: '',
  next_rent_agreed: false,
  next_rent_amount: '',
  next_rent_effective_date: '',
};

const INITIAL_EDIT_INSP_FORM = {
  stage: 'move_in',
  title: '',
  memo: '',
  newFile: null,
};

export default function useUnitDetailModal({
  session,
  currentUserId,
  canEditUnit,
  todayStr,
  currentYearMonth,
  fetchDashboardData,
  ensurePaymentRecord,
  showToast,
}) {
  const [detailUnit, setDetailUnit] = useState(null);
  const canEditData = canEditUnit(detailUnit);
  const [detailTab, setDetailTab] = useState('info');
  const [savingDetail, setSavingDetail] = useState(false);
  const [endingLease, setEndingLease] = useState(false);
  const endingLeaseRef = useRef(false);
  const [editForm, setEditForm] = useState(INITIAL_EDIT_FORM);
  // 수정 폼을 연 시점(또는 마지막 저장 시점)의 값. 이 값과 같으면 [저장] 버튼을 비활성
  const [editFormBaseline, setEditFormBaseline] = useState(null);
  // 계약 정보 탭: 처음에는 요약(조회) 화면, [수정]을 눌러야 입력 폼 (건물·호실 관리의 '편집'은 바로 수정)
  const [infoEditing, setInfoEditing] = useState(false);

  const [inspections, setInspections] = useState([]);
  const [photoStage, setPhotoStage] = useState('move_in');
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoMemo, setPhotoMemo] = useState('');
  const [photoFiles, setPhotoFiles] = useState([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editingInspection, setEditingInspection] = useState(null);
  const [editInspForm, setEditInspForm] = useState(INITIAL_EDIT_INSP_FORM);
  const [savingInspectionEdit, setSavingInspectionEdit] = useState(false);

  const [listings, setListings] = useState([]);
  const [brokerForm, setBrokerForm] = useState(INITIAL_BROKER_FORM);

  const resetDetailModalState = useCallback(() => {
    setDetailUnit(null);
    setDetailTab('info');
    setInfoEditing(false);
    setEditingInspection(null);
    setEditInspForm(INITIAL_EDIT_INSP_FORM);
    setPhotoTitle('');
    setPhotoMemo('');
    setPhotoFiles([]);
    setInspections([]);
    setListings([]);
    setBrokerForm(INITIAL_BROKER_FORM);
  }, []);

  const fetchInspections = useCallback(async (unitId) => {
    const { data } = await db
      .from('unit_inspections')
      .select('*')
      .eq('unit_id', unitId)
      .order('created_at', { ascending: false });
    // 화면에는 1시간짜리 서명 URL로 표시 (DB 원본 경로는 photo_path에 보관)
    setInspections(await attachSignedPhotoUrls(data || []));
  }, []);

  const fetchBrokerListings = useCallback(async (unitId) => {
    const { data } = await db
      .from('broker_listings')
      .select('*')
      .eq('unit_id', unitId)
      .order('updated_at', { ascending: false });
    setListings(data || []);
  }, []);

  const openDetailModal = useCallback(
    async (item, initialTab = 'info', { edit = false } = {}) => {
      setDetailUnit(item);
      setDetailTab(initialTab);
      setInfoEditing(edit);
      setEditingInspection(null);
      setEditInspForm(INITIAL_EDIT_INSP_FORM);
      // '달마다 변동' 항목은 지금 보고 있는 달의 금액으로 채움 (지난달 금액이 저장으로 섞이지 않게)
      const feeItems = getLeaseFeeItemsForMonth(item.activeLease, item.currentPayment).map(
        ({ name, amount, is_variable }) => ({ name, amount: Number(amount || 0), is_variable: Boolean(is_variable) })
      );
      const currentMaint = feeItems.length
        ? sumFeeItems(feeItems)
        : Number(item.activeLease?.maintenance_fee || 0);
      const nextForm = {
        company_name: item.tenant?.company_name || '',
        tenant_name: item.tenant?.tenant_name || '',
        tenant_phone: formatPhoneInput(item.resolvedPhone || item.activeLease?.tenant_phone || ''),
        business_reg_no: formatBusinessRegNoInput(item.tenant?.business_reg_no || ''),
        tax_email: item.tenant?.tax_email || '',
        contact_note: item.tenant?.contact_note || '',
        payment_day: item.activeLease?.payment_day ? String(item.activeLease.payment_day) : '',
        deposit: item.activeLease?.deposit || 0,
        monthly_rent: item.activeLease?.monthly_rent || 0,
        maintenance_fee: currentMaint,
        direct_maintenance_fee: currentMaint === 0 && feeItems.length === 0,
        // 관리비 항목별 내역 (있으면 총액은 항목 합계로 자동 계산)
        fee_items: feeItems,
        notice_fee_items: Boolean(item.activeLease?.notice_fee_items),
        vat_mode: item.activeLease?.vat_mode || 'separate',
        invoice_timing: item.activeLease?.invoice_timing || 'after_payment',
        invoice_issue_day: item.activeLease?.invoice_issue_day
          ? String(item.activeLease.invoice_issue_day)
          : '10',
        contract_date: item.activeLease?.contract_date || '',
        move_in_date: item.activeLease?.move_in_date || '',
        end_date: item.activeLease?.end_date || '',
        contract_term: getLeaseTermPresetKey(item.activeLease),
        has_term_anchor: Boolean(item.activeLease?.start_date),
        base_term_months: getLeaseTermInfo(item.activeLease).months,
        base_renewal_months: getLeaseTermInfo(item.activeLease).renewalMonths,
        base_term_source: getLeaseTermInfo(item.activeLease).source,
        term_dirty: false,
        special_terms: item.activeLease?.special_terms || '',
        unit_memo: item.memo || '',
        next_rent_agreed: Boolean(item.activeLease?.next_rent_agreed),
        next_rent_amount:
          item.activeLease?.next_rent_amount != null ? item.activeLease.next_rent_amount : '',
        next_rent_effective_date: item.activeLease?.next_rent_effective_date || '',
      };
      setEditForm(nextForm);
      setEditFormBaseline(nextForm);
      setPhotoTitle('');
      setPhotoMemo('');
      setPhotoFiles([]);
      await Promise.all([fetchInspections(item.id), fetchBrokerListings(item.id)]);
    },
    [fetchInspections, fetchBrokerListings]
  );

  const handleSaveUnitDetail = useCallback(
    async (e) => {
      e.preventDefault();
      if (!detailUnit || !canEditData) return false;

      // 임대료 인상 합의 ON이면 금액(0 초과)·기준일 필수
      if (detailUnit.activeLease?.id && editForm.next_rent_agreed) {
        if (!(Number(editForm.next_rent_amount) > 0)) {
          showNotice('인상 합의 시 인상 후 월 임대료를 0원보다 크게 입력해 주세요.');
          return false;
        }
        if (!editForm.next_rent_effective_date) {
          showNotice('인상 합의 시 적용 기준일을 입력해 주세요.');
          return false;
        }
      }

      const feeItems = detailUnit.activeLease?.id && !editForm.direct_maintenance_fee ? editForm.fee_items || [] : [];
      const feeItemsError = validateFeeItems(feeItems);
      if (feeItemsError) {
        showNotice(feeItemsError);
        return false;
      }
      const feeItemsChanged =
        JSON.stringify(feeItems) !== JSON.stringify(editFormBaseline?.fee_items || []);

      setSavingDetail(true);
      let variableNotBilled = false;

      try {
        const unitResult = await db
          .from('units')
          .update({ memo: editForm.unit_memo.trim() || null }, { count: 'exact' })
          .eq('id', detailUnit.id);
        const unitFailure = getSaveFailure(unitResult, '호실 메모를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        if (unitFailure) {
          showNotice(unitFailure);
          return false;
        }

        if (detailUnit.tenant?.id) {
          const tenantResult = await db
            .from('tenants')
            .update({
              company_name: editForm.company_name.trim(),
              tenant_name: editForm.tenant_name.trim(),
              business_reg_no: editForm.business_reg_no.trim() || null,
              tax_email: editForm.tax_email.trim() || null,
              contact_note: editForm.contact_note.trim() || null,
            }, { count: 'exact' })
            .eq('id', detailUnit.tenant.id);
          const tenantFailure = getSaveFailure(tenantResult, '임차인 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          if (tenantFailure) {
            showNotice(tenantFailure);
            return false;
          }
        }

        if (detailUnit.activeLease?.id) {
          const newRent = Number(editForm.monthly_rent || 0);
          // 항목이 있으면 합계를 항목 합계로 맞춰 씀 (DB 강제 없음)
          const newMaint = editForm.direct_maintenance_fee
            ? 0
            : feeItems.length
            ? sumFeeItems(feeItems)
            : Number(editForm.maintenance_fee || 0);
          // 저장 전 관리비 합계 (수정 폼을 연 시점 기준)
          const prevMaint = Number(editFormBaseline?.maintenance_fee || 0);
          const newVatMode = editForm.vat_mode || 'separate';
          const newInvoiceTiming =
            editForm.invoice_timing === 'pre_billing' ? 'pre_billing' : 'after_payment';
          const newInvoiceIssueDay =
            newInvoiceTiming === 'pre_billing' && editForm.invoice_issue_day
              ? Math.min(Math.max(Number(editForm.invoice_issue_day), 1), 31)
              : null;

          const leaseResult = await db
            .from('leases')
            .update({
              payment_day: editForm.payment_day ? Number(editForm.payment_day) : null,
              deposit: Number(editForm.deposit || 0),
              tenant_phone: editForm.tenant_phone.trim() || null,
              monthly_rent: newRent,
              // 폼의 관리비는 보고 있는 달 기준이라, 고친 경우에만 계약에 저장
              ...(newMaint !== prevMaint || feeItemsChanged ? { maintenance_fee: newMaint } : {}),
              notice_fee_items: feeItems.length > 0 && Boolean(editForm.notice_fee_items),
              vat_mode: newVatMode,
              invoice_timing: newInvoiceTiming,
              invoice_issue_day: newInvoiceIssueDay,
              contract_date: editForm.contract_date || detailUnit.activeLease.contract_date,
              end_date: editForm.end_date || null,
              move_in_date: editForm.move_in_date || null,
              // 계약 기간을 바꾼 경우에만 기간 시작일 저장 (기존 계약은 손대지 않으면 1년 기본 유지)
              ...(editForm.term_dirty
                ? { start_date: editForm.contract_date || detailUnit.activeLease.contract_date }
                : {}),
              special_terms: editForm.special_terms.trim() || null,
              next_rent_agreed: Boolean(editForm.next_rent_agreed),
              next_rent_amount: editForm.next_rent_agreed
                ? Number(editForm.next_rent_amount)
                : null,
              next_rent_effective_date: editForm.next_rent_agreed
                ? editForm.next_rent_effective_date
                : null,
            }, { count: 'exact' })
            .eq('id', detailUnit.activeLease.id);
          const leaseFailure = getSaveFailure(leaseResult, '계약 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          if (leaseFailure) {
            showNotice(leaseFailure);
            return false;
          }
          if (feeItemsChanged) {
            const { error: feeErr } = await saveLeaseFeeItems(
              detailUnit.activeLease.id,
              detailUnit.user_id || detailUnit.buildings?.user_id,
              feeItems
            );
            if (feeErr) {
              showNotice('관리비 항목을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
              return false;
            }
          }

          // 청구 전인 달에 '달마다 변동' 금액을 넣었으면 그 달 청구를 만들어 반영 (안 만들면 입력한 금액이 사라짐)
          let monthPayment = detailUnit.currentPayment;
          if (!monthPayment && feeItemsChanged && feeItems.some((f) => f.is_variable && Number(f.amount) > 0)) {
            monthPayment = await ensurePaymentRecord(detailUnit);
            variableNotBilled = !monthPayment;
          }

          if (monthPayment && !monthPayment.is_paid) {
            // 인상 적용 월이면 인상 금액 기준. 청구에 들어가는 값을 고친 경우에만 다시 계산 (메모만 저장하면 청구 유지)
            const billingYearMonth = monthPayment.year_month || currentYearMonth;
            // 이번 저장에서 인상 합의를 해제한 경우: 이번 달 이후 미납 청구만 기본 임대료로 되돌림
            const isReleasingScheduledRent =
              Boolean(detailUnit.activeLease.next_rent_agreed) &&
              !editForm.next_rent_agreed &&
              billingYearMonth >= String(todayStr || '').slice(0, 7);
            const billedRent = getEffectiveRent(
              {
                ...detailUnit.activeLease,
                monthly_rent: newRent,
                ...(isReleasingScheduledRent ? { next_rent_agreed: false } : {}),
              },
              billingYearMonth
            );
            // 고친 값만 반영: 안 고친 임대료·관리비 항목·부가세 방식은 지금 계약이 아니라 그 달 청구 기준
            const monthFee = getMonthFeeOnSave(
              monthPayment,
              { items: editFormBaseline?.fee_items || [], total: prevMaint },
              { items: feeItems, total: newMaint }
            );
            const before = {
              rent: getEffectiveRent(detailUnit.activeLease, billingYearMonth),
              maintenanceFee: Number(monthPayment.maintenance_fee || 0),
              vatMode: detailUnit.activeLease.vat_mode || 'separate',
            };
            const billingUpdate = getBillingUpdateOnSave(
              before,
              { rent: billedRent, maintenanceFee: monthFee.maintenanceFee, vatMode: newVatMode },
              getBilledAmounts(detailUnit.activeLease, monthPayment, billingYearMonth) || before
            );
            if (billingUpdate) {
              const payResult = await db
                .from('rent_invoices_payments')
                .update(billingUpdate, { count: 'exact' })
                .eq('id', monthPayment.id);
              const payFailure = getSaveFailure(payResult, '청구 금액을 반영하지 못했습니다. 잠시 후 다시 시도해 주세요.');
              if (payFailure) {
                showNotice(payFailure);
                return false;
              }
            }
            // 이 달(미납) 고지 내역도 청구된 관리비와 합계가 맞게 함 (알 수 없으면 건드리지 않음)
            if (monthFee.items) {
              const { error: payFeeErr } = await savePaymentFeeItems(
                monthPayment.id,
                monthPayment.user_id || detailUnit.user_id || detailUnit.buildings?.user_id,
                monthFee.items
              );
              if (payFeeErr) {
                showNotice('이번 달 관리비 내역을 반영하지 못했습니다. 잠시 후 다시 시도해 주세요.');
                return false;
              }
            }
          }
        }

        const refreshedUnits = await fetchDashboardData();
        const updatedUnit = refreshedUnits.find((u) => u.id === detailUnit.id);
        if (updatedUnit) {
          setDetailUnit(updatedUnit);
        }
        setEditFormBaseline(editForm);
        setInfoEditing(false);
        if (variableNotBilled) {
          showToast(
            `${detailUnit.unit_no} 정보는 저장했지만, 이 달 청구 기록이 없어 '달마다 변동' 금액은 청구에 반영되지 않았습니다.`,
            { tone: 'warning' }
          );
        } else {
          showToast(`${detailUnit.unit_no} 정보가 저장되었습니다.`);
        }
        return true;
      } finally {
        setSavingDetail(false);
      }
    },
    [detailUnit, canEditData, editForm, editFormBaseline, currentYearMonth, todayStr, fetchDashboardData, ensurePaymentRecord, showToast]
  );

  const handleEndLeaseToVacant = useCallback(async () => {
    if (!detailUnit?.activeLease?.id || !canEditData) return;
    if (endingLeaseRef.current) return;

    const targetUnitNo = detailUnit.unit_no;
    const leaseId = detailUnit.activeLease.id;
    const unitId = detailUnit.id;
    let ended = false;
    // 확인 후 처리가 끝날 때까지 대화상자 유지(중복 실행 방지). 취소 시 아무 것도 바꾸지 않음
    await showConfirm({
      title: '계약 종료 · 공실 전환',
      message: `${targetUnitNo} (${detailUnit.tenant?.company_name || '임차인'}) 계약을 종료하고 공실로 전환할까요?\n\n과거 계약·수납·점검·부동산 기록은 그대로 보존되며, 추후 새 계약을 바로 등록할 수 있습니다.`,
      confirmLabel: '계약 종료',
      tone: 'danger',
      action: async () => {
        endingLeaseRef.current = true;
        setEndingLease(true);
        try {
          const leaseResult = await db
            .from('leases')
            .update({ status: 'ended', end_date: editForm.end_date || todayStr }, { count: 'exact' })
            .eq('id', leaseId);
          const leaseFailure = getSaveFailure(leaseResult, '계약을 종료하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          if (leaseFailure) {
            showNotice(leaseFailure);
            return false;
          }
          const unitResult = await db.from('units').update({ status: 'vacant' }, { count: 'exact' }).eq('id', unitId);
          if (getSaveFailure(unitResult, 'error')) {
            showNotice('계약은 종료했지만 호실을 공실로 바꾸지 못했습니다. [임차인 퇴실 · 공실 전환]을 한 번 더 눌러 주세요.');
            return false;
          }
          ended = true;
        } finally {
          endingLeaseRef.current = false;
          setEndingLease(false);
        }
        return true;
      },
    });
    if (!ended) return;
    setDetailUnit(null);
    await fetchDashboardData();
    showToast(`${targetUnitNo} 계약이 종료되고 공실로 전환되었습니다.`);
  }, [detailUnit, canEditData, editForm.end_date, todayStr, fetchDashboardData, showToast]);

  const handleUploadInspection = useCallback(
    async (e) => {
      e.preventDefault();
      if (!detailUnit || photoFiles.length === 0 || !session?.user?.id || !canEditData) return false;
      // 업로드 상한(한 번에 10장 · 호실당 30장 · 원본 15MB) 재확인
      const allowPdf = canUploadPdfForStage(photoStage);
      const { error: limitError } = validatePhotoSelection(photoFiles, inspections.length, { allowPdf });
      if (limitError) {
        showNotice(limitError);
        return false;
      }
      setUploadingPhoto(true);

      try {
        const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;
        const baseTitle =
          photoTitle.trim() || (photoStage === 'contract' ? '임대차 계약서·특약' : '현장 점검 사진');
        const rowsToInsert = [];
        let hadUploadError = false;

        for (let i = 0; i < photoFiles.length; i += 1) {
          let file;
          try {
            // 업로드 전 자동 압축 (긴 변 1600px, JPEG)
            // 계약서·특약 PDF는 압축 없이 형식·서명만 확인
            file = await prepareInspectionPhoto(photoFiles[i], { allowPdf });
          } catch (prepareError) {
            hadUploadError = true;
            showNotice(prepareError.message);
            continue;
          }
          const ext = getPhotoExtension(file);
          const filePath = `${ownerUserId}/${detailUnit.id}/${photoStage}_${Date.now()}_${i}.${ext}`;
          const { error: uploadError } = await db.storage
            .from(INSPECTION_BUCKET)
            .upload(filePath, file, { contentType: file.type || undefined });

          if (uploadError) {
            hadUploadError = true;
            showNotice(`사진(${photoFiles[i].name})을 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.`);
            continue;
          }

          rowsToInsert.push({
            user_id: ownerUserId,
            unit_id: detailUnit.id,
            lease_id: detailUnit.activeLease?.id || null,
            stage: photoStage,
            // 제목을 비워 둔 PDF는 원래 파일 이름을 제목으로 사용 (DB 컬럼 추가 없음)
            title:
              isPdfFile(file) && !photoTitle.trim()
                ? (photoFiles[i].name || '계약서.pdf').replace(/\.pdf$/i, '') || baseTitle
                : photoFiles.length > 1
                  ? `${baseTitle} (${i + 1})`
                  : baseTitle,
            memo: photoMemo.trim() || null,
            // 공개 URL이 아닌 Storage 경로만 저장 (조회 시 서명 URL 발급)
            photo_url: filePath,
          });
        }

        if (rowsToInsert.length === 0) {
          return false;
        }

        const { error: insertError } = await db.from('unit_inspections').insert(rowsToInsert);
        if (insertError) {
          // DB 저장 실패 시 방금 올린 파일은 정리 (사진 교체 실패 때와 같은 처리)
          await removeInspectionFiles(rowsToInsert.map((row) => row.photo_url));
          showNotice('사진 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          return false;
        }

        setPhotoTitle('');
        setPhotoMemo('');
        setPhotoFiles([]);
        await fetchInspections(detailUnit.id);
        if (!hadUploadError) {
          const hasPdf = rowsToInsert.some((row) => isPdfStoragePath(row.photo_url));
          showToast(
            hasPdf
              ? `파일 ${rowsToInsert.length}개가 저장되었습니다.`
              : `사진 ${rowsToInsert.length}장이 저장되었습니다.`
          );
        }
        return !hadUploadError;
      } finally {
        setUploadingPhoto(false);
      }
    },
    [
      detailUnit,
      photoFiles,
      inspections.length,
      session?.user?.id,
      canEditData,
      photoTitle,
      photoStage,
      photoMemo,
      fetchInspections,
      showToast,
    ]
  );

  const startEditInspection = useCallback((insp) => {
    setEditingInspection(insp);
    setEditInspForm({
      stage: insp.stage || 'move_in',
      title: insp.title || '',
      memo: insp.memo || '',
      newFile: null,
    });
  }, []);

  const handleUpdateInspection = useCallback(
    async (e) => {
      e.preventDefault();
      if (!detailUnit || !editingInspection || !session?.user?.id || !canEditData) return false;
      setSavingInspectionEdit(true);

      try {
        // photo_url은 화면용 서명 URL이므로, DB에는 원본 경로(photo_path)를 다시 저장
        let nextPhotoUrl = editingInspection.photo_path ?? editingInspection.photo_url;
        const previousPhotoPath = editingInspection.photo_path || null;
        const allowPdf = canUploadPdfForStage(editInspForm.stage);
        // PDF 기록은 계약서·특약 분류에만 둘 수 있음 (새 이미지로 교체하는 경우는 예외)
        if (!editInspForm.newFile && !allowPdf && isPdfStoragePath(nextPhotoUrl)) {
          showNotice('PDF는 계약서·특약 분류에만 둘 수 있습니다. 분류를 바꾸려면 이미지로 교체해 주세요.');
          return false;
        }
        if (editInspForm.newFile) {
          const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;
          let replacementFile;
          try {
            // 교체 사진도 같은 상한·자동 압축 적용
            replacementFile = await prepareInspectionPhoto(editInspForm.newFile, { allowPdf });
          } catch (prepareError) {
            showNotice(prepareError.message);
            return false;
          }
          const ext = getPhotoExtension(replacementFile);
          const filePath = `${ownerUserId}/${detailUnit.id}/${editInspForm.stage}_${Date.now()}_edit.${ext}`;
          const { error: uploadError } = await db.storage
            .from(INSPECTION_BUCKET)
            .upload(filePath, replacementFile, { contentType: replacementFile.type || undefined });

          if (uploadError) {
            showNotice('새 사진을 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.');
            return false;
          }
          nextPhotoUrl = filePath;
        }

        const updateResult = await db
          .from('unit_inspections')
          .update({
            stage: editInspForm.stage,
            title: editInspForm.title.trim() || '현장 점검 사진',
            memo: editInspForm.memo.trim() || null,
            photo_url: nextPhotoUrl,
          }, { count: 'exact' })
          .eq('id', editingInspection.id);

        const updateFailure = getSaveFailure(updateResult, '사진 정보를 수정하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        if (updateFailure) {
          // DB 반영 실패 시 방금 올린 새 파일은 정리
          if (editInspForm.newFile) await removeInspectionFiles([nextPhotoUrl]);
          showNotice(updateFailure);
          return false;
        }
        // 사진을 교체했다면 이전 파일 삭제 (외부에 남지 않도록)
        if (editInspForm.newFile && previousPhotoPath && previousPhotoPath !== nextPhotoUrl) {
          await removeInspectionFiles([previousPhotoPath]);
        }
        setEditingInspection(null);
        await fetchInspections(detailUnit.id);
        showToast('사진 정보가 수정되었습니다.');
        return true;
      } finally {
        setSavingInspectionEdit(false);
      }
    },
    [detailUnit, editingInspection, session?.user?.id, canEditData, editInspForm, fetchInspections, showToast]
  );

  const handleDeleteInspection = useCallback(
    async (inspId) => {
      if (!detailUnit || !canEditData) return false;
      const targetPhotoPath = inspections.find((insp) => insp.id === inspId)?.photo_path || null;
      const result = await db.from('unit_inspections').delete({ count: 'exact' }).eq('id', inspId);
      const failure = getSaveFailure(result, '사진을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      if (failure) {
        showNotice(failure);
        return false;
      }
      // DB 기록 삭제 후 Storage 원본 파일도 삭제
      await removeInspectionFiles([targetPhotoPath]);
      if (editingInspection?.id === inspId) setEditingInspection(null);
      await fetchInspections(detailUnit.id);
      showToast('사진이 삭제되었습니다.');
      return true;
    },
    [detailUnit, canEditData, editingInspection, inspections, fetchInspections, showToast]
  );

  const handleAddBrokerListing = useCallback(
    async (e) => {
      e.preventDefault();
      if (!detailUnit || !brokerForm.broker_name.trim() || !session?.user?.id || !canEditData) {
        return false;
      }
      const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;

      const { error } = await db.from('broker_listings').insert({
        user_id: ownerUserId,
        unit_id: detailUnit.id,
        listing_type: brokerForm.listing_type,
        broker_name: brokerForm.broker_name.trim(),
        broker_contact: brokerForm.broker_contact.trim() || null,
        asking_deposit:
          brokerForm.listing_type === 'lease' && brokerForm.asking_deposit !== ''
            ? Number(brokerForm.asking_deposit)
            : null,
        asking_rent:
          brokerForm.listing_type === 'lease' && brokerForm.asking_rent !== ''
            ? Number(brokerForm.asking_rent)
            : null,
        asking_price:
          brokerForm.listing_type === 'sale' && brokerForm.asking_price !== ''
            ? Number(brokerForm.asking_price)
            : null,
        status: 'active',
        memo: brokerForm.memo.trim() || null,
      });

      if (error) {
        showNotice('부동산 기록을 추가하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return false;
      }

      setBrokerForm(INITIAL_BROKER_FORM);
      await fetchBrokerListings(detailUnit.id);
      showToast('부동산 기록이 추가되었습니다.');
      return true;
    },
    [detailUnit, brokerForm, session?.user?.id, canEditData, fetchBrokerListings, showToast]
  );

  const handleUpdateBrokerListing = useCallback(
    async (listingId, payload) => {
      if (!detailUnit || !canEditData || !payload.broker_name?.trim()) return false;

      const result = await db
        .from('broker_listings')
        .update({
          listing_type: payload.listing_type,
          broker_name: payload.broker_name.trim(),
          broker_contact: payload.broker_contact?.trim() || null,
          asking_deposit:
            payload.listing_type === 'lease' && payload.asking_deposit !== ''
              ? Number(payload.asking_deposit)
              : null,
          asking_rent:
            payload.listing_type === 'lease' && payload.asking_rent !== ''
              ? Number(payload.asking_rent)
              : null,
          asking_price:
            payload.listing_type === 'sale' && payload.asking_price !== ''
              ? Number(payload.asking_price)
              : null,
          memo: payload.memo?.trim() || null,
          updated_at: new Date().toISOString(),
        }, { count: 'exact' })
        .eq('id', listingId);

      const failure = getSaveFailure(result, '부동산 기록을 수정하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      if (failure) {
        showNotice(failure);
        return false;
      }

      await fetchBrokerListings(detailUnit.id);
      showToast('부동산 기록이 수정되었습니다.');
      return true;
    },
    [detailUnit, canEditData, fetchBrokerListings, showToast]
  );

  const handleDeleteBrokerListing = useCallback(
    async (listingId) => {
      if (!detailUnit || !canEditData) return false;

      const result = await db
        .from('broker_listings')
        .delete({ count: 'exact' })
        .eq('id', listingId);

      const failure = getSaveFailure(result, '부동산 기록을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      if (failure) {
        showNotice(failure);
        return false;
      }

      await fetchBrokerListings(detailUnit.id);
      showToast('부동산 기록이 삭제되었습니다.');
      return true;
    },
    [detailUnit, canEditData, fetchBrokerListings, showToast]
  );

  const handleToggleListingStatus = useCallback(
    async (listing) => {
      if (!canEditData) return;
      const nextStatus = listing.status === 'active' ? 'closed' : 'active';
      const result = await db
        .from('broker_listings')
        .update({ status: nextStatus, updated_at: new Date().toISOString() }, { count: 'exact' })
        .eq('id', listing.id);

      const failure = getSaveFailure(result, '매물 상태를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      if (failure) {
        showNotice(failure);
        return;
      }
      if (detailUnit) await fetchBrokerListings(detailUnit.id);
      showToast(
        `부동산 기록 상태가 "${nextStatus === 'active' ? '진행중' : '종료됨'}"으로 변경되었습니다.`
      );
    },
    [canEditData, detailUnit, fetchBrokerListings, showToast]
  );

  const detailRenewalInfo = useMemo(
    () => getLeaseRenewalInfo(detailUnit?.activeLease, todayStr),
    [detailUnit?.activeLease, todayStr]
  );


  // 사용자가 고친 값이 있는지 (숫자·문자 차이는 문자열로 맞춰 비교, 내부 표시용 term_dirty 는 제외)
  const isEditFormDirty = useMemo(() => {
    if (!editFormBaseline) return false;
    const norm = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
    const keys = new Set([...Object.keys(editForm || {}), ...Object.keys(editFormBaseline)]);
    keys.delete('term_dirty');
    for (const key of keys) {
      if (norm(editForm?.[key]) !== norm(editFormBaseline[key])) return true;
    }
    return false;
  }, [editForm, editFormBaseline]);
  // 수정 취소: 입력값을 저장된 값으로 되돌리고 요약 화면으로
  const cancelInfoEdit = useCallback(() => {
    if (editFormBaseline) setEditForm(editFormBaseline);
    setInfoEditing(false);
  }, [editFormBaseline]);

  return {
    isEditFormDirty,
    infoEditing,
    setInfoEditing,
    cancelInfoEdit,
    detailUnit,
    setDetailUnit,
    detailTab,
    setDetailTab,
    detailRenewalInfo,
    editForm,
    setEditForm,
    savingDetail,
    endingLease,
    inspections,
    photoStage,
    setPhotoStage,
    photoTitle,
    setPhotoTitle,
    photoMemo,
    setPhotoMemo,
    photoFiles,
    setPhotoFiles,
    uploadingPhoto,
    editingInspection,
    setEditingInspection,
    editInspForm,
    setEditInspForm,
    savingInspectionEdit,
    listings,
    brokerForm,
    setBrokerForm,
    resetDetailModalState,
    openDetailModal,
    handleSaveUnitDetail,
    handleEndLeaseToVacant,
    handleUploadInspection,
    startEditInspection,
    handleUpdateInspection,
    handleDeleteInspection,
    handleAddBrokerListing,
    handleUpdateBrokerListing,
    handleDeleteBrokerListing,
    handleToggleListingStatus,
  };
}