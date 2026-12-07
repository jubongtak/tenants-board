import React, { useEffect, useRef } from 'react';
import {
  Building2,
  MapPin,
  ChevronDown,
  Layers,
  Check,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';

export default function BuildingToolbar({
  buildings,
  unitsData,
  activeBuilding,
  ownedBuildings,
  memberships,
  currentUserId,
  selectedBuildingId,
  setSelectedBuildingId,
  isBuildingMenuOpen,
  setIsBuildingMenuOpen,
  onCloseMonthPicker,
  canEditData,
  onOpenBuildingModal,
  onDeleteBuilding,
  onOpenAddUnitModal,
  onOpenMembersModal,
}) {
  const buildingMenuRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (buildingMenuRef.current && !buildingMenuRef.current.contains(event.target)) {
        setIsBuildingMenuOpen(false);
      }
    }
    if (isBuildingMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isBuildingMenuOpen, setIsBuildingMenuOpen]);

  if (buildings.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-base font-bold text-slate-900">등록된 건물이 없습니다</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            첫 건물을 등록해 호실과 월세 수납을 관리해 보세요.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBuildingModal}
          className="min-h-[40px] px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition"
        >
          + 첫 건물 등록
        </button>
      </div>
    );
  }

  const ownedMemberCount = memberships.filter((m) => m.owner_user_id === currentUserId).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <div ref={buildingMenuRef} className="relative">
            {buildings.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setIsBuildingMenuOpen((prev) => !prev);
                    onCloseMonthPicker?.();
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-extrabold border transition cursor-pointer ${
                    isBuildingMenuOpen
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border-slate-200'
                  }`}
                >
                  {selectedBuildingId === 'all' ? (
                    <>
                      <Layers className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>전체 건물 ({buildings.length}개)</span>
                    </>
                  ) : (
                    <>
                      <Building2
                        className={`w-4 h-4 shrink-0 ${
                          isBuildingMenuOpen ? 'text-blue-300' : 'text-blue-600'
                        }`}
                      />
                      <span className="max-w-[220px] sm:max-w-[300px] truncate">
                        {activeBuilding?.name}
                      </span>
                    </>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      isBuildingMenuOpen ? 'rotate-180' : 'text-slate-400'
                    }`}
                  />
                </button>

                {isBuildingMenuOpen && (
                  <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-30 space-y-1">
                    <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                      관리 건물 선택
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBuildingId('all');
                        setIsBuildingMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                        selectedBuildingId === 'all'
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>전체 건물 한눈에 보기 ({buildings.length}개)</span>
                      </div>
                      {selectedBuildingId === 'all' && (
                        <Check className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                    </button>

                    <div className="border-t border-slate-100 my-1" />

                    <div className="max-h-56 overflow-y-auto space-y-1">
                      {buildings.map((b) => {
                        const isSelected = selectedBuildingId === b.id;
                        const isDelegated = b.user_id !== currentUserId;
                        const unitCount = unitsData.filter((u) => u.building_id === b.id).length;

                        return (
                          <div
                            key={b.id}
                            className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl transition ${
                              isSelected
                                ? 'bg-blue-50/90 text-blue-900'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBuildingId(b.id);
                                setIsBuildingMenuOpen(false);
                              }}
                              className="flex-1 min-w-0 text-left flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-extrabold truncate">{b.name}</span>
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                    {unitCount}호실
                                  </span>
                                  {isDelegated && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                                      업무 대행 중
                                    </span>
                                  )}
                                </div>
                                {b.address && (
                                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                    {b.address}
                                  </div>
                                )}
                              </div>
                              {isSelected && (
                                <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                              )}
                            </button>

                            {!isDelegated && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteBuilding(b);
                                }}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition shrink-0"
                                title="건물 삭제"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="border-t border-slate-100 pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsBuildingMenuOpen(false);
                          onOpenBuildingModal();
                        }}
                        className="w-full flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>새 건물 등록하기</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {activeBuilding?.name}
                </h1>
                {activeBuilding?.user_id === currentUserId && (
                  <button
                    type="button"
                    onClick={() => onDeleteBuilding(activeBuilding)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                    title="건물 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {activeBuilding?.address && (
            <div className="hidden sm:flex items-center gap-1 text-xs text-slate-500 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{activeBuilding.address}</span>
            </div>
          )}
        </div>

        {activeBuilding?.address && (
          <div className="flex sm:hidden items-center gap-1 text-[11px] text-slate-500 mt-1 truncate">
            <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
            <span className="truncate">{activeBuilding.address}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
        <button
          type="button"
          onClick={onOpenBuildingModal}
          className="min-h-[38px] inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>건물 추가</span>
        </button>

        {canEditData && (
          <button
            type="button"
            onClick={onOpenAddUnitModal}
            className="min-h-[38px] inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>호실·계약 추가</span>
          </button>
        )}

        {ownedBuildings.length > 0 && (
          <button
            type="button"
            onClick={onOpenMembersModal}
            className="min-h-[38px] inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl transition"
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              대리인
              {ownedMemberCount > 0 ? ` (${ownedMemberCount})` : ''}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}