import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Eye,
  FileClock,
  CheckCircle2,
  AlertTriangle,
  X,
  LayoutGrid,
  List,
} from 'lucide-react';
import { supabase, createReauthClient, APP_NAME, APP_TAGLINE } from './lib/supabase';
import { db, enableDemoMode, disableDemoMode } from './lib/dataClient';
import { EVENTS, trackEvent, trackAppOpen } from './lib/trackEvent';
import { deleteMyAccount } from './utils/accountDeletion';
import {
  clearDeleteReauth,
  deleteWithPassword,
  getReauthMethods,
  getReauthQueryParams,
  markDeleteReauth,
  takeDeleteReauth,
  toDeleteErrorCode,
} from './utils/accountReauth';
import { DEMO_SESSION } from './demo/demoSampleData';
import {
  formatYearMonth,
  shiftYearMonth,
  formatDateYmd,
  calcBillingAmounts,
  getUnitBillingSummary,
  getPartialPaymentInfo,
  compareUnitNo,
  getPaymentScheduleInfo,
  getLeaseRenewalInfo,
  SMS_TEMPLATES,
  NOTIFICATION_SETTINGS_KEY,
  NOTIFICATION_LABELS,
  createInitialNewUnitForm,
  loadNotificationSettings,
  detectEmailVerifiedFromUrl,
  detectPasswordResetFromUrl,
  getFriendlyAuthError,
  getPasswordProblem,
  getWeakPasswordError,
  PASSWORD_RULE_TEXT,
  getPreBillingInfo,
  getPreBillingSmsIssueLine,
  getTermEndDateStr,
  DEFAULT_LEASE_TERM_MONTHS,
  LEASE_TERM_OPTIONS,
  isPastMonthWithoutRecord,
  isBeforeLeaseStart,
  isFutureYearMonth,
} from './utils/leaseHelpers';
import { generateUuid } from './utils/uuid';
import { readOAuthReturnError, clearOAuthPending, markOAuthPending, getLoginMethodLabels } from './utils/oauth';
import { buildPolicyConsent, isNewAccount, needsPolicyConsent } from './utils/policyConsent';
import { LEGAL_DATES } from './components/legal/LegalContent';
import useBillingAndDashboard from './hooks/useBillingAndDashboard';
import useUserSettings, { formatBankAccountText } from './hooks/useUserSettings';
import useUnitDetailModal from './hooks/useUnitDetailModal';
import LandingAuthView from './components/LandingAuthView';
import PasswordInput from './components/PasswordInput';
import useBackLayer from './hooks/useBackLayer';
import PolicyConsentGate from './components/PolicyConsentGate';
import LoginLoadingScreen from './components/LoginLoadingScreen';
import HeaderBar from './components/HeaderBar';
import BuildingToolbar from './components/BuildingToolbar';
import BuildingOverview from './components/BuildingOverview';
import SummarySection from './components/SummarySection';
import FilterBar from './components/FilterBar';
import EmptyDashboardState from './components/EmptyDashboardState';
import LoadingDashboardSkeleton from './components/LoadingDashboardSkeleton';
import { getMonthPaymentStatus, getMonthTaxStatus, isRecordlessStatusKey } from './utils/statusLabels';
import UnitCard from './components/UnitCard';
import UnitListRow, { UnitListHeader } from './components/UnitListRow';
import DemoModeBanner from './components/DemoModeBanner';
import SmsModal from './components/modals/SmsModal';
import BulkPaidConfirmModal from './components/modals/BulkPaidConfirmModal';
import { getSmsTemplateBlockReason, getRecordlessSmsBlockMessage } from './utils/actionGuards';
import { showNotice, showConfirm } from './utils/appDialog';
import MyPageModal from './components/modals/MyPageModal';
import DeleteAccountModal from './components/modals/DeleteAccountModal';
import SettingsModal from './components/modals/SettingsModal';
import MembersModal from './components/modals/MembersModal';
import BuildingModal from './components/modals/BuildingModal';
import AddUnitModal from './components/modals/AddUnitModal';
import PropertyManagerModal from './components/modals/PropertyManagerModal';
import PaymentModal from './components/modals/PaymentModal';
import TaxInvoiceModal from './components/modals/TaxInvoiceModal';
import UnitDetailModal from './components/modals/UnitDetailModal';
import NoticePreviewModal from './components/modals/NoticePreviewModal';
import GettingStartedCard from './components/GettingStartedCard';
import GuideModal from './components/modals/GuideModal';
import ChangelogModal from './components/modals/ChangelogModal';
import { LATEST_CHANGELOG_ID } from './data/changelog';
import { sumFeeItems, validateFeeItems, buildFeeItemsSmsLine, pickNoticeFeeItems } from './utils/feeItems';
import { saveLeaseFeeItems, copyLeaseFeeItemsToPayments } from './utils/feeItemsDb';
import { readLastSeenChangelogId, writeLastSeenChangelogId } from './utils/changelogSeen';
import { getOnboardingStatus, setOnboardingStatus } from './utils/onboarding';
import TodayTaskListModal from './components/modals/TodayTaskListModal';
import {
  buildPaymentCsvRows,
  buildPaymentCsvFilename,
  toCsv,
  downloadCsvFile,
  listYearMonths,
  formatYearMonthLabel,
  CSV_MAX_MONTHS,
} from './utils/csvExport';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const LAST_ACTIVITY_KEY = 'imdaecheck_last_activity_at';
// 오늘 할 일 항목 → 이동 후 걸 필터 (납부일 임박은 입금대기·청구예정이 섞여 있어 전체)
const TODAY_TASK_FILTER = { overdue: 'overdue', due_soon: 'all', tax: 'tax_needed', expiry: 'expiring_90' };
// 호실 목록 보기 방식(카드/리스트) 저장 키
const UNIT_VIEW_MODE_KEY = 'imdaecheck_unit_view_mode_v1';

function readUnitViewMode() {
  try {
    // 저장값이 없으면 리스트가 기본, 사용자가 카드를 골라 저장한 경우만 카드
    return window.localStorage.getItem(UNIT_VIEW_MODE_KEY) === 'card' ? 'card' : 'list';
  } catch {
    return 'list';
  }
}

