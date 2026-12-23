// pdf.js(pdfjs-dist) 지연 로딩·공통 설정
// - PDF를 보거나 첫 쪽 미리보기를 그릴 때만 불러옴 (첫 화면 용량에 영향 없음)
// - 한글 글꼴(cMap)·기본 글꼴·스캔 이미지 해독(wasm)·색상 프로필은 같은 사이트의 public/pdfjs 에서 읽음
// - 페이지를 그림으로만 그리며 PDF 안의 스크립트·양식은 실행하지 않음
let pdfjsPromise = null;

export function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjs, worker]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    });
    pdfjsPromise.catch(() => {
      pdfjsPromise = null;
    });
  }
  return pdfjsPromise;
}

export function getPdfDocumentParams(url, extra = {}) {
  const base = `${import.meta.env?.BASE_URL || '/'}pdfjs/`;
  return {
    url,
    cMapUrl: `${base}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${base}standard_fonts/`,
    wasmUrl: `${base}wasm/`,
    iccUrl: `${base}iccs/`,
    ...extra,
  };
}

// 첫 쪽 미리보기 (카드용 작은 그림)
// - 저장 경로 기준으로 기억해 두어, 서명 URL이 새로 발급돼도 다시 그리지 않음
// - 여러 장을 동시에 열지 않도록 한 번에 하나씩 차례로 그림
// - 부분 읽기(Range)로 첫 쪽에 필요한 부분만 받음
const thumbCache = new Map(); // key → Promise<{ dataUrl, pageCount }>
let thumbQueue = Promise.resolve();

export function getPdfFirstPageThumbnail(key, url, cssWidth = 320) {
  const cacheKey = key || url;
  if (!url) return Promise.reject(new Error('no_url'));
  if (thumbCache.has(cacheKey)) return thumbCache.get(cacheKey);

  const job = thumbQueue.then(async () => {
    const pdfjs = await loadPdfjs();
    const loadingTask = pdfjs.getDocument(
      getPdfDocumentParams(url, { disableAutoFetch: true, disableStream: true })
    );
    try {
      const doc = await loadingTask.promise;
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const ratio = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
      const viewport = page.getViewport({ scale: (cssWidth / base.width) * ratio });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvas, viewport }).promise;
      return { dataUrl: canvas.toDataURL('image/jpeg', 0.82), pageCount: doc.numPages };
    } finally {
      loadingTask.destroy().catch(() => {});
    }
  });
  // 실패해도 다음 미리보기 차례는 계속 진행, 실패한 결과는 기억하지 않음
  thumbQueue = job.catch(() => {});
  thumbCache.set(cacheKey, job);
  job.catch(() => thumbCache.delete(cacheKey));
  return job;
}

