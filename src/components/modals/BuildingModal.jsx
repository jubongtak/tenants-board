import React from 'react';
import { Building2, X } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';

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

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
            <h2 className="text-lg font-bold text-slate-900">
              {isFirstBuilding ? '첫 관리 건물 등록' : '관리 건물 등록'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isFirstBuilding
                ? '건물을 먼저 등록한 뒤 호실과 임대 계약을 추가할 수 있습니다.'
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

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">건물 명칭 *</label>
            <div className="relative">
              <input
                type="text"
                autoFocus
                placeholder="예: 판교 테크노밸리 타워"
                value={newBuildingName}
                onChange={(e) => setNewBuildingName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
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
            <div className="flex items-center gap-2 text-[11px] text-blue-700 bg-blue-50 px-3 py-2 rounded-xl">
              <Building2 className="w-3.5 h-3.5 shrink-0 text-blue-600" />
              <span>저장 후 바로 해당 건물이 선택되며 호실을 추가할 수 있습니다.</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={savingBuilding}
          className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition cursor-pointer"
        >
          {savingBuilding ? '등록 중...' : '건물 저장하기'}
        </button>
      </form>
    </div>
  );
}