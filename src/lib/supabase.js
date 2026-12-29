import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

// 회원탈퇴 본인 확인용 임시 클라이언트: 세션을 저장하지 않아 화면의 로그인 상태를 바꾸지 않음
export const createReauthClient = () =>
  createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'imdaecheck-reauth',
    },
  });

export { APP_NAME } from './appName';
export const APP_TAGLINE = '임대인을 위한 스마트 관리 보드';
export const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1);
export const DAY_OPTIONS = Array.from({ length: 31 }, (_, idx) => idx + 1);