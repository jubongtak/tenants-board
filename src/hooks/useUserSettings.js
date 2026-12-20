import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, isDemoMode } from '../lib/dataClient';

// 반복 설정(입금 계좌·기본 문자 템플릿·알림 기준일·입주사 공지 문구)
// - 실제 계정: 계정 테이블(user_settings, 본인 전용 RLS)에 저장해 기기 간 동기화
//   · 이 기기의 localStorage 는 빠른 첫 표시·오프라인 대비용 사본으로 함께 유지
//   · 계정에 행이 없고 이 기기에 예전 저장값이 있으면 최초 1회 계정으로 옮김
// - 체험 모드: 메모리에만 보관, 저장소·Supabase 사용 안 함
const STORAGE_PREFIX = 'imdaecheck_user_settings_v1';
const TABLE = 'user_settings';
const COLUMNS =
  'bank_name, account_number, account_holder, default_sms_template, expiry_lead_days, payment_lead_days, notice_template';
export const NOTICE_TEMPLATE_MAX = 2000; // DB 제약 char_length(notice_template) <= 2000

export const EXPIRY_LEAD_OPTIONS = [30, 60, 90, 120];
export const PAYMENT_LEAD_OPTIONS = [0, 3, 5, 7];

export const DEFAULT_USER_SETTINGS = Object.freeze({
  bankName: '',
  accountNumber: '',
  accountHolder: '',
  defaultSmsTemplate: 'auto', // 'auto' = 호실 상태에 맞춰 자동 선택
  expiryLeadDays: 90,
  paymentLeadDays: 3,
  noticeTemplate: '', // '' = 직접 쓴 문구 없음 → 앱 기본 문구 사용
});

function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

// 공지 문구: 줄바꿈은 유지, 제어문자만 제거. 공백뿐이면 '' (기본 문구 사용)
function cleanMultiline(value, maxLength) {
  const text = String(value ?? '')
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  if (!text.trim()) return '';
  return Array.from(text).slice(0, maxLength).join('');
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
    noticeTemplate: cleanMultiline(src.noticeTemplate, NOTICE_TEMPLATE_MAX),
  };
}

// DB 행 ↔ 앱 설정 변환 (DB 제약: 계좌번호는 숫자·하이픈·공백만)
function fromRow(row) {
  return sanitizeUserSettings({
    bankName: row?.bank_name,
    accountNumber: row?.account_number,
    accountHolder: row?.account_holder,
    defaultSmsTemplate: row?.default_sms_template,
    expiryLeadDays: row?.expiry_lead_days,
    paymentLeadDays: row?.payment_lead_days,
    noticeTemplate: row?.notice_template,
  });
}

function toRow(userId, settings) {
  return {
    user_id: userId,
    bank_name: settings.bankName,
    account_number: settings.accountNumber.replace(/\s+/g, ' '),
    account_holder: settings.accountHolder,
    default_sms_template: settings.defaultSmsTemplate,
    expiry_lead_days: settings.expiryLeadDays,
    payment_lead_days: settings.paymentLeadDays,
    notice_template: settings.noticeTemplate,
  };
}

function storageKey(scopeId) {
  return `${STORAGE_PREFIX}:${scopeId || 'guest'}`;
}

function readLocal(scopeId) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey(scopeId));
    return raw ? sanitizeUserSettings(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeLocal(scopeId, settings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(scopeId), JSON.stringify(settings));
  } catch {
    // 저장 공간 부족 등: 이번 세션 메모리·계정 저장에는 영향 없음
  }
}

function loadSettings(scopeId, persist) {
  if (!persist) return { ...DEFAULT_USER_SETTINGS };
  return readLocal(scopeId) || { ...DEFAULT_USER_SETTINGS };
}

// 계정 저장 대상인지: 실제 로그인 계정이고 체험 모드가 아닐 때만 (체험 모드 Supabase 호출 0건)
function canSyncRemote(scopeId, persist) {
  return Boolean(persist && scopeId && scopeId !== 'guest' && !isDemoMode());
}

async function saveRemote(scopeId, settings) {
  const { error } = await db.from(TABLE).upsert(toRow(scopeId, settings), { onConflict: 'user_id' });
  return !error;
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
  // 계정 값을 불러오는 중에 사용자가 먼저 저장하면, 늦게 도착한 계정 값으로 덮어쓰지 않도록 표시
  const localSaveSeqRef = useRef(0);

  // 계정(또는 체험 모드) 전환 시 해당 범위의 설정으로 교체
  const settings = useMemo(
    () =>
      state.scopeId === scopeId && state.persist === persist
        ? state.settings
        : loadSettings(scopeId, persist),
    [state, scopeId, persist]
  );

  // 로그인 계정의 설정 불러오기 (+ 예전 기기 저장값 최초 1회 이전)
  useEffect(() => {
    if (!canSyncRemote(scopeId, persist)) return undefined;
    let cancelled = false;
    const seqAtStart = localSaveSeqRef.current;
    (async () => {
      const { data, error } = await db
        .from(TABLE)
        .select(COLUMNS)
        .eq('user_id', scopeId)
        .maybeSingle();
      if (cancelled || error) return; // 실패 시 이 기기 값 계속 사용
      if (localSaveSeqRef.current !== seqAtStart) return; // 그 사이 사용자가 직접 저장함

      if (data) {
        const remote = fromRow(data);
        writeLocal(scopeId, remote);
        setState({ scopeId, persist, settings: remote });
        return;
      }
      // 계정에 아직 행이 없음: 이 기기에 예전 저장값이 있으면 계정으로 1회 옮김
      const local = readLocal(scopeId);
      if (local) await saveRemote(scopeId, local);
    })();
    return () => {
      cancelled = true;
    };
  }, [scopeId, persist]);

  // 저장: 화면·기기 사본에 즉시 반영하고 계정에 저장. 반환값의 remoteSaved 로 계정 저장 결과 확인
  //   remoteSaved: true(계정 저장됨) | false(계정 저장 실패, 이 기기에만 저장) | null(체험 모드 등 대상 아님)
  // next 는 바꿀 항목만 넘겨도 됨 (예: { noticeTemplate }) → 나머지는 현재 값 유지
  const saveSettings = useCallback(
    async (next) => {
      const clean = sanitizeUserSettings({ ...settings, ...next });
      localSaveSeqRef.current += 1;
      setState({ scopeId, persist, settings: clean });
      if (persist) writeLocal(scopeId, clean);
      if (!canSyncRemote(scopeId, persist)) return { settings: clean, remoteSaved: null };
      const ok = await saveRemote(scopeId, clean);
      return { settings: clean, remoteSaved: ok };
    },
    [scopeId, persist, settings]
  );

  return { userSettings: settings, saveUserSettings: saveSettings };
}
