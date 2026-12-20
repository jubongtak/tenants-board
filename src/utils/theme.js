// 화면 테마(기기별): system(시스템 설정 따르기, 기본) / light / dark
// - 저장: 이 기기 localStorage 만 사용 (계정·서버 저장 없음 → 체험 모드·viewer 도 Supabase 호출 0건)
// - 첫 그리기 전 적용은 index.html 의 인라인 스크립트가 같은 키·규칙으로 처리 (깜빡임 방지)
import { useSyncExternalStore } from 'react';

export const THEME_STORAGE_KEY = 'imdaecheck_theme_v1';
export const THEME_OPTIONS = [
  { value: 'system', label: '시스템 설정' },
  { value: 'light', label: '라이트' },
  { value: 'dark', label: '다크' },
];
const VALID = new Set(THEME_OPTIONS.map((o) => o.value));
const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set();

export function readThemePreference() {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return VALID.has(v) ? v : 'system';
  } catch {
    return 'system';
  }
}

function systemPrefersDark() {
  return typeof window !== 'undefined' && window.matchMedia?.(DARK_QUERY).matches === true;
}

export function resolveTheme(pref) {
  if (pref === 'dark') return 'dark';
  if (pref === 'light') return 'light';
  return systemPrefersDark() ? 'dark' : 'light';
}

// <html> 에 dark 클래스·color-scheme 적용 (날짜 선택·스크롤바 등 기본 컨트롤도 함께 바뀜)
export function applyTheme(pref = readThemePreference()) {
  if (typeof document === 'undefined') return;
  const resolved = resolveTheme(pref);
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  root.dataset.themePreference = pref;
}

export function setThemePreference(pref) {
  const next = VALID.has(pref) ? pref : 'system';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // 저장이 막힌 환경(사생활 보호 모드 등): 이번 화면에만 적용
  }
  applyTheme(next);
  listeners.forEach((fn) => fn());
}

let started = false;
// 앱 시작 시 1회: 시스템 테마 변경(시스템 설정 따르기일 때)과 다른 탭에서 바꾼 설정을 실시간 반영
export function startThemeSync() {
  if (started || typeof window === 'undefined') return;
  started = true;
  applyTheme();
  const mq = window.matchMedia?.(DARK_QUERY);
  const onSystemChange = () => {
    if (readThemePreference() === 'system') {
      applyTheme('system');
      listeners.forEach((fn) => fn());
    }
  };
  mq?.addEventListener?.('change', onSystemChange);
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY) {
      applyTheme();
      listeners.forEach((fn) => fn());
    }
  });
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// { preference: 'system'|'light'|'dark', resolved: 'light'|'dark' }
export function useThemePreference() {
  const preference = useSyncExternalStore(subscribe, readThemePreference, () => 'system');
  const resolved = useSyncExternalStore(
    subscribe,
    () => (typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light'),
    () => 'light'
  );
  return { preference, resolved };
}
