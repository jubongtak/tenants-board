import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  FileSpreadsheet,
  ClipboardCheck,
  Pencil,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import FeeItemsEditor from '../FeeItemsEditor';
import { sumFeeItems } from '../../utils/feeItems';
import { APP_NAME, DAY_OPTIONS } from '../../lib/supabase';
import {
  getTermEndDateStr,
  getTermMonthsBetween,
  formatLeaseTermLabel,
  IMPLIED_RENEWAL_MONTHS,
  RENEWAL_REFERENCE_NOTE,
  LEASE_TERM_OPTIONS,
  getEndDateLabel,
  isPresetTermMonths,
  calcBillingAmounts,
  formatKoreanAmountPreview,
  formatPhoneInput,
  formatBusinessRegNoInput,
} from '../../utils/leaseHelpers';
import { formatAmountInput, toAmountDigits, AMOUNT_INPUT_PROPS } from '../../utils/amountInput';
import { formatDateLong } from '../../utils/dateFormat';
import { showConfirm } from '../../utils/appDialog';
import DialogKeyboard from './DialogKeyboard';
import {
  UNIT_FIELD_ERRORS,
  NO_PAYMENT_DAY_NOTICE,
  getMissingUnitFields,
} from '../../utils/unitFormCheck';
import { TERM_HINTS } from '../../data/termHints';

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

// 바꿀 수 없는 칸(기존 공실의 건물·호실): 파란 포커스 대신 차분한 회색
const LOCKED_FIELD_CLASS =
  'border-slate-300 bg-slate-100 text-slate-700 cursor-default disabled:opacity-100 focus:ring-slate-400';

