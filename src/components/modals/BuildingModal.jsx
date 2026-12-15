import React from 'react';
import { Building2, CheckCircle2, X } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';

const BUILDING_PRESETS = [
  '지식산업센터',
  '상가·근린생활시설',
  '오피스·빌딩',
  '오피스텔·원룸',
];

export default function BuildingModal({
  showBuildingModal,
  newBuildingName,
  setNewBuildingName,
  newBuildingAddress,
  setNewBuildingAddress,
  savingBuilding,
  isFirstBuilding = false,
  onClose,
  onSubmit,
}) {
  if (!showBuildingModal) return null;

  function handleApplyPreset(preset) {
    setNewBuildingName((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return preset;
      if (trimmed.includes(preset)) return prev;
      return `${trimmed} ${preset}`;
    });
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
            <h2 className="text-lg font-bold text-slate-900">
              {isFirstBuilding ? '첫 관리 건물 등록' : '관리 건물 등록'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isFirstBuilding
                ? '건물 이름만 먼저 저장하면 바로 첫 호실·계약 등록으로 이어집니다.'
                : '새 건물 정보를 입력해 관리 목록에 추가하세요.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isFirstBuilding && (
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/80 p-1.5 rounded-2xl text-xs">
            <div className="py-2 px-2.5 rounded-xl bg-white text-blue-700 font-bold shadow-xs ring-1 ring-blue-200 flex items-center justify-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] inline-flex items-center justify-center">
                1
              </span>
              <span>건물 정보</span>
            </div>
            <div className="py-2 px-2.5 rounded-xl text-slate-500 font-semibold flex items-center justify-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-600 text-[10px] inline-flex items-center justify-center">
                2
              </span>
              <span>첫 호실·계약</span>
            </div>
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">건물 명칭 *</label>
            <input
              type="text"
              autoFocus
              placeholder="예: 판교 테크노밸리 타워"
              value={newBuildingName}
              onChange={(e) => setNewBuildingName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {BUILDING_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200/80 transition cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">주소 (선택)</label>
            <input
              type="text"
              placeholder="예: 경기도 성남시 분당구..."
              value={newBuildingAddress}
              onChange={(e) => setNewBuildingAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {isFirstBuilding && (
            <div className="flex items-start gap-2 text-[11px] text-blue-800 bg-blue-50 border border-blue-100 px-3 py-2.5 rounded-xl leading-relaxed">
              <Building2 className="w-3.5 h-3.5 shrink-0 text-blue-600 mt-0.5" />
              <span>
                저장 직후 해당 건물이 자동 선택되며, 이어서 <strong>첫 호실(임대 중 또는 공실)</strong>을 바로 등록할 수 있습니다.
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={savingBuilding}
          className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {savingBuilding
              ? '등록 중...'
              : isFirstBuilding
              ? '건물 저장 후 첫 호실 등록하기'
              : '건물 저장하기'}
          </span>
        </button>
      </form>
    </div>
  );
}