import React from 'react';

// 임대체크 로고 마크: 밤 건물 정면(남색)에 창 4개가 수납 상태 색으로 켜진 모양.
// 대시보드 건물 정면·랜딩 예시 건물과 같은 색. 테마와 무관하게 고정(theme-keep)
const WINDOWS = ['#34D399', '#FBBF24', '#7DD3FC', '#FB7185'];

export default function BrandMark({ size = 20, className = '' }) {
  return (
    <span
      aria-hidden="true"
      data-testid="brand-mark"
      className={`theme-keep inline-grid grid-cols-2 shrink-0 rounded-md bg-[#0E1A33] ring-1 ring-[#24345C] ${className}`}
      style={{ width: size, height: size, padding: size * 0.18, gap: size * 0.1 }}
    >
      {WINDOWS.map((c) => (
        <span key={c} className="rounded-[2px]" style={{ background: c }} />
      ))}
    </span>
  );
}
