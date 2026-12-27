import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Building2,
  DoorClosed,
  Trash2,
  ShieldCheck,
  MapPin,
  Pencil,
} from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import { compareUnitNo } from '../../utils/leaseHelpers';
import DialogKeyboard from './DialogKeyboard';

export default function PropertyManagerModal({
  showPropertyManager,
  buildings = [],
  unitsData = [],
  memberships = [],
  currentUserId = null,
  selectedBuildingId = 'all',
  onEditBuilding,
  onEditUnit,
  onDeleteBuilding,
  onDeleteUnit,
  onClose,
}) {
  const [managerBuildingId, setManagerBuildingId] = useState('');
  const [deletingBuildingId, setDeletingBuildingId] = useState(null);
  const [deletingUnitId, setDeletingUnitId] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!showPropertyManager || buildings.length === 0) {
      setManagerBuildingId('');
      return;
    }
    const matched =
      selectedBuildingId !== 'all' && buildings.some((b) => b.id === selectedBuildingId)
        ? selectedBuildingId
        : buildings[0].id;
    // 창이 열려 있는 동안 목록을 다시 불러와도(건물·호실 수정 후) 보고 있던 건물을 유지
    setManagerBuildingId((prev) => (buildings.some((b) => b.id === prev) ? prev : matched));
  }, [showPropertyManager, buildings, selectedBuildingId]);

  const selectedBuilding = useMemo(() => {
    if (!buildings.length) return null;
    return buildings.find((b) => b.id === managerBuildingId) || buildings[0];
  }, [buildings, managerBuildingId]);

  const isBuildingOwner = Boolean(
    selectedBuilding && currentUserId && selectedBuilding.user_id === currentUserId
  );

  // 호실 수정: 소유자 또는 편집 권한(staff) 대리인만. 조회 전용(viewer)은 버튼을 숨김
  const canEditUnits =
    isBuildingOwner ||
    Boolean(
      selectedBuilding &&
        currentUserId &&
        memberships.some(
          (m) =>
            m.building_id === selectedBuilding.id &&
            m.member_user_id === currentUserId &&
            m.role === 'staff'
        )
    );

  const buildingUnits = useMemo(() => {
    if (!selectedBuilding) return [];
    return [...unitsData]
      .filter((u) => u.building_id === selectedBuilding.id)
      .sort((a, b) => compareUnitNo(a.unit_no, b.unit_no));
  }, [unitsData, selectedBuilding]);

  if (!showPropertyManager) return null;

  async function handleDeleteBuildingClick() {
    if (!selectedBuilding || !isBuildingOwner || !onDeleteBuilding || deletingBuildingId) return;
    setDeletingBuildingId(selectedBuilding.id);
    try {
      await onDeleteBuilding(selectedBuilding);
    } finally {
      setDeletingBuildingId(null);
    }
  }

  async function handleDeleteUnitClick(unit) {
    if (!unit || !isBuildingOwner || !onDeleteUnit || deletingUnitId) return;
    setDeletingUnitId(unit.id);
    try {
      await onDeleteUnit(unit);
    } finally {
      setDeletingUnitId(null);
    }
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="property-manager-modal-title"
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <DialogKeyboard
          dialogRef={dialogRef}
          onEscape={onClose}
          busy={Boolean(deletingBuildingId || deletingUnitId)}
        />
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <span className="text-sm font-semibold text-blue-600">{APP_NAME}</span>
            <h2 id="property-manager-modal-title" className="text-lg font-extrabold text-slate-900">
              건물 · 호실 관리
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-[13px] text-slate-600 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <span>
            건물 및 호실 삭제는 <strong>건물 소유자</strong>만 가능하며, 실수 방지를 위해{' '}
            <strong>확인창 및 명칭/호실 번호 입력</strong> 절차를 거칩니다.
          </span>
        </div>

        {buildings.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            등록된 건물이 없습니다.
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <label htmlFor="property-manager-building" className="block text-sm font-bold text-slate-700">대상 건물 선택</label>
              <select
                id="property-manager-building"
                value={selectedBuilding?.id || ''}
                onChange={(e) => setManagerBuildingId(e.target.value)}
                className="min-h-[44px] w-full px-3.5 py-2.5 text-base font-semibold border border-slate-300 rounded-xl bg-white"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.user_id === currentUserId ? '(소유)' : '(대행·공유)'}
                  </option>
                ))}
              </select>
            </div>

            {selectedBuilding && (
              <div className="border border-slate-200 rounded-2xl p-3.5 space-y-3 text-[15px]">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 font-extrabold text-[15px] text-slate-900">
                      <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="truncate">{selectedBuilding.name}</span>
                    </div>
                    {selectedBuilding.address && (
                      <div className="flex items-center gap-1 text-[13px] text-slate-500">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="break-keep">{selectedBuilding.address}</span>
                      </div>
                    )}
                    <div className="text-[13px] text-slate-500 pt-0.5">
                      등록 호실 {buildingUnits.length}개 ·{' '}
                      {isBuildingOwner ? '소유자 권한' : '건물 수정·삭제는 소유자만 가능'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                  {isBuildingOwner && onEditBuilding && (
                    <button
                      type="button"
                      onClick={() => onEditBuilding(selectedBuilding)}
                      aria-label={`${selectedBuilding.name} 건물 수정`}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>수정</span>
                    </button>
                  )}
                  {isBuildingOwner && onDeleteBuilding && (
                    <button
                      type="button"
                      onClick={handleDeleteBuildingClick}
                      disabled={deletingBuildingId === selectedBuilding.id}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-600 border border-rose-200 font-bold inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {deletingBuildingId === selectedBuilding.id ? '삭제 중...' : '건물 삭제'}
                      </span>
                    </button>
                  )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      호실 목록 ({buildingUnits.length})
                    </span>
                    {!isBuildingOwner && (
                      <span className="text-[13px] text-slate-500">
                        소유자 계정이 아닙니다
                      </span>
                    )}
                  </div>

                  {buildingUnits.length === 0 ? (
                    <div className="py-5 text-center text-[13px] text-slate-500 bg-slate-50 rounded-xl">
                      이 건물에 등록된 호실이 없습니다.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-80 overflow-y-auto pr-0.5">
                      {buildingUnits.map((unit) => {
                        const isLeased = unit.status === 'leased' && unit.activeLease;
                        return (
                          <div
                            key={unit.id}
                            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 px-3 py-2 rounded-xl border border-slate-200/80 bg-slate-50/60"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <DoorClosed className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span className="font-bold text-slate-900 shrink-0">
                                {unit.unit_no}
                              </span>
                              <span className="text-[13px] text-slate-500 truncate">
                                {isLeased
                                  ? unit.tenant?.company_name || '임대 중'
                                  : '공실'}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                            {canEditUnits && onEditUnit && (
                              <button
                                type="button"
                                onClick={() => onEditUnit(unit)}
                                aria-label={`${unit.unit_no} 수정`}
                                className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>수정</span>
                              </button>
                            )}
                            {isBuildingOwner && onDeleteUnit && (
                              <button
                                type="button"
                                onClick={() => handleDeleteUnitClick(unit)}
                                disabled={deletingUnitId === unit.id}
                                className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 disabled:opacity-50 text-rose-600 border border-rose-200 font-bold inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>
                                  {deletingUnitId === unit.id ? '삭제 중...' : '삭제'}
                                </span>
                              </button>
                            )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}