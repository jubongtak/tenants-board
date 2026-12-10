import React from 'react';
import { Building2, DoorOpen, CheckCircle2, Plus } from 'lucide-react';

export default function EmptyDashboardState({
  mode = 'no_building', // 'no_building' | 'no_unit'
  activeBuilding,
  canEditData,
  onOpenBuildingModal,
  onOpenAddUnitModal,
}) {
  if (mode === 'no_building') {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <Building2 className="w-6 h-6" />
        </div>

        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="text-lg font-extrabold text-slate-900">
            첫 건물을 등록하고 관리를 시작해 보세요
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            건물과 호실을 등록하면 월세 수납 현황, 전자세금계산서 발행,
            계약 만기 알림과 입·퇴실 사진첩을 한곳에서 관리할 수 있습니다.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-xl mx-auto text-left text-xs">
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
            <div className="font-bold text-blue-700">1단계 · 건물 등록</div>
            <div className="text-slate-600 mt-0.5">건물명과 주소를 간단히 입력합니다.</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="font-bold text-slate-700">2단계 · 호실·계약 추가</div>
            <div className="text-slate-600 mt-0.5">공실 또는 임대 중 호실을 등록합니다.</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="font-bold text-slate-700">3단계 · 수납·세금계산서</div>
            <div className="text-slate-600 mt-0.5">매월 입금과 발행 상태를 체크합니다.</div>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={onOpenBuildingModal}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>첫 건물 등록하기</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-4">
      <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
        <DoorOpen className="w-5 h-5" />
      </div>

      <div className="space-y-1 max-w-md mx-auto">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
          {activeBuilding?.name
            ? `${activeBuilding.name}에 등록된 호실이 아직 없습니다`
            : '등록된 호실이 아직 없습니다'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          첫 호실을 추가해 임대 계약이나 공실 현황을 기록해 보세요.
        </p>
      </div>

      {canEditData && (
        <button
          type="button"
          onClick={onOpenAddUnitModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>첫 호실·계약 추가하기</span>
        </button>
      )}

      <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
        <span>지금은 공실로만 등록해 두고 나중에 계약을 연결할 수도 있습니다.</span>
      </div>
    </div>
  );
}