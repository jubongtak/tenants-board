// 베타 지표용 이벤트 전송 (public.usage_events)
// - event_name 하나만 보냄. 금액·이름·연락처·호실번호·자유 텍스트는 받지도 보내지도 않음
// - 체험 모드·비로그인·약관 동의 전에는 요청 0건, 전송 실패는 조용히 무시 (호출하는 쪽은 await 하지 않음)
import { supabase } from './supabase';
import { isDemoMode } from './dataClient';
import { needsPolicyConsent } from '../utils/policyConsent';

export const EVENTS = Object.freeze({
  APP_OPEN: 'app_open',
  UNIT_CREATED: 'unit_created',
  PAYMENT_RECORDED: 'payment_recorded',
  SMS_COPIED: 'sms_copied',
  SMS_OPENED: 'sms_opened',
  INVOICE_INFO_COPIED: 'invoice_info_copied',
  INVOICE_MARKED_ISSUED: 'invoice_marked_issued',
  CSV_EXPORTED: 'csv_exported',
  FEEDBACK_OPENED: 'feedback_opened',
});

const ALLOWED = new Set(Object.values(EVENTS));
const APP_OPEN_KEY = 'imdaecheck_app_open_date_v1';

// 보냈으면 true. 어떤 경우에도 예외를 던지지 않음
export async function trackEvent(eventName) {
  try {
    if (!ALLOWED.has(eventName) || isDemoMode()) return false;
    const { data } = await supabase.auth.getSession();
    if (!data?.session || needsPolicyConsent(data.session.user)) return false;
    // SELECT 권한이 없어 .select()를 붙이면 권한 오류가 남
    const { error } = await supabase.from('usage_events').insert({ event_name: eventName });
    return !error;
  } catch {
    return false;
  }
}

// 하루 1회(서울 날짜), 계정별. 전송 전에 표시해 중복을 막고, 실패하면 지워 다음 진입 때 다시 보냄
export async function trackAppOpen(userId, now = new Date()) {
  if (!userId || isDemoMode()) return;
  const key = `${APP_OPEN_KEY}:${userId}`;
  try {
    const today = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
    if (window.localStorage.getItem(key) === today) return;
    window.localStorage.setItem(key, today);
    if (!(await trackEvent(EVENTS.APP_OPEN))) window.localStorage.removeItem(key);
  } catch {
    // 저장소를 못 쓰면 하루 1회를 지킬 수 없으므로 보내지 않음
  }
}
