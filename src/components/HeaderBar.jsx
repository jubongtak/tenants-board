import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  User,
  LogOut,
  Bell,
  AlertCircle,
  FileText,
  FileClock,
  Clock,
  CheckCircle2,
  Menu,
  Plus,
  Home,
  Users,
  X,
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
  buildings = [],
  selectedBuildingId = 'all',
  onSelectBuilding,
  ownedBuildingsCount = 0,
  canEditData = false,
  onOpenBuildingModal,
  onOpenAddUnitModal,
  onOpenMembersModal,
  notificationItems = [],
  onSelectNotificationFilter,
  onCloseBuildingMenu,
  onGoHome,
  onShiftMonth,
  onSelectPickerMonth,
  onJumpToTodayMonth,
  onOpenMyPage,
  onSignOut,
}) {
  const monthPickerRef = useRef(null);
  const bellMenuRef = useRef(null);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState(false);

  const totalPendingCount = notificationItems.reduce(
    (sum, item) => sum + Number(item.count || 0),
    0
  );

  useEffect(() => {
    function handleOutsideClick(event) {
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target)) {
        setIsMonthPickerOpen(false);
      }
      if (bellMenuRef.current && !bellMenuRef.current.contains(event.target)) {
        setIsBellOpen(false);
      }
    }
    if (isMonthPickerOpen || isBellOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isMonthPickerOpen, isBellOpen, setIsMonthPickerOpen]);

  useEffect(() => {
    if (isMonthPickerOpen) {
      setIsBellOpen(false);
    }
  }, [isMonthPickerOpen]);

  useEffect(() => {
    if (!isNavDrawerOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setIsNavDrawerOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNavDrawerOpen]);

  function handleToggleMonthPicker() {
    if (!isMonthPickerOpen) {
      setPickerYear(selectedYear);
      setIsBellOpen(false);
      onCloseBuildingMenu?.();
    }
    setIsMonthPickerOpen((prev) => !prev);
  }

  function handleToggleBellMenu() {
    if (!isBellOpen) {
      setIsMonthPickerOpen(false);
      onCloseBuildingMenu?.();
    }
    setIsBellOpen((prev) => !prev);
  }

  function renderNotificationIcon(kind) {
    if (kind === 'overdue') {
      return <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />;
    }
    if (kind === 'tax_needed') {
      return <FileText className="w-4 h-4 text-amber-600 shrink-0" />;
    }
    if (kind === 'pre_billing_due') {
      return <FileClock className="w-4 h-4 text-indigo-600 shrink-0" />;
    }
    return <Clock className="w-4 h-4 text-teal-600 shrink-0" />;
  }

  return (
    <>
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-wrap">
            {/* 좌측 상단 메뉴 버튼 */}
            <button
              type="button"
              onClick={() => {
                setIsBellOpen(false);
                setIsMonthPickerOpen(false);
                onCloseBuildingMenu?.();
                setIsNavDrawerOpen(true);
              }}
              aria-label="메뉴 열기"
              title="메뉴"
              className="p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsBellOpen(false);
                onGoHome?.();
              }}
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

          {/* 우측 상단: 알림 종만 깔끔하게 유지 */}
          <div ref={bellMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={handleToggleBellMenu}
              aria-label="오늘 할 일 알림"
              title="오늘 할 일 알림"
              className={`relative p-2 rounded-xl transition cursor-pointer ${
                isBellOpen
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Bell className="w-4 h-4" />
              {totalPendingCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center leading-none shadow-xs">
                  {totalPendingCount > 99 ? '99+' : totalPendingCount}
                </span>
              )}
            </button>

            {isBellOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3.5 z-30 space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      오늘 챙길 할 일
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {currentMonthLabel} 기준 미처리 항목
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 tabular-nums">
                    총 {totalPendingCount}건
                  </span>
                </div>

                {totalPendingCount === 0 ? (
                  <div className="py-5 text-center space-y-1.5">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
                    <div className="text-xs font-bold text-slate-700">
                      오늘 처리할 알림이 없습니다
                    </div>
                    <p className="text-[11px] text-slate-400">
                      연체·세금계산서·만기 임박 건이 생기면 여기에 표시됩니다.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    {notificationItems
                      .filter((item) => Number(item.count || 0) > 0)
                      .map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            setIsBellOpen(false);
                            onSelectNotificationFilter?.(item.filterKey);
                          }}
                          className="w-full text-left p-2.5 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200/80 transition flex items-start justify-between gap-2.5 cursor-pointer"
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <div className="mt-0.5">{renderNotificationIcon(item.key)}</div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-800 truncate">
                                {item.title}
                              </div>
                              {item.subtitle && (
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-rose-50 text-rose-700 shrink-0 tabular-nums">
                            {item.count}건
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 좌측 상단 메뉴 서랍 (Drawer) */}
      {isNavDrawerOpen && (
        <div
          onClick={() => setIsNavDrawerOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[82vw] bg-white h-full shadow-2xl border-r border-slate-200 p-5 flex flex-col justify-between gap-4 overflow-y-auto"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="inline-flex items-center gap-2 text-sm font-extrabold text-blue-600">
                  <Building2 className="w-4 h-4" />
                  <span>{APP_NAME}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsNavDrawerOpen(false)}
                  aria-label="메뉴 닫기"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1">
                <div className="px-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  바로가기
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsNavDrawerOpen(false);
                    onGoHome?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <Home className="w-4 h-4 text-blue-600" />
                  <span>대시보드 홈</span>
                </button>
              </div>

              {buildings.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-2 text-[11px] font-bold text-slate-400">
                    건물 선택 ({buildings.length})
                  </div>
                  <div className="space-y-1">
                    {buildings.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBuilding?.('all');
                          setIsNavDrawerOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                          selectedBuildingId === 'all'
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        전체 건물 보기
                      </button>
                    )}
                    {buildings.map((b) => {
                      const active = selectedBuildingId === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            onSelectBuilding?.(b.id);
                            setIsNavDrawerOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold truncate transition cursor-pointer ${
                            active
                              ? 'bg-blue-50 text-blue-700 font-bold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {b.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="px-2 text-[11px] font-bold text-slate-400">
                  등록 · 권한 관리
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsNavDrawerOpen(false);
                    onOpenBuildingModal?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-slate-600" />
                  <span>새 건물 등록</span>
                </button>

                {canEditData && buildings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsNavDrawerOpen(false);
                      onOpenAddUnitModal?.();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50/70 hover:bg-blue-100/70 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-blue-600" />
                    <span>호실 · 계약 추가</span>
                  </button>
                )}

                {ownedBuildingsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsNavDrawerOpen(false);
                      onOpenMembersModal?.();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-slate-600" />
                    <span>대리인 · 멤버 관리</span>
                  </button>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setIsNavDrawerOpen(false);
                  onOpenMyPage?.();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <User className="w-4 h-4 text-slate-600" />
                <span>마이페이지</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsNavDrawerOpen(false);
                  onSignOut?.();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>로그아웃</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}