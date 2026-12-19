// 다음(카카오) 우편번호 서비스 로더 — 무료, API 키 불필요.
// 페이지 로드 시가 아니라 사용자가 [주소 검색]을 누를 때만 스크립트를 1회 불러온다.
const POSTCODE_SCRIPT_SRC =
  'https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';

let loadingPromise = null;

export function loadDaumPostcode() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.daum?.Postcode) return Promise.resolve(window.daum.Postcode);
  if (loadingPromise) return loadingPromise;

  loadingPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = POSTCODE_SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      if (window.daum?.Postcode) resolve(window.daum.Postcode);
      else {
        loadingPromise = null;
        reject(new Error('postcode unavailable'));
      }
    };
    script.onerror = () => {
      loadingPromise = null;
      script.remove();
      reject(new Error('postcode load failed'));
    };
    document.head.appendChild(script);
  });
  return loadingPromise;
}

// 검색 결과 → 주소(도로명 우선, 없으면 지번)·건물명
export function pickPostcodeResult(data) {
  const address = (data?.roadAddress || data?.jibunAddress || data?.address || '').trim();
  const buildingName = (data?.buildingName || '').trim();
  return { address, buildingName };
}

// 건물 명칭 칩: 빈 칸이면 공백 없이 단어만, 이미 같은 단어가 있으면 그대로
export function appendBuildingSuffix(currentName, suffix) {
  const trimmed = (currentName || '').trim();
  if (!trimmed) return suffix;
  if (trimmed.includes(suffix)) return currentName;
  return `${trimmed} ${suffix}`;
}
