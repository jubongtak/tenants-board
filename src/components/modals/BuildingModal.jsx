import React from 'react';
import { X } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';

export default function BuildingModal({
  showBuildingModal,
  newBuildingName,
  setNewBuildingName,
  newBuildingAddress,
  setNewBuildingAddress,
  savingBuilding,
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
        className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
            <h2 className="text-lg font-bold text-slate-900">관리 건물 등록</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">건물 명칭 *</label>
            <input
              type="text"
              placeholder="예: 판교 테크노밸리 타워"
              value={newBuildingName}
              onChange={(e) => setNewBuildingName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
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
        </div>

        <button
          type="submit"
          disabled={savingBuilding}
          className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition"
        >
          {savingBuilding ? '등록 중...' : '건물 저장하기'}
        </button>
      </form>
    </div>
  );
}