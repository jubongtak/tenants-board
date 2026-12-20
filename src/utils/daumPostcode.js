// 카카오(구 다음) 우편번호 서비스 로더 — 무료, API 키 불필요.
// t1.daumcdn.net 도메인 종료 공지에 따라 t1.kakaocdn.net 사용, 생성자는 kakao.Postcode 우선·daum.Postcode 호환.
// 페이지 로드 시가 아니라 사용자가 [주소 검색]을 누를 때만 스크립트를 1회 불러온다.
const POSTCODE_SCRIPT_SRC =
  'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';

let loadingPromise = null;

function getPostcodeConstructor() {
  return window.kakao?.Postcode || window.daum?.Postcode || null;
}

export function loadDaumPostcode() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  const existing = getPostcodeConstructor();
  if (existing) return Promise.resolve(existing);
  if (loadingPromise) return loadingPromise;

  loadingPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = POSTCODE_SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      const Postcode = getPostcodeConstructor();
      if (Postcode) resolve(Postcode);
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
