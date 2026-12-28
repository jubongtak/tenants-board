import React, { useState, useEffect, useMemo, useRef } from 'react';
import ModalNightHeader from './ModalNightHeader';
import PdfViewerModal from './PdfViewerModal';
import PdfThumbnail from '../PdfThumbnail';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import useBackLayer from '../../hooks/useBackLayer';
import { NO_PAYMENT_DAY_NOTICE } from '../../utils/unitFormCheck';
import {
  X,
  Camera,
  Store,
  Save,
  DoorOpen,
  Pencil,
  Trash2,
  Plus,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  RotateCcw,
  Info,
  Download,
  RefreshCw,
  Lock,
} from 'lucide-react';
import FeeItemsEditor from '../FeeItemsEditor';
import UnitInfoSummary from './UnitInfoSummary';
import { isMonthFeeBreakdownUnknown, sumFeeItems } from '../../utils/feeItems';
import { APP_NAME, DAY_OPTIONS } from '../../lib/supabase';
import {
  getInspectionStageLabel,
  formatKoreanAmountPreview,
  formatPhoneInput,
  formatBusinessRegNoInput,
  getTermEndDateStr,
  getTermMonthsBetween,
  formatLeaseTermLabel,
  IMPLIED_RENEWAL_MONTHS,
  RENEWAL_REFERENCE_NOTE,
  LEASE_TERM_OPTIONS,
  isPresetTermMonths,
  getEndDateLabel,
} from '../../utils/leaseHelpers';
import {
  validatePhotoSelection,
  PHOTO_LIMIT_GUIDE,
  PHOTO_MAX_PER_UNIT,
  PDF_LIMIT_GUIDE,
  canUploadPdfForStage,
  getInspectionAcceptAttr,
  formatFileSize,
  isPdfFile,
} from '../../utils/photoUpload';

import {
  formatAmountInput,
  toAmountDigits,
  parseAmountInput,
  AMOUNT_INPUT_PROPS,
} from '../../utils/amountInput';
import { formatDateLong, formatDateShort } from '../../utils/dateFormat';
import { showNotice, showConfirm } from '../../utils/appDialog';
import { TERM_HINTS } from '../../data/termHints';

const PHOTO_STAGE_TABS = [
  { value: 'all', label: '전체' },
  { value: 'contract', label: '계약서·특약' },
  { value: 'move_in', label: '입실 시' },
  { value: 'move_out', label: '퇴실 점검' },
  { value: 'repair', label: '수리·복구' },
];

const UPLOAD_STAGE_OPTIONS = [
  { value: 'contract', label: '계약서·특약' },
  { value: 'move_in', label: '입실 시' },
  { value: 'move_out', label: '퇴실 점검' },
  { value: 'repair', label: '수리·복구' },
];

const ZOOM_LEVELS = [1, 1.5, 2, 3];

const DEPOSIT_STEPS = [
  { label: '+1천만', delta: 10000000 },
  { label: '+100만', delta: 1000000 },
  { label: '+10만', delta: 100000 },
  { label: '-1천만', delta: -10000000 },
  { label: '-100만', delta: -1000000 },
  { label: '-10만', delta: -100000 },
];

const RENT_STEPS = [
  { label: '+100만', delta: 1000000 },
  { label: '+10만', delta: 100000 },
  { label: '+1만', delta: 10000 },
  { label: '-100만', delta: -1000000 },
  { label: '-10만', delta: -100000 },
  { label: '-1만', delta: -10000 },
];

const MAINT_STEPS = [
  { label: '+10만', delta: 100000 },
  { label: '+5만', delta: 50000 },
  { label: '+1만', delta: 10000 },
  { label: '-1만', delta: -10000 },
  { label: '-5만', delta: -50000 },
  { label: '-10만', delta: -100000 },
];

const INFO_FORM_ID = 'unit-detail-info-form';

