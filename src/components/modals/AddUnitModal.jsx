import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { APP_NAME, DAY_OPTIONS } from '../../lib/supabase';
import { addYearsToDateStr, formatKoreanAmountPreview } from '../../utils/leaseHelpers';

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
  onClose,
  onSubmit,
}) {
  if (!showAddUnitModal) return null;

  const isLeased = newUnitForm.unit_status === 'leased';
  const isPreBilling = newUnitForm.invoice_timing === 'pre_billing';
  const isDirectMaint = Boolean(newUnitForm.direct_maintenance_fee);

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

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
            <h2 className="text-lg font-bold text-slate-900">
              {isLeased ? '신규 호실 · 계약 추가' : '신규 호실 (공실) 등록'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isLeased
                ? '호실과 임대 계약 정보를 함께 등록합니다.'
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

        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">건물 선택 *</label>
              <select
                value={newUnitForm.building_id}
                onChange={(e) => setNewUnitForm({ ...newUnitForm, building_id: e.target.value })}
                required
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
                required
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">현재 상태</label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { value: 'leased', label: '임대 중 (계약 등록)' },
                { value: 'vacant', label: '공실로 등록' },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => setNewUnitForm({ ...newUnitForm, unit_status: opt.value })}
                  className={`min-h-[40px] py-2 rounded-xl font-semibold border transition cursor-pointer ${
                    newUnitForm.unit_status === opt.value
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {isLeased && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    임차인 상호명 *
                  </label>
                  <input
                    type="text"
                    placeholder="예: (주)동탄테크"
                    value={newUnitForm.company_name}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, company_name: e.target.value })
                    }
                    required={isLeased}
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
                    required={isLeased}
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
                    placeholder="010-0000-0000"
                    value={newUnitForm.tenant_phone}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, tenant_phone: e.target.value })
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
                      required={isLeased}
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
                    placeholder="000-00-00000"
                    value={newUnitForm.business_reg_no}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, business_reg_no: e.target.value })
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
                      const suggestedEnd = nextStart
                        ? addYearsToDateStr(nextStart, 1) || ''
                        : '';
                      setNewUnitForm({
                        ...newUnitForm,
                        contract_date: nextStart,
                        end_date: suggestedEnd,
                      });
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
            </>
          )}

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
        </div>

        <button
          type="submit"
          disabled={savingNewUnit}
          className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition cursor-pointer"
        >
          {savingNewUnit
            ? '저장 중...'
            : isLeased
            ? '호실·계약 등록하기'
            : '공실로 등록하기'}
        </button>
      </form>
    </div>
  );
}