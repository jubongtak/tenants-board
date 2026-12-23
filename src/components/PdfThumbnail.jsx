import React, { useEffect, useRef, useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { getPdfFirstPageThumbnail } from '../utils/pdfjsLoader';

// PDF 카드 첫 쪽 미리보기: 화면에 보일 때만 그림(아래쪽 카드는 스크롤해서 보일 때)
// - 실패하면 PDF 아이콘만 표시 (보기 버튼으로 전체 보기는 그대로 가능)
export default function PdfThumbnail({ cacheKey, url, title, className = '' }) {
  const boxRef = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  const [result, setResult] = useState({ status: 'loading', dataUrl: '', pageCount: 0 });
  // 세로 문서(계약서 A4)는 윗부분을 꽉 채워 보여 주고, 가로로 긴 쪽은 잘리지 않게 전체를 보여 줌
  const [fitWhole, setFitWhole] = useState(false);

  useEffect(() => {
    if (visible || !boxRef.current) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    io.observe(boxRef.current);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || !url) return undefined;
    let cancelled = false;
    getPdfFirstPageThumbnail(cacheKey, url)
      .then((r) => {
        if (!cancelled) setResult({ status: 'ready', dataUrl: r.dataUrl, pageCount: r.pageCount });
      })
      .catch(() => {
        if (!cancelled) setResult({ status: 'error', dataUrl: '', pageCount: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, [visible, url, cacheKey]);

  const status = url ? result.status : 'error';

  return (
    <div ref={boxRef} className={`relative w-full h-32 bg-white overflow-hidden ${className}`}>
      {status === 'ready' ? (
        <img
          src={result.dataUrl}
          alt={`${title || 'PDF'} 첫 쪽 미리보기`}
          data-testid="pdf-thumbnail"
          onLoad={(e) => {
            const img = e.currentTarget;
            const box = boxRef.current;
            if (!img.naturalHeight || !box?.clientHeight) return;
            setFitWhole(img.naturalWidth / img.naturalHeight > box.clientWidth / box.clientHeight);
          }}
          className={`w-full h-full ${
            fitWhole ? 'object-contain' : 'object-cover object-top'
          } transition duration-200 group-hover:scale-105`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-slate-400">
          {status === 'loading' ? (
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          ) : (
            <FileText className="w-8 h-8 text-red-400" aria-hidden="true" />
          )}
          <span className="text-[10px]">
            {status === 'loading' ? '미리보기 준비 중' : '미리보기를 만들지 못했어요'}
          </span>
        </div>
      )}
      {status === 'ready' && result.pageCount > 0 && (
        <span className="absolute left-1.5 bottom-1.5 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-medium">
          {result.pageCount}쪽
        </span>
      )}
    </div>
  );
}