export default function AddUnitModal({
  showAddUnitModal,
  buildings,
  newUnitForm,
  setNewUnitForm,
  savingNewUnit,
  isOnboardingFlow = false,
  onClose,
  onSubmit,
}) {
  const [step, setStep] = useState(1);
  const [errorStep, setErrorStep] = useState(0); // 필수 칸 오류를 보여 줄 단계 (0 = 없음)
  const [focusRequest, setFocusRequest] = useState(null); // { field }: 이 칸으로 이동
  const dialogRef = useRef(null);
  const unitNoInputRef = useRef(null); // 열릴 때 첫 포커스(호실 번호)
  // 열린 순간의 입력값 → 닫을 때 바뀐 게 있으면 한 번 더 물어봄 (Esc·✕ 실수로 입력이 사라지지 않게)
  const openedFormRef = useRef(null);
  useEffect(() => {
    openedFormRef.current = showAddUnitModal ? JSON.stringify(newUnitForm) : null;
    // 열릴 때 한 번만 기록 (입력할 때마다 갱신하지 않음)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAddUnitModal]);

  useEffect(() => {
    if (showAddUnitModal) {
      setStep(1);
      setErrorStep(0);
    }
  }, [showAddUnitModal, newUnitForm.building_id]);

  // 단계가 바뀌면 맨 위부터 보이게 (특정 칸으로 갈 때는 아래 효과가 이어서 그 칸으로 스크롤)
  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [step]);

  // 빈 필수 칸으로 포커스·스크롤 (단계가 바뀌면 그 단계가 그려진 뒤 실행됨)
  useEffect(() => {
    if (!focusRequest) return;
    const el = dialogRef.current?.querySelector(`[data-field="${focusRequest.field}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'center' });
  }, [focusRequest]);

  if (!showAddUnitModal) return null;

  async function requestClose() {
    if (savingNewUnit) return;
    const changed =
      openedFormRef.current !== null && openedFormRef.current !== JSON.stringify(newUnitForm);
    if (changed) {
      const ok = await showConfirm({
        title: '입력 중인 내용이 있어요',
        message: '창을 닫으면 지금까지 입력한 호실·계약 내용이 사라집니다. 닫을까요?',
        confirmLabel: '닫기',
        cancelLabel: '계속 입력',
      });
      if (!ok) return;
    }
    onClose();
  }

  // 이미 등록된 공실에 새 계약만 붙이는 경우: 건물·호실·상태는 고정
  const isExistingUnit = Boolean(newUnitForm.existing_unit_id);
  const isLeased = newUnitForm.unit_status === 'leased';
  const isPreBilling = newUnitForm.invoice_timing === 'pre_billing';
  const isDirectMaint = Boolean(newUnitForm.direct_maintenance_fee);
  const hasFeeItems = (newUnitForm.fee_items || []).length > 0;

  // 항목이 있으면 총액은 항목 합계로 자동 계산 (모두 지우면 마지막 합계를 총액으로 남김)
  function handleFeeItemsChange(nextItems) {
    setNewUnitForm((prev) => ({
      ...prev,
      fee_items: nextItems,
      maintenance_fee: nextItems.length ? String(sumFeeItems(nextItems)) : prev.maintenance_fee,
    }));
  }
  const totalSteps = isLeased ? 5 : 1;

  const selectedBuilding = buildings.find((b) => b.id === newUnitForm.building_id);
  const displayMaint = isDirectMaint ? 0 : Number(newUnitForm.maintenance_fee || 0);
  const displayRent = Number(newUnitForm.monthly_rent || 0);
  const displayDeposit = Number(newUnitForm.deposit || 0);
  // 화면 표시용 계약 기간 (시작일~만기일 기준. 1년/2년 선택 시 해당 기간)
  const newTermMonths =
    newUnitForm.contract_date && newUnitForm.end_date
      ? getTermMonthsBetween(newUnitForm.contract_date, newUnitForm.end_date)
      : null;
  const newTermLabel = newTermMonths ? formatLeaseTermLabel(newTermMonths) : '';
  const billingPreview = calcBillingAmounts({
    rent: displayRent,
    maintenanceFee: displayMaint,
    vatMode: newUnitForm.vat_mode || 'separate',
  });

  function adjustAmount(field, delta) {
    setNewUnitForm((prev) => {
      const current = Number(prev[field] || 0);
      const safeCurrent = Number.isNaN(current) ? 0 : current;
      const next = Math.max(0, safeCurrent + delta);
      return {
        ...prev,
        [field]: next === 0 ? '' : String(next),
      };
    });
  }

  function resetAmount(field) {
    setNewUnitForm((prev) => ({
      ...prev,
      [field]: '',
    }));
  }

  function handleToggleDirectMaintenance() {
    setNewUnitForm((prev) => {
      const nextDirect = !prev.direct_maintenance_fee;
      return {
        ...prev,
        direct_maintenance_fee: nextDirect,
        maintenance_fee: nextDirect ? '0' : prev.maintenance_fee,
      };
    });
  }

  function handleSelectStatus(nextStatus) {
    setErrorStep(0);
    setNewUnitForm((prev) => ({
      ...prev,
      unit_status: nextStatus,
    }));
    if (nextStatus === 'vacant' && step > 1) {
      setStep(1);
    }
  }

  // 빈 필수 칸이 있으면 칸마다 바로 아래에 안내하고 첫 칸으로 이동
  function validateStep(targetStep) {
    const missing = getMissingUnitFields(newUnitForm, targetStep);
    if (missing.length === 0) return true;
    setErrorStep(targetStep);
    setFocusRequest({ field: missing[0] });
    return false;
  }

  // 칸을 채우면 안내가 바로 사라짐
  const shownErrors = errorStep === step ? getMissingUnitFields(newUnitForm, step) : [];
  const errorProps = (field) =>
    shownErrors.includes(field)
      ? { 'aria-invalid': true, 'aria-describedby': `add-unit-error-${field}` }
      : {};
  const borderClass = (field) =>
    shownErrors.includes(field) ? 'border-red-500 ring-2 ring-red-200' : 'border-slate-300';
  const renderError = (field) =>
    shownErrors.includes(field) ? (
      <p
        id={`add-unit-error-${field}`}
        role="alert"
        className="mt-1.5 text-[15px] font-semibold text-red-600"
      >
        {UNIT_FIELD_ERRORS[field]}
      </p>
    ) : null;

  // 1단계부터 lastStep까지 확인하고, 빈 필수 칸이 있으면 그 단계로 이동
  function validateThrough(lastStep) {
    for (let s = 1; s <= lastStep; s += 1) {
      if (!validateStep(s)) {
        setStep(s);
        return false;
      }
    }
    return true;
  }

  function goToStep(targetStep) {
    setErrorStep(0);
    if (validateThrough(targetStep - 1)) setStep(targetStep);
  }

  function handleNextStepClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (step < totalSteps) goToStep(step + 1);
  }

  function handlePrevStepClick(e) {
    e.preventDefault();
    e.stopPropagation();
    setErrorStep(0);
    setStep((prev) => Math.max(1, prev - 1));
  }

  function handleFormKeyDown(e) {
    if (e.key === 'Enter' && e.target?.tagName !== 'TEXTAREA') {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    e.stopPropagation();
    if (savingNewUnit) return;

    // 임대 중일 때는 마지막 단계(최종 검토)에서만 실제 저장 허용
    if (step < totalSteps) {
      handleNextStepClick(e);
      return;
    }

    if (!validateThrough(totalSteps)) return;

    onSubmit(e);
  }

  const stepsMeta = isLeased
    ? [
        { num: 1, label: '호실·상태' },
        { num: 2, label: '임차인' },
        { num: 3, label: '금액' },
        { num: 4, label: '세무·계약' },
        { num: 5, label: '최종 검토' },
      ]
    : [{ num: 1, label: '호실 정보' }];

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={handleFormSubmit}
        onKeyDown={handleFormKeyDown}
        noValidate
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-unit-modal-title"
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl"
      >
        <DialogKeyboard
          dialogRef={dialogRef}
          onEscape={requestClose}
          busy={savingNewUnit}
          initialFocusRef={unitNoInputRef}
        />
        {/* 헤더 */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-sm font-semibold text-blue-600">{APP_NAME}</span>
            <h2 id="add-unit-modal-title" className="text-lg font-bold text-slate-900">
              {isExistingUnit
                ? `${newUnitForm.unit_no} 새 계약 등록`
                : isOnboardingFlow
                ? '첫 호실 등록하기'
                : isLeased
                ? '신규 호실 · 계약 추가'
                : '신규 호실 (공실) 등록'}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {isLeased
                ? '단계별로 입력한 뒤 마지막 최종 검토 화면에서 한눈에 확인하고 저장합니다.'
                : '호실 번호만 먼저 등록해 두고 나중에 계약을 연결할 수 있습니다.'}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isOnboardingFlow && (
          <div className="bg-blue-50 border border-blue-100 text-blue-900 rounded-2xl px-3.5 py-2.5 text-sm flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>{selectedBuilding?.name || '새 건물'}</strong> 등록 완료! 첫 호실을 추가하면 대시보드가 바로 구성됩니다.
            </span>
          </div>
        )}

        {/* 5단계 진행 스텝퍼 */}
        {isLeased && (
          <div className="grid grid-cols-5 gap-1 bg-slate-100/80 p-1.5 rounded-2xl">
            {stepsMeta.map((s) => {
              const isCurrent = step === s.num;
              const isDone = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => goToStep(s.num)}
                  className={`min-h-[44px] py-2 px-0.5 sm:px-1.5 rounded-xl text-[13px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition cursor-pointer ${
                    isCurrent
                      ? 'bg-white text-blue-700 shadow-xs ring-1 ring-blue-200'
                      : isDone
                      ? 'text-emerald-700 hover:bg-white/60'
                      : 'text-slate-600 hover:bg-white/60'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <span
                      className={`w-5 h-5 rounded-full text-[13px] inline-flex items-center justify-center shrink-0 ${
                        isCurrent ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {s.num}
                    </span>
                  )}
                  <span className="max-w-full text-center leading-tight break-keep">{s.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-3 text-[15px]">
          {/* 1단계: 건물 · 호실 · 상태 선택 */}
          {step === 1 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="add-unit-building" className="block font-semibold text-slate-700 mb-1">건물 선택 *</label>
                  <select
                    id="add-unit-building"
                    data-field="building_id"
                    {...errorProps('building_id')}
                    value={newUnitForm.building_id}
                    onChange={(e) => setNewUnitForm({ ...newUnitForm, building_id: e.target.value })}
                    disabled={isExistingUnit}
                    className={`min-h-[44px] w-full px-3 py-2.5 text-base border rounded-xl focus:outline-none focus:ring-2 ${isExistingUnit ? LOCKED_FIELD_CLASS : `${borderClass('building_id')} bg-white focus:ring-blue-500`}`}
                  >
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  {renderError('building_id')}
                </div>

                <div>
                  <label htmlFor="add-unit-unit-no" className="block font-semibold text-slate-700 mb-1">호실 번호 *</label>
                  <input
                    id="add-unit-unit-no"
                    ref={unitNoInputRef}
                    type="text"
                    placeholder="예: 901호"
                    data-field="unit_no"
                    {...errorProps('unit_no')}
                    value={newUnitForm.unit_no}
                    onChange={(e) => setNewUnitForm({ ...newUnitForm, unit_no: e.target.value })}
                    readOnly={isExistingUnit}
                    aria-describedby={isExistingUnit ? 'add-unit-unit-no-locked' : errorProps('unit_no')['aria-describedby']}
                    className={`min-h-[44px] w-full px-3 py-2.5 text-base border rounded-xl focus:outline-none focus:ring-2 ${isExistingUnit ? LOCKED_FIELD_CLASS : `${borderClass('unit_no')} focus:ring-blue-500`}`}
                  />
                  {isExistingUnit && (
                    <p id="add-unit-unit-no-locked" className="mt-1.5 text-[13px] text-slate-600 break-keep">
                      기존 공실의 새 계약이라 호실 번호는 바꿀 수 없습니다.
                    </p>
                  )}
                  {renderError('unit_no')}
                </div>
              </div>

              {!isExistingUnit && (
              <div>
                <span id="add-unit-status-label" className="block font-semibold text-slate-700 mb-1.5">현재 상태</span>
                <div role="group" aria-labelledby="add-unit-status-label" className="grid grid-cols-2 gap-2">
                  {[
                    {
                      value: 'leased',
                      title: '임대 중',
                      desc: '임차인·보증금·월세·세무 함께 등록',
                    },
                    {
                      value: 'vacant',
                      title: '공실',
                      desc: '호실만 먼저 등록 (추후 계약 연결)',
                    },
                  ].map((opt) => {
                    const active = newUnitForm.unit_status === opt.value;
                    return (
                      <button
                        type="button"
                        key={opt.value}
                        onClick={() => handleSelectStatus(opt.value)}
                        className={`min-h-[44px] p-3 rounded-2xl text-left border transition cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-sm font-extrabold">{opt.title}</div>
                        <div
                          className={`text-[13px] mt-0.5 leading-snug ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              )}

              <div>
                <label htmlFor="add-unit-unit-memo" className="block text-slate-600 mb-1">호실 메모 (선택)</label>
                <input
                  id="add-unit-unit-memo"
                  type="text"
                  placeholder="예: 출입카드 2장 지급, 보증금 300만"
                  value={newUnitForm.unit_memo}
                  onChange={(e) => setNewUnitForm({ ...newUnitForm, unit_memo: e.target.value })}
                  className="min-h-[44px] w-full px-3 py-2 text-base border border-slate-300 rounded-xl"
                />
              </div>
            </>
          )}

          {/* 2단계: 임차인 기본정보 · 납부일 */}
          {isLeased && step === 2 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="add-unit-company-name" className="block font-semibold text-slate-700 mb-1">
                    임차인 상호명 *
                  </label>
                  <input
                    id="add-unit-company-name"
                    type="text"
                    autoFocus
                    placeholder="예: (주)샘플오피스"
                    data-field="company_name"
                    {...errorProps('company_name')}
                    value={newUnitForm.company_name}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, company_name: e.target.value })
                    }
                    className={`min-h-[44px] w-full px-3 py-2 text-base border ${borderClass('company_name')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500`}
                  />
                  {renderError('company_name')}
                </div>
                <div>
                  <label htmlFor="add-unit-tenant-name" className="block font-semibold text-slate-700 mb-1">
                    대표자/담당자 성명 *
                  </label>
                  <input
                    id="add-unit-tenant-name"
                    type="text"
                    placeholder="예: 홍길동"
                    data-field="tenant_name"
                    {...errorProps('tenant_name')}
                    value={newUnitForm.tenant_name}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, tenant_name: e.target.value })
                    }
                    className={`min-h-[44px] w-full px-3 py-2 text-base border ${borderClass('tenant_name')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500`}
                  />
                  {renderError('tenant_name')}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="add-unit-tenant-phone" className="block font-semibold text-slate-700 mb-1">
                    임차인 휴대폰 연락처
                  </label>
                  <input
                    id="add-unit-tenant-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={13}
                    placeholder="010-0000-0000"
                    value={newUnitForm.tenant_phone}
                    onChange={(e) =>
                      setNewUnitForm({
                        ...newUnitForm,
                        tenant_phone: formatPhoneInput(e.target.value),
                      })
                    }
                    className="min-h-[44px] w-full px-3 py-2 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label htmlFor="add-unit-payment-day" className="block font-semibold text-slate-700 mb-1">
                    매월 약정 납부일
                  </label>
                  <select
                    id="add-unit-payment-day"
                    data-field="payment_day"
                    aria-label="매월 약정 납부일"
                    value={newUnitForm.payment_day}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, payment_day: e.target.value })
                    }
                    className="min-h-[44px] w-full px-3 py-2 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">미지정</option>
                    {DAY_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        매월 {d}일
                      </option>
                    ))}
                  </select>
                  {!newUnitForm.payment_day && (
                    <p className="mt-1.5 text-[15px] text-amber-800 leading-snug break-keep">
                      {NO_PAYMENT_DAY_NOTICE}
                    </p>
                  )}
                </div>
              </div>

            </>
          )}

          {/* 3단계: 보증금 · 임대료 · 관리비 */}
          {isLeased && step === 3 && (
            <>
              <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">보증금 · 임대료 · 관리비</span>
                  <span className="text-[13px] text-slate-500">단위 버튼 또는 직접 입력</span>
                </div>

                {/* 보증금 */}
                <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="add-unit-deposit" className="font-semibold text-slate-700">보증금 (원)</label>
                    <span className="text-sm font-bold text-blue-700 tabular-nums">
                      {formatKoreanAmountPreview(newUnitForm.deposit)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="add-unit-deposit"
                      {...AMOUNT_INPUT_PROPS}
                      aria-label="보증금 (원)"
                      placeholder="0"
                      value={formatAmountInput(newUnitForm.deposit)}
                      onChange={(e) =>
                        setNewUnitForm({ ...newUnitForm, deposit: toAmountDigits(e.target.value) })
                      }
                      className="min-h-[44px] w-full px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => resetAmount('deposit')}
                      className="min-h-[44px] px-2.5 py-2 text-[13px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>0원</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DEPOSIT_STEPS.map((stepItem) => (
                      <button
                        key={stepItem.label}
                        type="button"
                        onClick={() => adjustAmount('deposit', stepItem.delta)}
                        className={`min-h-[44px] px-2.5 py-1 rounded-md text-sm font-semibold border transition cursor-pointer ${
                          stepItem.delta > 0
                            ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {stepItem.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 월 임대료 */}
                <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="add-unit-monthly-rent" className="font-semibold text-slate-700">월 임대료 (원) *</label>
                    <span className="text-sm font-bold text-blue-700 tabular-nums">
                      {formatKoreanAmountPreview(newUnitForm.monthly_rent)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="add-unit-monthly-rent"
                      {...AMOUNT_INPUT_PROPS}
                      aria-label="월 임대료 (원)"
                      placeholder="예: 350,000"
                      data-field="monthly_rent"
                      {...errorProps('monthly_rent')}
                      value={formatAmountInput(newUnitForm.monthly_rent)}
                      onChange={(e) =>
                        setNewUnitForm({ ...newUnitForm, monthly_rent: toAmountDigits(e.target.value) })
                      }
                      className={`min-h-[44px] w-full px-3 py-2 text-base bg-slate-50 border ${borderClass('monthly_rent')} rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500`}
                    />
                    <button
                      type="button"
                      onClick={() => resetAmount('monthly_rent')}
                      className="min-h-[44px] px-2.5 py-2 text-[13px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>0원</span>
                    </button>
                  </div>
                  {renderError('monthly_rent')}
                  <div className="grid grid-cols-3 gap-1.5">
                    {RENT_STEPS.map((stepItem) => (
                      <button
                        key={stepItem.label}
                        type="button"
                        onClick={() => adjustAmount('monthly_rent', stepItem.delta)}
                        className={`min-h-[44px] px-2.5 py-1 rounded-md text-sm font-semibold border transition cursor-pointer ${
                          stepItem.delta > 0
                            ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {stepItem.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 월 관리비 */}
                <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="add-unit-maintenance-fee" className="font-semibold text-slate-700">월 관리비 (원)</label>
                    <span className="text-sm font-bold text-slate-700 tabular-nums">
                      {isDirectMaint
                        ? '임차인 직접 납부 (0원)'
                        : formatKoreanAmountPreview(newUnitForm.maintenance_fee)}
                    </span>
                  </div>

                  {!isDirectMaint && hasFeeItems && (
                    <p className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-lg">
                      <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>항목 합계로 자동 계산 · {formatAmountInput(newUnitForm.maintenance_fee || 0)}원</span>
                    </p>
                  )}
                  {!isDirectMaint && !hasFeeItems && (
                    <>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="add-unit-maintenance-fee"
                          {...AMOUNT_INPUT_PROPS}
                          aria-label="월 관리비 (원)"
                          placeholder="0"
                          value={formatAmountInput(newUnitForm.maintenance_fee)}
                          onChange={(e) =>
                            setNewUnitForm({
                              ...newUnitForm,
                              maintenance_fee: toAmountDigits(e.target.value),
                            })
                          }
                          className="min-h-[44px] w-full px-3 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => resetAmount('maintenance_fee')}
                          className="min-h-[44px] px-2.5 py-2 text-[13px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>0원</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MAINT_STEPS.map((stepItem) => (
                          <button
                            key={stepItem.label}
                            type="button"
                            onClick={() => adjustAmount('maintenance_fee', stepItem.delta)}
                            className={`min-h-[44px] px-2.5 py-1 rounded-md text-sm font-semibold border transition cursor-pointer ${
                              stepItem.delta > 0
                                ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {stepItem.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {!isDirectMaint && (
                    <FeeItemsEditor
                      items={newUnitForm.fee_items || []}
                      onChange={handleFeeItemsChange}
                      noticeEnabled={newUnitForm.notice_fee_items}
                      onNoticeChange={(checked) => setNewUnitForm((prev) => ({ ...prev, notice_fee_items: checked }))}
                      currentTotal={newUnitForm.maintenance_fee}
                    />
                  )}

                  <label className="min-h-[44px] flex items-center gap-2 pt-0.5 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={hasFeeItems}
                      checked={isDirectMaint}
                      onChange={handleToggleDirectMaintenance}
                      className="w-5 h-5 shrink-0 rounded text-blue-600"
                    />
                    <span className="text-sm font-medium text-slate-600">
                      임차인 직접 납부 (0원) — 관리비 별도 청구·수납 없음
                      {hasFeeItems && (
                        <span className="block text-[13px] text-slate-500">항목을 지우면 선택할 수 있어요</span>
                      )}
                    </span>
                  </label>
                </div>
              </div>
            </>
          )}

          {/* 4단계: 세무·계약 조건 입력 */}
          {isLeased && step === 4 && (
            <>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>세금계산서 · 계약 조건 입력</span>
                </div>
                <p className="text-[13px] text-slate-500 leading-relaxed">
                  사업자번호나 세금계산서 이메일이 아직 없어도 다음 단계로 넘어갈 수 있으며, 추후 호실 상세에서 언제든 추가할 수 있습니다.
                </p>
              </div>

              <div>
                <span id="add-unit-vat-mode-label" className="block font-semibold text-slate-700 mb-1">부가세(VAT) 기준</span>
                <div role="group" aria-labelledby="add-unit-vat-mode-label" className="grid grid-cols-2 gap-1.5">
                  {[
                    { value: 'separate', label: 'VAT 별도 (+10%)' },
                    { value: 'inclusive', label: 'VAT 포함 (역산)' },
                  ].map((vm) => (
                    <button
                      type="button"
                      key={vm.value}
                      onClick={() => setNewUnitForm({ ...newUnitForm, vat_mode: vm.value })}
                      className={`min-h-[44px] px-1 py-2 leading-tight break-keep rounded-xl font-semibold border transition cursor-pointer ${
                        newUnitForm.vat_mode === vm.value
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {vm.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-sm text-slate-600">
                  {newUnitForm.vat_mode === 'inclusive' ? TERM_HINTS.vat_inclusive : TERM_HINTS.vat_separate}
                </p>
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
                      onClick={() =>
                        setNewUnitForm({
                          ...newUnitForm,
                          invoice_timing: opt.value,
                          invoice_issue_day:
                            opt.value === 'pre_billing'
                              ? newUnitForm.invoice_issue_day || '10'
                              : newUnitForm.invoice_issue_day,
                        })
                      }
                      className={`min-h-[44px] px-1 py-2 leading-tight break-keep rounded-xl font-semibold border transition cursor-pointer ${
                        (newUnitForm.invoice_timing || 'after_payment') === opt.value
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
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
                    <label htmlFor="add-unit-invoice-issue-day" className="block text-indigo-900 font-semibold mb-1">
                      매월 청구 세금계산서 발행일
                    </label>
                    <select
                      id="add-unit-invoice-issue-day"
                      value={newUnitForm.invoice_issue_day || '10'}
                      onChange={(e) =>
                        setNewUnitForm({ ...newUnitForm, invoice_issue_day: e.target.value })
                      }
                      className="min-h-[44px] w-full px-3 py-2 text-base border border-indigo-200 rounded-xl bg-white"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="add-unit-business-reg-no" className="block text-slate-600 mb-1">사업자등록번호</label>
                  <input
                    id="add-unit-business-reg-no"
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="000-00-00000"
                    value={newUnitForm.business_reg_no}
                    onChange={(e) =>
                      setNewUnitForm({
                        ...newUnitForm,
                        business_reg_no: formatBusinessRegNoInput(e.target.value),
                      })
                    }
                    className="min-h-[44px] w-full px-3 py-2 text-base border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="add-unit-tax-email" className="block font-semibold text-slate-700 mb-1">
                    세금계산서 수신 이메일
                  </label>
                  <input
                    id="add-unit-tax-email"
                    type="email"
                    placeholder="tax@company.com"
                    value={newUnitForm.tax_email}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, tax_email: e.target.value })
                    }
                    className="min-h-[44px] w-full px-3 py-2 text-base border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <span id="add-unit-contract-term-label" className="block text-slate-600 mb-1">계약 기간</span>
                <div role="group" aria-labelledby="add-unit-contract-term-label" className="grid grid-cols-3 gap-1.5">
                  {LEASE_TERM_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setNewUnitForm((prev) => ({
                          ...prev,
                          contract_term: opt.key,
                          end_date:
                            opt.months && prev.contract_date
                              ? getTermEndDateStr(prev.contract_date, opt.months) || prev.end_date
                              : prev.end_date,
                        }))
                      }
                      className={`min-h-[44px] py-2 text-[15px] font-semibold rounded-xl border transition cursor-pointer ${
                        newUnitForm.contract_term === opt.key
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label htmlFor="add-unit-contract-date" className="block text-slate-600 mb-1">계약 시작일</label>
                  <input
                    id="add-unit-contract-date"
                    type="date"
                    value={newUnitForm.contract_date}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setNewUnitForm((prev) => {
                        const preset = LEASE_TERM_OPTIONS.find(
                          (opt) => opt.key === prev.contract_term && opt.months
                        );
                        return {
                          ...prev,
                          contract_date: nextStart,
                          end_date:
                            preset && nextStart
                              ? getTermEndDateStr(nextStart, preset.months) || ''
                              : prev.end_date,
                        };
                      });
                    }}
                    className="min-h-[44px] w-full px-2.5 py-2 text-base border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="add-unit-end-date" className="block text-slate-600 mb-1">
                    {getEndDateLabel(newUnitForm.contract_term)}
                  </label>
                  <input
                    id="add-unit-end-date"
                    type="date"
                    value={newUnitForm.end_date}
                    onChange={(e) =>
                      // 만기일을 직접 바꾸면 '직접 입력' 기간으로 전환
                      setNewUnitForm({
                        ...newUnitForm,
                        contract_term: 'custom',
                        end_date: e.target.value,
                      })
                    }
                    className="min-h-[44px] w-full px-2.5 py-2 text-base border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="add-unit-move-in-date" className="block text-slate-600 mb-1">입주일 (선택)</label>
                  <input
                    id="add-unit-move-in-date"
                    type="date"
                    value={newUnitForm.move_in_date}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, move_in_date: e.target.value })
                    }
                    className="min-h-[44px] w-full px-2.5 py-2 text-base border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="text-[13px] text-teal-700 bg-teal-50/70 px-2.5 py-1.5 rounded-lg break-keep">
                {newTermLabel ? (
                  <>
                    {`${
                      isPresetTermMonths(newTermMonths)
                        ? `${newTermLabel} 계약`
                        : `계약 기간 ${newTermLabel} (직접 입력)`
                    } · 만기 전 별도 언급이 없으면 ${formatLeaseTermLabel(
                      IMPLIED_RENEWAL_MONTHS
                    )} 단위로 묵시적 갱신 처리됩니다. (`}
                    <span className="whitespace-nowrap">{RENEWAL_REFERENCE_NOTE}</span>)
                  </>
                ) : (
                  '만기일은 계약 시작일 이후로 입력해 주세요. (미입력 시 1년 계약으로 저장)'
                )}
                <p className="mt-1 text-sm">묵시적 갱신: {TERM_HINTS.renewal}</p>
              </div>
            </>
          )}

          {/* 5단계: 최종 검토 화면 (읽기 전용 요약 + 단계별 바로 수정) */}
          {isLeased && step === 5 && (
            <div className="space-y-2.5">
              <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-3 flex items-start gap-2.5">
                <ClipboardCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-blue-950">입력하신 내용을 마지막으로 확인해 주세요</div>
                  <p className="text-[13px] text-blue-800 mt-0.5">
                    수정이 필요한 항목은 각 섹션 우측의 <strong>수정</strong> 버튼을 눌러 바로 고칠 수 있습니다.
                  </p>
                </div>
              </div>

              {/* 1단계 요약 카드 */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">1. 호실 · 상태</span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-[44px] min-w-[44px] justify-end inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>수정</span>
                  </button>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">건물 · 호실</span>
                  <span className="font-semibold text-slate-900 text-right min-w-0 break-words">
                    {selectedBuilding?.name || '-'} · {newUnitForm.unit_no || '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">등록 상태</span>
                  <span className="font-semibold text-emerald-700 text-right min-w-0 break-words">임대 중 (계약 동시 등록)</span>
                </div>
                {newUnitForm.unit_memo.trim() && (
                  <div className="flex justify-between gap-3 text-slate-600">
                    <span className="shrink-0">호실 메모</span>
                    <span className="font-medium text-slate-800 text-right truncate">
                      {newUnitForm.unit_memo}
                    </span>
                  </div>
                )}
              </div>

              {/* 2단계 요약 카드 */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">2. 임차인</span>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="min-h-[44px] min-w-[44px] justify-end inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>수정</span>
                  </button>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">상호 · 담당자</span>
                  <span className="font-semibold text-slate-900 text-right min-w-0 break-words">
                    {newUnitForm.company_name || '-'} · {newUnitForm.tenant_name || '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">연락처 · 납부일</span>
                  <span className="font-semibold text-slate-900 text-right min-w-0 break-words">
                    {newUnitForm.tenant_phone || '미입력'} ·{' '}
                    {newUnitForm.payment_day ? `매월 ${newUnitForm.payment_day}일` : '미지정'}
                  </span>
                </div>
              </div>

              {/* 3단계 요약 카드 */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">3. 임대 조건</span>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="min-h-[44px] min-w-[44px] justify-end inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>수정</span>
                  </button>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">보증금</span>
                  <span className="font-semibold text-slate-900 text-right min-w-0 break-words tabular-nums">
                    {displayDeposit.toLocaleString()}원 ({formatKoreanAmountPreview(displayDeposit)})
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">월 임대료 · 관리비</span>
                  <span className="font-semibold text-slate-900 text-right min-w-0 break-words tabular-nums">
                    {displayRent.toLocaleString()}원 /{' '}
                    {isDirectMaint ? '직접납부 (0원)' : `${displayMaint.toLocaleString()}원`}
                  </span>
                </div>
                <div className="pt-1.5 mt-1 border-t border-slate-200/80 flex justify-between items-center">
                  <span className="font-bold text-slate-700">
                    매월 청구 합계 ({newUnitForm.vat_mode === 'inclusive' ? 'VAT 포함' : 'VAT 별도'})
                  </span>
                  <span className="text-[15px] font-extrabold text-blue-700 tabular-nums">
                    {billingPreview.totalAmount.toLocaleString()}원
                  </span>
                </div>
              </div>

              {/* 4단계 요약 카드 */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">4. 세무 · 계약 일정</span>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="min-h-[44px] min-w-[44px] justify-end inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>수정</span>
                  </button>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">세금계산서 발행</span>
                  <span className="font-semibold text-indigo-700 text-right min-w-0 break-words">
                    {isPreBilling
                      ? `선청구 발행 (매월 ${newUnitForm.invoice_issue_day || 10}일)`
                      : '입금 확인 후 발행'}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">사업자번호</span>
                  <span className="font-semibold text-slate-900 text-right min-w-0 break-words">
                    {newUnitForm.business_reg_no || '미입력 (추후 등록 가능)'}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">계산서 이메일</span>
                  <span className="font-semibold text-slate-900 text-right min-w-0 break-words">
                    {newUnitForm.tax_email || '미입력 (추후 등록 가능)'}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span className="shrink-0">계약 기간</span>
                  <span className="font-semibold text-slate-900 text-right min-w-0 break-words tabular-nums">
                    {formatDateLong(newUnitForm.contract_date, undefined, '-')} ~{' '}
                    {formatDateLong(newUnitForm.end_date, undefined, '-')}
                    {newTermLabel ? ` (${newTermLabel})` : ''}
                  </span>
                </div>
                {newUnitForm.move_in_date && (
                  <div className="flex justify-between gap-3 text-slate-600">
                    <span className="shrink-0">입주일</span>
                    <span className="font-semibold text-slate-900 text-right min-w-0 break-words tabular-nums">
                      {formatDateLong(newUnitForm.move_in_date)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 저장 직전 안내: 납부일 없이도 등록은 가능 */}
        {isLeased && step === 5 && !newUnitForm.payment_day && (
          <div
            data-testid="no-payment-day-notice"
            className="flex items-start gap-2 bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl p-3.5 text-[15px] leading-relaxed break-keep"
          >
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-bold">매월 납부일이 정해지지 않았어요</p>
              <p className="mt-0.5">
                {NO_PAYMENT_DAY_NOTICE} 이대로 등록하고 나중에 호실 상세에서 정해도 됩니다.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                  setFocusRequest({ field: 'payment_day' });
                }}
                className="mt-2 min-h-[44px] px-4 bg-white border border-amber-400 text-amber-900 text-[15px] font-bold rounded-xl cursor-pointer"
              >
                납부일 정하기
              </button>
            </div>
          </div>
        )}

        {/* 하단 버튼 영역 */}
        <div className="flex items-center gap-2 pt-1">
          {step > 1 && (
            <button
              type="button"
              onClick={handlePrevStepClick}
              className="min-h-[44px] px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[15px] font-bold rounded-xl transition cursor-pointer shrink-0"
            >
              이전
            </button>
          )}

          {isLeased && step < totalSteps ? (
            <button
              type="button"
              onClick={handleNextStepClick}
              className="flex-1 min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 text-white text-[15px] font-bold rounded-xl transition cursor-pointer"
            >
              {step === 4 ? '입력 내용 검토하기 (4/5)' : `다음 단계 (${step}/${totalSteps})`}
            </button>
          ) : (
            <button
              type="submit"
              disabled={savingNewUnit}
              className="flex-1 min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white text-[15px] font-bold rounded-xl transition cursor-pointer"
            >
              {savingNewUnit
                ? '저장 중...'
                : isLeased
                ? '최종 확인 및 등록하기'
                : '공실로 등록하기'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}