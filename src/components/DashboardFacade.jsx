import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatKoreanAmountPreview } from '../utils/leaseHelpers';
import { getMonthPaymentStatus } from '../utils/statusLabels';
import { getStatusLight, getFloorKey, STATUS_LIGHT } from '../utils/statusLight';

// 대시보드 '건물 정면': 선택한 달의 호실을 층별 창으로 그리고 수납 상태 색으로 불을 켬.
// 숫자(건수·금액·수납률)는 기존 집계(summary)를 그대로 쓰고, 창 색만 호실별 상태 헬퍼로 판정한다.
// 색은 테마와 무관하게 고정(theme-keep): 랜딩 예시 건물과 같은 밤 건물 모습
const unitNoCollator = new Intl.Collator('ko', { numeric: true });

function groupByFloor(items) {
  const floors = new Map();
  items.forEach((it) => {
    const f = getFloorKey(it.unitNo);
    if (!floors.has(f.key)) floors.set(f.key, { ...f, units: [] });
    floors.get(f.key).units.push(it);
  });
  return [...floors.values()]
    .sort((a, b) => b.order - a.order)
    .map((f) => ({ ...f, units: f.units.sort((a, b) => unitNoCollator.compare(a.unitNo, b.unitNo)) }));
}

function FacadeWindow({ it, order, onSelect, isSelected }) {
  const light = getStatusLight(it.statusKey);
  const isVacant = !light.fill;
  return (
    <button
      type="button"
      onClick={(e) => {
        // 더블클릭의 두 번째 클릭은 무시: 카드가 열리자마자 다시 닫히지 않게
        if (e.detail <= 1) onSelect?.(it.id);
      }}
      aria-label={`${it.unitNo} ${it.tenantName ? `${it.tenantName} ` : ''}${light.label} · 호실 정보 보기`}
      aria-pressed={isSelected}
      title={`${it.unitNo} ${it.tenantName || ''} · ${light.label}`}
      data-testid="dash-facade-window"
      data-unit-window={it.id}
      data-status={it.statusKey}
      className={`facade-window relative h-11 w-14 rounded-md cursor-pointer outline-none transition-transform hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#16244A] ${
        isVacant ? 'border border-dashed border-[#5B6B8C]' : ''
      } ${isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#16244A] scale-[1.05]' : ''}`}
      style={{
        animationDelay: `${80 + Math.min(order, 30) * 40}ms`,
        background: light.fill || 'transparent',
        boxShadow: light.glow ? `0 0 14px ${light.glow}` : undefined,
      }}
    >
      <span
        className="absolute left-1.5 top-1 max-w-[calc(100%-8px)] truncate text-[13px] font-bold tabular-nums"
        style={{ color: isVacant ? '#A9B7D6' : light.text }}
      >
        {String(it.unitNo || '').replace(/호$/, '')}
      </span>
    </button>
  );
}

