import React, { useEffect, useRef } from 'react';
import {
  Building2,
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  User,
  LogOut,
} from 'lucide-react';
import { APP_NAME, MONTH_OPTIONS } from '../lib/supabase';

export default function HeaderBar({
  isDelegatedActiveBuilding,
  selectedYear,
  selectedMonth,
  currentMonthLabel,
  todayYear,
  todayMonth,
  isMonthPickerOpen,
  setIsMonthPickerOpen,
  pickerYear,
  setPickerYear,
  onCloseBuildingMenu,
  onGoHome,
  onShiftMonth,
  onSelectPickerMonth,
  onJumpToTodayMonth,
  onOpenMyPage,
  onSignOut,
}) {
  const monthPickerRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target)) {
        setIsMonthPickerOpen(false);
      }
    }
    if (isMonthPickerOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isMonthPickerOpen, setIsMonthPickerOpen]);

  function handleToggleMonthPicker() {
    if (!isMonthPickerOpen) {
      setPickerYear(selectedYear);
      onCloseBuildingMenu?.();
    }
    setIsMonthPickerOpen((prev) => !prev);
  }

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-wrap">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 text-base font-extrabold text-blue-600 hover:text-blue-700 active:opacity-75 transition cursor-pointer shrink-0 py-1"
            title="홈 화면으로 이동"
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>{APP_NAME}</span>
          </button>

          {isDelegatedActiveBuilding && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
              <Briefcase className="w-3 h-3" />
              <span>업무 대행 중</span>
            </span>
          )}

          {/* 연·월 미니 달력 팝오버 컨트롤 */}
          <div ref={monthPickerRef} className="relative inline-flex items-center shrink-0">
            <div className="inline-flex items-center bg-blue-50 text-blue-900 border border-blue-200 rounded-full p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => onShiftMonth(-1)}
                className="p-2 hover:bg-blue-100 rounded-full transition"
                title="이전 달"
              >
                <ChevronLeft className="w-3.5 h-3.5 text-blue-700" />
              </button>

              <button
                type="button"
                onClick={handleToggleMonthPicker}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 hover:bg-blue-100/80 rounded-full transition cursor-pointer"
                title="달력에서 연·월 선택"
              >
                <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>{currentMonthLabel}</span>
                <ChevronDown
                  className={`w-3 h-3 text-blue-600 transition-transform ${
                    isMonthPickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => onShiftMonth(1)}
                className="p-2 hover:bg-blue-100 rounded-full transition"
                title="다음 달"
              >
                <ChevronRight className="w-3.5 h-3.5 text-blue-700" />
              </button>
            </div>

            {isMonthPickerOpen && (
              <div className="absolute left-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-lg border border-slate-200 p-3.5 z-30">
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y - 1)}
                    className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 transition"
                    title="이전 연도"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-extrabold text-slate-900">{pickerYear}년</span>
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y + 1)}
                    className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 transition"
                    title="다음 연도"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {MONTH_OPTIONS.map((m) => {
                    const isSelected = pickerYear === selectedYear && m === selectedMonth;
                    const isToday = pickerYear === todayYear && m === todayMonth;

                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onSelectPickerMonth(m)}
                        className={`py-2 rounded-xl text-xs font-bold transition relative ${
                          isSelected
                            ? 'bg-blue-600 text-white shadow-xs'
                            : isToday
                            ? 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {m}월
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">
                    오늘: {todayYear}년 {todayMonth}월
                  </span>
                  <button
                    type="button"
                    onClick={onJumpToTodayMonth}
                    className="font-bold text-blue-600 hover:text-blue-700 px-2 py-1 rounded-lg hover:bg-blue-50 transition"
                  >
                    이번 달로 이동
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMyPage}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            title="마이페이지"
          >
            <User className="w-4 h-4 text-slate-600" />
            <span className="hidden sm:inline">마이페이지</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition"
            title="로그아웃"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}