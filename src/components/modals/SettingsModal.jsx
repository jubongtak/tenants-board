import React, { useRef, useState } from 'react';
import { X, Landmark, MessageSquareText, BellRing, CheckCircle2 } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { SMS_TEMPLATES } from '../../utils/leaseHelpers';
import {
  EXPIRY_LEAD_OPTIONS,
  PAYMENT_LEAD_OPTIONS,
  formatBankAccountText,
} from '../../hooks/useUserSettings';

const INPUT_CLASS =
  'w-full min-h-[44px] px-3 py-2 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500';

function OptionChips({ options, value, onChange, format, ariaLabel }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt)}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-semibold border transition cursor-pointer ${
              active
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {format(opt)}
          </button>
        );
      })}
    </div>
  );
}

// 반복 설정: 입금 계좌 · 기본 안내 문자 템플릿 · 알림 기준일
// 열 때마다 key 로 새로 마운트되어 현재 저장값으로 폼을 채운다.
export default function SettingsModal({ userSettings, isDemoMode, onClose, onSave }) {
  const [form, setForm] = useState(() => ({ ...userSettings }));
  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const accountPreview = formatBankAccountText(form);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef(null);
  // Esc 닫기(저장 중 제외)·Tab 순환·닫힐 때 포커스 복귀 (사이드바에서 열면 ☰ 버튼으로)
  useDialogKeyboard(dialogRef, { onEscape: onClose, busy: saving, inputValue: form });

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        onSubmit={handleSubmit}
        aria-label="반복 설정"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-sm font-semibold text-blue-600">{APP_NAME} · 설정</span>
            <h2 className="text-lg font-bold text-slate-900">반복 설정</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {isDemoMode
                ? '체험 모드에서는 이 화면을 닫거나 체험을 끝내면 사라집니다.'
                : '로그인한 계정에 저장되어 다른 기기에서도 같은 설정이 적용됩니다.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <fieldset className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2 text-[15px]">
          <legend className="sr-only">입금 계좌</legend>
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <Landmark className="w-4 h-4 text-blue-600" />
            입금 계좌
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="block font-semibold text-slate-600">은행</span>
              <input
                type="text"
                value={form.bankName}
                onChange={(e) => update({ bankName: e.target.value })}
                placeholder="예: 국민은행"
                maxLength={30}
                className={INPUT_CLASS}
              />
            </label>
            <label className="space-y-1">
              <span className="block font-semibold text-slate-600">예금주</span>
              <input
                type="text"
                value={form.accountHolder}
                onChange={(e) => update({ accountHolder: e.target.value })}
                placeholder="예: 홍길동"
                maxLength={30}
                className={INPUT_CLASS}
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="block font-semibold text-slate-600">계좌번호</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={form.accountNumber}
              onChange={(e) => update({ accountNumber: e.target.value.replace(/[^0-9-\s]/g, '') })}
              placeholder="숫자와 - 만 입력"
              maxLength={40}
              className={INPUT_CLASS}
            />
          </label>
          <p className="text-[13px] text-slate-500 leading-relaxed">
            {accountPreview
              ? `안내 문자에 "• 입금 계좌: ${accountPreview}" 줄이 자동으로 들어갑니다.`
              : '계좌번호를 넣으면 청구·리마인드 안내 문자에 입금 계좌 줄이 자동으로 들어갑니다.'}
          </p>
        </fieldset>

        <fieldset className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2 text-[15px]">
          <legend className="sr-only">기본 안내 문자 템플릿</legend>
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <MessageSquareText className="w-4 h-4 text-blue-600" />
            기본 안내 문자 템플릿
          </div>
          <select
            aria-label="기본 안내 문자 템플릿"
            value={form.defaultSmsTemplate}
            onChange={(e) => update({ defaultSmsTemplate: e.target.value })}
            className={INPUT_CLASS}
          >
            <option value="auto">자동 (호실 상태에 맞춰 선택)</option>
            {SMS_TEMPLATES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
          <p className="text-[13px] text-slate-500 leading-relaxed">
            입금완료 호실은 항상 입금 확인 안내가, 계산서 발행 전 선청구 호실은 '청구 발행해 드렸습니다'
            템플릿 대신 자동 선택이 적용됩니다.
          </p>
        </fieldset>

        <fieldset className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2.5 text-[15px]">
          <legend className="sr-only">알림 기준일</legend>
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <BellRing className="w-4 h-4 text-blue-600" />
            알림 기준일
          </div>
          <div className="space-y-1.5">
            <span className="block font-semibold text-slate-600">계약 만기 알림</span>
            <OptionChips
              ariaLabel="계약 만기 알림 기준"
              options={EXPIRY_LEAD_OPTIONS}
              value={form.expiryLeadDays}
              onChange={(v) => update({ expiryLeadDays: v })}
              format={(v) => `${v}일 전`}
            />
          </div>
          <div className="space-y-1.5">
            <span className="block font-semibold text-slate-600">납부일 알림 (오늘 할 일)</span>
            <OptionChips
              ariaLabel="납부일 알림 기준"
              options={PAYMENT_LEAD_OPTIONS}
              value={form.paymentLeadDays}
              onChange={(v) => update({ paymentLeadDays: v })}
              format={(v) => (v === 0 ? '당일' : `${v}일 전`)}
            />
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white text-[15px] font-bold rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{saving ? '저장 중...' : '설정 저장'}</span>
        </button>
      </form>
    </div>
  );
}