export default function App() {
  const now = useMemo(() => new Date(), []);
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayStr = useMemo(() => formatDateYmd(now), [now]);

  const [isEmailVerifiedLanding, setIsEmailVerifiedLanding] = useState(() =>
    detectEmailVerifiedFromUrl()
  );
  const [isPasswordResetLanding, setIsPasswordResetLanding] = useState(() =>
    detectPasswordResetFromUrl()
  );
  const [isPasswordResetDone, setIsPasswordResetDone] = useState(false);

  const [isRecoveryModalOpen, setIsRecoveryModalOpen] = useState(false);
  useBackLayer(isRecoveryModalOpen, () => setIsRecoveryModalOpen(false));
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryPasswordConfirm, setRecoveryPasswordConfirm] = useState('');
  const [savingRecoveryPassword, setSavingRecoveryPassword] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState({ type: '', text: '' });

  const [session, setSession] = useState(null);
  // 체험(데모) 모드: 실제 세션 없이 인메모리 샘플 데이터로만 동작 (Supabase 호출 없음)
  const [isDemoMode, setIsDemoMode] = useState(false);
  // 소셜 로그인 실패·취소로 돌아온 경우: 로그인 창을 연 상태로 안내 문구 표시
  const [oauthReturnError] = useState(readOAuthReturnError);
  const [openAuthOnLanding, setOpenAuthOnLanding] = useState(Boolean(oauthReturnError));
  // 데이터 훅에는 데모 중에만 가상 세션을 전달. 인증·프로필·계정 기능은 실제 session만 사용
  // 필수 동의 전인 새 계정은 데이터 조회·저장이 없도록 로그인 전과 같게 둠.
  // 기존 계정은 동의하지 않아도 백업·탈퇴를 할 수 있도록 조회만 함
  const isConsentPending = needsPolicyConsent(session?.user);
  const isNewConsentPending = isConsentPending && isNewAccount(session.user);
  const dataSession = isDemoMode ? DEMO_SESSION : isNewConsentPending ? null : session;
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [authError, setAuthError] = useState(oauthReturnError);
  const [authNotice, setAuthNotice] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [showMyPageModal, setShowMyPageModal] = useState(false);
  const [profileForm, setProfileForm] = useState({ display_name: '', phone: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ type: '', text: '' });

  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState({ type: '', text: '' });

  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(null); // 회원탈퇴 창: null | { socialVerified }
  const [accountMessage, setAccountMessage] = useState({ type: '', text: '' });

  const [notificationSettings, setNotificationSettings] = useState(() => loadNotificationSettings());

  const [selectedYear, setSelectedYear] = useState(todayYear);
  const [selectedMonth, setSelectedMonth] = useState(todayMonth);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(todayYear);
  const [isBuildingMenuOpen, setIsBuildingMenuOpen] = useState(false);

  const [filter, setFilter] = useState('all');
  // 오늘 할 일 건수를 눌렀을 때 여는 대상 목록 창 ({ key, label } | null)
  const [todayTaskModal, setTodayTaskModal] = useState(null);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showChangelogModal, setShowChangelogModal] = useState(false);
  // 업데이트 소식 읽음: 실제 사용은 이 기기 localStorage, 체험 모드는 메모리 (변경 시 다시 그리도록 카운터)
  const [, setChangelogSeenTick] = useState(0);
  // 오늘 할 일 목록에서 줄을 눌러 이동할 호실 { unitId, yearMonth, waitLoad, startedAt }
  const [jumpTarget, setJumpTarget] = useState(null);
  const [highlightUnitId, setHighlightUnitId] = useState(null);
  // 마지막으로 고른 호실(건물 창·오늘 할 일·목록에서 선택): 목록 행을 계속 강조
  const [selectedRowId, setSelectedRowId] = useState(null);
  const jumpLoadSeenRef = useRef(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [unitViewMode, setUnitViewMode] = useState(readUnitViewMode);
  const changeUnitViewMode = useCallback((mode) => {
    setUnitViewMode(mode);
    try {
      window.localStorage.setItem(UNIT_VIEW_MODE_KEY, mode);
    } catch {
      // 저장 불가(사생활 보호 모드 등)여도 현재 화면 전환은 유지
    }
  }, []);
  const [sortBy, setSortBy] = useState('unit_no');
  const [copiedBroadcast, setCopiedBroadcast] = useState(false);
  const [noticePreview, setNoticePreview] = useState(null); // { buildingName, monthLabel, unitsText, count }
  const [toastMessage, setToastMessage] = useState('');
  // 'success'(초록 체크) | 'warning'(노란 경고: 막힘·주의 안내)
  const [toastTone, setToastTone] = useState('success');

  const [showBuildingModal, setShowBuildingModal] = useState(false);
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingAddress, setNewBuildingAddress] = useState('');
  const [savingBuilding, setSavingBuilding] = useState(false);

  const [showMembersModal, setShowMembersModal] = useState(false);
  const [memberBuildingId, setMemberBuildingId] = useState('');
  const [memberEmailInput, setMemberEmailInput] = useState('');
  const [memberRoleInput, setMemberRoleInput] = useState('staff');
  const [savingMember, setSavingMember] = useState(false);
  const [memberError, setMemberError] = useState('');

  const [showPropertyManager, setShowPropertyManager] = useState(false);
  // 건물 · 호실 관리에서 수정 중인 건물 { id, name, address, original } (등록 창 입력값과 섞이지 않게 따로 둠)
  const [editingBuilding, setEditingBuilding] = useState(null);

  const [smsModalItem, setSmsModalItem] = useState(null);
  const [smsTemplateKey, setSmsTemplateKey] = useState('overdue');
  const [smsBody, setSmsBody] = useState('');
  const [smsCopied, setSmsCopied] = useState(false);

  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [isOnboardingUnitFlow, setIsOnboardingUnitFlow] = useState(false);
  const [savingNewUnit, setSavingNewUnit] = useState(false);
  const [newUnitForm, setNewUnitForm] = useState(() => createInitialNewUnitForm(todayStr));

  const prevUserIdRef = useRef(null);
  const toastTimerRef = useRef(null);
  const isLoggingOutIdleRef = useRef(false);

  const currentYearMonth = formatYearMonth(selectedYear, selectedMonth);
  const currentMonthLabel = `${selectedYear}년 ${selectedMonth}월`;
  const shortMonthLabel = `${selectedMonth}월분`;

  const showToast = useCallback((message, { tone = 'success' } = {}) => {
    if (!message) return;
    setToastMessage(message);
    setToastTone(tone === 'warning' ? 'warning' : 'success');
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 4500);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(NOTIFICATION_SETTINGS_KEY, JSON.stringify(notificationSettings));
    } catch (_) {}
  }, [notificationSettings]);

  const handleToggleNotificationSetting = useCallback(
    (key) => {
      setNotificationSettings((prev) => {
        const nextVal = !prev[key];
        const label = NOTIFICATION_LABELS[key];
        if (label) showToast(`${label} ${nextVal ? '켜짐' : '꺼짐'}`);
        return { ...prev, [key]: nextVal };
      });
    },
    [showToast]
  );

  // 반복 설정(계좌·기본 템플릿·알림 기준일): 실제 계정은 계정 테이블(+기기 사본), 체험 모드는 메모리만
  const { userSettings, saveUserSettings } = useUserSettings(
    dataSession?.user?.id || 'guest',
    !isDemoMode
  );

  const dashboard = useBillingAndDashboard({
    session: dataSession,
    selectedYear,
    selectedMonth,
    currentYearMonth,
    currentMonthLabel,
    todayStr,
    notificationSettings,
    showToast,
    expiryLeadDays: userSettings.expiryLeadDays,
    paymentLeadDays: userSettings.paymentLeadDays,
  });

  const {
    currentUserId,
    buildings,
    memberships,
    selectedBuildingId,
    setSelectedBuildingId,
    unitsData,
    loading,
    setLoading,
    hasLoadedOnce,
    loadFailed,
    fetchDashboardData,
    resetDashboardState,
    activeBuilding,
    ownedBuildings,
    delegatedBuildings,
    isDelegatedActiveBuilding,
    canEditData,
    editableBuildings,
    canEditUnit,
    currentRole,
    isViewerOnly,
    buildingScopedUnits,
    summary,
    todaySummary,
    notificationItems,
    unreadNotificationCount,
    acknowledgeNotification,
    acknowledgeAllNotifications,
    preBillingDueItems,
    bulkProcessing,
    bulkPaidPreview,
    handleCancelBulkMarkPaid,
    handleConfirmBulkMarkPaid,
    handleBulkGenerateSchedule,
    handleBulkMarkPaid,
    paymentModalItem,
    setPaymentModalItem,
    paidDateInput,
    setPaidDateInput,
    paidAmountInput,
    setPaidAmountInput,
    savingPayment,
    handleOpenPaymentModal,
    handleConfirmPayment,
    handleCancelPayment,
    selectedInvoiceItem,
    setSelectedInvoiceItem,
    editableTaxEmail,
    setEditableTaxEmail,
    issuedDateInput,
    setIssuedDateInput,
    copiedField,
    submitting,
    openTaxModal,
    copyText,
    copyAllTaxPayload,
    handleConfirmTaxIssued,
    handleRevertTaxIssued,
    handleSyncScheduledRent,
  } = dashboard;

  const detailModal = useUnitDetailModal({
    session: dataSession,
    currentUserId,
    canEditUnit,
    todayStr,
    currentYearMonth,
    fetchDashboardData,
    ensurePaymentRecord: dashboard.ensurePaymentRecord,
    showToast,
  });

  const { resetDetailModalState, openDetailModal, detailRenewalInfo } = detailModal;

  const guardedOpenPaymentModal = useCallback(
    (item) => {
      if (!canEditData) return;
      return handleOpenPaymentModal(item);
    },
    [canEditData, handleOpenPaymentModal]
  );

  const guardedSyncScheduledRent = useCallback(
    (item) => {
      if (!canEditData) return;
      return handleSyncScheduledRent(item);
    },
    [canEditData, handleSyncScheduledRent]
  );

  const guardedBulkGenerateSchedule = useCallback(() => {
    if (!canEditData) return;
    return handleBulkGenerateSchedule();
  }, [canEditData, handleBulkGenerateSchedule]);

  const guardedBulkMarkPaid = useCallback(() => {
    if (!canEditData) return;
    return handleBulkMarkPaid();
  }, [canEditData, handleBulkMarkPaid]);

  const guardedConfirmBulkMarkPaid = useCallback((selectedUnitIds) => {
    if (!canEditData) return;
    return handleConfirmBulkMarkPaid(selectedUnitIds);
  }, [canEditData, handleConfirmBulkMarkPaid]);

  const guardedConfirmTaxIssued = useCallback(() => {
    if (!canEditData) return;
    return handleConfirmTaxIssued();
  }, [canEditData, handleConfirmTaxIssued]);

  const guardedRevertTaxIssued = useCallback(() => {
    if (!canEditData) return;
    return handleRevertTaxIssued();
  }, [canEditData, handleRevertTaxIssued]);

  const resetAccountScopedState = useCallback(() => {
    resetDashboardState();
    resetDetailModalState();
    setFilter('all');
    setSmsModalItem(null);
    setShowAddUnitModal(false);
    setShowPropertyManager(false);
    setEditingBuilding(null);
    setIsOnboardingUnitFlow(false);
  }, [resetDashboardState, resetDetailModalState]);

  const clearPasswordResetState = useCallback(() => {
    setIsPasswordResetLanding(false);
    setIsPasswordResetDone(false);
    setIsRecoveryModalOpen(false);
    setRecoveryMessage({ type: '', text: '' });
    setRecoveryPassword('');
    setRecoveryPasswordConfirm('');
    setAuthMode('login');
    if (typeof window !== 'undefined' && (window.location.search || window.location.hash)) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const handleReturnToTab = () => {
      if (document.visibilityState === 'hidden') return;
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const hasResetParam =
        searchParams.get('reset') === '1' || hashParams.get('type') === 'recovery';
      if (!hasResetParam && isPasswordResetLanding) {
        clearPasswordResetState();
      }
    };
    window.addEventListener('focus', handleReturnToTab);
    document.addEventListener('visibilitychange', handleReturnToTab);
    return () => {
      window.removeEventListener('focus', handleReturnToTab);
      document.removeEventListener('visibilitychange', handleReturnToTab);
    };
  }, [isPasswordResetLanding, clearPasswordResetState]);

  useEffect(() => {
    if (!oauthReturnError) return;
    clearOAuthPending();
    window.history.replaceState(null, '', window.location.pathname);
  }, [oauthReturnError]);

  useEffect(() => {
    // 소셜 로그인 성공(세션 생성) 시 진행 표시 정리
    if (session?.user?.id) clearOAuthPending();
  }, [session?.user?.id]);

  useEffect(() => {
    setDeleteDialog(null); // 로그아웃·계정 변경 시 탈퇴 창을 이어서 열지 않음
    if (!session?.user) return;
    // 탈퇴 본인 확인으로 소셜 로그인을 다녀온 경우: 같은 계정으로 다시 로그인했을 때만 탈퇴 창을 이어서 엶
    const result = takeDeleteReauth(session);
    if (result === 'verified') {
      setDeleteDialog({ socialVerified: true });
    } else if (result === 'other_account') {
      showNotice('탈퇴하려던 계정과 다른 계정으로 로그인되었습니다. 탈퇴는 진행되지 않았습니다.', { tone: 'warning' });
    } else if (result === 'not_verified') {
      setOpenAuthOnLanding(false);
      showNotice('본인 확인이 끝나지 않았습니다. 탈퇴는 진행되지 않았습니다.', { tone: 'warning' });
    }
    // 계정이 바뀔 때만 확인 (토큰 갱신 때는 실행하지 않음)
  }, [session?.user?.id]);

  useEffect(() => {
    document.title = activeBuilding
      ? `${APP_NAME} · ${activeBuilding.name} (${currentMonthLabel})`
      : `${APP_NAME} — ${APP_TAGLINE}`;
    document.documentElement.lang = 'ko';
    document.documentElement.setAttribute('translate', 'no');
  }, [activeBuilding, currentMonthLabel]);

  useEffect(() => {
    let active = true;
    if (isEmailVerifiedLanding) {
      supabase.auth.signOut().finally(() => {
        if (!active) return;
        if (window.location.search || window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname);
        }
        prevUserIdRef.current = null;
        setSession(null);
        setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (!active) return;
      const nextUserId = initialSession?.user?.id || null;
      if (prevUserIdRef.current && prevUserIdRef.current !== nextUserId) {
        resetAccountScopedState();
      }
      prevUserIdRef.current = nextUserId;
      setSession(initialSession);
      if (isPasswordResetLanding && initialSession) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (_event === 'PASSWORD_RECOVERY') {
        setIsPasswordResetLanding(true);
        setIsPasswordResetDone(false);
        setRecoveryMessage({ type: '', text: '' });
        setRecoveryPassword('');
        setRecoveryPasswordConfirm('');
        setLoading(false);
      }
      const nextUserId = nextSession?.user?.id || null;
      if (prevUserIdRef.current !== nextUserId) {
        resetAccountScopedState();
        setLoading(true);
      }
      prevUserIdRef.current = nextUserId;
      setSession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [isEmailVerifiedLanding, isPasswordResetLanding, resetAccountScopedState, setLoading]);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) {
      window.localStorage.removeItem(LAST_ACTIVITY_KEY);
      isLoggingOutIdleRef.current = false;
      return;
    }

    const triggerIdleLogout = async () => {
      if (isLoggingOutIdleRef.current) return;
      isLoggingOutIdleRef.current = true;
      window.localStorage.removeItem(LAST_ACTIVITY_KEY);
      await supabase.auth.signOut();
      showNotice('30분 동안 활동이 없어 보안을 위해 자동 로그아웃되었습니다.', { tone: 'warning' });
    };

    const checkIdleTimeout = () => {
      const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
      if (!raw) {
        window.localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
        return false;
      }
      const lastActive = Number(raw);
      if (!Number.isNaN(lastActive) && Date.now() - lastActive >= IDLE_TIMEOUT_MS) {
        triggerIdleLogout();
        return true;
      }
      return false;
    };

    if (checkIdleTimeout()) return;

    let lastRecorded = 0;
    const recordActivity = () => {
      if (isLoggingOutIdleRef.current) return;
      const nowMs = Date.now();
      if (nowMs - lastRecorded < 5000) return;
      lastRecorded = nowMs;
      window.localStorage.setItem(LAST_ACTIVITY_KEY, String(nowMs));
    };

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, recordActivity, { passive: true }));

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') checkIdleTimeout();
    };
    const handleStorageSync = (e) => {
      if (e.key === LAST_ACTIVITY_KEY && !e.newValue) checkIdleTimeout();
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorageSync);
    const intervalId = window.setInterval(checkIdleTimeout, 30 * 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, recordActivity));
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorageSync);
      window.clearInterval(intervalId);
    };
  }, [session?.user?.id]);

  // 베타 지표: 로그인 상태로 앱 진입 (하루 1회). 비밀번호 재설정·자동 로그아웃 중·약관 동의 전 진입은 제외
  useEffect(() => {
    if (isDemoMode || isPasswordResetLanding || isConsentPending || isLoggingOutIdleRef.current) return;
    trackAppOpen(session?.user?.id);
  }, [isDemoMode, isPasswordResetLanding, isConsentPending, session?.user?.id]);

  const fetchProfile = useCallback(async (userId) => {
    if (!userId) return;
    const { data } = await db
      .from('profiles')
      .select('display_name, phone')
      .eq('id', userId)
      .maybeSingle();
    setProfileForm({
      display_name: data?.display_name || '',
      phone: data?.phone || '',
    });
  }, []);

  useEffect(() => {
    // 체험 모드 데이터는 아래 전용 effect에서만 불러옴 (실제 계정 로직과 분리)
    if (isDemoMode) return;
    if (isPasswordResetLanding) {
      setLoading(false);
      return;
    }
    if (session?.user?.id && !isNewConsentPending) {
      fetchProfile(session.user.id);
      fetchDashboardData();
    } else {
      resetAccountScopedState();
      setLoading(false);
    }
  }, [
    isDemoMode,
    isPasswordResetLanding,
    session?.user?.id,
    isNewConsentPending,
    fetchProfile,
    fetchDashboardData,
    resetAccountScopedState,
    setLoading,
  ]);

  // 체험 모드: 인메모리 샘플 데이터 조회 (월 이동 시에도 다시 계산)
  useEffect(() => {
    if (!isDemoMode) return;
    fetchDashboardData();
  }, [isDemoMode, fetchDashboardData]);

  const handleEnterDemo = useCallback(() => {
    if (session) return;
    enableDemoMode();
    resetAccountScopedState();
    setSelectedYear(todayYear);
    setSelectedMonth(todayMonth);
    setOpenAuthOnLanding(false);
    setIsDemoMode(true);
    window.scrollTo({ top: 0 });
  }, [session, resetAccountScopedState, todayYear, todayMonth]);

  // 나가기·가입/로그인 진입·실제 로그인 시 즉시 호출: 데모 데이터와 실제 계정 데이터가 섞이지 않도록 전부 폐기
  const handleExitDemo = useCallback(
    (nextAuthMode = null) => {
      disableDemoMode();
      resetAccountScopedState();
      setSmsModalItem(null);
      setShowBuildingModal(false);
      setShowMembersModal(false);
      setIsMonthPickerOpen(false);
      setSelectedYear(todayYear);
      setSelectedMonth(todayMonth);
      setIsDemoMode(false);
      if (nextAuthMode) {
        setAuthMode(nextAuthMode);
        setAuthError('');
        setAuthNotice('');
      }
      setOpenAuthOnLanding(Boolean(nextAuthMode));
      window.scrollTo({ top: 0 });
    },
    [resetAccountScopedState, todayYear, todayMonth]
  );

  // 다른 탭 로그인 등으로 실제 세션이 생기면 체험 모드를 즉시 종료
  useEffect(() => {
    if (session && isDemoMode) handleExitDemo();
  }, [session, isDemoMode, handleExitDemo]);

  async function handleCompletePasswordRecovery(e) {
    e.preventDefault();
    setRecoveryMessage({ type: '', text: '' });
    const passwordProblem = getPasswordProblem(recoveryPassword);
    if (passwordProblem) {
      setRecoveryMessage({ type: 'error', text: passwordProblem });
      return;
    }
    if (recoveryPassword !== recoveryPasswordConfirm) {
      setRecoveryMessage({ type: 'error', text: '새 비밀번호 확인이 일치하지 않습니다.' });
      return;
    }
    setSavingRecoveryPassword(true);
    const { error } = await supabase.auth.updateUser({ password: recoveryPassword });
    setSavingRecoveryPassword(false);
    if (error) {
      setRecoveryMessage({
        type: 'error',
        text: getWeakPasswordError(error) || '비밀번호를 변경하지 못했습니다. 재설정 링크를 다시 요청해 주세요.',
      });
      return;
    }
    await supabase.auth.signOut();
    if (window.location.search || window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    prevUserIdRef.current = null;
    setSession(null);
    setRecoveryPassword('');
    setRecoveryPasswordConfirm('');
    setRecoveryMessage({ type: '', text: '' });
    setIsPasswordResetDone(true);
    try {
      window.close();
    } catch (_) {}
  }

  async function handleOpenMyPage() {
    if (!session?.user?.id) return;
    setProfileMessage({ type: '', text: '' });
    setPasswordMessage({ type: '', text: '' });
    setAccountMessage({ type: '', text: '' });
    setNewPassword('');
    setNewPasswordConfirm('');
    await fetchProfile(session.user.id);
    setShowMyPageModal(true);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!session?.user?.id) return;
    setSavingProfile(true);
    setProfileMessage({ type: '', text: '' });
    const { error } = await db.from('profiles').upsert({
      id: session.user.id,
      display_name: profileForm.display_name.trim() || null,
      phone: profileForm.phone.trim() || null,
      updated_at: new Date().toISOString(),
    });
    setSavingProfile(false);
    setProfileMessage(
      error
        ? { type: 'error', text: '프로필 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' }
        : { type: 'success', text: '연락처 및 프로필 정보가 저장되었습니다.' }
    );
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPasswordMessage({ type: '', text: '' });
    const passwordProblem = getPasswordProblem(newPassword);
    if (passwordProblem) {
      setPasswordMessage({ type: 'error', text: passwordProblem });
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setPasswordMessage({ type: 'error', text: '새 비밀번호 확인이 일치하지 않습니다.' });
      return;
    }
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);
    if (error) {
      setPasswordMessage({
        type: 'error',
        text: getWeakPasswordError(error) || '비밀번호를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      });
      return;
    }
    setNewPassword('');
    setNewPasswordConfirm('');
    setPasswordMessage({ type: 'success', text: '비밀번호가 성공적으로 변경되었습니다.' });
  }

  function handleDeleteAccount() {
    if (!session?.user?.id || isDemoMode || deletingAccount) return;
    setAccountMessage({ type: '', text: '' });
    setDeleteDialog({ socialVerified: false });
  }

  // 소셜 계정 본인 확인: 소셜 로그인 화면으로 이동. 돌아오면 위 useEffect가 탈퇴 창을 이어서 엶
  async function handleDeleteSocialReauth(provider) {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin,
        skipBrowserRedirect: true,
        queryParams: getReauthQueryParams(provider, session.user.email),
      },
    });
    if (error || !data?.url) return false;
    markOAuthPending(provider);
    markDeleteReauth(session);
    window.location.assign(data.url);
    return true;
  }

  // 반환: '' (완료) 또는 오류 코드. 처리 중에는 탈퇴 창을 유지(중복 실행 방지)
  async function handleConfirmDeleteAccount(password) {
    if (!session?.user?.id || isDemoMode || deletingAccount) return 'failed';
    setDeletingAccount(true);
    let code;
    try {
      // 서버 기능이 DB 탈퇴 후 Storage 사진·PDF까지 정리
      code = deleteDialog?.socialVerified
        ? toDeleteErrorCode((await deleteMyAccount(supabase)).error)
        : await deleteWithPassword(createReauthClient, {
            email: session.user.email,
            userId: session.user.id,
            password,
          });
    } catch {
      code = 'failed';
    }
    if (code) {
      setDeletingAccount(false);
      if (code === 'reauth_required') setDeleteDialog({ socialVerified: false });
      return code;
    }
    clearDeleteReauth();
    await supabase.auth.signOut();
    setDeletingAccount(false);
    setDeleteDialog(null);
    setShowMyPageModal(false);
    showNotice('회원탈퇴가 완료되었습니다.', { tone: 'success' });
    setSession(null);
    return '';
  }

  // 데이터 내보내기(CSV): 건물 소유자(임대인)만. 대행 중인 남의 건물 호실은 빼고, 내가 소유한 건물 호실만 담음.
  // 체험 모드는 메모리의 샘플 데이터만 사용(Supabase 호출 없음)하고 파일 이름에 '샘플_'을 붙임
  // period: { startYm, endYm } ('YYYY-MM'). 없으면 지금 고른 달 한 달
  // allOwned: 화면에서 고른 건물과 상관없이 내가 소유한 모든 건물 (탈퇴 전 백업)
  function handleExportPaymentCsv(period, { allOwned = false } = {}) {
    if (allOwned ? ownedBuildings.length === 0 : currentRole !== 'owner') {
      showNotice('데이터 내보내기는 건물 소유자(임대인) 계정만 할 수 있습니다.', { tone: 'warning' });
      return false;
    }
    const startYm = period?.startYm || currentYearMonth;
    const endYm = period?.endYm || startYm;
    const yearMonths = listYearMonths(startYm, endYm);
    if (yearMonths.length === 0) {
      showNotice('시작월이 종료월보다 늦습니다. 기간을 다시 골라 주세요.', { tone: 'warning' });
      return false;
    }
    if (yearMonths.length > CSV_MAX_MONTHS) {
      showNotice(`한 번에 최대 ${CSV_MAX_MONTHS}개월까지 내보낼 수 있습니다. 기간을 줄여 주세요.`, { tone: 'warning' });
      return false;
    }
    const ownedIds = new Set(ownedBuildings.map((b) => b.id));
    const sourceUnits = allOwned ? unitsData : buildingScopedUnits;
    const units = sourceUnits.filter((u) => ownedIds.has(u.building_id));
    const skipped = sourceUnits.length - units.length;
    if (units.length === 0) {
      showToast('내보낼 호실이 없습니다.', { tone: 'warning' });
      return false;
    }
    const rows = buildPaymentCsvRows({ units, yearMonths, todayStr });
    const scopeName = allOwned || selectedBuildingId === 'all' ? '전체' : activeBuilding?.name || '건물';
    const filename = buildPaymentCsvFilename({ scopeName, startYm, endYm, isSample: isDemoMode });
    try {
      downloadCsvFile(filename, toCsv(rows));
    } catch {
      showNotice('파일을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.', { tone: 'warning' });
      return false;
    }
    trackEvent(EVENTS.CSV_EXPORTED);
    const periodLabel =
      yearMonths.length === 1
        ? formatYearMonthLabel(startYm)
        : `${formatYearMonthLabel(startYm)}~${formatYearMonthLabel(endYm)}(${yearMonths.length}개월)`;
    showToast(
      `${isDemoMode ? '샘플 데이터로 ' : ''}${periodLabel} 수납 내역 ${units.length}개 호실을 CSV로 내보냈습니다.${
        skipped > 0 ? ` (업무 대행 중인 건물 ${skipped}개 호실 제외)` : ''
      }`
    );
    return true;
  }

  // 탈퇴 전 백업: 이번 달까지 최근 24개월 (한 번에 내보낼 수 있는 최대 기간)
  function handleExportBackupCsv() {
    const start = shiftYearMonth(todayYear, todayMonth, 1 - CSV_MAX_MONTHS);
    handleExportPaymentCsv(
      { startYm: formatYearMonth(start.year, start.month), endYm: formatYearMonth(todayYear, todayMonth) },
      { allOwned: true }
    );
  }

  function handleShiftMonth(delta) {
    const next = shiftYearMonth(selectedYear, selectedMonth, delta);
    setSelectedYear(next.year);
    setSelectedMonth(next.month);
    setPickerYear(next.year);
    setFilter('all'); // 상단 달력으로 월을 옮기면 필터는 '전체'로 (오늘 할 일 목록에서 이동할 때는 해당 필터 유지)
  }

  function handleSelectPickerMonth(monthNum) {
    setSelectedYear(pickerYear);
    setSelectedMonth(monthNum);
    setIsMonthPickerOpen(false);
    setFilter('all');
  }

  function handleJumpToTodayMonth() {
    setSelectedYear(todayYear);
    setSelectedMonth(todayMonth);
    setPickerYear(todayYear);
    setIsMonthPickerOpen(false);
    setFilter('all');
  }

  function handleGoHome() {
    setFilter('all');
    if (buildings.length > 1) setSelectedBuildingId('all');
    setIsMonthPickerOpen(false);
    setIsBuildingMenuOpen(false);
    resetDetailModalState();
    setSelectedInvoiceItem(null);
    setPaymentModalItem(null);
    setSmsModalItem(null);
    setShowBuildingModal(false);
    setShowAddUnitModal(false);
    setShowPropertyManager(false);
    setEditingBuilding(null);
    setIsOnboardingUnitFlow(false);
    setShowMembersModal(false);
    setShowMyPageModal(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    // 체험 배너에서 열린 가입 창 자동 열기 플래그는 1회용 (이후 로그아웃 시 다시 열리지 않도록)
    setOpenAuthOnLanding(false);
    setAuthError('');
    setAuthNotice('');

    if (authMode === 'signup') {
      const passwordProblem = getPasswordProblem(password);
      if (passwordProblem) {
        setAuthError(passwordProblem);
        return;
      }
      if (password !== passwordConfirm) {
        setAuthError('비밀번호 확인이 일치하지 않습니다.');
        return;
      }
      setAuthSubmitting(true);
      const emailRedirectTo = `${window.location.origin}${window.location.pathname}?verified=1`;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        // 가입 창의 필수 동의 칸(required)을 체크해야 제출되므로 동의 기록을 함께 저장
        options: { emailRedirectTo, data: buildPolicyConsent(LEGAL_DATES) },
      });
      setAuthSubmitting(false);
      if (error) {
        setAuthError(getFriendlyAuthError(error, 'signup'));
        return;
      }
      if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
        setAuthError(getFriendlyAuthError('already registered', 'signup'));
        return;
      }
      if (data?.session) {
        resetAccountScopedState();
        setLoading(true);
        setSession(data.session);
      } else {
        setAuthNotice(
          '계정이 등록되었습니다. 이메일 인증이 필요한 설정인 경우 받은편지함(또는 스팸함)의 인증 링크를 먼저 누른 뒤 로그인해 주세요.'
        );
        setAuthMode('login');
      }
      return;
    }

    setAuthSubmitting(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setAuthSubmitting(false);
    if (error) {
      setAuthError(getFriendlyAuthError(error, 'login'));
      return;
    }
    resetAccountScopedState();
    setLoading(true);
    if (data?.session) setSession(data.session);
  }

  async function handleCreateBuilding(e) {
    e.preventDefault();
    if (!newBuildingName.trim() || !dataSession?.user?.id) return;
    const wasFirstBuilding = buildings.length === 0;
    setSavingBuilding(true);

    const { data, error } = await db
      .from('buildings')
      .insert({
        user_id: dataSession.user.id,
        name: newBuildingName.trim(),
        address: newBuildingAddress.trim() || null,
      })
      .select()
      .single();

    setSavingBuilding(false);
    if (!error && data) {
      setNewBuildingName('');
      setNewBuildingAddress('');
      setShowBuildingModal(false);
      await fetchDashboardData();
      setSelectedBuildingId(data.id);
      showToast(`"${data.name}" 건물이 등록되었습니다.`);
      if (wasFirstBuilding) {
        setNewUnitForm({ ...createInitialNewUnitForm(todayStr), building_id: data.id });
        setIsOnboardingUnitFlow(true);
        setShowAddUnitModal(true);
      }
    } else if (error) {
      showNotice('건물을 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  }

  const setEditBuildingName = useCallback((next) => {
    setEditingBuilding((prev) =>
      prev ? { ...prev, name: typeof next === 'function' ? next(prev.name) : next } : prev
    );
  }, []);
  const setEditBuildingAddress = useCallback((next) => {
    setEditingBuilding((prev) => (prev ? { ...prev, address: next } : prev));
  }, []);

  function openEditBuilding(building) {
    if (!building || !currentUserId || building.user_id !== currentUserId) return;
    const name = building.name || '';
    const address = building.address || '';
    setEditingBuilding({ id: building.id, name, address, original: { name, address } });
  }

  async function handleUpdateBuilding(e) {
    e.preventDefault();
    if (!editingBuilding || !currentUserId || savingBuilding) return;
    const name = editingBuilding.name.trim();
    const address = editingBuilding.address.trim();
    if (!name) return;
    // 바뀐 내용이 없으면 저장 요청 없이 닫음
    if (name === editingBuilding.original.name && address === editingBuilding.original.address) {
      setEditingBuilding(null);
      return;
    }
    setSavingBuilding(true);
    // select().single(): 권한 등으로 한 건도 바뀌지 않으면 오류로 받아 '저장됨'으로 잘못 알리지 않음
    const { data, error } = await db
      .from('buildings')
      .update({ name, address: address || null })
      .eq('id', editingBuilding.id)
      .eq('user_id', currentUserId)
      .select()
      .single();
    setSavingBuilding(false);
    if (error || !data) {
      showNotice('건물 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    setEditingBuilding(null);
    await fetchDashboardData();
    showToast(`"${name}" 건물 정보가 수정되었습니다.`);
  }

  // 건물 · 호실 관리 → 호실 상세. 지금 고른 건물이 조회 전용이면 편집할 수 있도록 그 호실의 건물로 전환
  function handleEditUnitFromManager(unit) {
    if (!canEditData && unit.building_id) setSelectedBuildingId(unit.building_id);
    openDetailModal(unit, 'info', { edit: true });
  }

  async function handleDeleteBuilding(building) {
    if (!building || !currentUserId || building.user_id !== currentUserId) return;

    const unitCount = unitsData.filter((u) => u.building_id === building.id).length;
    let deleted = false;
    await showConfirm({
      title: '건물 삭제',
      message: `"${building.name}" 건물을 삭제하시겠습니까?\n\n등록된 호실 ${unitCount}개 및 계약·수납·사진·부동산 기록이 모두 함께 삭제되며 되돌릴 수 없습니다.`,
      confirmLabel: '건물 삭제',
      tone: 'danger',
      requireText: building.name,
      requireTextLabel: `실수 방지를 위해 삭제할 건물명 "${building.name}"을 정확히 입력해 주세요.`,
      action: async () => {
        const { error } = await db
          .from('buildings')
          .delete()
          .eq('id', building.id)
          .eq('user_id', currentUserId);
        if (error) {
          showNotice('건물을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          return false;
        }
        deleted = true;
        return true;
      },
    });
    if (!deleted) return;

    if (selectedBuildingId === building.id) {
      setSelectedBuildingId('all');
    }
    setIsBuildingMenuOpen(false);
    await fetchDashboardData();
    showToast(`"${building.name}" 건물이 삭제되었습니다.`);
  }

  async function handleDeleteUnit(unit) {
    if (!unit || !currentUserId) return false;
    const ownerId = unit.user_id || unit.buildings?.user_id;
    if (ownerId !== currentUserId) return false;

    const unitLabel = unit.unit_no || '해당 호실';
    let deleted = false;
    await showConfirm({
      title: '호실 삭제',
      message: `"${unitLabel}" 호실을 삭제하시겠습니까?\n\n연결된 계약·수납·점검/계약서 사진·부동산 기록이 함께 삭제되며 되돌릴 수 없습니다.`,
      confirmLabel: '호실 삭제',
      tone: 'danger',
      requireText: unitLabel,
      requireTextLabel: `실수 방지를 위해 삭제할 호실 번호 "${unitLabel}"를 정확히 입력해 주세요.`,
      action: async () => {
        const { error } = await db
          .from('units')
          .delete()
          .eq('id', unit.id)
          .eq('user_id', currentUserId);
        if (error) {
          showNotice('호실을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          return false;
        }
        deleted = true;
        return true;
      },
    });
    if (!deleted) return false;

    resetDetailModalState();
    await fetchDashboardData();
    showToast(`"${unitLabel}" 호실이 삭제되었습니다.`);
    return true;
  }

  function openMembersModal() {
    const targetBuilding =
      activeBuilding && activeBuilding.user_id === currentUserId
        ? activeBuilding
        : ownedBuildings[0];
    if (!targetBuilding) return;
    setMemberBuildingId(targetBuilding.id);
    setMemberEmailInput('');
    setMemberRoleInput('staff');
    setMemberError('');
    setShowMembersModal(true);
  }

  async function handleAddMember(e) {
    e.preventDefault();
    if (!memberBuildingId || !memberEmailInput.trim()) return;
    setSavingMember(true);
    setMemberError('');
    const { error } = await db.rpc('add_building_member_by_email', {
      p_building_id: memberBuildingId,
      p_member_email: memberEmailInput.trim(),
      p_role: memberRoleInput,
    });
    setSavingMember(false);
    if (error) {
      setMemberError('대리인 연결에 실패했습니다. 가입된 이메일인지 확인 후 다시 시도해 주세요.');
      return;
    }
    setMemberEmailInput('');
    await fetchDashboardData();
    showToast('대리인 계정이 연결되었습니다.');
  }

  async function handleRemoveMember(member) {
    // 휴지통을 바로 누르면 권한이 즉시 사라지던 것을 앱 확인 창으로 한 번 더 묻도록 함
    if (!member?.id) return;
    const buildingName = ownedBuildings.find((b) => b.id === memberBuildingId)?.name || '선택한 건물';
    const memberLabel = member?.member_email || member?.member_user_id || '이 대리인';
    const roleLabel =
      member?.role === 'staff' ? '업무 대행 (수납·사진·메모 작성 가능)' : '조회 전용';
    let removed = false;
    await showConfirm({
      title: '대리인 권한 삭제',
      message: `건물: ${buildingName}\n대리인: ${memberLabel}\n현재 권한: ${roleLabel}\n\n권한을 삭제하면 이 대리인은 더 이상 이 건물을 볼 수 없습니다.`,
      confirmLabel: '권한 삭제',
      tone: 'danger',
      action: async () => {
        const { error } = await db.from('building_members').delete().eq('id', member.id);
        if (error) {
          showNotice('대리인 권한을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          return false;
        }
        removed = true;
        return true;
      },
    });
    if (!removed) return;
    await fetchDashboardData();
    showToast('대리인 연결이 해제되었습니다.');
  }

  function openSmsModal(item) {
    const schedule = getPaymentScheduleInfo(
      item.activeLease,
      item.currentPayment,
      selectedYear,
      selectedMonth,
      todayStr
    );
    const { totalAmount, displayedMaint } = getUnitBillingSummary(
      item.activeLease,
      item.currentPayment,
      currentYearMonth
    );
    const isPreBilling = item.activeLease?.invoice_timing === 'pre_billing';
    const hasPreBillingTemplate = SMS_TEMPLATES.some((t) => t.key === 'pre_billing');
    // '청구 발행해 드렸습니다' 템플릿은 계산서가 실제 발행완료(issued)인 경우에만 기본 선택
    const isTaxIssued = item.currentPayment?.tax_invoice_status === 'issued';
    const isPaid = Boolean(item.currentPayment?.is_paid);
    const autoKey = item.currentPayment?.is_paid
      ? 'paid_tax'
      : isPreBilling && hasPreBillingTemplate && isTaxIssued
      ? 'pre_billing'
      : schedule?.isOverdue
      ? 'overdue'
      : 'upcoming';
    // 설정의 기본 템플릿: 미입금 호실에만 적용, 미발행 상태의 '청구 발행해 드렸습니다' 템플릿은 제외
    const preferredKey = userSettings.defaultSmsTemplate;
    const canUsePreferred =
      preferredKey &&
      preferredKey !== 'auto' &&
      SMS_TEMPLATES.some((t) => t.key === preferredKey) &&
      !item.currentPayment?.is_paid &&
      !getSmsTemplateBlockReason(preferredKey, { isPaid, isTaxIssued });
    const initialKey = canUsePreferred ? preferredKey : autoKey;

    const tmpl = SMS_TEMPLATES.find((t) => t.key === initialKey) || SMS_TEMPLATES[0];
    // 입주 전·기록 없음 달: 창은 열어 이유를 보여 주되 복사·발송은 막음 (입금확인 차단과 같은 기준)
    const monthStatus = getMonthPaymentStatus(
      item.activeLease,
      item.currentPayment,
      currentYearMonth,
      selectedYear,
      selectedMonth,
      todayStr
    );
    const recordlessBlockReason =
      !isPaid && isRecordlessStatusKey(monthStatus?.key)
        ? getRecordlessSmsBlockMessage(monthStatus.key, {
            monthLabel: currentMonthLabel,
            startYearMonth: monthStatus.startYearMonth,
          })
        : '';
    // 일부 입금이 있으면 문자에 청구 금액·입금 확인·남은 금액 3줄로 표시
    const partialPaidAmount = getPartialPaymentInfo(item.currentPayment)?.paidAmount || 0;
    // [항목별 내역 포함]을 켠 호실만 관리비 내역 한 줄 (그 달 기록 우선, 없으면 계약의 현재 항목)
    const feeItemsLine = buildFeeItemsSmsLine(
      pickNoticeFeeItems(item.activeLease, item.currentPayment),
      item.activeLease?.vat_mode || 'separate'
    );
    const preBillingIssueLine = getPreBillingSmsIssueLine(
      item.activeLease,
      item.currentPayment,
      selectedYear,
      selectedMonth,
      todayStr
    );
    setSmsModalItem({
      ...item,
      feeItemsLine,
      preBillingIssueLine,
      computedTotalAmount: totalAmount,
      partialPaidAmount,
      computedMaintenanceFee: displayedMaint,
      scheduleInfo: schedule,
      isTaxIssued,
      isPaid,
      recordlessBlockReason,
    });
    setSmsTemplateKey(initialKey);
    setSmsBody(
      tmpl.build({
        buildingName: item.buildings?.name || '',
        unitNo: item.unit_no,
        companyName: item.tenant?.company_name || '임차인',
        monthLabel: currentMonthLabel,
        totalAmount,
        maintenanceFee: displayedMaint,
        issueDay: item.activeLease?.invoice_issue_day || null,
        payDay: schedule?.payDay || null,
        overdueDays: schedule?.overdueDays || 0,
        bankAccount: formatBankAccountText(userSettings),
        partialPaidAmount,
        feeItemsLine,
        isTaxIssued,
        preBillingIssueLine,
      })
    );
    setSmsCopied(false);
  }

  function handleSelectSmsTemplate(nextKey) {
    if (!smsModalItem) return;
    const tmpl = SMS_TEMPLATES.find((t) => t.key === nextKey);
    if (!tmpl) return;
    // 입금 전·계산서 미발행 호실의 완료형 템플릿은 선택 불가 (모달에서 사유 표시)
    if (
      getSmsTemplateBlockReason(nextKey, {
        isPaid: smsModalItem.isPaid,
        isTaxIssued: smsModalItem.isTaxIssued,
      })
    ) {
      return;
    }
    setSmsTemplateKey(nextKey);
    setSmsBody(
      tmpl.build({
        buildingName: smsModalItem.buildings?.name || '',
        unitNo: smsModalItem.unit_no,
        companyName: smsModalItem.tenant?.company_name || '임차인',
        monthLabel: currentMonthLabel,
        totalAmount: smsModalItem.computedTotalAmount || 0,
        maintenanceFee: smsModalItem.computedMaintenanceFee || 0,
        issueDay: smsModalItem.activeLease?.invoice_issue_day || null,
        payDay: smsModalItem.scheduleInfo?.payDay || null,
        overdueDays: smsModalItem.scheduleInfo?.overdueDays || 0,
        bankAccount: formatBankAccountText(userSettings),
        partialPaidAmount: smsModalItem.partialPaidAmount || 0,
        feeItemsLine: smsModalItem.feeItemsLine || null,
        isTaxIssued: smsModalItem.isTaxIssued,
        preBillingIssueLine: smsModalItem.preBillingIssueLine,
      })
    );
    setSmsCopied(false);
  }

  function handleCopySmsBody() {
    if (!smsBody) return;
    if (smsModalItem?.recordlessBlockReason) return;
    if (
      smsModalItem &&
      getSmsTemplateBlockReason(smsTemplateKey, {
        isPaid: smsModalItem.isPaid,
        isTaxIssued: smsModalItem.isTaxIssued,
      })
    ) {
      return;
    }
    navigator.clipboard.writeText(smsBody).then(() => trackEvent(EVENTS.SMS_COPIED));
    setSmsCopied(true);
    showToast(`${smsModalItem?.unit_no || ''} 안내 문구가 복사되었습니다.`);
    setTimeout(() => setSmsCopied(false), 1600);
  }

  function openAddUnitModal() {
    if (editableBuildings.length === 0) {
      setShowBuildingModal(true);
      return;
    }
    const defaultBuildingId =
      selectedBuildingId !== 'all' && editableBuildings.some((b) => b.id === selectedBuildingId)
        ? selectedBuildingId
        : editableBuildings[0].id;

    setNewUnitForm({ ...createInitialNewUnitForm(todayStr), building_id: defaultBuildingId });
    setIsOnboardingUnitFlow(false);
    setShowAddUnitModal(true);
  }

  // 공실 카드의 [새 계약 등록]: 이미 있는 호실에 계약만 붙임 (호실을 새로 만들지 않음)
  function openRegisterLeaseModal(item) {
    if (!canEditUnit(item)) return;
    setNewUnitForm({
      ...createInitialNewUnitForm(todayStr),
      existing_unit_id: item.id,
      building_id: item.building_id,
      unit_no: item.unit_no,
      unit_memo: item.memo || '',
    });
    setIsOnboardingUnitFlow(false);
    setShowAddUnitModal(true);
  }

  async function handleCreateUnitAndLease(e) {
    e.preventDefault();
    if (!dataSession?.user?.id || !newUnitForm.building_id || !newUnitForm.unit_no.trim()) return;
    const feeItemsError =
      newUnitForm.unit_status === 'leased' && !newUnitForm.direct_maintenance_fee
        ? validateFeeItems(newUnitForm.fee_items)
        : null;
    if (feeItemsError) {
      showNotice(feeItemsError);
      return;
    }
    setSavingNewUnit(true);

    const targetBuilding = buildings.find((b) => b.id === newUnitForm.building_id);
    const ownerUserId = targetBuilding?.user_id || dataSession.user.id;
    const isLeased = newUnitForm.unit_status === 'leased';
    const cleanUnitNo = newUnitForm.unit_no.trim();

    const existingUnitId = newUnitForm.existing_unit_id || null;
    if (existingUnitId) {
      // 다른 기기·대리인이 먼저 계약을 등록했으면 진행 중 계약이 두 개가 되지 않게 멈춤
      const { data: activeLeases, error: activeErr } = await db
        .from('leases')
        .select('id')
        .eq('unit_id', existingUnitId)
        .eq('status', 'active');
      if (activeErr || activeLeases?.length) {
        setSavingNewUnit(false);
        showNotice(
          activeErr
            ? '호실의 계약 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.'
            : `${cleanUnitNo}에 이미 진행 중인 계약이 있습니다. 화면을 새로고침해 확인해 주세요.`
        );
        return;
      }
    }

    const unitFields = {
      status: isLeased ? 'leased' : 'vacant',
      memo: newUnitForm.unit_memo.trim() || null,
    };
    const { data: unitRow, error: unitErr } = await (existingUnitId
      ? db.from('units').update(unitFields).eq('id', existingUnitId)
      : db.from('units').insert({
          user_id: ownerUserId,
          building_id: newUnitForm.building_id,
          unit_no: cleanUnitNo,
          ...unitFields,
        })
    )
      .select()
      .single();

    if (unitErr || !unitRow) {
      setSavingNewUnit(false);
      showNotice(
        existingUnitId
          ? '호실 상태를 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.'
          : '호실을 등록하지 못했습니다. 중복된 호실 번호인지 확인해 주세요.'
      );
      return;
    }

    if (isLeased) {
      // 임차인 id를 앱에서 미리 만들어 저장 후 다시 조회(.select())하지 않습니다.
      // tenants 조회 정책은 "연결된 계약이 있는 임차인"만 대리인(staff)에게 보여 주므로,
      // 계약 저장 전 단계에서 INSERT ... RETURNING 을 쓰면 staff 계정의 등록이 실패합니다.
      const tenantId = generateUuid();
      const { error: tenantErr } = await db
        .from('tenants')
        .insert({
          id: tenantId,
          user_id: ownerUserId,
          company_name: newUnitForm.company_name.trim() || '상호 미입력',
          tenant_name: newUnitForm.tenant_name.trim() || '담당자 미입력',
          business_reg_no: newUnitForm.business_reg_no.trim() || null,
          tax_email: newUnitForm.tax_email.trim() || null,
          contact_note: newUnitForm.contact_note.trim() || null,
        });

      if (tenantErr) {
        setSavingNewUnit(false);
        showNotice('임차인 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }

      const rentAmount = Number(newUnitForm.monthly_rent || 0);
      const newFeeItems = newUnitForm.direct_maintenance_fee ? [] : newUnitForm.fee_items || [];
      // 관리비 항목이 있으면 합계를 항목 합계로 맞춰 씀
      const maintFee = newUnitForm.direct_maintenance_fee
        ? 0
        : newFeeItems.length
        ? sumFeeItems(newFeeItems)
        : Number(newUnitForm.maintenance_fee || 0);
      const vatMode = newUnitForm.vat_mode || 'separate';
      const contractStart = newUnitForm.contract_date || todayStr;
      // 계약 기간: 1년/2년 선택 시 시작일 기준 자동, 직접 입력 시 입력한 만기일
      const presetTerm = LEASE_TERM_OPTIONS.find(
        (opt) => opt.key === newUnitForm.contract_term && opt.months
      );
      const computedEndDate =
        (presetTerm ? getTermEndDateStr(contractStart, presetTerm.months) : newUnitForm.end_date) ||
        getTermEndDateStr(contractStart, DEFAULT_LEASE_TERM_MONTHS) ||
        null;
      const invoiceTiming =
        newUnitForm.invoice_timing === 'pre_billing' ? 'pre_billing' : 'after_payment';
      const invoiceIssueDay =
        invoiceTiming === 'pre_billing' && newUnitForm.invoice_issue_day
          ? Math.min(Math.max(Number(newUnitForm.invoice_issue_day), 1), 31)
          : null;

      const { data: leaseRow, error: leaseErr } = await db
        .from('leases')
        .insert({
          user_id: ownerUserId,
          unit_id: unitRow.id,
          tenant_id: tenantId,
          status: 'active',
          contract_date: contractStart,
          // 현재 계약 기간 시작일: 만기일과 함께 갱신 단위(1년/2년/직접)를 계산하는 기준
          start_date: contractStart,
          end_date: computedEndDate,
          move_in_date: newUnitForm.move_in_date || null,
          payment_day: newUnitForm.payment_day ? Number(newUnitForm.payment_day) : null,
          deposit: Number(newUnitForm.deposit || 0),
          tenant_phone: newUnitForm.tenant_phone.trim() || null,
          monthly_rent: rentAmount,
          maintenance_fee: maintFee,
          notice_fee_items: newFeeItems.length > 0 && Boolean(newUnitForm.notice_fee_items),
          vat_mode: vatMode,
          invoice_timing: invoiceTiming,
          invoice_issue_day: invoiceIssueDay,
          next_rent_agreed: false,
        })
        .select()
        .single();

      if (leaseErr || !leaseRow) {
        setSavingNewUnit(false);
        showNotice('계약 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }

      if (newFeeItems.length) {
        const { error: feeErr } = await saveLeaseFeeItems(leaseRow.id, ownerUserId, newFeeItems);
        if (feeErr) showNotice('호실은 등록되었지만 관리비 항목을 저장하지 못했습니다. 호실 상세에서 다시 입력해 주세요.');
      }

      // 선택한 달이 입주 전이면 청구를 만들지 않음 (입주한 달부터 청구 생성)
      if (!isBeforeLeaseStart(leaseRow, currentYearMonth)) {
        const billed = calcBillingAmounts({ rent: rentAmount, maintenanceFee: maintFee, vatMode });
        const { data: newPayment } = await db.from('rent_invoices_payments').insert({
          user_id: ownerUserId,
          lease_id: leaseRow.id,
          year_month: currentYearMonth,
          is_paid: false,
          paid_date: null,
          paid_amount: null,
          supply_amount: billed.supplyAmount,
          vat_amount: billed.vatAmount,
          maintenance_fee: maintFee,
          total_amount: billed.totalAmount,
          tax_invoice_status: 'unissued',
        }).select('id, lease_id, user_id').single();
        if (newPayment) await copyLeaseFeeItemsToPayments([newPayment], { [leaseRow.id]: newFeeItems });
      }
    }

    // 이미 있는 공실에 계약만 붙인 경우는 호실 등록이 아니므로 제외
    if (!existingUnitId) trackEvent(EVENTS.UNIT_CREATED);
    setSavingNewUnit(false);
    setShowAddUnitModal(false);
    setIsOnboardingUnitFlow(false);
    await fetchDashboardData();
    showToast(
      existingUnitId
        ? `${cleanUnitNo} 새 계약이 등록되었습니다.`
        : isLeased
        ? `${cleanUnitNo} 호실과 임대 계약이 등록되었습니다.`
        : `${cleanUnitNo} 공실이 등록되었습니다.`
    );
  }

  const filteredAndSortedUnits = useMemo(() => {
    const filtered = buildingScopedUnits.filter((item) => {
      // 과거 달 + 청구 행 없음('기록 없음')·입주 전 달은 미납·경과·청구 필요 필터에서 제외
      const isNoRecord =
        isPastMonthWithoutRecord(item.activeLease, item.currentPayment, currentYearMonth, todayStr) ||
        isBeforeLeaseStart(item.activeLease, currentYearMonth, item.currentPayment);
      if (filter === 'pre_billing_due') {
        if (isNoRecord) return false;
        const pb =
          item.preBillingInfo ||
          getPreBillingInfo(
            item.activeLease,
            item.currentPayment,
            selectedYear,
            selectedMonth,
            todayStr
          );
        return Boolean(item.activeLease && pb?.isDueOrToday);
      }
      // 납부·계산서 상태 필터는 카드·리스트 배지와 같은 단일 헬퍼로 판정
      if (filter === 'unpaid' || filter === 'scheduled' || filter === 'overdue' || filter === 'tax_needed') {
        const st = getMonthPaymentStatus(
          item.activeLease,
          item.currentPayment,
          currentYearMonth,
          selectedYear,
          selectedMonth,
          todayStr
        );
        if (!st) return false;
        if (filter === 'unpaid') return st.key === 'awaiting';
        if (filter === 'scheduled') return st.key === 'scheduled';
        if (filter === 'overdue') return st.key === 'overdue';
        return (
          getMonthTaxStatus(item.activeLease, item.currentPayment, st.key, st.preBilling)?.key === 'needed'
        );
      }
      if (filter === 'expiring_90') {
        const renewalInfo = getLeaseRenewalInfo(item.activeLease, todayStr);
        return Boolean(
          item.activeLease && renewalInfo && renewalInfo.diffDays <= userSettings.expiryLeadDays
        );
      }
      if (filter === 'auto_renewed') {
        const renewalInfo = getLeaseRenewalInfo(item.activeLease, todayStr);
        return Boolean(item.activeLease && renewalInfo?.isAutoRenewed);
      }
      if (filter === 'special') {
        return (
          item.activeLease?.next_rent_agreed ||
          item.activeLease?.invoice_timing === 'pre_billing'
        );
      }
      return true;
    });

    // 검색: 상태 필터 결과 안에서 호실 번호·상호·임차인명·건물명으로 한 번 더 거름
    const q = searchQuery.trim().toLowerCase().replace(/\s+/g, '');
    const searched = q
      ? filtered.filter((item) =>
          [
            item.unit_no,
            item.tenant?.company_name,
            item.tenant?.tenant_name,
            item.buildings?.name,
          ].some((v) => String(v || '').toLowerCase().replace(/\s+/g, '').includes(q))
        )
      : filtered;

    if (sortBy === 'payment_day') {
      return [...searched].sort((a, b) => {
        const scA = getPaymentScheduleInfo(
          a.activeLease,
          a.currentPayment,
          selectedYear,
          selectedMonth,
          todayStr
        );
        const scB = getPaymentScheduleInfo(
          b.activeLease,
          b.currentPayment,
          selectedYear,
          selectedMonth,
          todayStr
        );
        // '기록 없음'(과거 달·청구 행 없음)은 미납보다 뒤, 공실보다 앞
        const noRecA =
          isPastMonthWithoutRecord(a.activeLease, a.currentPayment, currentYearMonth, todayStr) ||
          isBeforeLeaseStart(a.activeLease, currentYearMonth, a.currentPayment);
        const noRecB =
          isPastMonthWithoutRecord(b.activeLease, b.currentPayment, currentYearMonth, todayStr) ||
          isBeforeLeaseStart(b.activeLease, currentYearMonth, b.currentPayment);
        const rankA = !a.activeLease ? 4 : noRecA ? 3 : scA?.isOverdue ? 0 : !scA?.isPaid ? 1 : 2;
        const rankB = !b.activeLease ? 4 : noRecB ? 3 : scB?.isOverdue ? 0 : !scB?.isPaid ? 1 : 2;
        if (rankA !== rankB) return rankA - rankB;
        if (rankA === 0 && scA && scB) return scB.overdueDays - scA.overdueDays;
        const dayA = scA?.payDay || 99;
        const dayB = scB?.payDay || 99;
        if (dayA !== dayB) return dayA - dayB;
        return compareUnitNo(a.unit_no, b.unit_no);
      });
    }

    return searched;
  }, [
    buildingScopedUnits,
    filter,
    sortBy,
    selectedYear,
    selectedMonth,
    currentYearMonth,
    todayStr,
    searchQuery,
    userSettings.expiryLeadDays,
  ]);

  // 오늘 할 일 → 호실 이동: 해당 월 데이터가 화면에 다 그려진 뒤 그 호실로 스크롤·포커스·잠깐 강조
  // (월이 바뀌면 불러오는 동안 목록이 로딩 화면으로 바뀌므로 로딩이 끝날 때까지 기다림)
  useEffect(() => {
    if (!jumpTarget) return undefined;
    const retry = (ms) => setTimeout(() => setJumpTarget((cur) => (cur ? { ...cur } : cur)), ms);
    if (jumpTarget.waitLoad && !jumpLoadSeenRef.current) {
      if (loading) {
        jumpLoadSeenRef.current = true; // 로딩 시작을 봄 → 끝나면(loading=false) 다시 실행됨
        return undefined;
      }
      // 불러오기가 시작되지 않는 경우를 대비해 잠시 뒤 그대로 진행
      const t = setTimeout(() => {
        jumpLoadSeenRef.current = true;
        setJumpTarget((cur) => (cur ? { ...cur } : cur));
      }, 800);
      return () => clearTimeout(t);
    }
    if (loading || currentYearMonth !== jumpTarget.yearMonth) return undefined;
    if (!filteredAndSortedUnits.some((u) => u.id === jumpTarget.unitId)) {
      // 검색어 등으로 목록에 없으면 월·필터 이동만 하고 끝냄
      const expired = Date.now() - jumpTarget.startedAt > 5000;
      const t = expired ? setTimeout(() => setJumpTarget(null), 0) : retry(300);
      return () => clearTimeout(t);
    }
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const el = document.querySelector(`[data-unit-id="${CSS.escape(String(jumpTarget.unitId))}"]`);
        if (el) {
          const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
          el.focus({ preventScroll: true });
          setHighlightUnitId(jumpTarget.unitId);
        }
        setJumpTarget(null);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [jumpTarget, loading, currentYearMonth, filteredAndSortedUnits]);

  // 호실 창(상세·입금·세금계산서·문자) 머리의 상태 색: 카드·건물 정면과 같은 헬퍼로 판정 (계약 없으면 공실)
  const getModalStatusKey = (item) => {
    if (!item) return null;
    if (!item.activeLease) return 'vacant';
    return (
      getMonthPaymentStatus(
        item.activeLease,
        item.currentPayment,
        currentYearMonth,
        selectedYear,
        selectedMonth,
        todayStr
      )?.key || 'scheduled'
    );
  };

  useEffect(() => {
    if (!highlightUnitId) return undefined;
    const t = setTimeout(() => setHighlightUnitId(null), 1800);
    return () => clearTimeout(t);
  }, [highlightUnitId]);

  // 공지 문구는 미리보기 창에서 확인·수정 후 복사 (바로 복사하지 않음)
  // 신규 사용자 3단계 시작 카드 (건물 또는 호실이 0개일 때 시작, 3단계 모두 끝나면 숨김, 조회 전용 제외)
  const onboardingDataReady = hasLoadedOnce && !loading;
  const onboardingUserId = dataSession?.user?.id || 'guest';
  const onboardingStored = getOnboardingStatus(onboardingUserId, isDemoMode);
  const onboardingDone = {
    building: buildings.length > 0,
    lease: unitsData.some((u) => u.activeLease),
    account: Boolean(userSettings.accountNumber),
  };
  const onboardingAllDone = onboardingDone.building && onboardingDone.lease && onboardingDone.account;
  const onboardingQualifies =
    onboardingDataReady && !isViewerOnly && (buildings.length === 0 || unitsData.length === 0);
  const showGettingStarted =
    onboardingDataReady &&
    !isViewerOnly &&
    !onboardingAllDone &&
    (onboardingStored === 'active' || (!onboardingStored && onboardingQualifies));

  // 업데이트 소식 NEW 점: 최신 소식 id 와 마지막으로 본 id 가 다를 때만
  const hasNewChangelog =
    Boolean(LATEST_CHANGELOG_ID) && readLastSeenChangelogId(isDemoMode) !== LATEST_CHANGELOG_ID;
  function openChangelog() {
    setShowChangelogModal(true);
    if (LATEST_CHANGELOG_ID) writeLastSeenChangelogId(isDemoMode, LATEST_CHANGELOG_ID);
    setChangelogSeenTick((n) => n + 1);
  }

  // 시작 카드 상태 기록: 한 번 보이기 시작하면 호실을 등록한 뒤에도 3단계를 마칠 때까지 유지
  const onboardingShouldStart = showGettingStarted && !onboardingStored;
  const onboardingShouldFinish = onboardingAllDone && onboardingStored === 'active';
  useEffect(() => {
    if (onboardingShouldStart) setOnboardingStatus(onboardingUserId, isDemoMode, 'active');
    else if (onboardingShouldFinish) setOnboardingStatus(onboardingUserId, isDemoMode, 'done');
  }, [onboardingShouldStart, onboardingShouldFinish, onboardingUserId, isDemoMode]);

  const [, setOnboardingRefresh] = useState(0);
  function dismissGettingStarted() {
    setOnboardingStatus(onboardingUserId, isDemoMode, 'dismissed');
    setOnboardingRefresh((n) => n + 1);
  }

  function openDetailFromList(item, tab) {
    setSelectedRowId(item.id);
    openDetailModal(item, tab);
  }

  // 공지 문구 창: 저장된 틀(계정)을 지금 건물·월·대상 호실로 채워 보여 줌. 작성·저장·선택·복사
  function handleCopyAllNoticeList() {
    // 입주 전 달(입주일, 없으면 계약 시작일이 속한 월 이전)인 호실은 그 달 공지 대상에서 제외
    const targets = buildingScopedUnits.filter(
      (u) => u.activeLease && u.tenant && !isBeforeLeaseStart(u.activeLease, currentYearMonth, u.currentPayment)
    );
    if (targets.length === 0) {
      showNotice('공지 문구를 만들 임대 호실이 없습니다.', { tone: 'info' });
      return;
    }
    setNoticePreview({
      buildingName: activeBuilding?.name || '',
      monthLabel: currentMonthLabel,
      unitsText: targets.map((u) => `${u.unit_no}(${u.tenant?.company_name || ''})`).join(', '),
      count: targets.length,
      isCurrentMonth: currentYearMonth === todayStr.slice(0, 7),
      isPastMonth: currentYearMonth < todayStr.slice(0, 7),
    });
  }

  async function handleCopyNoticePreview(text, { emptyFields = [] } = {}) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(text);
    } catch {
      // 복사 실패 시 창을 닫지 않음 → 문구를 직접 선택해 복사할 수 있게 둠
      showNotice('복사하지 못했습니다. 문구를 길게 눌러 직접 복사해 주세요.', { tone: 'warning' });
      return false;
    }
    const count = noticePreview?.count || 0;
    setCopiedBroadcast(true);
    showToast(
      emptyFields.length > 0
        ? `공지 문구가 복사되었습니다. ${emptyFields.map((f) => `'${f}'`).join('·')}이(가) 비어 있으니 보내기 전에 채워 주세요.`
        : `입주사 ${count}곳 안내 공지 문구가 복사되었습니다.`,
      { tone: emptyFields.length > 0 ? 'warning' : 'success' }
    );
    setTimeout(() => setCopiedBroadcast(false), 1800);
    return true;
  }

  // 공지 문구 틀 저장: 계정(user_settings.notice_template). 체험 모드는 메모리만
  async function handleSaveNoticeTemplate(text) {
    if (!canEditData) return false; // viewer 는 저장 불가 (화면에서도 비활성)
    const { remoteSaved } = await saveUserSettings({ noticeTemplate: text });
    if (remoteSaved === false) {
      showNotice(
        '공지 문구를 계정에 저장하지 못해 이 기기에만 저장했습니다. 잠시 후 다시 저장해 주세요.',
        { tone: 'warning' }
      );
      return true;
    }
    showToast(isDemoMode ? '공지 문구가 이번 체험에만 저장되었습니다.' : '공지 문구가 계정에 저장되었습니다.');
    return true;
  }

  const currentBuildingMembers = useMemo(
    () => memberships.filter((m) => m.building_id === memberBuildingId),
    [memberships, memberBuildingId]
  );

  if (isEmailVerifiedLanding) {
    return (
      <div translate="no" className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto font-extrabold text-xl">
            ✓
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-extrabold text-slate-900">이메일 인증이 완료되었습니다</h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              기존에 열어두셨던 <strong>{APP_NAME}</strong> 창으로 돌아가 로그인해 주세요.
            </p>
          </div>
          <p className="text-[11px] text-slate-500">
            이 창은 닫으셔도 됩니다. 기존 창을 닫으셨다면 아래 버튼으로 로그인할 수 있습니다.
          </p>
          <button
            type="button"
            onClick={() => setIsEmailVerifiedLanding(false)}
            className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
          >
            이 창에서 로그인하기
          </button>
        </div>
      </div>
    );
  }

  if (isPasswordResetLanding) {
    return (
      <div translate="no" className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
          {isPasswordResetDone ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto font-extrabold text-xl">
                ✓
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-extrabold text-slate-900">비밀번호가 변경되었습니다</h1>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  이 창은 닫으시고, 기존에 열어두셨던 <strong>{APP_NAME}</strong> 창에서 새 비밀번호로 로그인해 주세요.
                </p>
              </div>
              <p className="text-[11px] text-slate-500">
                창이 자동으로 닫히지 않았다면 직접 닫은 뒤 기존 창에서 로그인해 주세요.
              </p>
              <button
                type="button"
                onClick={() => {
                  clearPasswordResetState();
                  window.close();
                }}
                className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                이 창 닫기
              </button>
            </div>
          ) : (
            <form onSubmit={handleCompletePasswordRecovery} className="space-y-4">
              <div>
                <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
                <h1 className="text-lg font-extrabold text-slate-900">새 비밀번호 설정</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  변경 완료 후 기존에 열어두신 창에서 로그인해 주세요.
                </p>
              </div>
              {recoveryMessage.text && (
                <div className="break-keep text-xs text-red-600 bg-red-50 border border-red-100 p-2.5 rounded-xl">
                  {recoveryMessage.text}
                </div>
              )}
              <PasswordInput
                autoComplete="new-password"
                placeholder="새 비밀번호"
                aria-describedby="recovery-password-rule"
                value={recoveryPassword}
                onChange={(e) => setRecoveryPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p id="recovery-password-rule" className="text-[13px] text-slate-500 leading-snug break-keep">{PASSWORD_RULE_TEXT}</p>
              <PasswordInput
                autoComplete="new-password"
                placeholder="새 비밀번호 확인"
                value={recoveryPasswordConfirm}
                onChange={(e) => setRecoveryPasswordConfirm(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={savingRecoveryPassword}
                className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                {savingRecoveryPassword ? '저장 중...' : '새 비밀번호 저장'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (!session && !isDemoMode) {
    return (
      <LandingAuthView
        onStartDemo={handleEnterDemo}
        openAuthOnMount={openAuthOnLanding}
        authMode={authMode}
        setAuthMode={setAuthMode}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        passwordConfirm={passwordConfirm}
        setPasswordConfirm={setPasswordConfirm}
        authError={authError}
        setAuthError={setAuthError}
        authNotice={authNotice}
        setAuthNotice={setAuthNotice}
        authSubmitting={authSubmitting}
        onSubmit={handleAuthSubmit}
      />
    );
  }

  // 동의 화면과 대시보드가 함께 쓰는 탈퇴 창·알림
  const dataStatus = loading ? 'loading' : loadFailed ? 'failed' : 'ready';
  const deleteAccountDialog = deleteDialog && session?.user && (
    <DeleteAccountModal
      ownedBuildingsCount={ownedBuildings.length}
      dataStatus={dataStatus}
      onReload={fetchDashboardData}
      methods={getReauthMethods(session.user)}
      socialVerified={deleteDialog.socialVerified}
      isConsentPending={isConsentPending}
      onExportCsv={handleExportBackupCsv}
      onSocialReauth={handleDeleteSocialReauth}
      onDelete={handleConfirmDeleteAccount}
      onClose={() => setDeleteDialog(null)}
    />
  );
  const toast = toastMessage && (
    <div
      role="status"
      className="pointer-events-none fixed bottom-4 right-4 z-[70] max-w-[min(24rem,calc(100vw-2rem))] bg-slate-900 text-white text-[15px] break-keep font-semibold rounded-2xl px-4 py-3 shadow-xl border border-slate-700/80 flex items-center gap-2.5"
    >
      {toastTone === 'warning' ? (
        <AlertTriangle data-testid="toast-icon-warning" aria-hidden="true" className="w-4 h-4 text-amber-400 shrink-0" />
      ) : (
        <CheckCircle2 data-testid="toast-icon-success" aria-hidden="true" className="w-4 h-4 text-emerald-400 shrink-0" />
      )}
      <span>{toastMessage}</span>
    </div>
  );

  if (isConsentPending && !isDemoMode) {
    return (
      <>
        <PolicyConsentGate
          key={session.user.id}
          accountEmail={session.user.email || ''}
          isNew={isNewConsentPending}
          dataStatus={dataStatus}
          ownsBuildings={ownedBuildings.length > 0}
          onReload={fetchDashboardData}
          onExportCsv={handleExportBackupCsv}
          onDeleteAccount={handleDeleteAccount}
        />
        {deleteAccountDialog}
        {toast}
      </>
    );
  }

  if (session && !hasLoadedOnce && loading) {
    return (
      <LoginLoadingScreen
        statusText={`${currentMonthLabel} 임대·수납 및 세금계산서 현황을 동기화하고 있습니다.`}
      />
    );
  }

  const isDataReady = hasLoadedOnce && !loading;
  const showNoBuildingState = isDataReady && buildings.length === 0;

  const showNoUnitInBuildingState =
    isDataReady && buildings.length > 0 && buildingScopedUnits.length === 0;

  return (
    <div translate="no" className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* 체험 모드: 배너와 헤더를 함께 상단 고정 */}
      <div data-notice-anchor className={isDemoMode ? 'sticky top-0 z-30' : 'contents'}>
      {isDemoMode && (
        <DemoModeBanner
          onStartSignup={() => handleExitDemo('signup')}
          onExit={() => handleExitDemo()}
        />
      )}
      <HeaderBar
        onOpenRecurringSettings={() => setShowSettingsModal(true)}
        onOpenGuide={() => setShowGuideModal(true)}
        onOpenChangelog={openChangelog}
        hasNewChangelog={hasNewChangelog}
        isDelegatedActiveBuilding={isDelegatedActiveBuilding}
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        currentMonthLabel={currentMonthLabel}
        todayYear={todayYear}
        todayMonth={todayMonth}
        isMonthPickerOpen={isMonthPickerOpen}
        setIsMonthPickerOpen={setIsMonthPickerOpen}
        pickerYear={pickerYear}
        setPickerYear={setPickerYear}
        buildings={buildings}
        selectedBuildingId={selectedBuildingId}
        onSelectBuilding={(bId) => setSelectedBuildingId(bId)}
        ownedBuildingsCount={ownedBuildings.length}
        // 여러 건물에 연결된 같은 사람은 한 명으로 셈
        ownedMemberCount={
          new Set(
            memberships
              .filter((m) => m.owner_user_id === currentUserId)
              .map((m) => m.member_user_id || m.member_email)
          ).size
        }
        canEditData={canEditData}
        onOpenBuildingModal={() => setShowBuildingModal(true)}
        onOpenAddUnitModal={openAddUnitModal}
        onOpenMembersModal={openMembersModal}
        onOpenPropertyManager={() => setShowPropertyManager(true)}
        notificationSettings={notificationSettings}
        onToggleNotificationSetting={handleToggleNotificationSetting}
        notificationItems={notificationItems}
        unreadNotificationCount={unreadNotificationCount}
        todayStr={todayStr}
        onAcknowledgeNotification={acknowledgeNotification}
        onAcknowledgeAllNotifications={acknowledgeAllNotifications}
        onOpenTodayTask={setTodayTaskModal}
        isBuildingMenuOpen={isBuildingMenuOpen}
        onCloseBuildingMenu={() => setIsBuildingMenuOpen(false)}
        onGoHome={handleGoHome}
        onShiftMonth={handleShiftMonth}
        onSelectPickerMonth={handleSelectPickerMonth}
        onJumpToTodayMonth={handleJumpToTodayMonth}
        onOpenMyPage={
          isDemoMode
            ? () => showToast('체험 모드에서는 마이페이지를 사용할 수 없습니다.', { tone: 'warning' })
            : handleOpenMyPage
        }
        onSignOut={isDemoMode ? () => handleExitDemo() : () => supabase.auth.signOut()}
        loginMethods={isDemoMode ? [] : getLoginMethodLabels(session?.user)}
        onDeleteAccount={
          isDemoMode
            ? () => showToast('체험 모드에서는 회원탈퇴를 할 수 없습니다. [나가기]로 체험을 끝낼 수 있습니다.', { tone: 'warning' })
            : handleDeleteAccount
        }
        onExportCsv={handleExportPaymentCsv}
        selectedYearMonth={currentYearMonth}
        canExportCsv={currentRole === 'owner'}
        isDemoMode={isDemoMode}
        accountEmail={isDemoMode ? '' : session?.user?.email || ''}
        currentRole={currentRole}
        delegatedBuildingsCount={delegatedBuildings.length}
        unitViewMode={unitViewMode}
        onChangeUnitViewMode={changeUnitViewMode}
      />
      </div>

      <main className="max-w-6xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6 space-y-3 sm:space-y-5">
        {isViewerOnly && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-2.5 text-sm flex items-center gap-2">
            <Eye className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              현재 <strong>조회 전용</strong> 대리인 권한으로 접속 중입니다. 데이터 수정·수납·사진 등록은 건물 소유자 또는 실무 작성 권한 계정에서 가능합니다.
            </span>
          </div>
        )}

        {showGettingStarted && (
          <GettingStartedCard
            onDismiss={dismissGettingStarted}
            steps={[
              {
                key: 'building',
                label: '새 건물 등록',
                desc: '건물 이름·주소 등록',
                done: onboardingDone.building,
                onClick: () => setShowBuildingModal(true),
              },
              {
                key: 'lease',
                label: '호실·계약 추가',
                desc: '호실과 임대 계약 입력',
                done: onboardingDone.lease,
                disabled: !onboardingDone.building,
                disabledHint: '건물을 먼저 등록해 주세요',
                onClick: openAddUnitModal,
              },
              {
                key: 'account',
                label: '입금 계좌 등록',
                desc: '반복 설정에서 계좌 입력',
                done: onboardingDone.account,
                onClick: () => setShowSettingsModal(true),
              },
            ]}
          />
        )}

        {preBillingDueItems.length > 0 && (
          <div className="bg-indigo-50 border border-indigo-200 text-indigo-950 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 text-sm">
              <FileClock className="w-4 h-4 text-indigo-700 shrink-0" />
              <div>
                <span className="font-bold">
                  {currentMonthLabel} 선청구 세금계산서 발행 필요 {preBillingDueItems.length}건
                </span>
                <span className="text-indigo-700 ml-1.5">
                  (
                  {preBillingDueItems
                    .map(
                      (u) =>
                        `${u.unit_no} ${u.tenant?.company_name || ''} · 매월 ${
                          u.preBillingInfo?.issueDay
                        }일 청구${
                          u.preBillingInfo?.isOverdueIssue
                            ? ` (+${u.preBillingInfo.overdueIssueDays}일 지연)`
                            : ''
                        }`
                    )
                    .join(', ')}
                  )
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setFilter((prev) => (prev === 'pre_billing_due' ? 'all' : 'pre_billing_due'))
                }
                className="min-h-[44px] px-3 py-1.5 rounded-xl text-sm font-bold bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
              >
                {filter === 'pre_billing_due' ? '전체 보기' : '대상만 보기'}
              </button>
              {preBillingDueItems.length === 1 && canEditUnit(preBillingDueItems[0]) && (
                <button
                  type="button"
                  onClick={() => openTaxModal(preBillingDueItems[0])}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer"
                >
                  선청구 발행 준비
                </button>
              )}
            </div>
          </div>
        )}

        <BuildingToolbar
          buildings={buildings}
          unitsData={unitsData}
          activeBuilding={activeBuilding}
          ownedBuildings={ownedBuildings}
          currentUserId={currentUserId}
          selectedBuildingId={selectedBuildingId}
          setSelectedBuildingId={setSelectedBuildingId}
          isBuildingMenuOpen={isBuildingMenuOpen}
          setIsBuildingMenuOpen={setIsBuildingMenuOpen}
          onCloseMonthPicker={() => setIsMonthPickerOpen(false)}
          canEditData={canEditData}
          onOpenBuildingModal={() => setShowBuildingModal(true)}
          onOpenAddUnitModal={openAddUnitModal}
        />

        {/* 다시 불러오는 동안에도 떼지 않음: 떼면 펼쳐 둔 [더 보기]가 접힘 */}
        <BuildingOverview
          isDataReady={isDataReady}
          buildings={buildings}
          unitsData={unitsData}
          selectedBuildingId={selectedBuildingId}
          setSelectedBuildingId={setSelectedBuildingId}
          currentYearMonth={currentYearMonth}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          todayStr={todayStr}
          shortMonthLabel={shortMonthLabel}
        />

        {!isDataReady ? (
          <LoadingDashboardSkeleton currentMonthLabel={currentMonthLabel} />
        ) : showNoBuildingState ? (
          <EmptyDashboardState
            mode="no_building"
            activeBuilding={activeBuilding}
            canEditData={canEditData}
            onOpenBuildingModal={() => setShowBuildingModal(true)}
            onOpenAddUnitModal={openAddUnitModal}
          />
        ) : showNoUnitInBuildingState ? (
          <EmptyDashboardState
            mode="no_unit"
            activeBuilding={activeBuilding}
            canEditData={canEditData}
            onOpenBuildingModal={() => setShowBuildingModal(true)}
            onOpenAddUnitModal={openAddUnitModal}
          />
        ) : (
          <>
            <SummarySection
              summary={summary}
              todaySummary={todaySummary}
              currentMonthLabel={currentMonthLabel}
              shortMonthLabel={shortMonthLabel}
              onOpenTodayTask={setTodayTaskModal}
              onSelectedUnitChange={setSelectedRowId}
              units={buildingScopedUnits}
              currentYearMonth={currentYearMonth}
              selectedYear={selectedYear}
              selectedMonth={selectedMonth}
              todayStr={todayStr}
              showBuildingGroups={selectedBuildingId === 'all' && buildings.length > 1}
              renderUnitPreview={(item) => (
                <UnitCard
                  isPreview
                  item={item}
                  currentUserId={currentUserId}
                  selectedBuildingId={selectedBuildingId}
                  buildingsCount={buildings.length}
                  currentYearMonth={currentYearMonth}
                  selectedYear={selectedYear}
                  selectedMonth={selectedMonth}
                  todayStr={todayStr}
                  shortMonthLabel={shortMonthLabel}
                  canEditData={canEditUnit(item)}
                  onOpenDetailModal={openDetailModal}
                  onOpenSmsModal={openSmsModal}
                  onOpenPaymentModal={guardedOpenPaymentModal}
                  onOpenTaxModal={openTaxModal}
                  onSyncScheduledRent={guardedSyncScheduledRent}
                  onRegisterLease={openRegisterLeaseModal}
                />
              )}
            />

            <FilterBar
              buildingScopedUnits={buildingScopedUnits}
              summary={summary}
              canEditData={canEditData}
              currentMonthLabel={currentMonthLabel}
              shortMonthLabel={shortMonthLabel}
              bulkProcessing={bulkProcessing}
              copiedBroadcast={copiedBroadcast}
              filter={filter}
              setFilter={setFilter}
              sortBy={sortBy}
              setSortBy={setSortBy}
              onCopyAllNoticeList={handleCopyAllNoticeList}
              onBulkGenerateSchedule={guardedBulkGenerateSchedule}
              onBulkMarkPaid={guardedBulkMarkPaid}
              isFutureMonth={isFutureYearMonth(currentYearMonth, todayStr)}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              expiryLeadDays={userSettings.expiryLeadDays}
              viewToggle={
              <div
                role="group"
                aria-label="호실 목록 보기 방식"
                className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-xl"
              >
                {[
                  { value: 'list', label: '리스트', Icon: List },
                  { value: 'card', label: '카드', Icon: LayoutGrid },
                ].map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => changeUnitViewMode(value)}
                    aria-pressed={unitViewMode === value}
                    className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-1 rounded-lg text-sm font-bold transition cursor-pointer ${
                      unitViewMode === value
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {/* 좁은 화면: 아이콘만 보이고 이름은 화면 읽기 프로그램용으로 유지 */}
                    <span className="sr-only sm:not-sr-only">{label}</span>
                  </button>
                ))}
              </div>
              }
            />

            {filteredAndSortedUnits.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                <div className="text-[15px] font-semibold text-slate-700">
                  선택한 조건에 맞는 호실이 없습니다
                </div>
                <p className="text-sm text-slate-500">
                  다른 필터를 선택하거나 전체 보기로 전환해 보세요.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="min-h-[44px] inline-flex items-center gap-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl transition cursor-pointer"
                >
                  <span>전체 호실 보기</span>
                </button>
              </div>
            ) : unitViewMode === 'list' ? (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
                <UnitListHeader shortMonthLabel={shortMonthLabel} />
                <div className="divide-y divide-slate-100">
                  {filteredAndSortedUnits.map((item) => (
                    <UnitListRow
                      key={item.id}
                      item={item}
                      selectedBuildingId={selectedBuildingId}
                      buildingsCount={buildings.length}
                      currentYearMonth={currentYearMonth}
                      selectedYear={selectedYear}
                      selectedMonth={selectedMonth}
                      todayStr={todayStr}
                      canEditData={canEditUnit(item)}
                      onOpenDetailModal={openDetailFromList}
                      onOpenPaymentModal={guardedOpenPaymentModal}
                      onOpenSmsModal={openSmsModal}
                      onOpenTaxModal={openTaxModal}
                      highlighted={highlightUnitId === item.id}
                      selected={selectedRowId === item.id}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
                {filteredAndSortedUnits.map((item) => (
                  <UnitCard
                    key={item.id}
                    item={item}
                    currentUserId={currentUserId}
                    selectedBuildingId={selectedBuildingId}
                    buildingsCount={buildings.length}
                    currentYearMonth={currentYearMonth}
                    selectedYear={selectedYear}
                    selectedMonth={selectedMonth}
                    todayStr={todayStr}
                    shortMonthLabel={shortMonthLabel}
                    canEditData={canEditUnit(item)}
                    onOpenDetailModal={openDetailFromList}
                    onOpenSmsModal={openSmsModal}
                    onOpenPaymentModal={guardedOpenPaymentModal}
                    onOpenTaxModal={openTaxModal}
                    onSyncScheduledRent={guardedSyncScheduledRent}
                    onRegisterLease={openRegisterLeaseModal}
                    highlighted={highlightUnitId === item.id}
                    selected={selectedRowId === item.id}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {isRecoveryModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCompletePasswordRecovery}
            className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">새 비밀번호 설정</h2>
              <button
                type="button"
                onClick={() => setIsRecoveryModalOpen(false)}
                aria-label="닫기"
                className="p-1.5 text-slate-500 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {recoveryMessage.text && (
              <div
                className={`break-keep text-xs p-2.5 rounded-xl border ${
                  recoveryMessage.type === 'success'
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                    : 'text-red-600 bg-red-50 border-red-100'
                }`}
              >
                {recoveryMessage.text}
              </div>
            )}
            <PasswordInput
              autoComplete="new-password"
              placeholder="새 비밀번호"
              aria-describedby="recovery-password-rule"
              value={recoveryPassword}
              onChange={(e) => setRecoveryPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p id="recovery-password-rule" className="text-[13px] text-slate-500 leading-snug break-keep">{PASSWORD_RULE_TEXT}</p>
            <PasswordInput
              autoComplete="new-password"
              placeholder="새 비밀번호 확인"
              value={recoveryPasswordConfirm}
              onChange={(e) => setRecoveryPasswordConfirm(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={savingRecoveryPassword}
              className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
            >
              {savingRecoveryPassword ? '저장 중...' : '새 비밀번호 저장'}
            </button>
          </form>
        </div>
      )}

      <GuideModal open={showGuideModal} onClose={() => setShowGuideModal(false)} />
      <ChangelogModal open={showChangelogModal} onClose={() => setShowChangelogModal(false)} />

      <NoticePreviewModal
        preview={noticePreview}
        savedTemplate={userSettings.noticeTemplate}
        canEdit={canEditData}
        onSave={handleSaveNoticeTemplate}
        onClose={() => setNoticePreview(null)}
        onCopy={handleCopyNoticePreview}
      />

      <TodayTaskListModal
        task={todayTaskModal}
        items={todayTaskModal ? todaySummary?.items?.[todayTaskModal.key] : []}
        todayStr={todayStr}
        onClose={() => setTodayTaskModal(null)}
        onSelectItem={(row) => {
          // 대상의 청구 월로 이동하고 해당 항목 필터를 건다 (판정·데이터는 바꾸지 않음)
          const [y, m] = row.yearMonth.split('-').map(Number);
          setSelectedYear(y);
          setSelectedMonth(m);
          setPickerYear(y);
          setFilter(TODAY_TASK_FILTER[todayTaskModal?.key] || 'all');
          setTodayTaskModal(null);
          setSelectedRowId(row.unitId);
          // 닫힌 뒤 그 호실로 스크롤 (월이 바뀌면 새 달 데이터를 다 불러온 뒤)
          jumpLoadSeenRef.current = false;
          setJumpTarget({
            unitId: row.unitId,
            yearMonth: row.yearMonth,
            waitLoad: row.yearMonth !== currentYearMonth,
            startedAt: Date.now(),
          });
        }}
      />

      <BulkPaidConfirmModal
        preview={canEditData ? bulkPaidPreview : null}
        processing={bulkProcessing}
        todayStr={todayStr}
        onCancel={handleCancelBulkMarkPaid}
        onConfirm={guardedConfirmBulkMarkPaid}
      />

      {smsModalItem && (
      <SmsModal
        smsModalItem={smsModalItem}
        statusKey={getModalStatusKey(smsModalItem)}
        smsTemplateKey={smsTemplateKey}
        smsBody={smsBody}
        setSmsBody={setSmsBody}
        smsCopied={smsCopied}
        onClose={() => setSmsModalItem(null)}
        onSelectTemplate={handleSelectSmsTemplate}
        bankAccountText={formatBankAccountText(userSettings)}
        onCopyBody={handleCopySmsBody}
      />
      )}

      {showSettingsModal && (
        <SettingsModal
          userSettings={userSettings}
          isDemoMode={isDemoMode}
          onClose={() => setShowSettingsModal(false)}
          onSave={async (next) => {
            const { remoteSaved } = await saveUserSettings(next);
            setShowSettingsModal(false);
            if (remoteSaved === false) {
              // 계정 저장 실패: 이 기기에는 반영됨 (화면 안 안내, 닫을 때까지 유지)
              showNotice(
                '설정을 계정에 저장하지 못해 이 기기에만 적용했습니다. 잠시 후 설정에서 다시 저장해 주세요.',
                { tone: 'warning' }
              );
              return;
            }
            showToast(isDemoMode ? '설정이 이번 체험에만 적용되었습니다.' : '설정이 계정에 저장되었습니다.');
          }}
        />
      )}

      <MyPageModal
        showMyPageModal={showMyPageModal}
        userEmail={session?.user?.email}
        ownedBuildingsCount={ownedBuildings.length}
        delegatedBuildingsCount={delegatedBuildings.length}
        profileForm={profileForm}
        setProfileForm={setProfileForm}
        savingProfile={savingProfile}
        profileMessage={profileMessage}
        newPassword={newPassword}
        setNewPassword={setNewPassword}
        newPasswordConfirm={newPasswordConfirm}
        setNewPasswordConfirm={setNewPasswordConfirm}
        savingPassword={savingPassword}
        passwordMessage={passwordMessage}
        deletingAccount={deletingAccount}
        accountMessage={accountMessage}
        onClose={() => setShowMyPageModal(false)}
        onSaveProfile={handleSaveProfile}
        onChangePassword={handleChangePassword}
        onDeleteAccount={handleDeleteAccount}
      />

      {deleteAccountDialog}

      <MembersModal
        showMembersModal={showMembersModal}
        ownedBuildings={ownedBuildings}
        memberBuildingId={memberBuildingId}
        setMemberBuildingId={setMemberBuildingId}
        memberEmailInput={memberEmailInput}
        setMemberEmailInput={setMemberEmailInput}
        memberRoleInput={memberRoleInput}
        setMemberRoleInput={setMemberRoleInput}
        savingMember={savingMember}
        memberError={memberError}
        currentBuildingMembers={currentBuildingMembers}
        onClose={() => setShowMembersModal(false)}
        onAddMember={handleAddMember}
        onRemoveMember={handleRemoveMember}
      />

      <BuildingModal
        showBuildingModal={showBuildingModal}
        newBuildingName={newBuildingName}
        setNewBuildingName={setNewBuildingName}
        newBuildingAddress={newBuildingAddress}
        setNewBuildingAddress={setNewBuildingAddress}
        savingBuilding={savingBuilding}
        isFirstBuilding={buildings.length === 0}
        onClose={() => setShowBuildingModal(false)}
        onSubmit={handleCreateBuilding}
      />

      <AddUnitModal
        showAddUnitModal={showAddUnitModal}
        buildings={editableBuildings}
        newUnitForm={newUnitForm}
        setNewUnitForm={setNewUnitForm}
        savingNewUnit={savingNewUnit}
        isOnboardingFlow={isOnboardingUnitFlow}
        onClose={() => {
          setShowAddUnitModal(false);
          setIsOnboardingUnitFlow(false);
        }}
        onSubmit={handleCreateUnitAndLease}
      />

      <PropertyManagerModal
        showPropertyManager={showPropertyManager}
        buildings={buildings}
        unitsData={unitsData}
        currentUserId={currentUserId}
        selectedBuildingId={selectedBuildingId}
        memberships={memberships}
        onEditBuilding={openEditBuilding}
        onEditUnit={handleEditUnitFromManager}
        onDeleteBuilding={handleDeleteBuilding}
        onDeleteUnit={handleDeleteUnit}
        onClose={() => setShowPropertyManager(false)}
      />

      {/* 건물 수정: 관리 창 위에 겹쳐 뜨도록 관리 창 뒤에 둠 */}
      {editingBuilding && (
        <BuildingModal
          key={editingBuilding.id}
          showBuildingModal
          isEdit
          newBuildingName={editingBuilding.name}
          setNewBuildingName={setEditBuildingName}
          newBuildingAddress={editingBuilding.address}
          setNewBuildingAddress={setEditBuildingAddress}
          savingBuilding={savingBuilding}
          onClose={() => setEditingBuilding(null)}
          onSubmit={handleUpdateBuilding}
        />
      )}

      {paymentModalItem && (
      <PaymentModal
        paymentModalItem={paymentModalItem}
        statusKey={getModalStatusKey(paymentModalItem)}
        currentMonthLabel={currentMonthLabel}
        paidDateInput={paidDateInput}
        setPaidDateInput={setPaidDateInput}
        paidAmountInput={paidAmountInput}
        setPaidAmountInput={setPaidAmountInput}
        savingPayment={savingPayment}
        onClose={() => setPaymentModalItem(null)}
        onConfirmPayment={handleConfirmPayment}
        onCancelPayment={handleCancelPayment}
      />
      )}


      <TaxInvoiceModal
        todayStr={todayStr}
        selectedInvoiceItem={selectedInvoiceItem}
        statusKey={getModalStatusKey(selectedInvoiceItem)}
        currentMonthLabel={currentMonthLabel}
        editableTaxEmail={editableTaxEmail}
        setEditableTaxEmail={setEditableTaxEmail}
        issuedDateInput={issuedDateInput}
        setIssuedDateInput={setIssuedDateInput}
        copiedField={copiedField}
        canEditData={canEditUnit(selectedInvoiceItem)}
        submitting={submitting}
        onClose={() => setSelectedInvoiceItem(null)}
        onCopyField={copyText}
        onCopyAllPayload={copyAllTaxPayload}
        onConfirmTaxIssued={guardedConfirmTaxIssued}
        onRevertTaxIssued={guardedRevertTaxIssued}
      />

      {detailModal.detailUnit && (
      <UnitDetailModal
        detailUnit={detailModal.detailUnit}
        statusKey={getModalStatusKey(detailModal.detailUnit)}
        currentUserId={currentUserId}
        canEditData={canEditUnit(detailModal.detailUnit)}
        detailTab={detailModal.detailTab}
        setDetailTab={detailModal.setDetailTab}
        detailRenewalInfo={detailRenewalInfo}
        editForm={detailModal.editForm}
        setEditForm={detailModal.setEditForm}
        savingDetail={detailModal.savingDetail}
        isEditFormDirty={detailModal.isEditFormDirty}
        infoEditing={detailModal.infoEditing}
        todayStr={todayStr}
        onStartInfoEdit={() => detailModal.setInfoEditing(true)}
        onCancelInfoEdit={detailModal.cancelInfoEdit}
        endingLease={detailModal.endingLease}
        inspections={detailModal.inspections}
        photoStage={detailModal.photoStage}
        setPhotoStage={detailModal.setPhotoStage}
        photoTitle={detailModal.photoTitle}
        setPhotoTitle={detailModal.setPhotoTitle}
        photoMemo={detailModal.photoMemo}
        setPhotoMemo={detailModal.setPhotoMemo}
        photoFiles={detailModal.photoFiles}
        setPhotoFiles={detailModal.setPhotoFiles}
        uploadingPhoto={detailModal.uploadingPhoto}
        editingInspection={detailModal.editingInspection}
        setEditingInspection={detailModal.setEditingInspection}
        editInspForm={detailModal.editInspForm}
        setEditInspForm={detailModal.setEditInspForm}
        savingInspectionEdit={detailModal.savingInspectionEdit}
        listings={detailModal.listings}
        brokerForm={detailModal.brokerForm}
        setBrokerForm={detailModal.setBrokerForm}
        onClose={() => detailModal.setDetailUnit(null)}
        onSaveDetail={detailModal.handleSaveUnitDetail}
        onEndLeaseToVacant={detailModal.handleEndLeaseToVacant}
        onUploadInspection={detailModal.handleUploadInspection}
        onStartEditInspection={detailModal.startEditInspection}
        onUpdateInspection={detailModal.handleUpdateInspection}
        onDeleteInspection={detailModal.handleDeleteInspection}
        onAddBrokerListing={detailModal.handleAddBrokerListing}
        onUpdateBrokerListing={detailModal.handleUpdateBrokerListing}
        onDeleteBrokerListing={detailModal.handleDeleteBrokerListing}
        onToggleListingStatus={detailModal.handleToggleListingStatus}
      />
      )}

      {toast}
    </div>
  );
}