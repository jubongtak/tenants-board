import { useCallback, useMemo, useState } from 'react';

// 반복 설정(입금 계좌·기본 문자 템플릿·알림 기준일)
// - 실제 계정: 이 기기의 localStorage 에 사용자별 키로 저장 (DB 변경 없음)
// - 체험 모드: 메모리에만 보관, 저장소·Supabase 사용 안 함
const STORAGE_PREFIX = 'imdaecheck_user_settings_v1';

export const EXPIRY_LEAD_OPTIONS = [30, 60, 90, 120];
export const PAYMENT_LEAD_OPTIONS = [0, 3, 5, 7];

export const DEFAULT_USER_SETTINGS = Object.freeze({
  bankName: '',
  accountNumber: '',
  accountHolder: '',
  defaultSmsTemplate: 'auto', // 'auto' = 호실 상태에 맞춰 자동 선택
  expiryLeadDays: 90,
  paymentLeadDays: 3,
});

function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeUserSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const expiry = Number(src.expiryLeadDays);
  const payment = Number(src.paymentLeadDays);
  return {
    bankName: cleanText(src.bankName, 30),
    accountNumber: cleanText(src.accountNumber, 40).replace(/[^0-9-\s]/g, ''),
    accountHolder: cleanText(src.accountHolder, 30),
    defaultSmsTemplate: cleanText(src.defaultSmsTemplate, 30) || 'auto',
    expiryLeadDays: EXPIRY_LEAD_OPTIONS.includes(expiry)
      ? expiry
      : DEFAULT_USER_SETTINGS.expiryLeadDays,
    paymentLeadDays: PAYMENT_LEAD_OPTIONS.includes(payment)
      ? payment
      : DEFAULT_USER_SETTINGS.paymentLeadDays,
  };
}

function storageKey(scopeId) {
  return `${STORAGE_PREFIX}:${scopeId || 'guest'}`;
}

function loadSettings(scopeId, persist) {
  if (!persist || typeof window === 'undefined') return { ...DEFAULT_USER_SETTINGS };
  try {
    const raw = window.localStorage.getItem(storageKey(scopeId));
    return raw ? sanitizeUserSettings(JSON.parse(raw)) : { ...DEFAULT_USER_SETTINGS };
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

// 문자 템플릿에 넣을 계좌 문구 (계좌번호가 없으면 빈 값)
export function formatBankAccountText(settings) {
  if (!settings?.accountNumber) return '';
  const bank = settings.bankName ? `${settings.bankName} ` : '';
  const holder = settings.accountHolder ? ` (예금주 ${settings.accountHolder})` : '';
  return `${bank}${settings.accountNumber}${holder}`;
}

export default function useUserSettings(scopeId, persist) {
  const [state, setState] = useState(() => ({
    scopeId,
    persist,
    settings: loadSettings(scopeId, persist),
  }));

  // 계정(또는 체험 모드) 전환 시 해당 범위의 설정으로 교체
  const settings = useMemo(
    () =>
      state.scopeId === scopeId && state.persist === persist
        ? state.settings
        : loadSettings(scopeId, persist),
    [state, scopeId, persist]
  );

  const saveSettings = useCallback(
    (next) => {
      const clean = sanitizeUserSettings(next);
      setState({ scopeId, persist, settings: clean });
      if (persist && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey(scopeId), JSON.stringify(clean));
        } catch {
          // 저장 공간 부족 등: 이번 세션 메모리에는 반영됨
        }
      }
      return clean;
    },
    [scopeId, persist]
  );

  return { userSettings: settings, saveUserSettings: saveSettings };
}
