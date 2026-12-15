import React, { useEffect, useState } from 'react';
import { X, RotateCcw, CheckCircle2, Sparkles } from 'lucide-react';
import { APP_NAME, DAY_OPTIONS } from '../../lib/supabase';
import {
  addYearsToDateStr,
  formatKoreanAmountPreview,
  formatPhoneInput,
  formatBusinessRegNoInput,
} from '../../utils/leaseHelpers';

const DEPOSIT_STEPS = [
  { label: '+1천만', delta: 10000000 },
  { label: '+100만', delta: 1000000 },
  { label: '+10만', delta: 100000 },
  { label: '-100만', delta: -1000000 },
  { label: '-10만', delta: -100000 },
];

const RENT_STEPS = [
  { label: '+100만', delta: 1000000 },
  { label: '+10만', delta: 100000 },
  { label: '+1만', delta: 10000 },
  { label: '-10만', delta: -100000 },
  { label: '-1만', delta: -10000 },
];

const MAINT_STEPS = [
  { label: '+10만', delta: 100000 },
  { label: '+1만', delta: 10000 },
  { label: '-1만', delta: -10000 },
];

export default function AddUnitModal({
  showAddUnitModal,
  buildings,
  newUnitForm,
  setNewUnitForm,
  currentMonthLabel,
  savingNewUnit,
  isOnboardingFlow = false,
  onClose,
  onSubmit,
}) {
  const [step, setStep] = useState(1);
  const [stepError, setStepError] = useState('');

  useEffect(() => {
    if (showAddUnitModal) {
      setStep(1);
      setStepError('');
    }
  }, [showAddUnitModal, newUnitForm.building_id]);

  if (!showAddUnitModal) return null;

  const isLeased = newUnitForm.unit_status === 'leased';
  const isPreBilling = newUnitForm.invoice_timing === 'pre_billing';
  const isDirectMaint = Boolean(newUnitForm.direct_maintenance_fee);
  const totalSteps = isLeased ? 3 : 1;

  const selectedBuilding = buildings.find((b) => b.id === newUnitForm.building_id);
  const displayMaint = isDirectMaint ? 0 : Number(newUnitForm.maintenance_fee || 0);
  const displayRent = Number(newUnitForm.monthly_rent || 0);
  const displayDeposit = Number(newUnitForm.deposit || 0);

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
    setStepError('');
    setNewUnitForm((prev) => ({
      ...prev,
      unit_status: nextStatus,
    }));
    if (nextStatus === 'vacant' && step > 1) {
      setStep(1);
    }
  }

  function handleNextStep() {
    setStepError('');
    if (step === 1) {
      if (!newUnitForm.building_id) {
        setStepError('건물을 선택해 주세요.');
        return;
      }
      if (!newUnitForm.unit_no.trim()) {
        setStepError('호실 번호를 입력해 주세요. (예: 901호)');
        return;
      }
      if (isLeased) {
        setStep(2);
      }
      return;
    }

    if (step === 2) {
      if (!newUnitForm.company_name.trim()) {
        setStepError('임차인 상호명을 입력해 주세요.');
        return;
      }
      if (!newUnitForm.tenant_name.trim()) {
        setStepError('대표자/담당자 성명을 입력해 주세요.');
        return;
      }
      if (newUnitForm.monthly_rent === '' || Number(newUnitForm.monthly_rent) < 0) {
        setStepError('월 임대료를 입력해 주세요.');
        return;
      }
      setStep(3);
    }
  }

  function handlePrevStep() {
    setStepError('');
    setStep((prev) => Math.max(1, prev - 1));
  }

  function handleFormSubmit(e) {
    if (!newUnitForm.building_id || !newUnitForm.unit_no.trim()) {
      e.preventDefault();
      setStep(1);
      setStepError('건물과 호실 번호를 먼저 입력해 주세요.');
      return;
    }

    if (isLeased) {
      if (!newUnitForm.company_name.trim() || !newUnitForm.tenant_name.trim()) {
        e.preventDefault();
        setStep(2);
        setStepError('임차인 상호명과 담당자 성명을 입력해 주세요.');
        return;
      }
      if (newUnitForm.monthly_rent === '') {
        e.preventDefault();
        setStep(2);
        setStepError('월 임대료를 입력해 주세요.');
        return;
      }
    }

    onSubmit(e);
  }

  const stepsMeta = isLeased
    ? [
        { num: 1, label: '호실·상태' },
        { num: 2, label: '임차인·금액' },
        { num: 3, label: '세무·검토' },
      ]
    : [{ num: 1, label: '호실 정보' }];

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={handleFormSubmit}
        noValidate
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl"
      >
        {/* 헤더 */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
            <h2 className="text-lg font-bold text-slate-900">
              {isOnboardingFlow
                ? '첫 호실 등록하기'
                : isLeased
                ? '신규 호실 · 계약 추가'
                : '신규 호실 (공실) 등록'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isLeased
                ? '단계별로 입력하면 빠르고 정확하게 등록할 수 있습니다.'
                : '호실 번호만 먼저 등록해 두고 나중에 계약을 연결할 수 있습니다.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isOnboardingFlow && (
          <div className="bg-blue-50 border border-blue-100 text-blue-900 rounded-2xl px-3.5 py-2.5 text-xs flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>{selectedBuilding?.name || '새 건물'}</strong> 등록 완료! 첫 호실을 추가하면 대시보드가 바로 구성됩니다.
            </span>
          </div>
        )}

        {/* 단계별 진행 스텝퍼 */}
        {isLeased && (
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100/80 p-1.5 rounded-2xl">
            {stepsMeta.map((s) => {
              const isCurrent = step === s.num;
              const isDone = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    setStepError('');
                    setStep(s.num);
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isCurrent
                      ? 'bg-white text-blue-700 shadow-xs ring-1 ring-blue-200'
                      : isDone
                      ? 'text-emerald-700 hover:bg-white/60'
                      : 'text-slate-500 hover:bg-white/60'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span
                      className={`w-4 h-4 rounded-full text-[10px] inline-flex items-center justify-center ${
                        isCurrent ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {s.num}
                    </span>
                  )}
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {stepError && (
          <div className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-xl">
            {stepError}
          </div>
        )}

        <div className="space-y-3 text-xs">
          {/* 1단계: 건물 · 호실 · 상태 선택 */}
          {step === 1 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">건물 선택 *</label>
                  <select
                    value={newUnitForm.building_id}
                    onChange={(e) => setNewUnitForm({ ...newUnitForm, building_id: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">호실 번호 *</label>
                  <input
                    type="text"
                    autoFocus
                    placeholder="예: 901호"
                    value={newUnitForm.unit_no}
                    onChange={(e) => setNewUnitForm({ ...newUnitForm, unit_no: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">현재 상태</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      value: 'leased',
                      title: '임대 중',
                      desc: '임차인·보증금·월세 함께 등록',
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
                        className={`p-3 rounded-2xl text-left border transition cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{opt.title}</div>
                        <div
                          className={`text-[11px] mt-0.5 leading-snug ${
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

              <div>
                <label className="block text-slate-600 mb-1">호실 메모 (선택)</label>
                <input
                  type="text"
                  placeholder="예: 출입카드 2장 지급, 보증금 300만"
                  value={newUnitForm.unit_memo}
                  onChange={(e) => setNewUnitForm({ ...newUnitForm, unit_memo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            </>
          )}

          {/* 2단계: 임차인 기본정보 · 보증금/임대료/관리비 */}
          {isLeased && step === 2 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    임차인 상호명 *
                  </label>
                  <input
                    type="text"
                    autoFocus
                    placeholder="예: (주)동탄테크"
                    value={newUnitForm.company_name}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, company_name: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    대표자/담당자 성명 *
                  </label>
                  <input
                    type="text"
                    placeholder="예: 홍길동"
                    value={newUnitForm.tenant_name}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, tenant_name: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    임차인 휴대폰 연락처
                  </label>
                  <input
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    매월 약정 납부일
                  </label>
                  <select
                    value={newUnitForm.payment_day}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, payment_day: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">미지정</option>
                    {DAY_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        매월 {d}일
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 보증금 · 임대료 · 관리비 */}
              <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">보증금 · 임대료 · 관리비</span>
                  <span className="text-[11px] text-slate-500">단위 버튼 또는 직접 입력</span>
                </div>

                {/* 보증금 */}
                <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-semibold text-slate-700">보증금 (원)</label>
                    <span className="text-xs font-bold text-blue-700 tabular-nums">
                      {formatKoreanAmountPreview(newUnitForm.deposit)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="10000"
                      placeholder="0"
                      value={newUnitForm.deposit}
                      onChange={(e) => setNewUnitForm({ ...newUnitForm, deposit: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => resetAmount('deposit')}
                      className="px-2 py-2 text-[11px] font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>0원</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {DEPOSIT_STEPS.map((step) => (
                      <button
                        key={step.label}
                        type="button"
                        onClick={() => adjustAmount('deposit', step.delta)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
                          step.delta > 0
                            ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {step.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 월 임대료 */}
                <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-semibold text-slate-700">월 임대료 (원) *</label>
                    <span className="text-xs font-bold text-blue-700 tabular-nums">
                      {formatKoreanAmountPreview(newUnitForm.monthly_rent)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="10000"
                      placeholder="예: 350000"
                      value={newUnitForm.monthly_rent}
                      onChange={(e) =>
                        setNewUnitForm({ ...newUnitForm, monthly_rent: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => resetAmount('monthly_rent')}
                      className="px-2 py-2 text-[11px] font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>0원</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {RENT_STEPS.map((step) => (
                      <button
                        key={step.label}
                        type="button"
                        onClick={() => adjustAmount('monthly_rent', step.delta)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
                          step.delta > 0
                            ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {step.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 월 관리비 */}
                <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-semibold text-slate-700">월 관리비 (원)</label>
                    <span className="text-xs font-bold text-slate-700 tabular-nums">
                      {isDirectMaint
                        ? '임차인 직접 납부 (0원)'
                        : formatKoreanAmountPreview(newUnitForm.maintenance_fee)}
                    </span>
                  </div>

                  {!isDirectMaint && (
                    <>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          placeholder="0"
                          value={newUnitForm.maintenance_fee}
                          onChange={(e) =>
                            setNewUnitForm({ ...newUnitForm, maintenance_fee: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => resetAmount('maintenance_fee')}
                          className="px-2 py-2 text-[11px] font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>0원</span>
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {MAINT_STEPS.map((step) => (
                          <button
                            key={step.label}
                            type="button"
                            onClick={() => adjustAmount('maintenance_fee', step.delta)}
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
                              step.delta > 0
                                ? 'bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {step.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <label className="flex items-center gap-2 pt-0.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isDirectMaint}
                      onChange={handleToggleDirectMaintenance}
                      className="rounded text-blue-600"
                    />
                    <span className="text-[11px] font-medium text-slate-600">
                      임차인 직접 납부 (0원) — 관리비 별도 청구·수납 없음
                    </span>
                  </label>
                </div>
              </div>
            </>
          )}

          {/* 3단계: VAT·세금계산서·계약일정·검토 */}
          {isLeased && step === 3 && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">부가세(VAT) 기준</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { value: 'separate', label: 'VAT 별도 (+10%)' },
                    { value: 'inclusive', label: 'VAT 포함 (역산)' },
                  ].map((vm) => (
                    <button
                      type="button"
                      key={vm.value}
                      onClick={() => setNewUnitForm({ ...newUnitForm, vat_mode: vm.value })}
                      className={`min-h-[38px] py-2 rounded-xl font-semibold border transition cursor-pointer ${
                        newUnitForm.vat_mode === vm.value
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {vm.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-indigo-950">세금계산서 발행 시점</span>
                  <span className="text-[11px] text-indigo-700">
                    {isPreBilling ? '먼저 청구 발행 후 월말 입금' : '입금 확인 후 발행'}
                  </span>
                </div>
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
                      className={`min-h-[38px] py-2 rounded-xl font-semibold border transition cursor-pointer ${
                        (newUnitForm.invoice_timing || 'after_payment') === opt.value
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {isPreBilling && (
                  <div>
                    <label className="block text-indigo-900 font-semibold mb-1">
                      매월 청구 세금계산서 발행일
                    </label>
                    <select
                      value={newUnitForm.invoice_issue_day || '10'}
                      onChange={(e) =>
                        setNewUnitForm({ ...newUnitForm, invoice_issue_day: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-xl bg-white"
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
                  <label className="block text-slate-600 mb-1">사업자등록번호</label>
                  <input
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    세금계산서 수신 이메일
                  </label>
                  <input
                    type="email"
                    placeholder="tax@company.com"
                    value={newUnitForm.tax_email}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, tax_email: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-600 mb-1">계약 시작일</label>
                  <input
                    type="date"
                    value={newUnitForm.contract_date}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setNewUnitForm((prev) => ({
                        ...prev,
                        contract_date: nextStart,
                        end_date:
                          !prev.end_date && nextStart
                            ? addYearsToDateStr(nextStart, 1) || ''
                            : prev.end_date,
                      }));
                    }}
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">1년 만기일</label>
                  <input
                    type="date"
                    value={newUnitForm.end_date}
                    onChange={(e) => setNewUnitForm({ ...newUnitForm, end_date: e.target.value })}
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">입주일 (선택)</label>
                  <input
                    type="date"
                    value={newUnitForm.move_in_date}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, move_in_date: e.target.value })
                    }
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="text-[11px] text-teal-700 bg-teal-50/70 px-2.5 py-1.5 rounded-lg">
                1년 단위 계약 기준 · 만기 전 별도 언급이 없으면 1년 단위로 묵시적 갱신 처리됩니다.
              </div>

              <label className="flex items-center gap-2 bg-purple-50/70 p-2.5 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={newUnitForm.is_prepaid}
                  onChange={(e) =>
                    setNewUnitForm({ ...newUnitForm, is_prepaid: e.target.checked })
                  }
                  className="rounded text-purple-600"
                />
                <span className="text-purple-900 font-medium">
                  선입금 계약 ({currentMonthLabel} 수납 완료로 처리)
                </span>
              </label>

              {/* 등록 전 요약 검토 */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1 text-[11px]">
                <div className="font-bold text-slate-800 mb-1">등록 요약 검토</div>
                <div className="flex justify-between text-slate-600">
                  <span>건물 · 호실</span>
                  <span className="font-semibold text-slate-900">
                    {selectedBuilding?.name || ''} · {newUnitForm.unit_no || '-'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>임차인</span>
                  <span className="font-semibold text-slate-900">
                    {newUnitForm.company_name || '-'} ({newUnitForm.tenant_name || '-'})
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>보증금 / 월세 / 관리비</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {displayDeposit.toLocaleString()}원 / {displayRent.toLocaleString()}원 /{' '}
                    {isDirectMaint ? '직접납부' : `${displayMaint.toLocaleString()}원`}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* 하단 버튼 영역 */}
        <div className="flex items-center gap-2 pt-1">
          {step > 1 && (
            <button
              type="button"
              onClick={handlePrevStep}
              className="min-h-[44px] px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl transition cursor-pointer shrink-0"
            >
              이전
            </button>
          )}

          {isLeased && step < totalSteps ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="flex-1 min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition cursor-pointer"
            >
              다음 단계 ({step}/{totalSteps})
            </button>
          ) : (
            <button
              type="submit"
              disabled={savingNewUnit}
              className="flex-1 min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition cursor-pointer"
            >
              {savingNewUnit
                ? '저장 중...'
                : isLeased
                ? '호실·계약 등록하기'
                : '공실로 등록하기'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}