export default function DashboardFacade({
  units,
  summary,
  currentYearMonth,
  selectedYear,
  selectedMonth,
  todayStr,
  currentMonthLabel,
  shortMonthLabel,
  showBuildingGroups,
  onSelectUnit,
  selectedUnitId,
}) {
  const [showMeta, setShowMeta] = useState(false);

  // 호실별 창 상태 (카드·리스트와 같은 헬퍼)
  const groups = useMemo(() => {
    const items = units.map((u) => {
      const status = u.activeLease
        ? getMonthPaymentStatus(u.activeLease, u.currentPayment, currentYearMonth, selectedYear, selectedMonth, todayStr)
        : null;
      return {
        id: u.id,
        unitNo: u.unit_no,
        tenantName: u.tenant?.company_name || '',
        statusKey: u.activeLease ? status?.key || 'scheduled' : 'vacant',
        buildingId: u.building_id,
        buildingName: u.buildings?.name || '',
      };
    });
    if (!showBuildingGroups) return [{ key: 'one', name: '', floors: groupByFloor(items) }];
    const byBuilding = new Map();
    items.forEach((it) => {
      if (!byBuilding.has(it.buildingId)) byBuilding.set(it.buildingId, { key: it.buildingId, name: it.buildingName, items: [] });
      byBuilding.get(it.buildingId).items.push(it);
    });
    return [...byBuilding.values()].map((b) => ({ key: b.key, name: b.name, floors: groupByFloor(b.items) }));
  }, [units, currentYearMonth, selectedYear, selectedMonth, todayStr, showBuildingGroups]);

  // 불이 켜지는 순서: 아래층부터 위로
  const litOrder = useMemo(() => {
    const map = new Map();
    let i = 0;
    groups.forEach((g) => [...g.floors].reverse().forEach((f) => f.units.forEach((u) => map.set(u.id, i++))));
    return map;
  }, [groups]);

  const presentKeys = useMemo(() => {
    const set = new Set();
    groups.forEach((g) => g.floors.forEach((f) => f.units.forEach((u) => set.add(u.statusKey))));
    return set;
  }, [groups]);

  // 수납률: 집계 훅(summary.collectionRate)과 같은 기준. 청구가 없거나 '기록 없음' 호실이 섞인 달은 —
  const collectionRate = summary.collectionRate;
  const noRecordCount = Number(summary.noRecordCount || 0);
  const beforeStartCount = Number(summary.beforeStartCount || 0);
  const excludedNote = [
    noRecordCount > 0 ? `기록 없음 ${noRecordCount}건` : '',
    beforeStartCount > 0 ? `입주 전 ${beforeStartCount}건` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const collectionRateTitle =
    collectionRate == null
      ? noRecordCount > 0
        ? `기록 없음 ${noRecordCount}건이 있어 수납률을 계산하지 않습니다.`
        : summary.isFutureUncreated
          ? '아직 오지 않은 달이라 수납률을 계산하지 않습니다.'
          : '이 달 청구 내역이 없어 수납률을 계산하지 않습니다.'
      : undefined;
  // 이 달 청구 기록이 아직 없는 호실 수(입주 전 달 제외)
  const missingCount = Number(summary.missingScheduleCount || 0);
  const awaitingTotal = Number(summary.awaitingCount || 0) + Number(summary.scheduledCount || 0);

  // 입금완료 금액에는 일부 입금액도 들어 있으므로, 일부 입금이 있는 달은 건수와 금액의 대상이 다름을 밝힘
  const partialCount = Number(summary.partialCount || 0);

  const legend = [
    { key: 'paid', label: '입금완료', count: summary.paidCount, amount: summary.paidAmountSum, partialCount, swatch: STATUS_LIGHT.paid.fill },
    { key: 'awaiting', label: '입금대기 · 청구예정', count: awaitingTotal, amount: summary.scheduledAmountSum, swatch: STATUS_LIGHT.awaiting.fill, swatch2: STATUS_LIGHT.scheduled.fill },
    { key: 'overdue', label: '납부일 경과', count: summary.overdueCount, amount: summary.overdueAmountSum, swatch: STATUS_LIGHT.overdue.fill },
    { key: 'vacant', label: '공실', count: summary.vacantCount, dashed: true },
  ];
  if (presentKeys.has('no_record') || presentKeys.has('before_start')) {
    legend.push({ key: 'recordless', label: '기록 없음 · 입주 전', swatch: STATUS_LIGHT.no_record.fill });
  }

  return (
    <div
      data-testid="dash-facade"
      aria-label={`${shortMonthLabel} 수납 현황 · 호실별 창`}
      className="theme-keep rounded-3xl bg-[#0E1A33] text-white border border-[#24345C] shadow-[0_18px_44px_-28px_rgba(14,26,51,0.7)] overflow-hidden"
    >
      <div className="px-4 pt-3.5 sm:px-5 sm:pt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-extrabold tracking-tight">{shortMonthLabel} 수납 현황</h2>
          <p className="text-[13px] text-[#8E9DC0] mt-0.5">창을 누르면 그 호실 카드가 떠요</p>
        </div>
        <div className="text-right shrink-0">
          <span
            data-testid="collection-rate"
            title={collectionRateTitle}
            aria-label={collectionRate == null ? `수납률 계산 안 함. ${collectionRateTitle}` : undefined}
            className={`block text-2xl sm:text-[28px] leading-none font-extrabold tabular-nums tracking-tight ${
              collectionRate == null ? 'text-[#7F8FB3]' : 'text-white'
            }`}
          >
            <span className="sr-only">수납률 </span>
            {collectionRate == null ? '—' : `${collectionRate}%`}
          </span>
          <span className="block text-[13px] text-[#A9B7D6] mt-1">
            수납률
            {missingCount > 0 && (
              <span
                data-testid="missing-bill-count"
                title={`${shortMonthLabel} 청구 기록이 아직 만들어지지 않은 호실 ${missingCount}건`}
                className="ml-1.5 font-bold text-[#FBBF24] tabular-nums"
              >
                미생성 {missingCount}건
              </span>
            )}
          </span>
        </div>
      </div>

      {/* 건물 몸체: 층별 창 */}
      <div className="mt-3 mx-3 sm:mx-4 space-y-3">
        {groups.map((g) => (
          <div key={g.key}>
            {g.name && <p className="mb-1.5 px-1 text-[13px] font-bold text-[#C9D4EC] truncate">{g.name}</p>}
            <div className="bg-[#16244A] rounded-t-xl px-2.5 sm:px-3 pt-2.5 pb-2.5">
              <ul className="space-y-2" aria-label={g.name ? `${g.name} 층별 호실` : '층별 호실'}>
                {g.floors.map((f) => (
                  <li key={f.key} className="flex items-start gap-2">
                    <span className="w-10 shrink-0 pt-3 text-[13px] font-semibold text-[#A9B7D6] tabular-nums">{f.label}</span>
                    <div className="flex-1 flex flex-wrap gap-1.5 sm:gap-2">
                      {f.units.map((u) => (
                        <FacadeWindow
                          key={u.id}
                          it={u}
                          order={litOrder.get(u.id) || 0}
                          onSelect={onSelectUnit}
                          isSelected={selectedUnitId === u.id}
                        />
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      {/* 바닥 = 수납 진행 막대 (수납률을 계산하지 않는 달은 회색 빈 막대) */}
      <div className="mx-3 sm:mx-4">
        {collectionRate == null ? (
          <div
            data-testid="collection-bar"
            data-empty="true"
            title={collectionRateTitle}
            className="w-full h-1.5 rounded-b bg-[#24345C] border border-dashed border-[#5B6B8C]"
          />
        ) : (
          <div data-testid="collection-bar" className="w-full h-1.5 rounded-b bg-[#24345C] overflow-hidden flex">
            <div style={{ width: `${summary.paidPct}%`, background: STATUS_LIGHT.paid.fill }} className="h-full transition-all duration-300" />
            <div style={{ width: `${summary.scheduledPct}%`, background: STATUS_LIGHT.awaiting.fill }} className="h-full transition-all duration-300" />
            <div style={{ width: `${summary.overduePct}%`, background: STATUS_LIGHT.overdue.fill }} className="h-full transition-all duration-300" />
          </div>
        )}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-4 sm:px-5 pt-3 text-[13px] text-[#C9D4EC]" aria-label="창 색 안내와 건수">
        {legend.map((l) => (
          <li key={l.key} className="inline-flex items-center gap-1.5 tabular-nums">
            <span aria-hidden="true" className="inline-flex gap-0.5">
              <span
                className={`w-2.5 h-2.5 rounded-sm ${l.dashed ? 'border border-dashed border-[#7F8FB3]' : ''}`}
                style={l.dashed ? undefined : { background: l.swatch }}
              />
              {l.swatch2 && <span className="w-2.5 h-2.5 rounded-sm" style={{ background: l.swatch2 }} />}
            </span>
            <span>
              {l.label}
              {l.count != null && !(l.partialCount > 0) && <b className="ml-1 text-white">{l.count}</b>}
              {l.partialCount > 0 ? (
                <span data-testid="paid-with-partial" className="text-[#8E9DC0]">
                  {' · '}
                  <span className="whitespace-nowrap">실제 수납액 {formatKoreanAmountPreview(l.amount)}</span>{' '}
                  <span className="whitespace-nowrap">
                    (완납 <b className="text-white">{l.count}</b> + 일부 <b className="text-white">{l.partialCount}</b>)
                  </span>
                </span>
              ) : (
                l.amount != null &&
                Number(l.count) > 0 && (
                  <span className="text-[#8E9DC0]"> · {formatKoreanAmountPreview(l.amount)}</span>
                )
              )}
            </span>
          </li>
        ))}
        <li className="inline-flex items-center gap-1.5 tabular-nums">
          <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[#818CF8]" />
          <span>
            계산서 발행필요<b className="ml-1 text-white">{summary.taxNeededCount}</b>
          </span>
        </li>
      </ul>

      {excludedNote && (
        <p data-testid="excluded-note" className="px-4 sm:px-5 pt-2 text-[13px] text-[#A9B7D6] leading-snug">
          {excludedNote}은(는) 건수·수납률에서 제외했습니다.
        </p>
      )}

      <div className="px-4 sm:px-5 pt-2 pb-3.5">
        <button
          type="button"
          onClick={() => setShowMeta((v) => !v)}
          aria-expanded={showMeta}
          className="sm:hidden min-h-[44px] inline-flex items-center gap-0.5 text-[13px] font-semibold text-[#A9B7D6] hover:text-white"
        >
          월세·보증금 합계
          <ChevronDown className={`w-3 h-3 transition-transform ${showMeta ? 'rotate-180' : ''}`} />
        </button>
        <div
          className={`text-[13px] text-[#8E9DC0] flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums mt-1 sm:mt-0 ${
            showMeta ? 'flex' : 'hidden sm:flex'
          }`}
        >
          {noRecordCount > 0 && (
            <>
              <span data-testid="reference-amount-note">참고 금액 (기록 없음 {noRecordCount}건은 현재 계약 기준)</span>
              <span>·</span>
            </>
          )}
          <span>
            {currentMonthLabel} 월세 {formatKoreanAmountPreview(summary.currentTotalRent)}
          </span>
          <span>·</span>
          <span>관리비 {formatKoreanAmountPreview(summary.currentTotalMaint)}</span>
          <span>·</span>
          <span>보증금 {formatKoreanAmountPreview(summary.totalDeposit)}</span>
          <span>·</span>
          <span>
            임대 {summary.leasedCount} · 공실 {summary.vacantCount}
          </span>
          {summary.autoRenewedCount > 0 && (
            <>
              <span>·</span>
              <span>묵시적 갱신 {summary.autoRenewedCount}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
