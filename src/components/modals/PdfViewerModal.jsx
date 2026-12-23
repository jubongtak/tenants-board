import React, { useEffect, useRef, useState } from 'react';
import { X, Download, ExternalLink, Loader2 } from 'lucide-react';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';

// 계약서·특약 PDF 앱 안 보기
// - 휴대폰 브라우저·카카오톡 인앱처럼 PDF 뷰어가 없는 환경에서도 내용을 볼 수 있도록 페이지를 그림으로 그려 보여 줌
// - pdf.js(pdfjs-dist)는 이 창을 열 때만 불러옴 (첫 화면 용량에 영향 없음)
// - 파일은 1시간짜리 서명 URL(체험 모드는 브라우저 메모리 주소)에서 읽기만 함. 페이지를 그림으로만 그리며 PDF 안의 스크립트·양식은 실행하지 않음
export const PDF_VIEWER_MAX_PAGES = 30;

let pdfjsPromise = null;
function loadPdfjs() {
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

export default function PdfViewerModal({ url, downloadUrl, title, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const pagesRef = useRef(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [pageCount, setPageCount] = useState(0);
  const [renderedCount, setRenderedCount] = useState(0);

  useDialogKeyboard(dialogRef, { onEscape: onClose, initialFocusRef: closeRef });

  useEffect(() => {
    if (!url) return undefined;
    let cancelled = false;
    let loadingTask = null;
    const container = pagesRef.current;

    (async () => {
      try {
        const pdfjs = await loadPdfjs();
        if (cancelled) return;
        // 한글 글꼴(cMap)·기본 글꼴·스캔 이미지 해독(wasm)·색상 프로필은 같은 사이트의 public/pdfjs 에서 읽음
        const base = `${import.meta.env?.BASE_URL || '/'}pdfjs/`;
        loadingTask = pdfjs.getDocument({
          url,
          cMapUrl: `${base}cmaps/`,
          cMapPacked: true,
          standardFontDataUrl: `${base}standard_fonts/`,
          wasmUrl: `${base}wasm/`,
          iccUrl: `${base}iccs/`,
        });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;
        setPageCount(pdfDoc.numPages);
        setStatus('ready');

        const limit = Math.min(pdfDoc.numPages, PDF_VIEWER_MAX_PAGES);
        const cssWidth = Math.max(240, (container?.clientWidth || 360) - 8);
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        for (let n = 1; n <= limit; n += 1) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const scale = cssWidth / base.width;
          const viewport = page.getViewport({ scale: scale * ratio });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${Math.floor(base.width * scale)}px`;
          canvas.style.height = `${Math.floor(base.height * scale)}px`;
          canvas.className = 'block mx-auto bg-white shadow rounded-sm';
          canvas.setAttribute('role', 'img');
          canvas.setAttribute('aria-label', `${title || 'PDF'} ${n}쪽`);
          canvas.dataset.pdfPage = String(n);
          await page.render({ canvas, viewport }).promise;
          if (cancelled) return;
          container?.appendChild(canvas);
          setRenderedCount(n);
        }
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      if (container) container.replaceChildren();
      // 문서·작업 스레드 정리 (pdf.js v6은 불러오기 작업에서 정리)
      if (loadingTask) loadingTask.destroy().catch(() => {});
    };
  }, [url, title]);

  // 주소가 없으면 바로 실패 화면 (창은 열 때마다 새로 그려지므로 상태 초기화 불필요)
  const viewStatus = url ? status : 'error';
  const hiddenPages = pageCount > PDF_VIEWER_MAX_PAGES ? pageCount - PDF_VIEWER_MAX_PAGES : 0;

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/95 flex flex-col"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${title || 'PDF'} 보기`}
        data-testid="pdf-viewer"
        className="w-full max-w-3xl mx-auto flex flex-col min-h-0 h-full p-3 gap-2"
      >
        <div className="flex items-center justify-between gap-2 text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-red-500/80 shrink-0">PDF</span>
            <span className="font-bold text-sm truncate">{title}</span>
            {pageCount > 0 && <span className="text-xs text-slate-300 shrink-0">{pageCount}쪽</span>}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <a
              href={downloadUrl || url}
              download={`${title || '계약서'}.pdf`}
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              내려받기
            </a>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="PDF 보기 닫기"
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto rounded-xl bg-slate-800/60 p-1" tabIndex={0} aria-label="PDF 페이지">
          {viewStatus === 'loading' && (
            <div role="status" className="flex items-center justify-center gap-2 py-16 text-slate-200 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              PDF를 불러오는 중입니다...
            </div>
          )}
          {viewStatus === 'error' && (
            <div role="alert" className="py-12 px-4 text-center text-slate-100 text-sm space-y-3">
              <p>앱에서 PDF를 열지 못했습니다. 내려받거나 새 창에서 열어 확인해 주세요.</p>
              {url && (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  새 창에서 열기
                </a>
              )}
            </div>
          )}
          <div ref={pagesRef} className="space-y-2" data-testid="pdf-pages" />
          {status === 'ready' && renderedCount < Math.min(pageCount, PDF_VIEWER_MAX_PAGES) && (
            <div className="flex items-center justify-center gap-2 py-3 text-slate-300 text-xs">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              {renderedCount + 1}쪽 그리는 중...
            </div>
          )}
          {hiddenPages > 0 && renderedCount >= PDF_VIEWER_MAX_PAGES && (
            <p className="py-3 text-center text-slate-300 text-xs">
              앞 {PDF_VIEWER_MAX_PAGES}쪽까지 보여 드립니다. 나머지 {hiddenPages}쪽은 내려받아 확인해 주세요.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
