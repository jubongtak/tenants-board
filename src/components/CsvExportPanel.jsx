import React, { useId, useMemo, useState } from 'react';
import { ChevronDown, Download } from 'lucide-react';
import { CSV_MAX_MONTHS, formatYearMonthLabel, listYearMonths } from '../utils/csvExport';

// 설정 서랍 > 데이터 · 계정 > 데이터 내보내기 (CSV)
// 기간: 선택한 달 / 연도 전체 / 시작월~종료월. 권한이 없으면(임대인 외) 카드 자체를 비활성으로 두고 이유를 표시
const PERIOD_OPTIONS = [
  { value: 'month', label: '선택한 달' },
  { value: 'year', label: '연도 전체' },
  { value: 'range', label: '기간 지정' },
];

export default function CsvExportPanel({
  canExportCsv = false,
  isDemoMode = false,
  currentMonthLabel = '',
  selectedYearMonth = '',
  todayYear,
  onExport,
  onDone,
}) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const selectedYear = Number(String(selectedYearMonth).slice(0, 4)) || todayYear;
  const [mode, setMode] = useState('month');
  const [year, setYear] = useState(selectedYear);
  const [startYm, setStartYm] = useState(`${selectedYear}-01`);
  const [endYm, setEndYm] = useState(selectedYearMonth);

  // 고를 수 있는 연도: (선택 연도·올해 중 이른 해 - 3) ~ (올해 + 1)
  const yearOptions = useMemo(() => {
    const thisYear = Number(todayYear) || selectedYear;
    const from = Math.min(selectedYear, thisYear) - 3;
    const to = Math.max(selectedYear, thisYear) + 1;
    const list = [];
    for (let y = to; y >= from; y -= 1) list.push(y);
    return list;
  }, [todayYear, selectedYear]);

  const monthOptions = useMemo(() => {
    const from = yearOptions[yearOptions.length - 1];
    const to = yearOptions[0];
    return listYearMonths(`${from}-01`, `${to}-12`);
  }, [yearOptions]);

  const period =
    mode === 'year'
      ? { startYm: `${year}-01`, endYm: `${year}-12` }
      : mode === 'range'
        ? { startYm, endYm }
        : { startYm: selectedYearMonth, endYm: selectedYearMonth };
  const monthCount = listYearMonths(period.startYm, period.endYm).length;
  const rangeError =
    mode !== 'range'
      ? ''
      : monthCount === 0
        ? '시작월이 종료월보다 늦습니다.'
        : monthCount > CSV_MAX_MONTHS
          ? `한 번에 최대 ${CSV_MAX_MONTHS}개월까지 내보낼 수 있습니다.`
          : '';

  const periodSummary =
    mode === 'month'
      ? currentMonthLabel
      : `${formatYearMonthLabel(period.startYm)} ~ ${formatYearMonthLabel(period.endYm)}${
          monthCount > 0 ? ` (${monthCount}개월)` : ''
        }`;

  const selectClass =
    'w-full min-h-[44px] px-2.5 py-2 bg-white border border-slate-300 rounded-xl text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500';

  return (
    <div
      className={`rounded-2xl border ${
        canExportCsv ? 'border-slate-200' : 'border-dashed border-slate-300'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          if (!canExportCsv) return;
          setOpen((v) => !v);
        }}
        aria-disabled={!canExportCsv || undefined}
        aria-describedby={!canExportCsv ? 'export-csv-disabled-reason' : undefined}
        aria-expanded={canExportCsv ? open : undefined}
        aria-controls={canExportCsv ? panelId : undefined}
        data-testid="export-csv-button"
        className={`min-h-[44px] w-full flex items-center justify-between gap-2 px-3.5 py-3.5 rounded-2xl transition text-left ${
          canExportCsv ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-not-allowed'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              canExportCsv
                ? 'theme-keep bg-[#0E1A33] text-[#34D399] ring-1 ring-[#24345C]'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            <Download className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className={`text-sm font-extrabold ${canExportCsv ? 'text-slate-900' : 'text-slate-500'}`}>
              데이터 내보내기 (CSV)
            </div>
            <p
              id={!canExportCsv ? 'export-csv-disabled-reason' : undefined}
              className="text-[13px] text-slate-500 mt-0.5"
            >
              {canExportCsv
                ? `${isDemoMode ? '샘플 데이터 · ' : ''}호실·수납 내역 (엑셀용) · 기간 선택`
                : '건물 소유자(임대인) 계정만 내보낼 수 있습니다.'}
            </p>
          </div>
        </div>
        {canExportCsv && (
          <ChevronDown
            className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {canExportCsv && open && (
        <div id={panelId} data-testid="export-csv-panel" className="px-3.5 pb-3.5 space-y-2.5">
          <div
            role="radiogroup"
            aria-label="내보낼 기간"
            data-testid="export-csv-period"
            className="grid grid-cols-3 gap-1.5"
          >
            {PERIOD_OPTIONS.map((opt) => {
              const active = mode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMode(opt.value)}
                  className={`min-h-[44px] px-2 rounded-xl text-[13px] font-bold border transition ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {mode === 'year' && (
            <label className="block space-y-1">
              <span className="block text-[13px] font-semibold text-slate-600">연도</span>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                data-testid="export-csv-year"
                className={selectClass}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}년 (1월~12월)
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode === 'range' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1 min-w-0">
                <span className="block text-[13px] font-semibold text-slate-600">시작월</span>
                <select
                  value={startYm}
                  onChange={(e) => setStartYm(e.target.value)}
                  data-testid="export-csv-start"
                  className={selectClass}
                >
                  {monthOptions.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatYearMonthLabel(ym)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 min-w-0">
                <span className="block text-[13px] font-semibold text-slate-600">종료월</span>
                <select
                  value={endYm}
                  onChange={(e) => setEndYm(e.target.value)}
                  data-testid="export-csv-end"
                  className={selectClass}
                >
                  {monthOptions.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatYearMonthLabel(ym)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <p className="text-[13px] text-slate-500 leading-snug" data-testid="export-csv-summary">
            {rangeError ? (
              <span role="alert" className="font-semibold text-rose-600">
                {rangeError}
              </span>
            ) : (
              <>
                {periodSummary} · 지금 고른 건물 기준, 달마다 호실별 한 줄씩 내보냅니다. 호실 정보는 현재 계약
                기준입니다.
              </>
            )}
          </p>

          <dl
            data-testid="export-csv-scope"
            className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-[13px] text-slate-600 leading-snug break-keep tabular-nums"
          >
            <div>
              <dt className="font-bold text-slate-800">담기는 내용</dt>
              <dd>
                현재 계약의 임차인, 계약 기간, 금액과 달마다 수납 상태, 세금계산서 상태. 한 번에 최대 {CSV_MAX_MONTHS}개월까지
                받을 수 있습니다.
              </dd>
            </div>
            <div>
              <dt className="font-bold text-slate-800">담기지 않는 내용</dt>
              <dd>
                끝난 계약의 기록, 계약서와 현장 사진, 임차인 연락처, 메모, 업무 대행 중인 건물. 지금 공실인 호실은 지난달도{' '}
                <span className="whitespace-nowrap">&lsquo;공실&rsquo;로</span> 나옵니다.
              </dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={Boolean(rangeError)}
            onClick={() => {
              const ok = onExport?.(period);
              if (ok !== false) {
                setOpen(false);
                onDone?.();
              }
            }}
            data-testid="export-csv-download"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            CSV 내려받기
          </button>
        </div>
      )}
    </div>
  );
}
