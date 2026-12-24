import React from 'react';
import { X } from 'lucide-react';
import { getStatusLight } from '../../utils/statusLight';

// 호실 관련 창(상세·입금·세금계산서·문자) 공통 머리: 대시보드 건물 정면과 같은 남색 띠.
// 왼쪽 창 모양 칸은 그 호실의 이번 달 수납 상태 색(건물 정면의 그 창과 같은 색).
// 색은 테마와 무관하게 고정(theme-keep). 문구·닫기 동작은 각 창이 넘겨준 그대로 사용
export default function ModalNightHeader({
  eyebrow,
  title,
  titleId,
  statusKey,
  onClose,
  closeDisabled = false,
  badges = null,
  children = null,
  className = '-mx-5 -mt-5 px-5 pt-5 pb-4 rounded-t-3xl',
}) {
  const light = statusKey ? getStatusLight(statusKey) : null;
  const isVacant = light && !light.fill;
  return (
    <div
      data-testid="modal-night-header"
      data-status={statusKey || undefined}
      className={`theme-keep bg-[#0E1A33] text-white border-b border-[#24345C] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {light && (
            <span
              aria-hidden="true"
              className={`mt-0.5 w-9 h-9 shrink-0 rounded-lg ${isVacant ? 'border border-dashed border-[#5B6B8C]' : ''}`}
              style={{
                background: light.fill || 'transparent',
                boxShadow: light.glow ? `0 0 16px ${light.glow}` : undefined,
              }}
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-semibold text-[#8E9DC0]">{eyebrow}</span>
              {light && (
                <span
                  data-testid="modal-status-pill"
                  className="px-1.5 py-0.5 rounded-md text-[13px] font-bold bg-[#16244A] ring-1 ring-[#24345C]"
                  style={{ color: light.fill || '#A9B7D6' }}
                >
                  {light.label}
                </span>
              )}
              {badges}
            </div>
            <h2 id={titleId} className="text-lg font-extrabold tracking-tight text-white truncate">
              {title}
            </h2>
            {children}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={closeDisabled}
          aria-label="닫기"
          className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 -mr-1 text-[#A9B7D6] hover:text-white hover:bg-[#16244A] rounded-full cursor-pointer shrink-0 disabled:opacity-40"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
