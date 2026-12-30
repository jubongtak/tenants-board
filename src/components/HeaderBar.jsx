import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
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
  CalendarCheck2,
  Settings,
  SlidersHorizontal,
  BookOpen,
  Sparkles,
  Sun,
  Moon,
  Monitor,
  UserCog,
  UserX,
  LayoutGrid,
  List,
  MessageSquareWarning,
  ExternalLink,
} from 'lucide-react';
import CsvExportPanel from './CsvExportPanel';
import PolicyConsentRecord from './PolicyConsentRecord';
import LoginMethodsCard from './LoginMethodsCard';
import { FEEDBACK_URL } from '../data/feedback';
import { THEME_OPTIONS, setThemePreference, useThemePreference } from '../utils/theme';
import { DIALOG_OPEN_EVENT } from '../hooks/useDialogKeyboard';
import useBackLayer from '../hooks/useBackLayer';
import useMenuEscape from '../hooks/useMenuEscape';
import { formatMonthDay } from '../utils/dateFormat';
import { APP_NAME, MONTH_OPTIONS } from '../lib/supabase';
import BrandMark from './BrandMark';

const ROLE_BADGES = {
  owner: { label: '임대인', tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  staff: { label: '실무 담당', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  viewer: { label: '조회 전용', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
};

const UNIT_VIEW_OPTIONS = [
  { value: 'card', label: '카드', Icon: LayoutGrid },
  { value: 'list', label: '리스트', Icon: List },
];

// ☰ 메뉴 서랍 머리: 대시보드 건물 정면과 같은 남색 띠 + 아래쪽에 불 켜진 창 줄(장식)
const BAND_WINDOWS = ['#34D399', '#FBBF24', '#34D399', '#7DD3FC', '#34D399', '#FB7185', '#FBBF24', '#34D399', null, '#34D399'];
function DrawerNightBand({ children }) {
  return (
    <div className="theme-keep -mx-5 -mt-5 bg-[#0E1A33] text-white border-b border-[#24345C]">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">{children}</div>
      <div aria-hidden="true" className="flex gap-1.5 px-5 pb-3">
        {BAND_WINDOWS.map((c, i) => (
          <span
            key={i}
            className={`flex-1 h-1.5 rounded-sm ${c ? '' : 'border border-dashed border-[#5B6B8C]'}`}
            style={c ? { background: c, opacity: 0.85 } : undefined}
          />
        ))}
      </div>
    </div>
  );
}

function DrawerGroupLabel({ children }) {
  return <div className="px-1 text-[13px] font-bold text-slate-500">{children}</div>;
}

const NOTIFICATION_TOGGLE_ITEMS = [
  {
    key: 'propertyTax',
    title: '보유세 알림',
    desc: '재산세(7·9월), 종합부동산세(11·12월) 시즌 안내',
  },
  {
    key: 'filingTax',
    title: '신고·납부 세금 알림',
    desc: '부가가치세(1·7월), 종합소득세(5월) 시즌 안내',
  },
  {
    key: 'monthlyBilling',
    title: '월세·선청구 발행 알림',
    desc: '납부일 경과(연체), 계산서 발행필요, 선청구 도래 안내',
  },
  {
    key: 'leaseExpiry',
    title: '계약 만기 알림',
    desc: '만기 임박 계약 갱신·협의 안내 (기준일은 반복 설정)',
  },
];

export default function HeaderBar({
  isDelegatedActiveBuilding,
  selectedYear,
  selectedMonth,
  currentMonthLabel,
  todayStr = '',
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
  ownedMemberCount = 0,
  canEditData = false,
  onOpenBuildingModal,
  onOpenAddUnitModal,
  onOpenMembersModal,
  onOpenPropertyManager,
  onOpenTaxChecklist,
  notificationSettings = {
    propertyTax: true,
    filingTax: true,
    monthlyBilling: true,
    leaseExpiry: true,
  },
  onToggleNotificationSetting,
  notificationItems = [],
  unreadNotificationCount,
  onOpenTodayTask,
  onAcknowledgeNotification,
  onAcknowledgeAllNotifications,
  isBuildingMenuOpen = false,
  onCloseBuildingMenu,
  onGoHome,
  onShiftMonth,
  onSelectPickerMonth,
  onJumpToTodayMonth,
  onOpenMyPage,
  onOpenRecurringSettings,
  onOpenGuide,
  onOpenChangelog,
  hasNewChangelog = false,
  onSignOut,
  onSignOutAllDevices,
  loginMethods = [],
  onDeleteAccount,
  onExportCsv,
  canExportCsv = false,
  selectedYearMonth = '',
  isDemoMode = false,
  accountEmail = '',
  currentRole = 'viewer',
  delegatedBuildingsCount = 0,
  unitViewMode = 'list',
  onChangeUnitViewMode,
}) {
  const monthPickerRef = useRef(null);
  const monthButtonRef = useRef(null);
  const bellMenuRef = useRef(null);
  const bellButtonRef = useRef(null);
  const bellPanelRef = useRef(null);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState(false);
  const [drawerView, setDrawerView] = useState('main'); // 'main' | 'settings' | 'notifications'
  const [isThemeOpen, setIsThemeOpen] = useState(false); // 설정 > 화면 테마 아코디언 (기본 접힘)

  // 배지·'새 알림' 건수: 확인(읽음) 처리하지 않은 알림만
  const totalPendingCount =
    typeof unreadNotificationCount === 'number'
      ? unreadNotificationCount
      : notificationItems.reduce((sum, item) => sum + Number(item.count || 0), 0);
  const visibleNotificationItems = notificationItems.filter((item) => Number(item.count || 0) > 0);

  const { preference: themePreference, resolved: themeResolved } = useThemePreference();
  const closeDrawer = () => {
    setIsNavDrawerOpen(false);
    setDrawerView('main');
    setIsThemeOpen(false);
  };

  // 다른 창(모달)이 열리면 사이드바를 먼저 닫음 (사이드바 항목이 아닌 경로로 열려도 겹치지 않게)
  useEffect(() => {
    function handleDialogOpen() {
      setIsNavDrawerOpen(false);
      setDrawerView('main');
    }
    window.addEventListener(DIALOG_OPEN_EVENT, handleDialogOpen);
    return () => window.removeEventListener(DIALOG_OPEN_EVENT, handleDialogOpen);
  }, []);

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
    if (isMonthPickerOpen || isBuildingMenuOpen) {
      setIsBellOpen(false);
    }
  }, [isMonthPickerOpen, isBuildingMenuOpen]);

  useEffect(() => {
    if (!isNavDrawerOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        closeDrawer();
        // 키보드 사용자를 위해 포커스를 메뉴 버튼으로 되돌림 (드로어 안 요소가 사라져 body로 빠지지 않게)
        requestAnimationFrame(() => document.querySelector('button[data-nav-menu-button]')?.focus());
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNavDrawerOpen]);

  // 종 알림·월 선택 달력: Esc로 닫고 포커스를 연 버튼으로 되돌림
  useMenuEscape(isBellOpen, () => setIsBellOpen(false), bellButtonRef);
  useMenuEscape(isMonthPickerOpen, () => setIsMonthPickerOpen(false), monthButtonRef);

  // 휴대폰 뒤로가기: 달력·알림·메뉴 서랍만 닫음 (서랍의 설정·알림 화면에서는 첫 메뉴로)
  useBackLayer(isMonthPickerOpen, () => setIsMonthPickerOpen(false));
  useBackLayer(isBellOpen, () => setIsBellOpen(false));
  useBackLayer(isNavDrawerOpen, () => {
    if (drawerView !== 'main') setDrawerView('main');
    else closeDrawer();
  });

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
    if (String(kind || '').startsWith('tax_')) {
      return <CalendarCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />;
    }
    if (kind === 'overdue') {
      return <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />;
    }
    if (kind === 'tax_needed') {
      return <FileText className="w-4 h-4 text-amber-600 shrink-0" />;
    }
    if (kind === 'due_soon') {
      return <Clock className="w-4 h-4 text-blue-600 shrink-0" />;
    }
    if (kind === 'pre_billing_due') {
      return <FileClock className="w-4 h-4 text-indigo-600 shrink-0" />;
    }
    return <Clock className="w-4 h-4 text-teal-600 shrink-0" />;
  }

  return (
    <>
      <header data-notice-anchor className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-2 sm:px-6 py-1 sm:py-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-1 sm:gap-3">
          <div className="flex items-center gap-0.5 sm:gap-3 min-w-0 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setIsBellOpen(false);
                setIsMonthPickerOpen(false);
                onCloseBuildingMenu?.();
                setDrawerView('main');
                setIsNavDrawerOpen(true);
              }}
              aria-label={hasNewChangelog ? '메뉴 열기 (새 업데이트 소식 있음)' : '메뉴 열기'}
              title="메뉴"
              data-nav-menu-button=""
              className="relative w-11 h-11 inline-flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
              {hasNewChangelog && (
                <span
                  aria-hidden="true"
                  data-testid="menu-new-dot"
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsBellOpen(false);
                onGoHome?.();
              }}
              className="inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-slate-900 hover:opacity-80 active:opacity-75 transition cursor-pointer shrink-0 min-w-11 min-h-11 justify-center"
              title="홈 화면으로 이동"
              aria-label={APP_NAME}
            >
              <BrandMark size={22} />
              {/* 좁은 화면: 앱 이름 글자를 숨기고 월 이동을 같은 줄에 배치 */}
              <span className="hidden sm:inline">{APP_NAME}</span>
            </button>

            {isDelegatedActiveBuilding && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[13px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                <Briefcase className="w-3 h-3" />
                <span className="sr-only sm:not-sr-only">업무 대행 중</span>
              </span>
            )}

            <div ref={monthPickerRef} className="relative inline-flex items-center shrink-0">
              <div className="theme-keep inline-flex items-center bg-[#0E1A33] text-white border border-[#24345C] rounded-full p-0.5 text-sm font-bold shadow-[0_6px_16px_-10px_rgba(14,26,51,0.8)]">
                <button
                  type="button"
                  onClick={() => onShiftMonth(-1)}
                  className="w-11 h-11 inline-flex items-center justify-center hover:bg-[#16244A] rounded-full transition"
                  title="이전 달"
                  aria-label="이전 달"
                >
                  <ChevronLeft className="w-5 h-5 text-[#A9B7D6]" />
                </button>

                <button
                  ref={monthButtonRef}
                  type="button"
                  onClick={handleToggleMonthPicker}
                  className="inline-flex items-center min-h-11 gap-1 px-1 sm:px-2.5 whitespace-nowrap hover:bg-[#16244A] rounded-full transition cursor-pointer"
                  title="달력에서 연·월 선택"
                >
                  <Calendar className="hidden sm:block w-4 h-4 text-[#FBBF24] shrink-0" />
                  <span>{currentMonthLabel}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#A9B7D6] transition-transform ${
                      isDelegatedActiveBuilding ? 'max-sm:hidden' : 'max-[379px]:hidden'
                    } ${
                      isMonthPickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onShiftMonth(1)}
                  className="w-11 h-11 inline-flex items-center justify-center hover:bg-[#16244A] rounded-full transition"
                  title="다음 달"
                  aria-label="다음 달"
                >
                  <ChevronRight className="w-5 h-5 text-[#A9B7D6]" />
                </button>
              </div>

              {isMonthPickerOpen && (
                <div data-overlay-layer="month-picker" className="absolute left-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-lg border border-slate-200 p-3.5 z-30 tabular-nums">
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
                    <button
                      type="button"
                      onClick={() => setPickerYear((y) => y - 1)}
                      className="w-11 h-11 inline-flex items-center justify-center hover:bg-slate-100 rounded-lg text-slate-600 transition"
                      title="이전 연도"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-[15px] font-extrabold text-slate-900">{pickerYear}년</span>
                    <button
                      type="button"
                      onClick={() => setPickerYear((y) => y + 1)}
                      className="w-11 h-11 inline-flex items-center justify-center hover:bg-slate-100 rounded-lg text-slate-600 transition"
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
                          className={`min-h-[44px] rounded-xl text-sm font-bold transition relative ${
                            isSelected
                              ? 'theme-keep bg-[#0E1A33] text-white shadow-xs ring-1 ring-[#24345C]'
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

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[13px]">
                    <span className="text-slate-500">
                      오늘: {todayYear}년 {todayMonth}월
                    </span>
                    <button
                      type="button"
                      onClick={onJumpToTodayMonth}
                      className="font-bold text-blue-600 hover:text-blue-700 min-h-[44px] px-2 rounded-lg hover:bg-blue-50 transition"
                    >
                      이번 달로 이동
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div ref={bellMenuRef} className="relative shrink-0">
            <button
              ref={bellButtonRef}
              type="button"
              onClick={handleToggleBellMenu}
              aria-label="오늘 할 일 알림"
              title="오늘 할 일 알림"
              className={`relative w-11 h-11 inline-flex items-center justify-center rounded-xl transition cursor-pointer ${
                isBellOpen
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Bell className="w-5 h-5" />
              {totalPendingCount > 0 && (
                <span className="absolute top-0 right-0 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[13px] font-extrabold inline-flex items-center justify-center leading-none shadow-xs">
                  {totalPendingCount > 99 ? '99+' : totalPendingCount}
                </span>
              )}
            </button>

            {isBellOpen && (
              <div
                ref={bellPanelRef}
                data-overlay-layer="bell"
                role="group"
                aria-label="오늘 챙길 할 일"
                tabIndex={-1}
                className="outline-none absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-1rem)] bg-white rounded-2xl shadow-xl border border-slate-200 p-3.5 z-30 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 break-keep">
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      오늘 챙길 할 일
                    </div>
                    <div className="text-[13px] text-slate-500">
                      {todayStr ? `오늘(${formatMonthDay(todayStr)}) 기준 · 선택한 달과 무관` : '오늘 기준 미처리 항목'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[13px] font-bold bg-slate-100 text-slate-700 tabular-nums">
                      새 알림 {totalPendingCount}건
                    </span>
                    {totalPendingCount > 0 && onAcknowledgeAllNotifications && (
                      <button
                        type="button"
                        onClick={() => {
                          bellPanelRef.current?.focus(); // 버튼이 사라져도 포커스가 드롭다운에 남게
                          onAcknowledgeAllNotifications();
                        }}
                        className="min-h-[44px] px-2 rounded-lg text-[13px] font-bold text-blue-600 hover:bg-blue-50 transition cursor-pointer whitespace-nowrap"
                      >
                        모두 확인
                      </button>
                    )}
                  </div>
                </div>
                {onAcknowledgeNotification && visibleNotificationItems.length > 0 && (
                  <p data-testid="bell-ack-hint" className="text-[13px] text-slate-500 leading-snug break-keep -mt-0.5">
                    '확인'을 누르면 종의 빨간 숫자만 줄어요. 오늘 할 일 건수는 그대로예요.
                  </p>
                )}

                {visibleNotificationItems.length === 0 ? (
                  <div className="py-5 text-center space-y-1.5">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
                    <div className="text-sm font-bold text-slate-700">
                      오늘 처리할 알림이 없습니다
                    </div>
                    <p className="text-[13px] text-slate-500">
                      연체·세금계산서·만기·세무 알림이 생기면 여기에 표시됩니다.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    {visibleNotificationItems.map((item) => {
                      const isUnread = Number(item.unreadCount ?? item.count ?? 0) > 0;
                      // 세무 일정은 열어 볼 호실 목록이 없어 안내 줄로만 표시 (눌러도 반응 없는 버튼 방지)
                      const isTappable = Boolean(item.taskKey) || item.actionType === 'tax_checklist';
                      const Row = isTappable ? 'button' : 'div';
                      return (
                      <div
                        key={item.key}
                        className={`flex items-center gap-1 rounded-xl border transition ${
                          isTappable
                            ? 'border-transparent hover:border-slate-200/80 hover:bg-slate-50'
                            : 'border-dashed border-slate-200 bg-slate-50'
                        } ${isUnread ? '' : 'opacity-60'}`}
                      >
                        <Row
                          {...(isTappable && {
                            type: 'button',
                            onClick: () => {
                              // 줄은 곧 사라지므로, 창을 닫을 때 포커스가 종 버튼으로 돌아오도록 먼저 옮겨 둠
                              bellButtonRef.current?.focus();
                              setIsBellOpen(false);
                              if (item.actionType === 'tax_checklist') {
                                onOpenTaxChecklist?.();
                              } else {
                                onOpenTodayTask?.({ key: item.taskKey, label: item.title });
                              }
                            },
                          })}
                          className={`flex-1 min-w-0 min-h-[44px] text-left p-2.5 rounded-xl flex items-start justify-between gap-2.5 ${
                            isTappable ? 'cursor-pointer' : ''
                          }`}
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <div className="mt-0.5">{renderNotificationIcon(item.key)}</div>
                            <div className="min-w-0">
                              <div
                                className={`text-sm leading-snug break-keep tabular-nums ${
                                  isTappable ? 'font-bold text-slate-800' : 'font-semibold text-slate-600'
                                }`}
                              >
                                {!isTappable && (
                                  <span className="mr-1.5 px-1.5 rounded-md border border-slate-300 text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                                    안내
                                  </span>
                                )}
                                {item.title}
                              </div>
                              {item.subtitle && (
                                <div className="text-[13px] text-slate-500 leading-snug break-keep mt-0.5 tabular-nums">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[13px] font-extrabold shrink-0 tabular-nums ${
                              isUnread && isTappable ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {item.count}건
                          </span>
                        </Row>
                        {onAcknowledgeNotification &&
                          (isUnread ? (
                            <button
                              type="button"
                              onClick={() => {
                                bellPanelRef.current?.focus(); // 버튼이 사라져도 포커스가 드롭다운에 남게
                                onAcknowledgeNotification(item.key);
                              }}
                              aria-label={`${item.title} 알림 확인`}
                              className="mr-1.5 min-h-[44px] min-w-[44px] px-2 rounded-lg text-[13px] font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition cursor-pointer whitespace-nowrap"
                            >
                              확인
                            </button>
                          ) : (
                            <span className="mr-2 text-[13px] font-semibold text-slate-500 whitespace-nowrap">
                              확인됨
                            </span>
                          ))}
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {isNavDrawerOpen && (
        <div
          data-overlay-layer="nav-drawer"
          onClick={closeDrawer}
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-80 max-w-[85vw] bg-white h-full shadow-2xl border-r border-slate-200 p-5 flex flex-col justify-between gap-4 overflow-y-auto"
          >
            {drawerView === 'main' && (
              <div className="space-y-5">
                <DrawerNightBand>
                  <div className="inline-flex items-center gap-2 text-[15px] font-extrabold tracking-tight">
                    <BrandMark size={22} />
                    <span>{APP_NAME}</span>
                  </div>
                  <button
                    type="button"
                    onClick={closeDrawer}
                    aria-label="메뉴 닫기"
                    className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-1.5 text-[#A9B7D6] hover:text-white hover:bg-[#16244A] rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </DrawerNightBand>

                <div className="space-y-1">
                  <div className="px-2 text-[13px] font-bold text-slate-500 uppercase tracking-wider">
                    바로가기
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      onGoHome?.();
                    }}
                    className="min-h-[44px] w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <Home className="w-4 h-4 text-blue-600" />
                    <span>대시보드 홈</span>
                  </button>

                  {onOpenTaxChecklist && (
                    <button
                      type="button"
                      onClick={() => {
                        closeDrawer();
                        onOpenTaxChecklist();
                      }}
                      className="min-h-[44px] w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <CalendarCheck2 className="w-4 h-4 text-emerald-600" />
                        <span>연간 세무 일정 체크리스트</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    </button>
                  )}
                </div>

                {buildings.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="px-2 text-[13px] font-bold text-slate-500">
                      건물 선택 ({buildings.length})
                    </div>
                    <div className="space-y-1">
                      {buildings.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectBuilding?.('all');
                            closeDrawer();
                          }}
                          className={`min-h-[44px] w-full text-left px-3 py-2 rounded-xl text-[15px] font-bold transition cursor-pointer ${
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
                              closeDrawer();
                            }}
                            className={`min-h-[44px] w-full text-left px-3 py-2 rounded-xl text-[15px] font-semibold truncate transition cursor-pointer ${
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
                  <div className="px-2 text-[13px] font-bold text-slate-500">
                    등록 · 권한 · 설정
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      onOpenBuildingModal?.();
                    }}
                    className="min-h-[44px] w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-slate-600" />
                    <span>새 건물 등록</span>
                  </button>

                  {canEditData && buildings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        closeDrawer();
                        onOpenAddUnitModal?.();
                      }}
                      className="min-h-[44px] w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[15px] font-bold text-blue-700 bg-blue-50/70 hover:bg-blue-100/70 transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-blue-600" />
                      <span>호실·계약 추가</span>
                    </button>
                  )}

                  {ownedBuildingsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        closeDrawer();
                        onOpenMembersModal?.();
                      }}
                      className="min-h-[44px] w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <Users className="w-4 h-4 text-slate-600" />
                      <span className="text-left break-keep tabular-nums">공동 운영·대리인 관리 <span className="whitespace-nowrap">({ownedMemberCount}명)</span></span>
                    </button>
                  )}

                  {ownedBuildingsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        closeDrawer();
                        onOpenPropertyManager?.();
                      }}
                      className="min-h-[44px] w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <SlidersHorizontal className="w-4 h-4 text-slate-600" />
                        <span>건물 · 호실 관리</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsThemeOpen(false);
                      setDrawerView('settings');
                    }}
                    aria-label={hasNewChangelog ? '설정 · 도움말 (새 업데이트 소식 있음)' : '설정 · 도움말'}
                    data-testid="drawer-settings-button"
                    className="min-h-[44px] w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Settings className="w-4 h-4 text-slate-600" />
                      <span>설정 · 도움말</span>
                      {hasNewChangelog && (
                        <span
                          data-testid="settings-new-badge"
                          className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[13px] font-extrabold leading-none"
                        >
                          NEW
                        </span>
                      )}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>
                </div>
              </div>
            )}

            {drawerView === 'settings' && (
              <div className="space-y-4">
                <DrawerNightBand>
                  <button
                    type="button"
                    onClick={() => setDrawerView('main')}
                    className="min-h-[44px] inline-flex items-center gap-1.5 text-[15px] font-extrabold tracking-tight text-white hover:text-[#FBBF24] transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>설정</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeDrawer}
                    aria-label="메뉴 닫기"
                    className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-1.5 text-[#A9B7D6] hover:text-white hover:bg-[#16244A] rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </DrawerNightBand>

                <div className="space-y-2" data-testid="settings-group-work">
                  <DrawerGroupLabel>업무 설정</DrawerGroupLabel>
                {onOpenRecurringSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      onOpenRecurringSettings();
                    }}
                    className="min-h-[44px] w-full flex items-center justify-between px-3.5 py-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50 transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="theme-keep w-9 h-9 rounded-xl bg-[#0E1A33] text-[#7DD3FC] ring-1 ring-[#24345C] flex items-center justify-center shrink-0">
                        <SlidersHorizontal className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">반복 설정</div>
                        <p className="text-[13px] text-slate-500 mt-0.5">
                          입금 계좌 · 기본 문자 템플릿 · 만기·납부 알림 기준일
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawerView('notifications')}
                  className="min-h-[44px] w-full flex items-center justify-between px-3.5 py-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50 transition text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="theme-keep w-9 h-9 rounded-xl bg-[#0E1A33] text-[#7DD3FC] ring-1 ring-[#24345C] flex items-center justify-center shrink-0">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">알림</div>
                      <p className="text-[13px] text-slate-500 mt-0.5">
                        보유세·신고세금·수납·만기 알림 각각 켜고 끄기
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                </button>

                {/* 화면 테마: 이 기기에만 저장 (계정·서버 저장 없음 → viewer·체험 모드도 사용). 기본 접힘 아코디언 */}
                <div className="rounded-2xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsThemeOpen((v) => !v)}
                    aria-expanded={isThemeOpen}
                    aria-controls="theme-setting-panel"
                    data-testid="theme-accordion-toggle"
                    className="min-h-[44px] w-full flex items-center justify-between gap-2 px-3.5 py-3.5 rounded-2xl hover:bg-slate-50 transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="theme-keep w-9 h-9 rounded-xl bg-[#0E1A33] text-[#7DD3FC] ring-1 ring-[#24345C] flex items-center justify-center shrink-0">
                        {themeResolved === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div id="theme-setting-title" className="text-sm font-extrabold text-slate-900">
                          화면 테마
                        </div>
                        <p className="text-[13px] text-slate-500 mt-0.5">테마 · 기본 보기 방식 (이 기기에만 적용)</p>
                      </div>
                    </div>
                    <span className="flex items-center gap-1 shrink-0">
                      <span data-testid="theme-current-value" className="text-[13px] font-bold text-slate-600">
                        {themePreference === 'system' ? '시스템' : themePreference === 'dark' ? '다크' : '라이트'}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`w-4 h-4 text-slate-500 transition-transform ${isThemeOpen ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </button>
                  {isThemeOpen && (
                    <div id="theme-setting-panel" className="px-3.5 pb-3 space-y-2">
                      <div
                        role="radiogroup"
                        aria-labelledby="theme-setting-title"
                        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100"
                      >
                        {THEME_OPTIONS.map((opt) => {
                          const selected = themePreference === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => setThemePreference(opt.value)}
                              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-lg text-[13px] leading-tight break-keep font-bold transition cursor-pointer ${
                                selected
                                  ? 'bg-white text-blue-700 shadow-xs ring-1 ring-blue-200'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {opt.value === 'system' ? (
                                <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
                              ) : opt.value === 'light' ? (
                                <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                              ) : (
                                <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
                              )}
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      {themePreference === 'system' && (
                        <p className="text-[13px] text-slate-500">
                          지금 기기 설정에 따라 {themeResolved === 'dark' ? '다크' : '라이트'} 모드로 보입니다.
                        </p>
                      )}
                      {onChangeUnitViewMode && (
                        <div className="pt-2 space-y-1.5">
                          <div id="unit-view-setting-title" className="text-[13px] font-bold text-slate-700">
                            기본 보기 방식
                          </div>
                          <div
                            role="radiogroup"
                            aria-labelledby="unit-view-setting-title"
                            data-testid="unit-view-setting"
                            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100"
                          >
                            {UNIT_VIEW_OPTIONS.map(({ value, label, Icon }) => {
                              const selected = unitViewMode === value;
                              return (
                                <button
                                  key={value}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  onClick={() => onChangeUnitViewMode(value)}
                                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2 rounded-lg text-[13px] font-bold transition cursor-pointer ${
                                    selected
                                      ? 'bg-white text-blue-700 shadow-xs ring-1 ring-blue-200'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>{label}</span>
                                </button>
                              );
                            })}
                          </div>
                          <p className="text-[13px] text-slate-500">호실 목록을 처음 열 때 보이는 방식입니다.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                </div>

                <div className="space-y-2" data-testid="settings-group-data">
                  <DrawerGroupLabel>데이터 · 계정</DrawerGroupLabel>
                  {onExportCsv && (
                    <CsvExportPanel
                      canExportCsv={canExportCsv}
                      isDemoMode={isDemoMode}
                      currentMonthLabel={currentMonthLabel}
                      selectedYearMonth={selectedYearMonth}
                      todayYear={todayYear}
                      onExport={onExportCsv}
                      onDone={closeDrawer}
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      onOpenMyPage?.();
                    }}
                    data-testid="account-card"
                    className="min-h-[44px] w-full flex items-center justify-between px-3.5 py-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50 transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="theme-keep w-9 h-9 rounded-xl bg-[#0E1A33] text-[#7DD3FC] ring-1 ring-[#24345C] flex items-center justify-center shrink-0">
                        <UserCog className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-extrabold text-slate-900">내 계정 · 권한</span>
                          <span
                            data-testid="account-role-badge"
                            className={`px-1.5 py-0.5 rounded-full border text-[13px] font-bold leading-none ${
                              (ROLE_BADGES[currentRole] || ROLE_BADGES.viewer).tone
                            }`}
                          >
                            {(ROLE_BADGES[currentRole] || ROLE_BADGES.viewer).label}
                          </span>
                        </div>
                        <p data-testid="account-email" className="text-[13px] text-slate-500 mt-0.5 break-all">
                          {isDemoMode ? '체험 모드 (로그인 계정 없음)' : accountEmail || '로그인 계정'}
                        </p>
                        {(ownedBuildingsCount > 0 || delegatedBuildingsCount > 0) && (
                          <p className="text-[13px] text-slate-500 mt-0.5">
                            보유 건물 {ownedBuildingsCount}개 · 업무 대행 {delegatedBuildingsCount}개
                          </p>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  </button>

                  <LoginMethodsCard
                    isDemoMode={isDemoMode}
                    methods={loginMethods}
                    onSignOutAllDevices={() => {
                      closeDrawer();
                      onSignOutAllDevices?.();
                    }}
                  />

                  <PolicyConsentRecord isDemoMode={isDemoMode} />
                </div>

                <div className="space-y-2" data-testid="settings-group-help">
                  <DrawerGroupLabel>도움말 · 소식</DrawerGroupLabel>
                  {onOpenGuide && (
                    <button
                      type="button"
                      onClick={() => {
                        closeDrawer();
                        onOpenGuide();
                      }}
                      className="min-h-[44px] w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <BookOpen className="w-4 h-4 text-blue-600" />
                        <span>이용 가이드</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    </button>
                  )}
                  {onOpenChangelog && (
                    <button
                      type="button"
                      onClick={() => {
                        closeDrawer();
                        onOpenChangelog();
                      }}
                      aria-label={hasNewChangelog ? '업데이트 소식 (새 소식 있음)' : '업데이트 소식'}
                      className="min-h-[44px] w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-blue-600" />
                        <span>업데이트 소식</span>
                        {hasNewChangelog && (
                          <span
                            data-testid="changelog-new-badge"
                            className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[13px] font-extrabold leading-none"
                          >
                            NEW
                          </span>
                        )}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    </button>
                  )}
                  {/* 주소가 정해지기 전에는 표시하지 않음. feedback_opened 연결 지점: 이벤트 전송 병합 뒤 이 링크의 onClick */}
                  {FEEDBACK_URL && (
                    <a
                      href={FEEDBACK_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="feedback-link"
                      className="min-h-[44px] w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <MessageSquareWarning className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 break-keep">
                          의견·오류 제보
                          <span className="block text-[13px] font-medium text-slate-500">
                            새 창으로 열려요. 임차인 정보나 계약 내용은 적지 말아 주세요.
                          </span>
                        </span>
                      </span>
                      <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {drawerView === 'notifications' && (
              <div className="space-y-4">
                <DrawerNightBand>
                  <button
                    type="button"
                    onClick={() => {
                      setIsThemeOpen(false);
                      setDrawerView('settings');
                    }}
                    className="min-h-[44px] inline-flex items-center gap-1.5 text-[15px] font-extrabold tracking-tight text-white hover:text-[#FBBF24] transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>알림</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeDrawer}
                    aria-label="메뉴 닫기"
                    className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-1.5 text-[#A9B7D6] hover:text-white hover:bg-[#16244A] rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </DrawerNightBand>

                <p className="text-[13px] text-slate-500 leading-relaxed">
                  알림 기능을 항목별로 각각 켜고 끌 수 있습니다.
                </p>

                <div className="space-y-2.5">
                  {NOTIFICATION_TOGGLE_ITEMS.map((item) => {
                    const enabled = Boolean(notificationSettings?.[item.key]);
                    return (
                      <div
                        key={item.key}
                        className="relative flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200 bg-slate-50/70"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900">{item.title}</div>
                          <div className="text-[13px] text-slate-500 mt-0.5 leading-snug">
                            {item.desc}
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={item.title}
                          onClick={() => onToggleNotificationSetting?.(item.key)}
                          className={`before:absolute before:inset-0 before:rounded-2xl w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                            enabled ? 'bg-blue-600' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                              enabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {drawerView !== 'notifications' && (
              <div className="pt-3 border-t border-slate-100 space-y-1" data-testid="drawer-bottom-actions">
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    onSignOut?.();
                  }}
                  className="min-h-[44px] w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[15px] font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>로그아웃</span>
                </button>
                {drawerView === 'settings' && onDeleteAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      onDeleteAccount();
                    }}
                    className="min-h-[44px] w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <UserX className="w-4 h-4" />
                    <span>회원 탈퇴</span>
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}