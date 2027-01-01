import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export { APP_NAME } from './appName';
export const APP_TAGLINE = '임대인을 위한 스마트 관리 보드';
export const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1);
export const DAY_OPTIONS = Array.from({ length: 31 }, (_, idx) => idx + 1);