// 화면 표시용 날짜 포맷 공통 유틸
// - 내부 상태·정렬·계산·DB 저장값은 그대로 'YYYY-MM-DD' 문자열을 씁니다. 이 파일은 "보여주기"에만 사용합니다.
// - 기본 locale은 'ko-KR'. 다국어 지원 시 locale만 넘기면 Intl.DateTimeFormat 형식으로 바뀝니다.
//   예) formatDate('2026-12-20', 'long')            → 2026년 12월 20일
//       formatDate('2026-12-20', 'short')           → 2026. 12. 20.
//       formatDate('2026-12-20', 'long', 'en-US')   → December 20, 2026
//       formatDate('2026-12-20', 'short', 'en-US')  → 12/20/2026

export const DEFAULT_DATE_LOCALE = 'ko-KR';

// long: 모달 본문·상세 안내·확인 문구 / short: 좁은 카드·리스트 행·배지·썸네일
// monthDay: 연도가 문맥상 분명한 짧은 표시(입금 모달 날짜 버튼, 알림 제목, '오늘 할 일' 기준일)
export const DATE_FORMAT_STYLES = {
  long: { year: 'numeric', month: 'long', day: 'numeric' },
  short: { year: 'numeric', month: '2-digit', day: '2-digit' },
  monthDay: { month: 'long', day: 'numeric' },
};

const formatterCache = new Map();

function getFormatter(style, locale) {
  const key = `${locale}|${style}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, DATE_FORMAT_STYLES[style] || DATE_FORMAT_STYLES.long);
    formatterCache.set(key, formatter);
  }
  return formatter;
}

// 'YYYY-MM-DD'는 현지 자정 기준 날짜로 해석 (new Date('YYYY-MM-DD')는 UTC로 해석돼 하루 밀릴 수 있음)
// 그 밖의 값(ISO 시각 문자열·Date·타임스탬프)은 Date로 변환. 해석할 수 없으면 null
export function toDisplayDate(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (m) {
      const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      return date.getMonth() === Number(m[2]) - 1 ? date : null;
    }
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// 값이 없거나 해석할 수 없으면 fallback(기본 '')을 그대로 돌려줌
export function formatDate(value, style = 'long', locale = DEFAULT_DATE_LOCALE, fallback = '') {
  const date = toDisplayDate(value);
  if (!date) return fallback;
  return getFormatter(style, locale).format(date);
}

export function formatDateLong(value, locale = DEFAULT_DATE_LOCALE, fallback = '') {
  return formatDate(value, 'long', locale, fallback);
}

export function formatDateShort(value, locale = DEFAULT_DATE_LOCALE, fallback = '') {
  return formatDate(value, 'short', locale, fallback);
}

export function formatMonthDay(value, locale = DEFAULT_DATE_LOCALE, fallback = '') {
  return formatDate(value, 'monthDay', locale, fallback);
}