export default function UnitDetailModal({
  statusKey = null,
  detailUnit,
  currentUserId,
  canEditData,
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
  onClose,
  onSaveDetail,
  isEditFormDirty = true,
  infoEditing = true,
  todayStr = '',
  onStartInfoEdit,
  onCancelInfoEdit,
  onEndLeaseToVacant,
  onUploadInspection,
  onStartEditInspection,
  onUpdateInspection,
  onDeleteInspection,
  onAddBrokerListing,
  onUpdateBrokerListing,
  onDeleteBrokerListing,
  onToggleListingStatus,
}) {
  const [photoFilterStage, setPhotoFilterStage] = useState('all');
  const [previewInspectionId, setPreviewInspectionId] = useState(null);
  // 계약서·특약 PDF 앱 안 보기 (휴대폰·카카오톡 인앱에서도 내용 확인)
  const [pdfViewInspection, setPdfViewInspection] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState(null);

  const [editingListingId, setEditingListingId] = useState(null);
  const [editBrokerForm, setEditBrokerForm] = useState(null);
  const [savingBrokerEdit, setSavingBrokerEdit] = useState(false);
  const [addingBroker, setAddingBroker] = useState(false);

  // 정보 탭 안의 하위 탭: 'amount'(금액·인상) | 'memo'(정보·메모). 입력값은 editForm(상위)에 유지
  const [infoSection, setInfoSection] = useState('amount');
  const [infoFeedback, setInfoFeedback] = useState('');
  const [photoFeedback, setPhotoFeedback] = useState('');
  const [brokerFeedback, setBrokerFeedback] = useState('');
  const [deletingInspId, setDeletingInspId] = useState(null);
  const [deletingListingId, setDeletingListingId] = useState(null);

  useEffect(() => {
    setPhotoFilterStage('all');
    setPreviewInspectionId(null);
    setPdfViewInspection(null);
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
    setDragStart(null);
    setEditingListingId(null);
    setEditBrokerForm(null);
    setInfoSection('amount');
    setInfoFeedback('');
    setPhotoFeedback('');
    setBrokerFeedback('');
  }, [detailUnit?.id]);

  useEffect(() => {
    setInfoFeedback('');
    setPhotoFeedback('');
    setBrokerFeedback('');
    setPdfViewInspection(null);
  }, [detailTab]);

  useEffect(() => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
    setDragStart(null);
  }, [previewInspectionId]);

  useEffect(() => {
    if (!infoFeedback) return undefined;
    const timer = setTimeout(() => setInfoFeedback(''), 2500);
    return () => clearTimeout(timer);
  }, [infoFeedback]);

  useEffect(() => {
    if (!photoFeedback) return undefined;
    const timer = setTimeout(() => setPhotoFeedback(''), 2500);
    return () => clearTimeout(timer);
  }, [photoFeedback]);

  useEffect(() => {
    if (!brokerFeedback) return undefined;
    const timer = setTimeout(() => setBrokerFeedback(''), 2500);
    return () => clearTimeout(timer);
  }, [brokerFeedback]);

  const filteredInspections = useMemo(() => {
    if (photoFilterStage === 'all') return inspections || [];
    return (inspections || []).filter(
      (insp) => (insp.stage || 'move_in') === photoFilterStage
    );
  }, [inspections, photoFilterStage]);

  const previewableInspections = useMemo(
    // PDF는 크게 보기(사진 넘겨 보기)에서 제외
    () => filteredInspections.filter((insp) => Boolean(insp.photo_url) && !insp.is_pdf),
    [filteredInspections]
  );

  const previewIndex = useMemo(() => {
    if (!previewInspectionId) return -1;
    return previewableInspections.findIndex((insp) => insp.id === previewInspectionId);
  }, [previewableInspections, previewInspectionId]);

  const previewInspection = previewIndex >= 0 ? previewableInspections[previewIndex] : null;

  useEffect(() => {
    if (!previewInspection) return undefined;
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setPreviewInspectionId(null);
      } else if (e.key === 'ArrowLeft' && previewableInspections.length > 1) {
        const prevIdx =
          (previewIndex - 1 + previewableInspections.length) % previewableInspections.length;
        setPreviewInspectionId(previewableInspections[prevIdx].id);
      } else if (e.key === 'ArrowRight' && previewableInspections.length > 1) {
        const nextIdx = (previewIndex + 1) % previewableInspections.length;
        setPreviewInspectionId(previewableInspections[nextIdx].id);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewInspection, previewIndex, previewableInspections]);

  // 사진 탭에서 카드 수정 폼이 실제로 보이는 동안만 '수정 중'으로 봄 (다른 탭·분류로 가려지면 제외)
  const visibleEditingId =
    detailTab === 'photos' &&
    canEditData &&
    editingInspection &&
    filteredInspections.some((insp) => insp.id === editingInspection.id)
      ? editingInspection.id
      : null;
  const dialogRef = useRef(null);
  const replaceInputRef = useRef(null);
  const inspEditFormRef = useRef(null);
  const lastEditingIdRef = useRef(null);
  // 등록 폼이 접히고 펴지면서 화면이 밀리므로, 수정 시작 시 수정 폼으로·끝나면 그 카드의 수정 버튼으로 포커스 이동
  useEffect(() => {
    if (visibleEditingId) {
      lastEditingIdRef.current = visibleEditingId;
      inspEditFormRef.current?.focus({ preventScroll: true });
      inspEditFormRef.current?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const lastId = lastEditingIdRef.current;
    lastEditingIdRef.current = null;
    if (!lastId) return;
    const editButton = [...(dialogRef.current?.querySelectorAll('[data-edit-inspection]') || [])].find(
      (node) => node.dataset.editInspection === String(lastId)
    );
    editButton?.focus({ preventScroll: true });
    editButton?.scrollIntoView({ block: 'nearest' });
  }, [visibleEditingId]);

  // Esc 닫기·Tab 순환·포커스 복귀. 저장·계약 종료 처리 중에는 닫지 않음
  // 사진 크게 보기가 열려 있으면 그 화면의 Esc(사진만 닫기)·화살표 처리를 그대로 둠
  // 사진 카드 수정 중 Esc는 수정만 취소하고 상세 창은 유지 (사진 수정 저장 중에는 무시)
  // 창 전체 '입력 중' 여부: 계약 정보 수정분·사진 올리기·부동산 기록 입력
  const hasUnsavedInput = Boolean(
    (canEditData && isEditFormDirty) ||
      photoFiles?.length ||
      photoTitle?.trim() ||
      photoMemo?.trim() ||
      brokerForm?.broker_name?.trim()
  );
  // Esc·뒤로가기·X·[닫기] 공통: 입력 중이면 한 번 물어본 뒤 닫음 (확인 창은 위에 떠서 Esc는 확인 창만 닫음)
  async function requestClose() {
    if (savingDetail || endingLease) return;
    if (hasUnsavedInput) {
      const ok = await showConfirm({
        title: '입력 중인 내용이 있어요',
        message: '창을 닫으면 저장하지 않은 내용이 사라집니다. 닫을까요?',
        confirmLabel: '닫기',
        cancelLabel: '계속 입력',
        tone: 'warning',
      });
      if (!ok) return;
    }
    onClose?.();
  }

  useDialogKeyboard(dialogRef, {
    onEscape: visibleEditingId ? () => setEditingInspection(null) : requestClose,
    busy: Boolean(savingDetail || endingLease || (visibleEditingId && savingInspectionEdit)),
    disabled: Boolean(previewInspection),
    // 휴대폰 뒤로가기에서 확인할 '입력 중' 내용: 사진 카드 수정 중이면 그 수정분
    // (창 전체 입력분은 requestClose가 직접 물어보므로 넘기지 않음 → 두 번 묻지 않게)
    dirty: visibleEditingId
      ? Boolean(editInspForm.newFile) ||
        editInspForm.title !== (editingInspection.title || '') ||
        editInspForm.memo !== (editingInspection.memo || '') ||
        editInspForm.stage !== (editingInspection.stage || 'move_in')
      : false,
  });
  useBackLayer(Boolean(previewInspection), () => setPreviewInspectionId(null));

  if (!detailUnit) return null;

  // 직접 납부 여부는 체크박스로만 정함 (호실 추가 창과 같은 기준)
  // - 금액을 지우거나 0원 버튼으로 잠깐 0이 돼도 입력칸이 사라지지 않게 함
  // - 저장된 관리비가 0원인 계약은 창을 열 때 체크된 상태로 시작(useUnitDetailModal)
  const isDirectMaint = Boolean(editForm.direct_maintenance_fee);
  const hasFeeItems = (editForm.fee_items || []).length > 0;
  const isPreBilling = editForm.invoice_timing === 'pre_billing';
  // 공실(진행 중 계약 없음): 관리비는 임대인 부담. 금액은 계약(leases)에만 저장되므로 입력란 없이 안내만 표시
  const isVacantUnit = !detailUnit.activeLease;

  // 수정 폼 기준 계약 기간(갱신 단위) 미리보기
  // - 기간을 바꾸지 않았다면 저장된 계약 기준 기간(1년/2년 인정 또는 기본 1년)
  const editTermMonths =
    editForm.term_dirty || editForm.has_term_anchor
      ? editForm.contract_date && editForm.end_date
        ? getTermMonthsBetween(editForm.contract_date, editForm.end_date)
        : null
      : editForm.base_term_months;
  const editTermLabel = editTermMonths ? formatLeaseTermLabel(editTermMonths) : '';
  const isEditTermDefault =
    !editForm.term_dirty && !editForm.has_term_anchor && editForm.base_term_source === 'default';
  const isEditTermSpan =
    !editForm.term_dirty && !editForm.has_term_anchor && editForm.base_term_source === 'span';
  // 묵시적 갱신 계산 단위: 계약 기간과 관계없이 1년 (상가·오피스 기준 참고용)
  const editRenewalLabel = formatLeaseTermLabel(IMPLIED_RENEWAL_MONTHS);

  // 상단 안내 박스: 1년/2년은 'N년 단위 계약', 직접 입력 기간은 '계약 기간 …(직접 입력)'
  // 계약일~만기일이 12·24개월 외 기간인 기존 계약(source 'span'): 실제 기간 표시 + 갱신 단위 1년 안내
  const isSpanTerm = detailRenewalInfo?.termSource === 'span';
  // 계약 기간 표시는 contractTerm*, 묵시적 갱신은 항상 1년 단위(termLabel)
  const renewalHeadline = detailRenewalInfo
    ? isSpanTerm
      ? `계약 기간 ${detailRenewalInfo.contractTermLabel} (계약일~만기일)`
      : isPresetTermMonths(detailRenewalInfo.contractTermMonths)
      ? `${detailRenewalInfo.contractTermLabel} 계약`
      : `계약 기간 ${detailRenewalInfo.contractTermLabel} (직접 입력)`
    : '';
  // '상가·오피스 기준 참고용'은 가운뎃점에서 줄이 갈리지 않게 한 덩어리로 표시
  const renewalStatus = detailRenewalInfo ? (
    detailRenewalInfo.isAutoRenewed ? (
      <>
        묵시적 갱신 {detailRenewalInfo.renewalCount}차 적용 중 ({detailRenewalInfo.termLabel} 단위 · <span className="whitespace-nowrap">{RENEWAL_REFERENCE_NOTE}</span>)
      </>
    ) : (
      <>
        최초 계약 기간 중 · 만기 후 {detailRenewalInfo.termLabel} 단위 묵시적 갱신 (<span className="whitespace-nowrap">{RENEWAL_REFERENCE_NOTE}</span>)
      </>
    )
  ) : null;

  function selectEditTerm(opt) {
    if (!canEditData) return;
    setEditForm((prev) => ({
      ...prev,
      contract_term: opt.key,
      term_dirty: true,
      end_date:
        opt.months && prev.contract_date
          ? getTermEndDateStr(prev.contract_date, opt.months) || prev.end_date
          : prev.end_date,
    }));
  }

  function adjustEditAmount(field, delta) {
    if (!canEditData) return;
    setEditForm((prev) => {
      const current = Number(prev[field] || 0);
      const safeCurrent = Number.isNaN(current) ? 0 : current;
      const nextVal = Math.max(0, safeCurrent + delta);
      return {
        ...prev,
        [field]: nextVal,
        ...(field === 'maintenance_fee' && nextVal > 0
          ? { direct_maintenance_fee: false }
          : {}),
      };
    });
  }

  function resetEditAmount(field) {
    if (!canEditData) return;
    setEditForm((prev) => ({
      ...prev,
      [field]: 0,
    }));
  }

  // 항목이 있으면 총액은 항목 합계로 자동 계산 (모두 지우면 마지막 합계를 총액으로 남김)
  function handleFeeItemsChange(nextItems) {
    setEditForm((prev) => ({
      ...prev,
      fee_items: nextItems,
      maintenance_fee: nextItems.length ? sumFeeItems(nextItems) : prev.maintenance_fee,
    }));
  }

  function handleToggleDirectMaint() {
    if (!canEditData) return;
    setEditForm((prev) => {
      const nextDirect = !prev.direct_maintenance_fee;
      return {
        ...prev,
        direct_maintenance_fee: nextDirect,
        maintenance_fee: nextDirect ? 0 : prev.maintenance_fee,
      };
    });
  }

  function handleSelectZoom(nextZoom) {
    const clamped = Math.min(
      ZOOM_LEVELS[ZOOM_LEVELS.length - 1],
      Math.max(ZOOM_LEVELS[0], nextZoom)
    );
    setZoomLevel(clamped);
    if (clamped <= 1) {
      setPanOffset({ x: 0, y: 0 });
      setDragStart(null);
    }
  }

  function handleWheelZoom(e) {
    e.stopPropagation();
    const currentIdx = ZOOM_LEVELS.indexOf(zoomLevel);
    const baseIdx = currentIdx >= 0 ? currentIdx : 0;

    if (e.deltaY < 0) {
      const nextIdx = Math.min(ZOOM_LEVELS.length - 1, baseIdx + 1);
      handleSelectZoom(ZOOM_LEVELS[nextIdx]);
    } else if (e.deltaY > 0) {
      const nextIdx = Math.max(0, baseIdx - 1);
      handleSelectZoom(ZOOM_LEVELS[nextIdx]);
    }
  }

  function handleImagePointerDown(e) {
    if (zoomLevel <= 1) return;
    e.stopPropagation();
    setDragStart({
      x: e.clientX - panOffset.x,
      y: e.clientY - panOffset.y,
    });
  }

  function handleImagePointerMove(e) {
    if (!dragStart || zoomLevel <= 1) return;
    setPanOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  }

  function handleImagePointerUp() {
    setDragStart(null);
  }

  // 뷰어는 항상 요약 화면만 (읽기 전용 유지)
  const showInfoForm = Boolean(canEditData && infoEditing);

  async function handleCancelInfoEdit() {
    if (savingDetail) return;
    if (isEditFormDirty) {
      const ok = await showConfirm({
        title: '수정 취소',
        message: '고친 내용이 저장되지 않고 사라집니다. 수정을 취소할까요?',
        confirmLabel: '수정 취소',
        cancelLabel: '계속 수정',
        tone: 'warning',
      });
      if (!ok) return;
    }
    setInfoFeedback('');
    onCancelInfoEdit?.();
  }

  async function handleSaveInfoSubmit(e) {
    e.preventDefault();
    if (savingDetail || !canEditData) return;
    // 바뀐 값이 없으면 저장하지 않음 (Enter 제출 포함)
    if (!isEditFormDirty) return;
    setInfoFeedback('');
    // 인상 합의 필수값이 비어 있으면 금액·인상 탭으로 이동 (검증 안내는 저장 로직에서 표시)
    if (
      detailUnit?.activeLease &&
      editForm.next_rent_agreed &&
      (!(Number(editForm.next_rent_amount) > 0) || !editForm.next_rent_effective_date)
    ) {
      setInfoSection('amount');
    }
    const result = await onSaveDetail?.(e);
    if (result !== false) {
      setInfoFeedback('저장되었습니다.');
    }
  }

  async function handleUploadInspectionSubmit(e) {
    e.preventDefault();
    if (uploadingPhoto || !photoFiles?.length || !canEditData) return;
    setPhotoFeedback('');
    const result = await onUploadInspection?.(e);
    if (result !== false) {
      setPhotoFeedback('저장되었습니다.');
    }
  }

  async function handleUpdateInspectionSubmit(e) {
    e.preventDefault();
    if (savingInspectionEdit || !editingInspection || !canEditData) return;
    setPhotoFeedback('');
    const result = await onUpdateInspection?.(e);
    if (result !== false) {
      setPhotoFeedback('수정되었습니다.');
    }
  }

  async function handleConfirmAndDeleteInspection(insp) {
    if (!insp || !canEditData || deletingInspId === insp.id) return;
    const label = insp.title ? `"${insp.title}" 사진` : '이 현장 사진';
    let result = false;
    const confirmed = await showConfirm({
      title: '사진 삭제',
      message: `${label}을 삭제하시겠습니까?\n삭제된 사진 기록은 되돌릴 수 없습니다.`,
      confirmLabel: '삭제',
      tone: 'danger',
      action: async () => {
        setDeletingInspId(insp.id);
        setPhotoFeedback('');
        try {
          result = await onDeleteInspection?.(insp.id);
        } finally {
          setDeletingInspId(null);
        }
        return true;
      },
    });
    if (!confirmed) return;

    if (result !== false) {
      if (previewInspectionId === insp.id) {
        setPreviewInspectionId(null);
      }
      setPhotoFeedback('삭제되었습니다.');
    }
  }

  async function handleAddListingSubmit(e) {
    e.preventDefault();
    if (!brokerForm?.broker_name?.trim() || addingBroker || !canEditData) return;
    setAddingBroker(true);
    setBrokerFeedback('');
    const result = await onAddBrokerListing?.(e);
    setAddingBroker(false);
    if (result !== false) {
      setBrokerFeedback('저장되었습니다.');
    }
  }

  function startEditListing(item) {
    setBrokerFeedback('');
    setEditingListingId(item.id);
    setEditBrokerForm({
      listing_type: item.listing_type || 'lease',
      broker_name: item.broker_name || '',
      broker_contact: item.broker_contact || '',
      asking_deposit: item.asking_deposit != null ? String(item.asking_deposit) : '',
      asking_rent: item.asking_rent != null ? String(item.asking_rent) : '',
      asking_price: item.asking_price != null ? String(item.asking_price) : '',
      memo: item.memo || '',
    });
  }

  async function handleSaveListingEdit(e, listingId) {
    e.preventDefault();
    if (!editBrokerForm?.broker_name?.trim() || !canEditData) return;
    setSavingBrokerEdit(true);
    setBrokerFeedback('');
    const ok = await onUpdateBrokerListing?.(listingId, editBrokerForm);
    setSavingBrokerEdit(false);
    if (ok !== false) {
      setEditingListingId(null);
      setEditBrokerForm(null);
      setBrokerFeedback('수정되었습니다.');
    }
  }

  async function handleConfirmAndDeleteListing(item) {
    if (!item || !canEditData || deletingListingId === item.id) return;
    const label = item.broker_name ? `"${item.broker_name}"` : '이';
    let ok = false;
    const confirmed = await showConfirm({
      title: '부동산 기록 삭제',
      message: `${label} 기록을 삭제하시겠습니까?\n삭제된 기록은 되돌릴 수 없습니다.`,
      confirmLabel: '삭제',
      tone: 'danger',
      action: async () => {
        setDeletingListingId(item.id);
        setBrokerFeedback('');
        try {
          ok = await onDeleteBrokerListing?.(item.id);
        } finally {
          setDeletingListingId(null);
        }
        return true;
      },
    });
    if (!confirmed) return;

    if (ok !== false) {
      if (editingListingId === item.id) {
        setEditingListingId(null);
        setEditBrokerForm(null);
      }
      setBrokerFeedback('삭제되었습니다.');
    }
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      {/* 레이아웃: 헤더(shrink-0) + 본문(flex-1 스크롤) + 푸터(shrink-0). 모바일 주소창 높이 변화에 대응해 dvh 우선 사용 */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unit-detail-title"
        className="bg-white w-full max-w-lg md:max-w-2xl rounded-t-3xl sm:rounded-3xl max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] flex flex-col overflow-hidden">
      <div className="shrink-0 px-5 pt-5 pb-3 space-y-3 border-b border-slate-100">
        <ModalNightHeader
          eyebrow={`${APP_NAME} · 호실 통합 관리`}
          title={`${detailUnit.unit_no} · ${detailUnit.tenant?.company_name || '공실'}`}
          titleId="unit-detail-title"
          statusKey={statusKey}
          onClose={requestClose}
          badges={
            detailUnit.user_id && detailUnit.user_id !== currentUserId ? (
              <span className="px-2 py-0.5 rounded-full text-[13px] font-bold bg-[#2E2A6B] text-[#C7D2FE]">
                업무 대행 중
              </span>
            ) : null
          }
        />

        <div className="grid grid-cols-3 gap-1 sm:gap-1.5 bg-slate-100 p-1 rounded-xl text-sm leading-tight font-semibold break-keep">
          <button
            type="button"
            onClick={() => setDetailTab('info')}
            className={`min-h-[44px] py-2 rounded-lg transition cursor-pointer ${
              detailTab === 'info' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            계약 정보
          </button>
          <button
            type="button"
            onClick={() => setDetailTab('photos')}
            className={`min-h-[44px] py-2 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer ${
              detailTab === 'photos' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Camera className="hidden sm:block w-3.5 h-3.5" />
            <span>계약·현장 사진 ({inspections.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setDetailTab('brokers')}
            className={`min-h-[44px] py-2 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer ${
              detailTab === 'brokers' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Store className="hidden sm:block w-3.5 h-3.5" />
            <span>부동산 기록 ({listings.length})</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
        {detailRenewalInfo && (
          <div className="bg-teal-50/80 border border-teal-200 rounded-2xl p-3 text-sm text-teal-900 space-y-1 break-keep">
            <div className="font-bold">
              {renewalHeadline} · {renewalStatus}
            </div>
            <div className="text-[13px] text-teal-800">
              최초 만기일 {formatDateLong(detailRenewalInfo.baseEndStr)} → 현재 유효 만기일{' '}
              <span className="whitespace-nowrap">
                <strong>{formatDateLong(detailRenewalInfo.effectiveEndStr)}</strong> ({detailRenewalInfo.ddayLabel})
              </span>
            </div>
          </div>
        )}

        {detailTab === 'info' && !showInfoForm && (
          <>
            {infoFeedback && (
              <div
                role="status"
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{infoFeedback}</span>
              </div>
            )}
            <UnitInfoSummary
              detailUnit={detailUnit}
              editForm={editForm}
              canEditData={canEditData}
              todayStr={todayStr}
            />
          </>
        )}

        {detailTab === 'info' && showInfoForm && (
          <form id={INFO_FORM_ID} onSubmit={handleSaveInfoSubmit} className="space-y-3 text-[15px]">
            {infoFeedback && (
              <div
                role="status"
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{infoFeedback}</span>
              </div>
            )}

            {/* 하위 탭: 입력값은 모두 editForm에 유지되어 탭을 바꿔도 사라지지 않음 */}
            <div
              role="tablist"
              className="grid grid-cols-2 gap-1 border-b border-slate-200 text-sm font-bold"
            >
              {[
                { key: 'amount', label: '금액·인상' },
                { key: 'memo', label: '정보·메모' },
              ].map((sec) => (
                <button
                  key={sec.key}
                  type="button"
                  role="tab"
                  aria-selected={infoSection === sec.key}
                  onClick={() => setInfoSection(sec.key)}
                  className={`min-h-[44px] py-2 -mb-px border-b-2 transition cursor-pointer ${
                    infoSection === sec.key
                      ? 'border-blue-600 text-blue-700'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>

            {infoSection === 'memo' && (
            <>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="detail-company-name" className="block text-slate-500 mb-1">상호명</label>
                <input
                  id="detail-company-name"
                  type="text"
                  value={editForm.company_name}
                  onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })}
                  disabled={!canEditData}
                  className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                />
              </div>
              <div>
                <label htmlFor="detail-tenant-name" className="block text-slate-500 mb-1">임차인/담당자 성명</label>
                <input
                  id="detail-tenant-name"
                  type="text"
                  value={editForm.tenant_name}
                  onChange={(e) => setEditForm({ ...editForm, tenant_name: e.target.value })}
                  disabled={!canEditData}
                  className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="detail-tenant-phone" className="block text-slate-500 mb-1">임차인 휴대폰 연락처</label>
                <input
                  id="detail-tenant-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={13}
                  placeholder="010-0000-0000"
                  value={editForm.tenant_phone}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      tenant_phone: formatPhoneInput(e.target.value),
                    })
                  }
                  disabled={!canEditData}
                  className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                />
              </div>
              <div>
                <label htmlFor="detail-payment-day" className="block text-slate-500 mb-1">매월 약정 납부일</label>
                <select
                  id="detail-payment-day"
                  value={editForm.payment_day}
                  onChange={(e) => setEditForm({ ...editForm, payment_day: e.target.value })}
                  disabled={!canEditData}
                  className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl bg-white disabled:bg-slate-100"
                >
                  <option value="">미지정</option>
                  {DAY_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      매월 {d}일
                    </option>
                  ))}
                </select>
                {canEditData && !editForm.payment_day && (
                  <p className="mt-1.5 text-[15px] text-amber-800 leading-snug break-keep">{NO_PAYMENT_DAY_NOTICE}</p>
                )}
              </div>
            </div>

            <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-3 space-y-2.5">
              <div className="font-bold text-indigo-950">세금계산서 발행 시점</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { value: 'after_payment', label: '입금 후 발행 (일반)' },
                  { value: 'pre_billing', label: '선청구 발행 (먼저 청구)' },
                ].map((opt) => (
                  <button
                    type="button"
                    key={opt.value}
                    disabled={!canEditData}
                    onClick={() =>
                      setEditForm({
                        ...editForm,
                        invoice_timing: opt.value,
                        invoice_issue_day:
                          opt.value === 'pre_billing'
                            ? editForm.invoice_issue_day || '10'
                            : editForm.invoice_issue_day,
                      })
                    }
                    className={`min-h-[44px] px-1 py-2 leading-tight break-keep rounded-xl font-semibold border transition cursor-pointer disabled:opacity-60 ${
                      editForm.invoice_timing === opt.value
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-sm text-indigo-700">
                {isPreBilling ? TERM_HINTS.pre_billing : TERM_HINTS.after_payment}
              </p>

              {isPreBilling && (
                <div>
                  <label htmlFor="detail-invoice-issue-day" className="block text-indigo-900 font-semibold mb-1">
                    매월 청구 세금계산서 발행일
                  </label>
                  <select
                    id="detail-invoice-issue-day"
                    value={editForm.invoice_issue_day || '10'}
                    onChange={(e) =>
                      setEditForm({ ...editForm, invoice_issue_day: e.target.value })
                    }
                    disabled={!canEditData}
                    className="min-h-[44px] text-base w-full px-3 py-2 border border-indigo-200 rounded-xl bg-white disabled:bg-slate-100"
                  >
                    {DAY_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        매월 {d}일 청구 발행
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <span id="detail-contract-term-label" className="block text-slate-500 mb-1">계약 기간 (갱신 단위)</span>
              <div role="group" aria-labelledby="detail-contract-term-label" className="grid grid-cols-3 gap-1.5">
                {LEASE_TERM_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => selectEditTerm(opt)}
                    disabled={!canEditData}
                    className={`min-h-[44px] py-2 font-semibold rounded-xl border transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                      editForm.contract_term === opt.key
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="detail-contract-date" className="block text-slate-500 mb-1">계약 시작일</label>
                <input
                  id="detail-contract-date"
                  type="date"
                  value={editForm.contract_date}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setEditForm((prev) => {
                      // 기간을 이미 다시 지정한 경우에만 만기일을 시작일 기준으로 다시 계산
                      const preset = LEASE_TERM_OPTIONS.find(
                        (opt) => opt.key === prev.contract_term && opt.months
                      );
                      return {
                        ...prev,
                        contract_date: nextStart,
                        term_dirty: prev.term_dirty || prev.has_term_anchor,
                        end_date:
                          prev.term_dirty && preset && nextStart
                            ? getTermEndDateStr(nextStart, preset.months) || prev.end_date
                            : prev.end_date,
                      };
                    });
                  }}
                  disabled={!canEditData}
                  className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                />
              </div>
              <div>
                <label htmlFor="detail-end-date" className="block text-slate-500 mb-1">
                  {getEndDateLabel(editForm.contract_term)}
                </label>
                <input
                  id="detail-end-date"
                  type="date"
                  value={editForm.end_date}
                  onChange={(e) =>
                    // 만기일을 직접 바꾸면 '직접 입력' 기간으로 전환
                    setEditForm({
                      ...editForm,
                      contract_term: 'custom',
                      term_dirty: true,
                      end_date: e.target.value,
                    })
                  }
                  disabled={!canEditData}
                  className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                />
              </div>
              <div className="min-[380px]:col-span-2">
                <label htmlFor="detail-move-in-date" className="block text-slate-500 mb-1">
                  입주일 (선택)
                </label>
                <input
                  id="detail-move-in-date"
                  type="date"
                  value={editForm.move_in_date}
                  onChange={(e) => setEditForm({ ...editForm, move_in_date: e.target.value })}
                  disabled={!canEditData}
                  className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                />
                <p className="mt-1 text-[13px] text-slate-500">
                  입주한 달부터 청구·납부일을 계산합니다. 비워 두면 계약 시작일 기준입니다.
                </p>
              </div>
            </div>
            <div className="text-[13px] text-teal-700 bg-teal-50/70 px-2.5 py-1.5 rounded-lg break-keep">
              {editTermLabel ? (
                <>
                  {`${
                    isEditTermSpan
                      ? `계약 기간 ${editTermLabel} (기존 계약)`
                      : isPresetTermMonths(editTermMonths)
                      ? `${editTermLabel} 계약`
                      : `계약 기간 ${editTermLabel} (직접 입력)`
                  } · 만기 후 ${editRenewalLabel} 단위로 묵시적 갱신 계산${
                    isEditTermDefault ? ' (기존 계약 기본값)' : ''
                  } · `}
                  <span className="whitespace-nowrap">{RENEWAL_REFERENCE_NOTE}</span>
                </>
              ) : (
                '만기일은 계약 시작일 이후로 입력해 주세요.'
              )}
              <p className="mt-1 text-sm">묵시적 갱신: {TERM_HINTS.renewal}</p>
            </div>

            <div>
              <label htmlFor="detail-business-reg-no" className="block text-slate-500 mb-1">사업자등록번호</label>
              <input
                id="detail-business-reg-no"
                type="text"
                inputMode="numeric"
                maxLength={12}
                placeholder="000-00-00000"
                value={editForm.business_reg_no}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    business_reg_no: formatBusinessRegNoInput(e.target.value),
                  })
                }
                disabled={!canEditData}
                className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
              />
            </div>
            </>
            )}

            {infoSection === 'amount' && (
            <>
            <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800">보증금 · 월세 · 관리비</span>
                <span className="text-[13px] text-slate-500">단위 버튼 또는 직접 입력</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="detail-deposit" className="font-semibold text-slate-700">보증금 (원)</label>
                  <span className="text-sm font-bold text-blue-700 tabular-nums">
                    {formatKoreanAmountPreview(editForm.deposit)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    id="detail-deposit"
                    {...AMOUNT_INPUT_PROPS}
                    aria-label="보증금 (원)"
                    value={formatAmountInput(editForm.deposit)}
                    onChange={(e) =>
                      setEditForm({ ...editForm, deposit: parseAmountInput(e.target.value) })
                    }
                    disabled={!canEditData}
                    className="min-h-[44px] w-full px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg disabled:bg-slate-100"
                  />
                  {canEditData && (
                    <button
                      type="button"
                      onClick={() => resetEditAmount('deposit')}
                      className="min-h-[44px] px-2.5 py-2 text-[13px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>0원</span>
                    </button>
                  )}
                </div>
                {canEditData && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {DEPOSIT_STEPS.map((step) => (
                      <button
                        key={step.label}
                        type="button"
                        onClick={() => adjustEditAmount('deposit', step.delta)}
                        className={`min-h-[44px] px-2.5 py-1 rounded-md text-sm font-semibold border transition cursor-pointer ${
                          step.delta > 0
                            ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {step.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="detail-monthly-rent" className="font-semibold text-slate-700">월 임대료 (원)</label>
                  <span className="text-sm font-bold text-blue-700 tabular-nums">
                    {formatKoreanAmountPreview(editForm.monthly_rent)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    id="detail-monthly-rent"
                    {...AMOUNT_INPUT_PROPS}
                    aria-label="월 임대료 (원)"
                    value={formatAmountInput(editForm.monthly_rent)}
                    onChange={(e) =>
                      setEditForm({ ...editForm, monthly_rent: parseAmountInput(e.target.value) })
                    }
                    disabled={!canEditData}
                    className="min-h-[44px] w-full px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg disabled:bg-slate-100"
                  />
                  {canEditData && (
                    <button
                      type="button"
                      onClick={() => resetEditAmount('monthly_rent')}
                      className="min-h-[44px] px-2.5 py-2 text-[13px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>0원</span>
                    </button>
                  )}
                </div>
                {canEditData && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {RENT_STEPS.map((step) => (
                      <button
                        key={step.label}
                        type="button"
                        onClick={() => adjustEditAmount('monthly_rent', step.delta)}
                        className={`min-h-[44px] px-2.5 py-1 rounded-md text-sm font-semibold border transition cursor-pointer ${
                          step.delta > 0
                            ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {step.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              </div>

              {isVacantUnit ? (
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">관리비</span>
                  <span className="text-sm font-bold text-amber-700">
                    임대인 부담 (공실 관리비·공과금)
                  </span>
                </div>
                <p className="text-[13px] text-slate-600 leading-relaxed">
                  공실 기간 관리비·공과금은 임대인이 직접 부담합니다. (임대료 수납·청구 합계 제외)
                </p>
              </div>
              ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="detail-maintenance-fee" className="font-semibold text-slate-700">월 관리비 (원)</label>
                  <span className="text-sm font-bold text-slate-700 tabular-nums">
                    {isDirectMaint
                      ? '임차인 직접 납부 (0원)'
                      : formatKoreanAmountPreview(editForm.maintenance_fee)}
                  </span>
                </div>

                {!isDirectMaint && hasFeeItems && (
                  <p className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-lg">
                    <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>항목 합계로 자동 계산 · {formatAmountInput(editForm.maintenance_fee || 0)}원</span>
                  </p>
                )}
                {!isDirectMaint && !hasFeeItems && (
                  <>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="detail-maintenance-fee"
                        {...AMOUNT_INPUT_PROPS}
                        aria-label="월 관리비 (원)"
                        value={formatAmountInput(editForm.maintenance_fee)}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            maintenance_fee: parseAmountInput(e.target.value),
                          })
                        }
                        disabled={!canEditData}
                        className="min-h-[44px] w-full px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                      {canEditData && (
                        <button
                          type="button"
                          onClick={() => resetEditAmount('maintenance_fee')}
                          className="min-h-[44px] px-2.5 py-2 text-[13px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>0원</span>
                        </button>
                      )}
                    </div>
                    {canEditData && (
                      <div className="grid grid-cols-3 gap-1.5">
                        {MAINT_STEPS.map((step) => (
                          <button
                            key={step.label}
                            type="button"
                            onClick={() => adjustEditAmount('maintenance_fee', step.delta)}
                            className={`min-h-[44px] px-2.5 py-1 rounded-md text-sm font-semibold border transition cursor-pointer ${
                              step.delta > 0
                                ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {step.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {!isDirectMaint && (
                  <FeeItemsEditor
                    key={detailUnit.id}
                    items={editForm.fee_items || []}
                    onChange={handleFeeItemsChange}
                    noticeEnabled={editForm.notice_fee_items}
                    onNoticeChange={(checked) => setEditForm((prev) => ({ ...prev, notice_fee_items: checked }))}
                    canEdit={canEditData}
                    currentTotal={editForm.maintenance_fee}
                    breakdownUnknown={isMonthFeeBreakdownUnknown(detailUnit.activeLease, detailUnit.currentPayment)}
                  />
                )}

                <label className="min-h-[44px] flex items-center gap-2 pt-0.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEditData || hasFeeItems}
                    checked={isDirectMaint}
                    onChange={handleToggleDirectMaint}
                    className="w-5 h-5 shrink-0 rounded text-blue-600"
                  />
                  <span className="text-sm font-medium text-slate-600">
                    임차인 직접 납부 (0원) — 관리비 별도 청구·수납 없음
                    {hasFeeItems && canEditData && (
                      <span className="block text-[13px] text-slate-500">항목을 지우면 선택할 수 있어요</span>
                    )}
                  </span>
                </label>
              </div>
              )}
            </div>

            <div>
              <span id="detail-vat-mode-label" className="block text-slate-500 mb-1">부가세(VAT) 계산 기준</span>
              <div role="group" aria-labelledby="detail-vat-mode-label" className="grid grid-cols-2 gap-1.5">
                {[
                  { value: 'separate', label: 'VAT 별도 (+10%)' },
                  { value: 'inclusive', label: 'VAT 포함 (역산)' },
                ].map((vm) => (
                  <button
                    type="button"
                    key={vm.value}
                    disabled={!canEditData}
                    onClick={() => setEditForm({ ...editForm, vat_mode: vm.value })}
                    className={`min-h-[44px] px-1 py-2 leading-tight break-keep rounded-xl font-semibold border transition cursor-pointer ${
                      editForm.vat_mode === vm.value
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {vm.label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-sm text-slate-600">
                {editForm.vat_mode === 'inclusive' ? TERM_HINTS.vat_inclusive : TERM_HINTS.vat_separate}
              </p>
            </div>

            {detailUnit.activeLease && (
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">임대료 인상 합의</span>
                  <label className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editForm.next_rent_agreed)}
                      onChange={(e) =>
                        setEditForm({ ...editForm, next_rent_agreed: e.target.checked })
                      }
                      disabled={!canEditData}
                      className="w-5 h-5 shrink-0 accent-blue-600"
                    />
                    <span>{editForm.next_rent_agreed ? '인상 합의됨' : '합의 없음'}</span>
                  </label>
                </div>
                <p className="text-sm text-slate-600">{TERM_HINTS.rent_increase}</p>

                {editForm.next_rent_agreed && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label htmlFor="detail-next-rent-amount" className="block text-slate-500">인상 후 월 임대료 (원)</label>
                        <span className="text-[13px] font-bold text-blue-700 tabular-nums">
                          {formatKoreanAmountPreview(editForm.next_rent_amount)}
                        </span>
                      </div>
                      <input
                        id="detail-next-rent-amount"
                        {...AMOUNT_INPUT_PROPS}
                        value={formatAmountInput(editForm.next_rent_amount)}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            next_rent_amount: parseAmountInput(e.target.value),
                          })
                        }
                        disabled={!canEditData}
                        className="min-h-[44px] w-full px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="detail-next-rent-date" className="block text-slate-500 mb-1">적용 기준일</label>
                      <input
                        id="detail-next-rent-date"
                        type="date"
                        value={editForm.next_rent_effective_date}
                        onChange={(e) =>
                          setEditForm({ ...editForm, next_rent_effective_date: e.target.value })
                        }
                        disabled={!canEditData}
                        className="min-h-[44px] w-full px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  </div>
                )}

                <p className="text-[13px] text-slate-500">
                  VAT 계산 기준은 위 월 임대료와 동일하게 적용됩니다. 기준일이 월 중간이면 다음 달
                  청구부터 인상 금액이 반영됩니다.
                </p>
              </div>
            )}
            </>
            )}

            {infoSection === 'memo' && (
            <>
            <div>
              <label htmlFor="detail-tax-email" className="block text-slate-500 mb-1">세금계산서 수신 이메일</label>
              <input
                id="detail-tax-email"
                type="email"
                value={editForm.tax_email}
                onChange={(e) => setEditForm({ ...editForm, tax_email: e.target.value })}
                disabled={!canEditData}
                placeholder="미등록 시 여기에 입력 후 저장"
                className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="detail-contact-note" className="block text-slate-500 mb-1">임차인 일반 확인 메모</label>
              <input
                id="detail-contact-note"
                type="text"
                value={editForm.contact_note}
                onChange={(e) => setEditForm({ ...editForm, contact_note: e.target.value })}
                disabled={!canEditData}
                placeholder="예: 매월 10일 청구 발행 후 월말 입금"
                className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="detail-special-terms" className="block text-slate-500 mb-1">계약 특약·갱신 협의 메모</label>
              <p className="mb-1.5 text-sm text-slate-600">{TERM_HINTS.special_terms}</p>
              <textarea
                id="detail-special-terms"
                rows={2}
                value={editForm.special_terms}
                onChange={(e) => setEditForm({ ...editForm, special_terms: e.target.value })}
                disabled={!canEditData}
                className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="detail-unit-memo" className="block text-slate-500 mb-1">호실 시설·관리 메모</label>
              <textarea
                id="detail-unit-memo"
                rows={2}
                value={editForm.unit_memo}
                onChange={(e) => setEditForm({ ...editForm, unit_memo: e.target.value })}
                disabled={!canEditData}
                placeholder="예: 시스템에어컨 리모컨 2개, 출입카드 3장 지급"
                className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
              />
            </div>

            {/* 저장 버튼은 하단 고정 푸터로 이동. 퇴실 처리는 실수 클릭 방지를 위해 푸터와 분리 */}
            {canEditData && detailUnit.activeLease && (
              <div className="mt-2 pt-3 border-t border-dashed border-rose-200 space-y-1.5">
                <p className="text-[13px] text-rose-600 font-semibold">계약 종료 처리</p>
                <button
                  type="button"
                  onClick={onEndLeaseToVacant}
                  disabled={endingLease}
                  className="w-full min-h-[44px] py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" />
                  <span>
                    {endingLease ? '퇴실 처리 중...' : '임차인 퇴실 · 공실 전환 (이력 보존)'}
                  </span>
                </button>
              </div>
            )}
            </>
            )}
          </form>
        )}

        {detailTab === 'photos' && (
          <div className="space-y-4 text-[15px]">
            {photoFeedback && (
              <div
                role="status"
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{photoFeedback}</span>
              </div>
            )}

            {visibleEditingId && (
              <div
                data-testid="upload-form-collapsed"
                className="flex items-start gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600"
              >
                <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  아래 카드를 수정하는 동안 새 사진 등록은 잠시 접어 두었습니다. 저장하거나 취소하면 다시 열립니다.
                </span>
              </div>
            )}
            {/* 수정 중에는 숨기기만 함: 입력하던 제목·메모와 고른 파일을 그대로 유지 */}
            {canEditData && (
              <form
                onSubmit={handleUploadInspectionSubmit}
                className={`bg-slate-50 p-3.5 rounded-2xl space-y-2.5 ${visibleEditingId ? 'hidden' : ''}`}
              >
                <div className="font-bold text-slate-800">계약서·현장 사진 등록</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {UPLOAD_STAGE_OPTIONS.map((st) => (
                    <button
                      type="button"
                      key={st.value}
                      onClick={() => setPhotoStage(st.value)}
                      className={`min-h-[44px] py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        photoStage === st.value
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                {!canUploadPdfForStage(photoStage) && (
                  <div
                    data-testid="contract-pdf-hint"
                    className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-3 py-2 rounded-xl bg-blue-50 border border-blue-100 text-[13px] text-blue-800"
                  >
                    <span className="break-keep">계약서·특약 PDF는 &apos;계약서·특약&apos;을 고르면 올릴 수 있어요.</span>
                    <button
                      type="button"
                      onClick={() => setPhotoStage('contract')}
                      className="shrink-0 min-h-[44px] px-3 rounded-lg bg-white border border-blue-200 text-blue-700 font-semibold whitespace-nowrap"
                    >
                      계약서·특약으로 바꾸기
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  placeholder={
                    photoStage === 'contract'
                      ? '제목 (예: 임대차 계약서 1~2면, 특약서)'
                      : '위치/제목 (예: 출입문 훼손 여부, 바닥 상태)'
                  }
                  value={photoTitle}
                  onChange={(e) => setPhotoTitle(e.target.value)}
                  className="min-h-[44px] text-base placeholder:text-sm w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
                <input
                  type="text"
                  placeholder="상세 메모 (선택)"
                  value={photoMemo}
                  onChange={(e) => setPhotoMemo(e.target.value)}
                  className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
                <input
                  type="file"
                  accept={getInspectionAcceptAttr(photoStage)}
                  multiple
                  aria-label={
                    canUploadPdfForStage(photoStage) ? '사진 또는 PDF 파일 선택' : '사진 파일 선택'
                  }
                  onChange={(e) => {
                    const picked = Array.from(e.target.files || []);
                    const { error: limitError } = validatePhotoSelection(
                      picked,
                      (inspections || []).length,
                      { allowPdf: canUploadPdfForStage(photoStage) }
                    );
                    if (limitError) {
                      showNotice(limitError);
                      e.target.value = '';
                      setPhotoFiles([]);
                      return;
                    }
                    setPhotoFiles(picked);
                  }}
                  required
                  className="w-full text-slate-600 file:mr-3 file:min-h-[44px] file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold"
                />
                <div className="text-[13px] text-slate-500">
                  {PHOTO_LIMIT_GUIDE} · 현재 {(inspections || []).length}/{PHOTO_MAX_PER_UNIT}장
                </div>
                {canUploadPdfForStage(photoStage) && (
                  <div data-testid="pdf-limit-guide" className="text-[13px] text-blue-700 font-medium">
                    {PDF_LIMIT_GUIDE}
                  </div>
                )}
                {photoFiles.length > 0 && (
                  <div className="text-[13px] text-blue-600 font-medium break-all">
                    선택된 파일 {photoFiles.length}장 (
                    {photoFiles.map((f) => f.name).join(', ')})
                  </div>
                )}
                <button
                  type="submit"
                  disabled={uploadingPhoto || photoFiles.length === 0}
                  className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white font-bold rounded-xl cursor-pointer"
                >
                  {uploadingPhoto
                    ? `${photoFiles.length}${photoStage === 'contract' ? '개' : '장'} 업로드 중...`
                    : `${photoStage === 'contract' ? '계약서·특약 저장하기' : '사진첩에 저장하기'}${
                        photoFiles.length > 1 ? ` (${photoFiles.length}${photoStage === 'contract' ? '개' : '장'})` : ''
                      }`}
                </button>
              </form>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {PHOTO_STAGE_TABS.map((tab) => {
                const count =
                  tab.value === 'all'
                    ? (inspections || []).length
                    : (inspections || []).filter(
                        (i) => (i.stage || 'move_in') === tab.value
                      ).length;

                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setPhotoFilterStage(tab.value)}
                    className={`min-h-[44px] px-2.5 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap border transition cursor-pointer ${
                      photoFilterStage === tab.value
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            {filteredInspections.length === 0 ? (
              <div className="text-center py-6 text-slate-500">
                {photoFilterStage === 'all'
                  ? '등록된 계약서·현장 사진이 없습니다.'
                  : '해당 구분에 등록된 사진이 없습니다.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {filteredInspections.map((insp) => {
                  const isEditingThis = editingInspection?.id === insp.id;
                  // 저장하면 남을 파일이 PDF인지 (새 파일을 골랐으면 새 파일 기준)
                  const keepsPdf =
                    isEditingThis &&
                    (editInspForm.newFile ? isPdfFile(editInspForm.newFile) : Boolean(insp.is_pdf));
                  const replaceLabel =
                    isEditingThis && canUploadPdfForStage(editInspForm.stage)
                      ? '새 파일 선택 (사진·PDF 교체)'
                      : '새 파일 선택 (사진 교체)';

                  return (
                    <div
                      key={insp.id}
                      className={`border border-slate-200 rounded-2xl ${
                        isEditingThis
                          ? 'col-span-2 p-3 space-y-2'
                          : 'p-2.5 space-y-1.5 flex flex-col justify-between bg-white'
                      }`}
                    >
                      {isEditingThis ? (
                        <form
                          ref={inspEditFormRef}
                          tabIndex={-1}
                          aria-label={`${insp.title || '사진'} 수정`}
                          onSubmit={handleUpdateInspectionSubmit}
                          className="space-y-2 bg-slate-50 p-2.5 rounded-xl outline-none"
                        >
                          <div className="grid grid-cols-2 gap-1.5">
                            {UPLOAD_STAGE_OPTIONS.map((st) => (
                              <button
                                type="button"
                                key={st.value}
                                disabled={keepsPdf && !canUploadPdfForStage(st.value)}
                                title={
                                  keepsPdf && !canUploadPdfForStage(st.value)
                                    ? 'PDF는 계약서·특약 분류에만 둘 수 있습니다.'
                                    : undefined
                                }
                                onClick={() => setEditInspForm({ ...editInspForm, stage: st.value })}
                                className={`min-h-[44px] py-1 rounded-md text-[13px] font-semibold border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  editInspForm.stage === st.value
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-600 border-slate-200'
                                }`}
                              >
                                {st.label}
                              </button>
                            ))}
                          </div>

                          <input
                            type="text"
                            value={editInspForm.title}
                            onChange={(e) =>
                              setEditInspForm({ ...editInspForm, title: e.target.value })
                            }
                            placeholder="위치/제목"
                            className="min-h-[44px] text-base w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            value={editInspForm.memo}
                            onChange={(e) =>
                              setEditInspForm({ ...editInspForm, memo: e.target.value })
                            }
                            placeholder="상세 메모 (선택)"
                            className="min-h-[44px] text-base w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                          />
                          <div
                            data-testid="inspection-replace"
                            className="p-2.5 bg-white border border-slate-200 rounded-xl space-y-2"
                          >
                            <input
                              ref={replaceInputRef}
                              type="file"
                              accept={getInspectionAcceptAttr(editInspForm.stage)}
                              aria-label={replaceLabel}
                              onChange={(e) => {
                                const picked = e.target.files?.[0] || null;
                                // 같은 파일을 다시 골라도 선택이 반영되도록 비움 (고른 파일은 newFile에 보관)
                                e.target.value = '';
                                if (!picked) return;
                                // 교체는 장수가 늘지 않으므로 형식·용량만 확인
                                const { error: limitError } = validatePhotoSelection([picked], 0, {
                                  allowPdf: canUploadPdfForStage(editInspForm.stage),
                                });
                                if (limitError) {
                                  showNotice(limitError);
                                  setEditInspForm({ ...editInspForm, newFile: null });
                                  return;
                                }
                                setEditInspForm({ ...editInspForm, newFile: picked });
                              }}
                              className="hidden"
                            />
                            <button
                              type="button"
                              disabled={savingInspectionEdit}
                              onClick={() => replaceInputRef.current?.click()}
                              className="w-full min-h-[44px] px-3 py-2 flex items-center justify-center gap-1.5 bg-white hover:bg-blue-50 border-2 border-blue-600 text-blue-700 text-sm font-bold rounded-xl transition cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>{editInspForm.newFile ? '다른 파일 선택' : replaceLabel}</span>
                            </button>
                            <div role="status">
                              {editInspForm.newFile ? (
                                <div className="flex items-start gap-1.5 p-2 rounded-lg bg-blue-50 border border-blue-200 text-[13px] text-blue-900">
                                  <CheckCircle2
                                    className="w-3.5 h-3.5 mt-0.5 shrink-0 text-blue-600"
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="font-bold break-all">
                                      새 파일: {editInspForm.newFile.name}
                                      {formatFileSize(editInspForm.newFile.size) &&
                                        ` (${formatFileSize(editInspForm.newFile.size)})`}
                                    </div>
                                    <div>
                                      [수정 저장]을 누르면 지금 파일이 새 파일로 바뀌고, 이전 파일은 삭제됩니다.
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-[13px] text-slate-500">
                                  파일을 고르지 않으면 {insp.is_pdf ? '지금 PDF가' : '지금 사진이'} 그대로 유지됩니다.
                                  {canUploadPdfForStage(editInspForm.stage)
                                    ? ' 계약서·특약은 PDF로도 바꿀 수 있습니다.'
                                    : ''}
                                </div>
                              )}
                            </div>
                            {editInspForm.newFile && (
                              <button
                                type="button"
                                disabled={savingInspectionEdit}
                                onClick={() => setEditInspForm({ ...editInspForm, newFile: null })}
                                className="min-h-[44px] px-2 text-[13px] text-slate-600 font-semibold underline cursor-pointer disabled:opacity-50"
                              >
                                파일 선택 취소 (지금 파일 유지)
                              </button>
                            )}
                          </div>

                          <div className="flex gap-1.5 pt-1">
                            <button
                              type="submit"
                              disabled={savingInspectionEdit}
                              className="min-h-[44px] flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white font-semibold rounded-lg cursor-pointer"
                            >
                              {savingInspectionEdit ? '저장 중...' : '수정 저장'}
                            </button>
                            <button
                              type="button"
                              disabled={savingInspectionEdit}
                              onClick={() => setEditingInspection(null)}
                              className="min-h-[44px] px-3 py-1.5 bg-slate-200 hover:bg-slate-300 disabled:opacity-50 text-slate-700 font-semibold rounded-lg cursor-pointer"
                            >
                              취소
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="space-y-1.5">
                            {insp.is_pdf && (
                              <div data-testid="inspection-pdf-card" className="space-y-1.5">
                                {/* 첫 쪽 미리보기: 상세 창을 열면 바로 보이고, 누르면 전체 보기 */}
                                <button
                                  type="button"
                                  onClick={() => setPdfViewInspection(insp)}
                                  disabled={!insp.photo_url}
                                  aria-label={`${insp.title} PDF 보기`}
                                  title="눌러서 PDF 전체 보기"
                                  className="group relative block w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-100 cursor-zoom-in disabled:cursor-default"
                                >
                                  <PdfThumbnail
                                    cacheKey={insp.photo_path}
                                    url={insp.photo_url}
                                    title={insp.title}
                                  />
                                  <span className="absolute left-1.5 top-1.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[13px] font-bold">
                                    PDF
                                  </span>
                                  <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[13px] font-medium">
                                    <ZoomIn className="w-3 h-3" aria-hidden="true" />
                                    <span>보기</span>
                                  </span>
                                </button>
                                <div className="flex flex-wrap items-center justify-between gap-1 text-[13px] text-slate-500">
                                  <span>{formatFileSize(insp.file_size) || '용량 정보 없음'}</span>
                                  {insp.photo_url ? (
                                    <a
                                      href={insp.download_url || insp.photo_url}
                                      download={`${insp.title || '계약서'}.pdf`}
                                      rel="noopener noreferrer"
                                      aria-label={`${insp.title} PDF 내려받기`}
                                      className="min-h-[44px] inline-flex items-center gap-0.5 px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-700 font-semibold whitespace-nowrap hover:bg-slate-100"
                                    >
                                      <Download className="w-3 h-3" aria-hidden="true" />
                                      내려받기
                                    </a>
                                  ) : (
                                    <span>파일 주소를 불러오지 못했습니다. 잠시 후 다시 열어 주세요.</span>
                                  )}
                                </div>
                              </div>
                            )}
                            {insp.photo_url && !insp.is_pdf && (
                              <button
                                type="button"
                                onClick={() => setPreviewInspectionId(insp.id)}
                                className="group relative block w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-100 cursor-zoom-in"
                                title="클릭하여 크게 보기"
                              >
                                <img
                                  src={insp.photo_url}
                                  alt={insp.title}
                                  className="w-full h-32 object-cover transition duration-200 group-hover:scale-105"
                                />
                                <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[13px] font-medium">
                                  <ZoomIn className="w-3 h-3" />
                                  <span>확대</span>
                                </span>
                              </button>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[13px] font-semibold shrink-0 ${
                                  insp.stage === 'contract'
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {getInspectionStageLabel(insp.stage)}
                              </span>
                              {canEditData && (
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    data-edit-inspection={insp.id}
                                    onClick={() => {
                                      setPhotoFeedback('');
                                      onStartEditInspection(insp);
                                    }}
                                    className="w-11 h-11 inline-flex items-center justify-center text-slate-500 hover:text-blue-600 p-1 rounded-md transition cursor-pointer"
                                    title="수정"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={deletingInspId === insp.id}
                                    onClick={() => handleConfirmAndDeleteInspection(insp)}
                                    className="w-11 h-11 inline-flex items-center justify-center text-slate-500 hover:text-red-500 disabled:opacity-40 p-1 rounded-md transition cursor-pointer"
                                    title="삭제"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="font-bold text-slate-900 text-sm leading-snug line-clamp-2 break-words">
                              {insp.title}
                            </div>
                            {insp.memo && (
                              <p className="text-slate-500 text-[13px] line-clamp-2">
                                {insp.memo}
                              </p>
                            )}
                          </div>

                          <div className="text-[13px] text-slate-500 pt-0.5">
                            {formatDateShort(insp.created_at)}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {detailTab === 'brokers' && (
          <div className="space-y-4 text-[15px]">
            <p className="flex items-start gap-1.5 px-3 py-2 rounded-xl bg-blue-50/70 border border-blue-100 text-[13px] text-blue-900 leading-relaxed">
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-blue-600" />
              <span>여러 부동산에 내놓은 조건·연락처를 적어두는 내부 메모입니다. (외부 사이트 자동 등록 아님)</span>
            </p>
            {brokerFeedback && (
              <div
                role="status"
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{brokerFeedback}</span>
              </div>
            )}

            {canEditData && (
              <form
                onSubmit={handleAddListingSubmit}
                className="bg-slate-50 p-3.5 rounded-2xl space-y-2.5"
              >
                <div className="font-bold text-slate-800">부동산에 내놓은 기록 추가</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { value: 'lease', label: '임대 내놓기' },
                    { value: 'sale', label: '매매 내놓기' },
                  ].map((tp) => (
                    <button
                      type="button"
                      key={tp.value}
                      onClick={() => setBrokerForm({ ...brokerForm, listing_type: tp.value })}
                      className={`min-h-[44px] py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        brokerForm.listing_type === tp.value
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="space-y-1 min-w-0">
                    <span className="block font-semibold text-slate-600">부동산 상호명 *</span>
                    <input
                      type="text"
                      placeholder="예: 행복공인중개사"
                      value={brokerForm.broker_name}
                      onChange={(e) => setBrokerForm({ ...brokerForm, broker_name: e.target.value })}
                      required
                      className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </label>
                  <label className="space-y-1 min-w-0">
                    <span className="block font-semibold text-slate-600">연락처 (선택)</span>
                    <input
                      type="text"
                      inputMode="tel"
                      placeholder="예: 02-123-4567"
                      value={brokerForm.broker_contact}
                      onChange={(e) =>
                        setBrokerForm({ ...brokerForm, broker_contact: e.target.value })
                      }
                      className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </label>
                </div>

                {brokerForm.listing_type === 'lease' ? (
                  <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
                    <label className="space-y-1 min-w-0">
                      <span className="block font-semibold text-slate-600">제시 보증금 (원)</span>
                      <input
                        {...AMOUNT_INPUT_PROPS}
                        placeholder="예: 20,000,000"
                        value={formatAmountInput(brokerForm.asking_deposit)}
                        onChange={(e) =>
                          setBrokerForm({ ...brokerForm, asking_deposit: toAmountDigits(e.target.value) })
                        }
                        className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl tabular-nums"
                      />
                    </label>
                    <label className="space-y-1 min-w-0">
                      <span className="block font-semibold text-slate-600">제시 월세 (원)</span>
                      <input
                        {...AMOUNT_INPUT_PROPS}
                        placeholder="예: 1,600,000"
                        value={formatAmountInput(brokerForm.asking_rent)}
                        onChange={(e) =>
                          setBrokerForm({ ...brokerForm, asking_rent: toAmountDigits(e.target.value) })
                        }
                        className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl tabular-nums"
                      />
                    </label>
                  </div>
                ) : (
                  <label className="block space-y-1">
                    <span className="block font-semibold text-slate-600">제시 매매가 (원)</span>
                    <input
                      {...AMOUNT_INPUT_PROPS}
                      placeholder="예: 850,000,000"
                      value={formatAmountInput(brokerForm.asking_price)}
                      onChange={(e) =>
                        setBrokerForm({ ...brokerForm, asking_price: toAmountDigits(e.target.value) })
                      }
                      className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl tabular-nums"
                    />
                  </label>
                )}

                <label className="block space-y-1">
                  <span className="block font-semibold text-slate-600">조건·반응 메모 (선택)</span>
                  <input
                    type="text"
                    placeholder="예: 렌트프리 1개월 요청, 카페 문의 2건"
                    value={brokerForm.memo}
                    onChange={(e) => setBrokerForm({ ...brokerForm, memo: e.target.value })}
                    className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                  />
                </label>

                <button
                  type="submit"
                  disabled={addingBroker}
                  className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{addingBroker ? '저장 중...' : '기록 추가'}</span>
                </button>
              </form>
            )}

            <div className="space-y-2">
              {listings.length === 0 ? (
                <div className="text-center py-6 text-slate-500">
                  아직 부동산에 내놓은 기록이 없습니다.
                </div>
              ) : (
                listings.map((item) => (
                  <div
                    key={item.id}
                    className="border border-slate-200 rounded-2xl p-3 space-y-1.5"
                  >
                    {editingListingId === item.id && editBrokerForm ? (
                      <form
                        onSubmit={(e) => handleSaveListingEdit(e, item.id)}
                        className="space-y-2 bg-slate-50 p-2.5 rounded-xl"
                      >
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { value: 'lease', label: '임대 내놓기' },
                            { value: 'sale', label: '매매 내놓기' },
                          ].map((tp) => (
                            <button
                              type="button"
                              key={tp.value}
                              onClick={() =>
                                setEditBrokerForm({ ...editBrokerForm, listing_type: tp.value })
                              }
                              className={`min-h-[44px] py-1 rounded-md text-[13px] font-semibold border cursor-pointer ${
                                editBrokerForm.listing_type === tp.value
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-600 border-slate-200'
                              }`}
                            >
                              {tp.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={editBrokerForm.broker_name}
                            onChange={(e) =>
                              setEditBrokerForm({
                                ...editBrokerForm,
                                broker_name: e.target.value,
                              })
                            }
                            placeholder="부동산 상호명 * (예: 행복공인중개사)"
                            required
                            className="min-h-[44px] text-base px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            value={editBrokerForm.broker_contact}
                            onChange={(e) =>
                              setEditBrokerForm({
                                ...editBrokerForm,
                                broker_contact: e.target.value,
                              })
                            }
                            placeholder="연락처 (예: 02-123-4567)"
                            className="min-h-[44px] text-base px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                          />
                        </div>

                        {editBrokerForm.listing_type === 'lease' ? (
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              {...AMOUNT_INPUT_PROPS}
                              value={formatAmountInput(editBrokerForm.asking_deposit)}
                              onChange={(e) =>
                                setEditBrokerForm({
                                  ...editBrokerForm,
                                  asking_deposit: toAmountDigits(e.target.value),
                                })
                              }
                              placeholder="제시 보증금 (원)"
                              className="min-h-[44px] text-base px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                            />
                            <input
                              {...AMOUNT_INPUT_PROPS}
                              value={formatAmountInput(editBrokerForm.asking_rent)}
                              onChange={(e) =>
                                setEditBrokerForm({
                                  ...editBrokerForm,
                                  asking_rent: toAmountDigits(e.target.value),
                                })
                              }
                              placeholder="제시 월세 (원)"
                              className="min-h-[44px] text-base px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                            />
                          </div>
                        ) : (
                          <input
                            {...AMOUNT_INPUT_PROPS}
                            value={formatAmountInput(editBrokerForm.asking_price)}
                            onChange={(e) =>
                              setEditBrokerForm({
                                ...editBrokerForm,
                                asking_price: toAmountDigits(e.target.value),
                              })
                            }
                            placeholder="제시 매매가 (원)"
                            className="min-h-[44px] text-base w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                          />
                        )}

                        <input
                          type="text"
                          value={editBrokerForm.memo}
                          onChange={(e) =>
                            setEditBrokerForm({ ...editBrokerForm, memo: e.target.value })
                          }
                          placeholder="조건·반응 메모 (예: 렌트프리 1개월 요청)"
                          className="min-h-[44px] text-base w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                        />

                        <div className="flex gap-1.5 pt-1">
                          <button
                            type="submit"
                            disabled={savingBrokerEdit}
                            className="min-h-[44px] flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white font-semibold rounded-lg cursor-pointer"
                          >
                            {savingBrokerEdit ? '저장 중...' : '수정 저장'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingListingId(null);
                              setEditBrokerForm(null);
                            }}
                            className="min-h-[44px] px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-lg cursor-pointer"
                          >
                            취소
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md font-semibold bg-blue-50 text-blue-700">
                              {item.listing_type === 'lease' ? '임대' : '매매'}
                            </span>
                            <span className="font-bold text-slate-900 truncate">
                              {item.broker_name}
                            </span>
                            {item.broker_contact && (
                              <span className="text-slate-500">({item.broker_contact})</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleListingStatus(item)}
                              disabled={!canEditData}
                              title={canEditData ? '클릭하여 진행중/종료됨 전환' : '조회 전용'}
                              className={`min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border transition cursor-pointer disabled:cursor-default ${
                                item.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300'
                                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              <span>{item.status === 'active' ? '진행중' : '종료됨'}</span>
                              {canEditData && (
                                <span className="text-[13px] opacity-75">· 전환</span>
                              )}
                            </button>

                            {canEditData && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditListing(item)}
                                  className="w-11 h-11 inline-flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 p-1 rounded-md transition cursor-pointer"
                                  title="수정"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingListingId === item.id}
                                  onClick={() => handleConfirmAndDeleteListing(item)}
                                  className="w-11 h-11 inline-flex items-center justify-center text-slate-500 hover:text-red-500 disabled:opacity-40 hover:bg-red-50 p-1 rounded-md transition cursor-pointer"
                                  title="삭제"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="text-slate-700 font-medium">
                          {item.listing_type === 'lease'
                            ? `보증금 ${(Number(item.asking_deposit || 0) / 10000).toLocaleString()}만 / 월 ${(Number(item.asking_rent || 0) / 10000).toLocaleString()}만`
                            : `매매가 ${(Number(item.asking_price || 0) / 10000).toLocaleString()}만 원`}
                        </div>
                        {item.memo && <p className="text-slate-500">{item.memo}</p>}
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* 하단 고정 푸터: [닫기]는 열람 전용 포함 항상 표시, [저장]은 편집 권한 + 정보 탭에서만 */}
      <div className="shrink-0 border-t border-slate-200 bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2">
        <button
          type="button"
          onClick={requestClose}
          className="flex-1 min-h-[44px] py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[15px] font-bold rounded-xl transition cursor-pointer"
        >
          닫기
        </button>
        {canEditData && detailTab === 'info' && !showInfoForm && (
          <button
            type="button"
            onClick={onStartInfoEdit}
            data-testid="unit-detail-edit"
            className="flex-[2] min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 text-white text-[15px] font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
            <span>수정하기</span>
          </button>
        )}
        {canEditData && detailTab === 'info' && showInfoForm && (
          <button
            type="button"
            onClick={handleCancelInfoEdit}
            disabled={savingDetail}
            data-testid="unit-detail-cancel-edit"
            className="flex-1 min-h-[44px] py-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-[15px] font-bold rounded-xl transition cursor-pointer disabled:opacity-60"
          >
            수정 취소
          </button>
        )}
        {canEditData && detailTab === 'info' && showInfoForm && (
          <button
            type="submit"
            form={INFO_FORM_ID}
            disabled={savingDetail || !isEditFormDirty}
            data-testid="unit-detail-save"
            title={!isEditFormDirty && !savingDetail ? '바뀐 내용이 없습니다. 값을 고치면 저장할 수 있습니다.' : undefined}
            className="flex-[2] min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 disabled:cursor-not-allowed text-white text-[15px] font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{savingDetail ? '저장 중...' : isEditFormDirty ? '변경 내용 저장하기' : '변경 사항 없음'}</span>
          </button>
        )}
      </div>
      </div>

      {/* 다른 호실로 바뀌거나 사진 탭을 벗어나면 위 초기화에서 보기 창을 닫음 */}
      {pdfViewInspection && (
        <PdfViewerModal
          key={pdfViewInspection.id}
          url={pdfViewInspection.photo_url}
          downloadUrl={pdfViewInspection.download_url}
          title={pdfViewInspection.title}
          onClose={() => setPdfViewInspection(null)}
        />
      )}

      {/* 사진 확대 보기 라이트박스 */}
      {previewInspection && (
        <div
          onClick={() => setPreviewInspectionId(null)}
          className="fixed inset-0 z-[60] bg-black/85 flex flex-col items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-md text-sm font-semibold bg-white/15 shrink-0">
                  {getInspectionStageLabel(previewInspection.stage)}
                </span>
                <span className="font-bold text-[15px] truncate">{previewInspection.title}</span>
                {previewableInspections.length > 1 && (
                  <span className="text-sm text-slate-300 shrink-0">
                    ({previewIndex + 1} / {previewableInspections.length})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={previewInspection.photo_url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-sm font-semibold text-white transition"
                  title="새 탭에서 원본 열기"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>원본</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewInspectionId(null)}
                  className="w-11 h-11 inline-flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
                  title="닫기 (ESC)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {ZOOM_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleSelectZoom(level)}
                  className={`min-h-[44px] min-w-[44px] px-3 py-1 rounded-lg text-sm font-bold border transition cursor-pointer ${
                    zoomLevel === level
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                  }`}
                >
                  {level}x
                </button>
              ))}
              {zoomLevel > 1 && (
                <button
                  type="button"
                  onClick={() => handleSelectZoom(1)}
                  className="min-h-[44px] px-2.5 py-1 rounded-lg text-[13px] font-semibold bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
                >
                  초기화
                </button>
              )}
              <span className="text-[13px] text-slate-400 ml-1 hidden sm:inline">
                휠 위/아래: 확대·축소 · 드래그: 이동
              </span>
            </div>

            <div
              onWheel={handleWheelZoom}
              onPointerMove={handleImagePointerMove}
              onPointerUp={handleImagePointerUp}
              onPointerLeave={handleImagePointerUp}
              className="relative flex items-center justify-center bg-black/50 rounded-2xl overflow-hidden min-h-[55vh] max-h-[75vh] select-none"
            >
              {previewableInspections.length > 1 && zoomLevel === 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const prevIdx =
                      (previewIndex - 1 + previewableInspections.length) %
                      previewableInspections.length;
                    setPreviewInspectionId(previewableInspections[prevIdx].id);
                  }}
                  className="w-11 h-11 inline-flex items-center justify-center absolute left-2.5 z-10 rounded-full bg-black/60 hover:bg-black/80 text-white transition cursor-pointer"
                  title="이전 사진"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={previewInspection.photo_url}
                alt={previewInspection.title}
                onPointerDown={handleImagePointerDown}
                onDoubleClick={() => handleSelectZoom(zoomLevel > 1 ? 1 : 2)}
                draggable={false}
                style={{
                  transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${zoomLevel})`,
                  transformOrigin: 'center center',
                }}
                className={`max-h-[72vh] w-auto max-w-full object-contain rounded-xl transition-transform duration-150 ${
                  zoomLevel > 1
                    ? dragStart
                      ? 'cursor-grabbing'
                      : 'cursor-grab'
                    : 'cursor-zoom-in'
                }`}
              />

              {previewableInspections.length > 1 && zoomLevel === 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (previewIndex + 1) % previewableInspections.length;
                    setPreviewInspectionId(previewableInspections[nextIdx].id);
                  }}
                  className="w-11 h-11 inline-flex items-center justify-center absolute right-2.5 z-10 rounded-full bg-black/60 hover:bg-black/80 text-white transition cursor-pointer"
                  title="다음 사진"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 text-sm text-slate-300 px-1">
              <p className="truncate">{previewInspection.memo || ''}</p>
              <span className="shrink-0">
                {formatDateLong(previewInspection.created_at)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}