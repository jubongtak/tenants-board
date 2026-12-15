import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Eye,
  FileClock,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { supabase, APP_NAME, APP_TAGLINE } from './lib/supabase';
import {
  formatYearMonth,
  shiftYearMonth,
  formatDateYmd,
  addYearsToDateStr,
  calcBillingAmounts,
  getUnitBillingSummary,
  compareUnitNo,
  extractPhoneCandidate,
  formatPhoneInput,
  formatBusinessRegNoInput,
  getPaymentScheduleInfo,
  getLeaseRenewalInfo,
  SMS_TEMPLATES,
} from './utils/leaseHelpers';
import LandingAuthView from './components/LandingAuthView';
import HeaderBar from './components/HeaderBar';
import BuildingToolbar from './components/BuildingToolbar';
import SummarySection from './components/SummarySection';
import FilterBar from './components/FilterBar';
import EmptyDashboardState from './components/EmptyDashboardState';
import LoadingDashboardSkeleton from './components/LoadingDashboardSkeleton';
import UnitCard from './components/UnitCard';
import SmsModal from './components/modals/SmsModal';
import MyPageModal from './components/modals/MyPageModal';
import MembersModal from './components/modals/MembersModal';
import BuildingModal from './components/modals/BuildingModal';
import AddUnitModal from './components/modals/AddUnitModal';
import PaymentModal from './components/modals/PaymentModal';
import TaxInvoiceModal from './components/modals/TaxInvoiceModal';
import UnitDetailModal from './components/modals/UnitDetailModal';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30분
const LAST_ACTIVITY_KEY = 'imdaecheck_last_activity_at';
const NOTIFICATION_SETTINGS_KEY = 'imdaecheck_notification_settings_v1';

const DEFAULT_NOTIFICATION_SETTINGS = {
  propertyTax: true,    // 보유세 (재산세 7·9월, 종합부동산세 11·12월)
  filingTax: true,      // 신고·납부 세금 (부가가치세 1·7월, 종합소득세 5월)
  monthlyBilling: true, // 월세 입금·연체·선청구 계산서 발행 알림
  leaseExpiry: true,    // 계약 만기 90일 이내 알림
};

const NOTIFICATION_LABELS = {
  propertyTax: '보유세 알림',
  filingTax: '신고·납부 세금 알림',
  monthlyBilling: '월세·선청구 발행 알림',
  leaseExpiry: '계약 만기 알림',
};

// 매년 돌아오는 주요 세금 시즌 (실제 과세 대상·세법 개정에 따라 지자체/홈택스 안내 확인 필요)
const ANNUAL_TAX_EVENTS = [
  {
    code: 'vat_2',
    category: 'filing', // 'property' | 'filing'
    title: '부가가치세 (제2기 확정)',
    periodLabel: '매년 1월 1일 ~ 1월 25일',
    alertStartMmDd: '01-05',
    dueMmDd: '01-25',
    agency: '국세 · 홈택스',
  },
  {
    code: 'income_tax',
    category: 'filing',
    title: '종합소득세',
    periodLabel: '매년 5월 1일 ~ 5월 31일',
    alertStartMmDd: '05-01',
    dueMmDd: '05-31',
    agency: '국세 · 홈택스',
  },
  {
    code: 'vat_1',
    category: 'filing',
    title: '부가가치세 (제1기 확정)',
    periodLabel: '매년 7월 1일 ~ 7월 25일',
    alertStartMmDd: '07-05',
    dueMmDd: '07-25',
    agency: '국세 · 홈택스',
  },
  {
    code: 'prop_tax_7',
    category: 'property',
    title: '재산세 (건축물·주택 1기)',
    periodLabel: '매년 7월 16일 ~ 7월 31일',
    alertStartMmDd: '07-05',
    dueMmDd: '07-31',
    agency: '지방세 · 위택스',
  },
  {
    code: 'prop_tax_9',
    category: 'property',
    title: '재산세 (토지·주택 2기)',
    periodLabel: '매년 9월 16일 ~ 9월 30일',
    alertStartMmDd: '09-05',
    dueMmDd: '09-30',
    agency: '지방세 · 위택스',
  },
  {
    code: 'comp_real_estate',
    category: 'property',
    title: '종합부동산세',
    periodLabel: '매년 12월 1일 ~ 12월 15일',
    alertStartMmDd: '11-20',
    dueMmDd: '12-15',
    agency: '국세 · 홈택스',
  },
];

const INITIAL_NEW_UNIT_FORM = (todayStr) => ({
  building_id: '',
  unit_no: '',
  unit_status: 'leased',
  unit_memo: '',
  company_name: '',
  tenant_name: '',
  tenant_phone: '',
  business_reg_no: '',
  tax_email: '',
  contact_note: '',
  contract_date: todayStr,
  end_date: addYearsToDateStr(todayStr, 1) || '',
  move_in_date: '',
  payment_day: '',
  deposit: '',
  monthly_rent: '',
  maintenance_fee: '',
  direct_maintenance_fee: false,
  vat_mode: 'separate',
  is_prepaid: false,
  invoice_timing: 'after_payment',
  invoice_issue_day: '10',
});

const INITIAL_BROKER_FORM = {
  listing_type: 'lease',
  broker_name: '',
  broker_contact: '',
  asking_deposit: '',
  asking_rent: '',
  asking_price: '',
  memo: '',
};

function loadNotificationSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_NOTIFICATION_SETTINGS };
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      propertyTax:
        typeof parsed?.propertyTax === 'boolean'
          ? parsed.propertyTax
          : DEFAULT_NOTIFICATION_SETTINGS.propertyTax,
      filingTax:
        typeof parsed?.filingTax === 'boolean'
          ? parsed.filingTax
          : DEFAULT_NOTIFICATION_SETTINGS.filingTax,
      monthlyBilling:
        typeof parsed?.monthlyBilling === 'boolean'
          ? parsed.monthlyBilling
          : DEFAULT_NOTIFICATION_SETTINGS.monthlyBilling,
      leaseExpiry:
        typeof parsed?.leaseExpiry === 'boolean'
          ? parsed.leaseExpiry
          : DEFAULT_NOTIFICATION_SETTINGS.leaseExpiry,
    };
  } catch (_) {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

function getActiveTaxEventsForDate(todayStr) {
  if (!todayStr || todayStr.length < 10) return [];
  const year = Number(todayStr.slice(0, 4));
  const mmDd = todayStr.slice(5, 10);

  return ANNUAL_TAX_EVENTS.filter(
    (ev) => mmDd >= ev.alertStartMmDd && mmDd <= ev.dueMmDd
  ).map((ev) => ({
    ...ev,
    year,
    dueDateStr: `${year}-${ev.dueMmDd}`,
  }));
}

function detectEmailVerifiedFromUrl() {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return (
    searchParams.get('verified') === '1' ||
    hashParams.get('type') === 'signup' ||
    hashParams.get('type') === 'email'
  );
}

function detectPasswordResetFromUrl() {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return searchParams.get('reset') === '1' || hashParams.get('type') === 'recovery';
}

function getFriendlyAuthError(rawMessage = '', mode = 'login') {
  const msg = String(rawMessage || '').toLowerCase();

  if (msg.includes('rate limit')) {
    return '짧은 시간에 요청이 많아 인증 메일 발송이 일시 제한되었습니다. 잠시 후 다시 시도하거나, 이미 가입된 계정이라면 로그인 탭을 이용해 주세요.';
  }
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return '이미 가입된 이메일 계정입니다. 로그인 탭에서 이메일과 비밀번호로 로그인해 주세요.';
  }
  if (msg.includes('email not confirmed')) {
    return '이메일 인증이 아직 완료되지 않았습니다. 받은편지함(또는 스팸함)의 인증 링크를 먼저 눌러 주세요.';
  }
  if (msg.includes('invalid login credentials') || mode === 'login') {
    return '이메일 또는 비밀번호가 일치하지 않습니다. 입력 내용을 다시 확인해 주세요.';
  }
  return '처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

function getPreBillingInfo(lease, payment, year, month, todayStr) {
  if (!lease || lease.invoice_timing !== 'pre_billing') return null;

  const issueDay = Number(lease.invoice_issue_day || 10);
  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const clampedDay = Math.min(Math.max(issueDay, 1), lastDayOfMonth);
  const scheduledIssueDate = formatDateYmd(new Date(year, month - 1, clampedDay));

  const isBilled = payment?.tax_invoice_status === 'issued';
  const billedDate = payment?.tax_invoice_billed_date || payment?.tax_invoice_issued_date || null;
  const isPaid = Boolean(payment?.is_paid);

  const isDueOrToday = !isBilled && todayStr >= scheduledIssueDate;
  const isOverdueIssue = !isBilled && todayStr > scheduledIssueDate;

  let overdueIssueDays = 0;
  if (isOverdueIssue) {
    const msPerDay = 1000 * 60 * 60 * 24;
    const dueMs = new Date(`${scheduledIssueDate}T00:00:00`).getTime();
    const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
    overdueIssueDays = Math.max(1, Math.floor((todayMs - dueMs) / msPerDay));
  }

  return {
    issueDay: clampedDay,
    scheduledIssueDate,
    isBilled,
    billedDate,
    isPaid,
    isDueOrToday,
    isOverdueIssue,
    overdueIssueDays,
    awaitingMonthEndPayment: isBilled && !isPaid,
  };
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
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryPasswordConfirm, setRecoveryPasswordConfirm] = useState('');
  const [savingRecoveryPassword, setSavingRecoveryPassword] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState({ type: '', text: '' });

  const [session, setSession] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [authError, setAuthError] = useState('');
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
  const [accountMessage, setAccountMessage] = useState({ type: '', text: '' });

  // 알림 설정(개별 ON/OFF)
  const [notificationSettings, setNotificationSettings] = useState(() => loadNotificationSettings());

  const [selectedYear, setSelectedYear] = useState(todayYear);
  const [selectedMonth, setSelectedMonth] = useState(todayMonth);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(todayYear);
  const [isBuildingMenuOpen, setIsBuildingMenuOpen] = useState(false);

  const [buildings, setBuildings] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState('all');
  const [unitsData, setUnitsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('unit_no');
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [copiedBroadcast, setCopiedBroadcast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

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

  const [smsModalItem, setSmsModalItem] = useState(null);
  const [smsTemplateKey, setSmsTemplateKey] = useState('overdue');
  const [smsBody, setSmsBody] = useState('');
  const [smsCopied, setSmsCopied] = useState(false);

  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [isOnboardingUnitFlow, setIsOnboardingUnitFlow] = useState(false);
  const [savingNewUnit, setSavingNewUnit] = useState(false);
  const [newUnitForm, setNewUnitForm] = useState(() => INITIAL_NEW_UNIT_FORM(todayStr));

  const [paymentModalItem, setPaymentModalItem] = useState(null);
  const [paidDateInput, setPaidDateInput] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const [selectedInvoiceItem, setSelectedInvoiceItem] = useState(null);
  const [editableTaxEmail, setEditableTaxEmail] = useState('');
  const [issuedDateInput, setIssuedDateInput] = useState(todayStr);
  const [copiedField, setCopiedField] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [detailUnit, setDetailUnit] = useState(null);
  const [detailTab, setDetailTab] = useState('info');
  const [savingDetail, setSavingDetail] = useState(false);
  const [endingLease, setEndingLease] = useState(false);
  const [editForm, setEditForm] = useState({
    company_name: '',
    tenant_name: '',
    tenant_phone: '',
    business_reg_no: '',
    tax_email: '',
    contact_note: '',
    payment_day: '',
    deposit: 0,
    monthly_rent: 0,
    maintenance_fee: 0,
    direct_maintenance_fee: false,
    vat_mode: 'separate',
    invoice_timing: 'after_payment',
    invoice_issue_day: '10',
    contract_date: '',
    end_date: '',
    special_terms: '',
    unit_memo: '',
  });

  const [inspections, setInspections] = useState([]);
  const [photoStage, setPhotoStage] = useState('move_in');
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoMemo, setPhotoMemo] = useState('');
  const [photoFiles, setPhotoFiles] = useState([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editingInspection, setEditingInspection] = useState(null);
  const [editInspForm, setEditInspForm] = useState({
    stage: 'move_in',
    title: '',
    memo: '',
    newFile: null,
  });
  const [savingInspectionEdit, setSavingInspectionEdit] = useState(false);
  const [listings, setListings] = useState([]);
  const [brokerForm, setBrokerForm] = useState(INITIAL_BROKER_FORM);

  const fetchSeqRef = useRef(0);
  const prevUserIdRef = useRef(null);
  const toastTimerRef = useRef(null);
  const isLoggingOutIdleRef = useRef(false);

  const currentYearMonth = formatYearMonth(selectedYear, selectedMonth);
  const currentMonthLabel = `${selectedYear}년 ${selectedMonth}월`;
  const shortMonthLabel = `${selectedMonth}월분`;
  const currentUserId = session?.user?.id || null;

  const showToast = useCallback((message) => {
    if (!message) return;
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(NOTIFICATION_SETTINGS_KEY, JSON.stringify(notificationSettings));
    } catch (_) {
      // 스토리지 오류 무시
    }
  }, [notificationSettings]);

  const handleToggleNotificationSetting = useCallback(
    (key) => {
      setNotificationSettings((prev) => {
        const nextVal = !prev[key];
        const label = NOTIFICATION_LABELS[key];
        if (label) {
          showToast(`${label} ${nextVal ? '켜짐' : '꺼짐'}`);
        }
        return {
          ...prev,
          [key]: nextVal,
        };
      });
    },
    [showToast]
  );

  const resetAccountScopedState = useCallback(() => {
    setBuildings([]);
    setMemberships([]);
    setUnitsData([]);
    setSelectedBuildingId('all');
    setFilter('all');
    setDetailUnit(null);
    setPaymentModalItem(null);
    setSelectedInvoiceItem(null);
    setSmsModalItem(null);
    setShowAddUnitModal(false);
    setIsOnboardingUnitFlow(false);
    setHasLoadedOnce(false);
  }, []);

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

  const activeBuilding = useMemo(() => {
    if (buildings.length === 0) return null;
    if (selectedBuildingId === 'all') {
      return buildings.length === 1 ? buildings[0] : null;
    }
    return buildings.find((b) => b.id === selectedBuildingId) || buildings[0];
  }, [buildings, selectedBuildingId]);

  const ownedBuildings = useMemo(() => {
    if (!currentUserId) return [];
    return buildings.filter((b) => b.user_id === currentUserId);
  }, [buildings, currentUserId]);

  const delegatedBuildings = useMemo(() => {
    if (!currentUserId) return [];
    return buildings.filter((b) => b.user_id !== currentUserId);
  }, [buildings, currentUserId]);

  const isDelegatedActiveBuilding = useMemo(() => {
    if (!currentUserId || buildings.length === 0) return false;
    if (activeBuilding) return activeBuilding.user_id !== currentUserId;
    return buildings.some((b) => b.user_id !== currentUserId);
  }, [activeBuilding, buildings, currentUserId]);

  const currentRole = useMemo(() => {
    if (!currentUserId) return 'viewer';
    if (activeBuilding) {
      if (activeBuilding.user_id === currentUserId) return 'owner';
      const found = memberships.find(
        (m) => m.building_id === activeBuilding.id && m.member_user_id === currentUserId
      );
      return found?.role || 'viewer';
    }
    if (ownedBuildings.length > 0) return 'owner';
    const anyStaff = memberships.some(
      (m) => m.member_user_id === currentUserId && m.role === 'staff'
    );
    return anyStaff ? 'staff' : 'viewer';
  }, [activeBuilding, currentUserId, memberships, ownedBuildings.length]);

  const canEditData = currentRole === 'owner' || currentRole === 'staff';
  const isViewerOnly =
    currentRole === 'viewer' &&
    buildings.length > 0 &&
    ownedBuildings.length === 0 &&
    memberships.some((m) => m.member_user_id === currentUserId && m.role === 'viewer');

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
      if (isPasswordResetLanding && initialSession) {
        setLoading(false);
      }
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
  }, [isEmailVerifiedLanding, isPasswordResetLanding, resetAccountScopedState]);

  // 30분 유휴 시간(Idle Timeout) 자동 로그아웃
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
      window.alert('30분 동안 활동이 없어 보안을 위해 자동 로그아웃되었습니다.');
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
    events.forEach((eventName) => {
      window.addEventListener(eventName, recordActivity, { passive: true });
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkIdleTimeout();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    const handleStorageSync = (e) => {
      if (e.key === LAST_ACTIVITY_KEY && !e.newValue) {
        checkIdleTimeout();
      }
    };
    window.addEventListener('storage', handleStorageSync);

    const intervalId = window.setInterval(checkIdleTimeout, 30 * 1000);

    return () => {
      events.forEach((eventName) => {
        window.removeEventListener(eventName, recordActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorageSync);
      window.clearInterval(intervalId);
    };
  }, [session?.user?.id]);

  const fetchProfile = useCallback(async (userId) => {
    if (!userId) return;
    const { data } = await supabase
      .from('profiles')
      .select('display_name, phone')
      .eq('id', userId)
      .maybeSingle();

    setProfileForm({
      display_name: data?.display_name || '',
      phone: data?.phone || '',
    });
  }, []);

  const fetchDashboardData = useCallback(async () => {
    if (!session?.user?.id) return [];
    const reqId = ++fetchSeqRef.current;
    setLoading(true);
    const targetYm = formatYearMonth(selectedYear, selectedMonth);

    const [buildingsRes, membersRes, unitsRes] = await Promise.all([
      supabase
        .from('buildings')
        .select('id, user_id, name, address')
        .order('created_at', { ascending: true }),
      supabase
        .from('building_members')
        .select('id, building_id, owner_user_id, member_user_id, member_email, role, created_at')
        .order('created_at', { ascending: true }),
      supabase
        .from('units')
        .select(`
          id,
          user_id,
          building_id,
          unit_no,
          status,
          memo,
          buildings ( id, user_id, name, address ),
          leases (
            id,
            status,
            contract_date,
            end_date,
            move_in_date,
            payment_day,
            deposit,
            tenant_phone,
            monthly_rent,
            maintenance_fee,
            vat_mode,
            is_prepaid,
            invoice_timing,
            invoice_issue_day,
            next_rent_amount,
            next_rent_effective_date,
            next_rent_agreed,
            special_terms,
            tenants (
              id,
              tenant_name,
              contact_note,
              company_name,
              business_reg_no,
              ceo_name,
              tax_email,
              business_type,
              business_item
            ),
            rent_invoices_payments (
              id,
              year_month,
              is_paid,
              paid_date,
              paid_amount,
              supply_amount,
              vat_amount,
              maintenance_fee,
              total_amount,
              tax_invoice_status,
              tax_invoice_issued_date,
              tax_invoice_billed_date
            )
          )
        `),
    ]);

    if (reqId !== fetchSeqRef.current) return [];

    let formatted = [];
    if (!buildingsRes.error && buildingsRes.data) {
      const nextBuildings = buildingsRes.data;
      setBuildings(nextBuildings);
      setSelectedBuildingId((prev) => {
        if (nextBuildings.length === 0) return 'all';
        if (prev !== 'all' && nextBuildings.some((b) => b.id === prev)) return prev;
        return nextBuildings.length === 1 ? nextBuildings[0].id : 'all';
      });
    }

    if (!membersRes.error && membersRes.data) {
      setMemberships(membersRes.data);
    }

    if (!unitsRes.error && unitsRes.data) {
      formatted = [...unitsRes.data]
        .sort((a, b) => compareUnitNo(a.unit_no, b.unit_no))
        .map((unit) => {
          const activeLease = unit.leases?.find((l) => l.status === 'active') || null;
          const currentPayment =
            activeLease?.rent_invoices_payments?.find((p) => p.year_month === targetYm) || null;
          const resolvedPhone = extractPhoneCandidate(
            activeLease?.tenant_phone,
            activeLease?.tenants?.contact_note
          );
          const preBillingInfo = getPreBillingInfo(
            activeLease,
            currentPayment,
            selectedYear,
            selectedMonth,
            todayStr
          );
          return {
            ...unit,
            activeLease,
            tenant: activeLease?.tenants || null,
            currentPayment,
            resolvedPhone,
            preBillingInfo,
          };
        });
      setUnitsData(formatted);
    }

    setHasLoadedOnce(true);
    setLoading(false);
    return formatted;
  }, [session?.user?.id, selectedYear, selectedMonth, todayStr]);

  useEffect(() => {
    if (isPasswordResetLanding) {
      setLoading(false);
      return;
    }
    if (session?.user?.id) {
      fetchProfile(session.user.id);
      fetchDashboardData();
    } else {
      resetAccountScopedState();
      setLoading(false);
    }
  }, [
    isPasswordResetLanding,
    session?.user?.id,
    fetchProfile,
    fetchDashboardData,
    resetAccountScopedState,
  ]);

  async function handleCompletePasswordRecovery(e) {
    e.preventDefault();
    setRecoveryMessage({ type: '', text: '' });

    if (recoveryPassword.length < 6) {
      setRecoveryMessage({ type: 'error', text: '새 비밀번호는 6자 이상으로 입력해 주세요.' });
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
        text: '비밀번호를 변경하지 못했습니다. 재설정 링크를 다시 요청해 주세요.',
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
    } catch (_) {
      // 브라우저 보안 정책으로 닫히지 않는 경우 안내 화면을 유지합니다.
    }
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

    const { error } = await supabase.from('profiles').upsert({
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

    if (newPassword.length < 6) {
      setPasswordMessage({ type: 'error', text: '새 비밀번호는 6자 이상으로 입력해 주세요.' });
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
        text: '비밀번호를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      });
      return;
    }
    setNewPassword('');
    setNewPasswordConfirm('');
    setPasswordMessage({ type: 'success', text: '비밀번호가 성공적으로 변경되었습니다.' });
  }

  async function handleDeleteAccount() {
    if (!session?.user?.id) return;
    setAccountMessage({ type: '', text: '' });

    const roleSummary =
      ownedBuildings.length > 0
        ? `현재 보유 중인 건물(${ownedBuildings.length}개)과 연결된 호실·계약·수납·사진·중개 기록이 함께 삭제되며 복구할 수 없습니다.`
        : '연결된 업무 대행 권한이 해제되며, 임대인의 건물·호실·수납 데이터는 그대로 유지됩니다.';

    if (!window.confirm(`정말 회원탈퇴를 진행하시겠습니까?\n\n${roleSummary}`)) return;

    const typed = window.prompt('탈퇴를 확정하려면 아래에 "회원탈퇴"를 정확히 입력해 주세요.');
    if (typed !== '회원탈퇴') {
      if (typed !== null) {
        setAccountMessage({
          type: 'error',
          text: '"회원탈퇴" 문구가 일치하지 않아 탈퇴가 취소되었습니다.',
        });
      }
      return;
    }

    setDeletingAccount(true);
    const { error } = await supabase.rpc('delete_my_account');
    if (error) {
      setDeletingAccount(false);
      setAccountMessage({
        type: 'error',
        text: '회원탈퇴 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      });
      return;
    }

    await supabase.auth.signOut();
    setDeletingAccount(false);
    setShowMyPageModal(false);
    window.alert('회원탈퇴가 완료되었습니다.');
    setSession(null);
  }

  function handleShiftMonth(delta) {
    const next = shiftYearMonth(selectedYear, selectedMonth, delta);
    setSelectedYear(next.year);
    setSelectedMonth(next.month);
    setPickerYear(next.year);
  }

  function handleSelectPickerMonth(monthNum) {
    setSelectedYear(pickerYear);
    setSelectedMonth(monthNum);
    setIsMonthPickerOpen(false);
  }

  function handleJumpToTodayMonth() {
    setSelectedYear(todayYear);
    setSelectedMonth(todayMonth);
    setPickerYear(todayYear);
    setIsMonthPickerOpen(false);
  }

  function handleGoHome() {
    setFilter('all');
    if (buildings.length > 1) setSelectedBuildingId('all');
    setIsMonthPickerOpen(false);
    setIsBuildingMenuOpen(false);
    setDetailUnit(null);
    setEditingInspection(null);
    setSelectedInvoiceItem(null);
    setPaymentModalItem(null);
    setSmsModalItem(null);
    setShowBuildingModal(false);
    setShowAddUnitModal(false);
    setIsOnboardingUnitFlow(false);
    setShowMembersModal(false);
    setShowMyPageModal(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');

    if (authMode === 'signup') {
      if (password.length < 6) {
        setAuthError('비밀번호는 최소 6자 이상으로 입력해 주세요.');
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
        options: { emailRedirectTo },
      });
      setAuthSubmitting(false);

      if (error) {
        setAuthError(getFriendlyAuthError(error.message, 'signup'));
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
      setAuthError(getFriendlyAuthError(error.message, 'login'));
      return;
    }

    resetAccountScopedState();
    setLoading(true);
    if (data?.session) {
      setSession(data.session);
    }
  }

  async function handleCreateBuilding(e) {
    e.preventDefault();
    if (!newBuildingName.trim() || !session?.user?.id) return;

    const wasFirstBuilding = buildings.length === 0;
    setSavingBuilding(true);

    const { data, error } = await supabase
      .from('buildings')
      .insert({
        user_id: session.user.id,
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
        setNewUnitForm({
          ...INITIAL_NEW_UNIT_FORM(todayStr),
          building_id: data.id,
        });
        setIsOnboardingUnitFlow(true);
        setShowAddUnitModal(true);
      }
    } else if (error) {
      alert('건물을 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  }

  async function handleDeleteBuilding(building) {
    if (!building || building.user_id !== currentUserId) return;
    const unitCount = unitsData.filter((u) => u.building_id === building.id).length;
    const confirmed = window.confirm(
      `"${building.name}" 건물을 삭제하시겠습니까?\n\n등록된 호실 ${unitCount}개 및 계약·수납·사진·중개 기록이 모두 함께 삭제되며 되돌릴 수 없습니다.`
    );
    if (!confirmed) return;

    const { error } = await supabase
      .from('buildings')
      .delete()
      .eq('id', building.id)
      .eq('user_id', currentUserId);

    if (error) {
      alert('건물을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    if (selectedBuildingId === building.id) setSelectedBuildingId('all');
    setIsBuildingMenuOpen(false);
    await fetchDashboardData();
    showToast(`"${building.name}" 건물이 삭제되었습니다.`);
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

    const { error } = await supabase.rpc('add_building_member_by_email', {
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

  async function handleRemoveMember(memberId) {
    await supabase.from('building_members').delete().eq('id', memberId);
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
    const initialKey = item.currentPayment?.is_paid
      ? 'paid_tax'
      : isPreBilling && hasPreBillingTemplate
      ? 'pre_billing'
      : schedule?.isOverdue
      ? 'overdue'
      : 'upcoming';

    const tmpl = SMS_TEMPLATES.find((t) => t.key === initialKey) || SMS_TEMPLATES[0];
    setSmsModalItem({
      ...item,
      computedTotalAmount: totalAmount,
      computedMaintenanceFee: displayedMaint,
      scheduleInfo: schedule,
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
      })
    );
    setSmsCopied(false);
  }

  function handleSelectSmsTemplate(nextKey) {
    if (!smsModalItem) return;
    const tmpl = SMS_TEMPLATES.find((t) => t.key === nextKey);
    if (!tmpl) return;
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
      })
    );
    setSmsCopied(false);
  }

  function handleCopySmsBody() {
    if (!smsBody) return;
    navigator.clipboard.writeText(smsBody);
    setSmsCopied(true);
    showToast(`${smsModalItem?.unit_no || ''} 안내 문구가 복사되었습니다.`);
    setTimeout(() => setSmsCopied(false), 1600);
  }

  function openAddUnitModal() {
    if (buildings.length === 0) {
      setShowBuildingModal(true);
      return;
    }
    const editableBuildings = buildings.filter(
      (b) =>
        b.user_id === currentUserId ||
        memberships.some(
          (m) => m.building_id === b.id && m.member_user_id === currentUserId && m.role === 'staff'
        )
    );
    const defaultBuildingId =
      selectedBuildingId !== 'all' && editableBuildings.some((b) => b.id === selectedBuildingId)
        ? selectedBuildingId
        : editableBuildings[0]?.id || buildings[0].id;

    setNewUnitForm({ ...INITIAL_NEW_UNIT_FORM(todayStr), building_id: defaultBuildingId });
    setIsOnboardingUnitFlow(false);
    setShowAddUnitModal(true);
  }

  async function handleCreateUnitAndLease(e) {
    e.preventDefault();
    if (!session?.user?.id || !newUnitForm.building_id || !newUnitForm.unit_no.trim()) return;
    setSavingNewUnit(true);

    const targetBuilding = buildings.find((b) => b.id === newUnitForm.building_id);
    const ownerUserId = targetBuilding?.user_id || session.user.id;
    const isLeased = newUnitForm.unit_status === 'leased';
    const cleanUnitNo = newUnitForm.unit_no.trim();

    const { data: unitRow, error: unitErr } = await supabase
      .from('units')
      .insert({
        user_id: ownerUserId,
        building_id: newUnitForm.building_id,
        unit_no: cleanUnitNo,
        status: isLeased ? 'leased' : 'vacant',
        memo: newUnitForm.unit_memo.trim() || null,
      })
      .select()
      .single();

    if (unitErr || !unitRow) {
      setSavingNewUnit(false);
      alert('호실을 등록하지 못했습니다. 중복된 호실 번호인지 확인해 주세요.');
      return;
    }

    if (isLeased) {
      const { data: tenantRow, error: tenantErr } = await supabase
        .from('tenants')
        .insert({
          user_id: ownerUserId,
          company_name: newUnitForm.company_name.trim() || '상호 미입력',
          tenant_name: newUnitForm.tenant_name.trim() || '담당자 미입력',
          business_reg_no: newUnitForm.business_reg_no.trim() || null,
          tax_email: newUnitForm.tax_email.trim() || null,
          contact_note: newUnitForm.contact_note.trim() || null,
        })
        .select()
        .single();

      if (tenantErr || !tenantRow) {
        setSavingNewUnit(false);
        alert('임차인 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }

      const rentAmount = Number(newUnitForm.monthly_rent || 0);
      const maintFee = newUnitForm.direct_maintenance_fee
        ? 0
        : Number(newUnitForm.maintenance_fee || 0);
      const vatMode = newUnitForm.vat_mode || 'separate';
      const contractStart = newUnitForm.contract_date || todayStr;
      const computedEndDate =
        newUnitForm.end_date || addYearsToDateStr(contractStart, 1) || null;
      const invoiceTiming =
        newUnitForm.invoice_timing === 'pre_billing' ? 'pre_billing' : 'after_payment';
      const invoiceIssueDay =
        invoiceTiming === 'pre_billing' && newUnitForm.invoice_issue_day
          ? Math.min(Math.max(Number(newUnitForm.invoice_issue_day), 1), 31)
          : null;

      const { data: leaseRow, error: leaseErr } = await supabase
        .from('leases')
        .insert({
          user_id: ownerUserId,
          unit_id: unitRow.id,
          tenant_id: tenantRow.id,
          status: 'active',
          contract_date: contractStart,
          end_date: computedEndDate,
          move_in_date: newUnitForm.move_in_date || null,
          payment_day: newUnitForm.payment_day ? Number(newUnitForm.payment_day) : null,
          deposit: Number(newUnitForm.deposit || 0),
          tenant_phone: newUnitForm.tenant_phone.trim() || null,
          monthly_rent: rentAmount,
          maintenance_fee: maintFee,
          vat_mode: vatMode,
          is_prepaid: newUnitForm.is_prepaid,
          invoice_timing: invoiceTiming,
          invoice_issue_day: invoiceIssueDay,
          next_rent_agreed: false,
        })
        .select()
        .single();

      if (leaseErr || !leaseRow) {
        setSavingNewUnit(false);
        alert('계약 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }

      const billed = calcBillingAmounts({ rent: rentAmount, maintenanceFee: maintFee, vatMode });
      await supabase.from('rent_invoices_payments').insert({
        user_id: ownerUserId,
        lease_id: leaseRow.id,
        year_month: currentYearMonth,
        is_paid: newUnitForm.is_prepaid,
        paid_date: newUnitForm.is_prepaid ? newUnitForm.move_in_date || todayStr : null,
        paid_amount: newUnitForm.is_prepaid ? billed.totalAmount : null,
        supply_amount: billed.supplyAmount,
        vat_amount: billed.vatAmount,
        maintenance_fee: maintFee,
        total_amount: billed.totalAmount,
        tax_invoice_status: newUnitForm.is_prepaid ? 'prepaid_skip' : 'unissued',
      });
    }

    setSavingNewUnit(false);
    setShowAddUnitModal(false);
    setIsOnboardingUnitFlow(false);
    await fetchDashboardData();
    showToast(
      isLeased
        ? `${cleanUnitNo} 호실과 임대 계약이 등록되었습니다.`
        : `${cleanUnitNo} 공실이 등록되었습니다.`
    );
  }

  const buildingScopedUnits = useMemo(() => {
    if (selectedBuildingId === 'all') return unitsData;
    return unitsData.filter((u) => u.building_id === selectedBuildingId);
  }, [unitsData, selectedBuildingId]);

  const summary = useMemo(() => {
    let leasedCount = 0;
    let vacantCount = 0;
    let totalDeposit = 0;
    let currentTotalRent = 0;
    let currentTotalMaint = 0;
    let paidAmountSum = 0;
    let overdueAmountSum = 0;
    let scheduledAmountSum = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let overdueCount = 0;
    let unissuedTaxCount = 0;
    let preBillingDueCount = 0;
    let expiring90Count = 0;
    let autoRenewedCount = 0;
    let missingScheduleCount = 0;

    buildingScopedUnits.forEach((item) => {
      if (item.status === 'leased' && item.activeLease) {
        leasedCount += 1;
        const lease = item.activeLease;
        const { displayedRent, displayedMaint, totalAmount: totalBilled } = getUnitBillingSummary(
          lease,
          item.currentPayment,
          currentYearMonth
        );

        totalDeposit += Number(lease.deposit || 0);
        currentTotalRent += displayedRent;
        currentTotalMaint += displayedMaint;

        const scheduleInfo = getPaymentScheduleInfo(
          lease,
          item.currentPayment,
          selectedYear,
          selectedMonth,
          todayStr
        );
        const preBilling =
          item.preBillingInfo ||
          getPreBillingInfo(lease, item.currentPayment, selectedYear, selectedMonth, todayStr);

        if (preBilling?.isDueOrToday) {
          preBillingDueCount += 1;
        }

        const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
        if (renewalInfo?.isAutoRenewed) autoRenewedCount += 1;
        if (renewalInfo && renewalInfo.diffDays <= 90) expiring90Count += 1;

        const isPaid = item.currentPayment
          ? Boolean(item.currentPayment.is_paid)
          : Boolean(lease.is_prepaid);
        if (!item.currentPayment) missingScheduleCount += 1;

        if (isPaid) {
          paidCount += 1;
          paidAmountSum +=
            item.currentPayment?.paid_amount != null
              ? Number(item.currentPayment.paid_amount)
              : totalBilled;
        } else {
          unpaidCount += 1;
          if (scheduleInfo?.isOverdue) {
            overdueCount += 1;
            overdueAmountSum += totalBilled;
          } else {
            scheduledAmountSum += totalBilled;
          }
        }

        if (
          item.currentPayment?.is_paid &&
          item.currentPayment?.tax_invoice_status === 'unissued'
        ) {
          unissuedTaxCount += 1;
        }
      } else {
        vacantCount += 1;
      }
    });

    const grandBilled = paidAmountSum + overdueAmountSum + scheduledAmountSum;
    const paidPct = grandBilled > 0 ? Math.round((paidAmountSum / grandBilled) * 100) : 0;
    const overduePct = grandBilled > 0 ? Math.round((overdueAmountSum / grandBilled) * 100) : 0;
    const scheduledPct = Math.max(0, 100 - paidPct - overduePct);

    return {
      leasedCount,
      vacantCount,
      totalDeposit,
      currentTotalRent,
      currentTotalMaint,
      paidAmountSum,
      overdueAmountSum,
      scheduledAmountSum,
      paidPct,
      overduePct,
      scheduledPct,
      paidCount,
      unpaidCount,
      overdueCount,
      unissuedTaxCount,
      preBillingDueCount,
      expiring90Count,
      autoRenewedCount,
      missingScheduleCount,
    };
  }, [buildingScopedUnits, currentYearMonth, selectedYear, selectedMonth, todayStr]);

  // 올해 기준 시즌 세무 알림 (알림 설정 ON/OFF 반영)
  const activeTaxAlerts = useMemo(() => {
    const rawAlerts = getActiveTaxEventsForDate(todayStr);
    return rawAlerts.filter((ev) =>
      ev.category === 'property' ? notificationSettings.propertyTax : notificationSettings.filingTax
    );
  }, [todayStr, notificationSettings.propertyTax, notificationSettings.filingTax]);

  const notificationItems = useMemo(() => {
    const items = [];

    if (notificationSettings.monthlyBilling) {
      items.push(
        {
          key: 'overdue',
          filterKey: 'overdue',
          title: '납부일 경과 (연체 확인)',
          subtitle: '약정 납부일이 지난 미납 호실',
          count: summary.overdueCount,
        },
        {
          key: 'tax_needed',
          filterKey: 'tax_needed',
          title: '세금계산서 발행 필요',
          subtitle: '입금 완료 후 계산서 미발행 건',
          count: summary.unissuedTaxCount,
        },
        {
          key: 'pre_billing_due',
          filterKey: 'pre_billing_due',
          title: '선청구 계산서 발행 도래',
          subtitle: `${currentMonthLabel} 청구 발행일 대상`,
          count: summary.preBillingDueCount,
        }
      );
    }

    if (notificationSettings.leaseExpiry) {
      items.push({
        key: 'expiring_90',
        filterKey: 'expiring_90',
        title: '계약 만기 90일 이내',
        subtitle: '갱신·협의 안내가 필요한 계약',
        count: summary.expiring90Count,
      });
    }

    activeTaxAlerts.forEach((ev) => {
      items.push({
        key: `tax_${ev.code}`,
        actionType: 'tax_settings',
        title: `${ev.title} (${ev.dueDateStr.slice(5)})`,
        subtitle: `${ev.agency} · ${ev.periodLabel}`,
        count: 1,
      });
    });

    return items;
  }, [
    notificationSettings.monthlyBilling,
    notificationSettings.leaseExpiry,
    summary.overdueCount,
    summary.unissuedTaxCount,
    summary.preBillingDueCount,
    summary.expiring90Count,
    currentMonthLabel,
    activeTaxAlerts,
  ]);

  const unreadNotificationCount = useMemo(
    () => notificationItems.reduce((acc, item) => acc + Number(item.count || 0), 0),
    [notificationItems]
  );

  const filteredAndSortedUnits = useMemo(() => {
    const filtered = buildingScopedUnits.filter((item) => {
      if (filter === 'pre_billing_due') {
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
      if (filter === 'unpaid') {
        return item.activeLease && (!item.currentPayment || !item.currentPayment.is_paid);
      }
      if (filter === 'overdue') {
        const sc = getPaymentScheduleInfo(
          item.activeLease,
          item.currentPayment,
          selectedYear,
          selectedMonth,
          todayStr
        );
        return Boolean(item.activeLease && sc?.isOverdue);
      }
      if (filter === 'tax_needed') {
        return (
          item.currentPayment &&
          item.currentPayment.is_paid &&
          item.currentPayment.tax_invoice_status === 'unissued'
        );
      }
      if (filter === 'expiring_90') {
        const renewalInfo = getLeaseRenewalInfo(item.activeLease, todayStr);
        return Boolean(item.activeLease && renewalInfo && renewalInfo.diffDays <= 90);
      }
      if (filter === 'auto_renewed') {
        const renewalInfo = getLeaseRenewalInfo(item.activeLease, todayStr);
        return Boolean(item.activeLease && renewalInfo?.isAutoRenewed);
      }
      if (filter === 'special') {
        return (
          item.activeLease?.is_prepaid ||
          item.activeLease?.next_rent_agreed ||
          item.activeLease?.invoice_timing === 'pre_billing'
        );
      }
      return true;
    });

    if (sortBy === 'payment_day') {
      return [...filtered].sort((a, b) => {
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
        const rankA = !a.activeLease ? 4 : scA?.isOverdue ? 0 : !scA?.isPaid ? 1 : 2;
        const rankB = !b.activeLease ? 4 : scB?.isOverdue ? 0 : !scB?.isPaid ? 1 : 2;
        if (rankA !== rankB) return rankA - rankB;
        if (rankA === 0 && scA && scB) return scB.overdueDays - scA.overdueDays;
        const dayA = scA?.payDay || 99;
        const dayB = scB?.payDay || 99;
        if (dayA !== dayB) return dayA - dayB;
        return compareUnitNo(a.unit_no, b.unit_no);
      });
    }

    return filtered;
  }, [buildingScopedUnits, filter, sortBy, selectedYear, selectedMonth, todayStr]);

  function handleCopyAllNoticeList() {
    const targets = buildingScopedUnits.filter((u) => u.activeLease && u.tenant);
    if (targets.length === 0) {
      alert('공지 문구를 만들 임대 호실이 없습니다.');
      return;
    }
    const bName = activeBuilding?.name ? `[${activeBuilding.name}] ` : '';
    const text = [
      `${bName}${currentMonthLabel} 입주사 안내 공지`,
      `• 일시: `,
      `• 내용: `,
      ``,
      `대상 호실: ${targets.map((u) => `${u.unit_no}(${u.tenant?.company_name || ''})`).join(', ')}`,
    ].join('\n');
    navigator.clipboard.writeText(text);
    setCopiedBroadcast(true);
    showToast(`입주사 ${targets.length}곳 안내 공지 문구가 복사되었습니다.`);
    setTimeout(() => setCopiedBroadcast(false), 1800);
  }

  async function ensurePaymentRecord(item) {
    if (item.currentPayment) return item.currentPayment;
    if (!item.activeLease?.id || !session?.user?.id) return null;

    const ownerUserId = item.user_id || item.buildings?.user_id || session.user.id;
    const lease = item.activeLease;
    const { displayedMaint, supplyAmount, vatAmount, totalAmount } = getUnitBillingSummary(
      lease,
      null,
      currentYearMonth
    );

    const { data, error } = await supabase
      .from('rent_invoices_payments')
      .insert({
        user_id: ownerUserId,
        lease_id: lease.id,
        year_month: currentYearMonth,
        is_paid: Boolean(lease.is_prepaid),
        paid_date: lease.is_prepaid ? lease.move_in_date || todayStr : null,
        paid_amount: lease.is_prepaid ? totalAmount : null,
        supply_amount: supplyAmount,
        vat_amount: vatAmount,
        maintenance_fee: displayedMaint,
        total_amount: totalAmount,
        tax_invoice_status: lease.is_prepaid ? 'prepaid_skip' : 'unissued',
      })
      .select()
      .single();

    if (error || !data) return null;
    return data;
  }

  async function handleBulkGenerateSchedule() {
    if (!canEditData || !session?.user?.id) return;
    const targets = buildingScopedUnits.filter(
      (u) => u.status === 'leased' && u.activeLease && !u.currentPayment
    );
    if (targets.length === 0) {
      alert(`${currentMonthLabel} 청구 스케줄을 새로 만들 임대 호실이 없습니다.`);
      return;
    }
    if (
      !window.confirm(
        `${currentMonthLabel} 기준으로 청구 항목이 없는 ${targets.length}개 임대 호실의 월세·관리비 스케줄을 한 번에 생성할까요?`
      )
    ) {
      return;
    }

    setBulkProcessing(true);
    const rows = targets.map((item) => {
      const lease = item.activeLease;
      const ownerUserId = item.user_id || item.buildings?.user_id || session.user.id;
      const { displayedMaint, supplyAmount, vatAmount, totalAmount } = getUnitBillingSummary(
        lease,
        null,
        currentYearMonth
      );
      return {
        user_id: ownerUserId,
        lease_id: lease.id,
        year_month: currentYearMonth,
        is_paid: Boolean(lease.is_prepaid),
        paid_date: lease.is_prepaid ? lease.move_in_date || todayStr : null,
        paid_amount: lease.is_prepaid ? totalAmount : null,
        supply_amount: supplyAmount,
        vat_amount: vatAmount,
        maintenance_fee: displayedMaint,
        total_amount: totalAmount,
        tax_invoice_status: lease.is_prepaid ? 'prepaid_skip' : 'unissued',
      };
    });

    const { error } = await supabase.from('rent_invoices_payments').insert(rows);
    setBulkProcessing(false);
    if (error) {
      alert('청구 스케줄을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    await fetchDashboardData();
    showToast(`${currentMonthLabel} 청구 스케줄 ${targets.length}건이 생성되었습니다.`);
  }

  async function handleBulkMarkPaid() {
    if (!canEditData || !session?.user?.id) return;
    const unpaidItems = buildingScopedUnits.filter(
      (u) => u.status === 'leased' && u.activeLease && (!u.currentPayment || !u.currentPayment.is_paid)
    );
    if (unpaidItems.length === 0) {
      alert(`${currentMonthLabel} 미납 호실이 없습니다.`);
      return;
    }
    if (
      !window.confirm(
        `${currentMonthLabel} 미납 ${unpaidItems.length}개 호실을 오늘(${todayStr}) 입금완료로 일괄 처리할까요?`
      )
    ) {
      return;
    }

    setBulkProcessing(true);
    for (const item of unpaidItems) {
      const payment = await ensurePaymentRecord(item);
      if (payment) {
        await supabase
          .from('rent_invoices_payments')
          .update({ is_paid: true, paid_date: todayStr, paid_amount: payment.total_amount })
          .eq('id', payment.id);
      }
    }
    setBulkProcessing(false);
    await fetchDashboardData();
    showToast(`${unpaidItems.length}개 호실이 입금완료 처리되었습니다.`);
  }

  async function handleOpenPaymentModal(item) {
    if (!canEditData) return;
    const payment = await ensurePaymentRecord(item);
    if (!payment) return;
    const preBilling = getPreBillingInfo(
      item.activeLease,
      payment,
      selectedYear,
      selectedMonth,
      todayStr
    );
    setPaymentModalItem({ ...item, currentPayment: payment, preBillingInfo: preBilling });
    setPaidDateInput(payment.paid_date || item.activeLease?.move_in_date || todayStr);
    setPaidAmountInput(
      payment.paid_amount != null ? String(payment.paid_amount) : String(payment.total_amount || 0)
    );
  }

  async function handleConfirmPayment(e) {
    e.preventDefault();
    if (!paymentModalItem?.currentPayment || !paidDateInput) return;
    setSavingPayment(true);

    const finalPaidAmount =
      paidAmountInput !== '' && !Number.isNaN(Number(paidAmountInput))
        ? Number(paidAmountInput)
        : Number(paymentModalItem.currentPayment.total_amount || 0);

    const alreadyBilled = paymentModalItem.currentPayment.tax_invoice_status === 'issued';
    const shouldOpenTax =
      !alreadyBilled && paymentModalItem.currentPayment.tax_invoice_status === 'unissued';
    const targetUnitId = paymentModalItem.id;
    const targetUnitNo = paymentModalItem.unit_no;

    const { error } = await supabase
      .from('rent_invoices_payments')
      .update({ is_paid: true, paid_date: paidDateInput, paid_amount: finalPaidAmount })
      .eq('id', paymentModalItem.currentPayment.id);

    setSavingPayment(false);
    if (!error) {
      setPaymentModalItem(null);
      const refreshedUnits = await fetchDashboardData();
      showToast(`${targetUnitNo} 입금이 확인되었습니다.`);
      if (shouldOpenTax) {
        const latestItem =
          refreshedUnits.find((u) => u.id === targetUnitId) || {
            ...paymentModalItem,
            currentPayment: {
              ...paymentModalItem.currentPayment,
              is_paid: true,
              paid_date: paidDateInput,
              paid_amount: finalPaidAmount,
            },
          };
        openTaxModal(latestItem);
      }
    }
  }

  async function handleCancelPayment() {
    if (!paymentModalItem?.currentPayment) return;
    setSavingPayment(true);
    const targetUnitNo = paymentModalItem.unit_no;
    const { error } = await supabase
      .from('rent_invoices_payments')
      .update({ is_paid: false, paid_date: null, paid_amount: null })
      .eq('id', paymentModalItem.currentPayment.id);
    setSavingPayment(false);
    if (!error) {
      setPaymentModalItem(null);
      await fetchDashboardData();
      showToast(`${targetUnitNo} 입금 처리가 취소되었습니다.`);
    }
  }

  async function openTaxModal(item) {
    const payment = await ensurePaymentRecord(item);
    const preBilling = getPreBillingInfo(
      item.activeLease,
      payment,
      selectedYear,
      selectedMonth,
      todayStr
    );
    setSelectedInvoiceItem({ ...item, currentPayment: payment, preBillingInfo: preBilling });
    setEditableTaxEmail(item.tenant?.tax_email || '');
    setIssuedDateInput(
      payment?.tax_invoice_billed_date || payment?.tax_invoice_issued_date || todayStr
    );
    setCopiedField('');
  }

  function copyText(label, text) {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    setCopiedField(label);
    if (label !== 'all') {
      showToast('클립보드에 복사되었습니다.');
    }
    setTimeout(() => setCopiedField(''), 1500);
  }

  function copyAllTaxPayload(item) {
    const t = item.tenant;
    const p = item.currentPayment;
    const isPreBilling = item.activeLease?.invoice_timing === 'pre_billing';
    const buildingLabel = item.buildings?.name ? `[${item.buildings.name}] ` : '';
    const summaryText = [
      `[${APP_NAME} 전자세금계산서 발행정보 - ${buildingLabel}${item.unit_no}]`,
      `발행방식: ${isPreBilling ? '청구 (선발행 후 입금)' : '영수 (입금 후 발행)'}`,
      `상호: ${t?.company_name || ''}`,
      `사업자등록번호: ${t?.business_reg_no || ''}`,
      `성명(대표/담당): ${t?.ceo_name || t?.tenant_name || ''}`,
      `이메일: ${editableTaxEmail || '(미입력)'}`,
      `품목: 부동산 임대료·관리비 (${currentYearMonth}분)`,
      `공급가액: ${Number(p?.supply_amount || 0).toLocaleString()}원`,
      `세액(VAT): ${Number(p?.vat_amount || 0).toLocaleString()}원`,
      `합계금액: ${Number(p?.total_amount || 0).toLocaleString()}원`,
    ].join('\n');
    copyText('all', summaryText);
    showToast(`${item.unit_no} 세금계산서 발행 정보가 복사되었습니다.`);
  }

  async function handleConfirmTaxIssued() {
    if (!selectedInvoiceItem?.currentPayment || !canEditData) return;
    setSubmitting(true);
    const targetUnitNo = selectedInvoiceItem.unit_no;

    if (
      selectedInvoiceItem.tenant?.id &&
      editableTaxEmail.trim() !== (selectedInvoiceItem.tenant.tax_email || '')
    ) {
      await supabase
        .from('tenants')
        .update({ tax_email: editableTaxEmail.trim() || null })
        .eq('id', selectedInvoiceItem.tenant.id);
    }

    const finalIssuedDate = issuedDateInput || todayStr;
    const isPreBilling = selectedInvoiceItem.activeLease?.invoice_timing === 'pre_billing';

    const { error } = await supabase
      .from('rent_invoices_payments')
      .update({
        tax_invoice_status: 'issued',
        tax_invoice_issued_date: finalIssuedDate,
        tax_invoice_billed_date: isPreBilling
          ? selectedInvoiceItem.currentPayment.tax_invoice_billed_date || finalIssuedDate
          : selectedInvoiceItem.currentPayment.tax_invoice_billed_date || null,
      })
      .eq('id', selectedInvoiceItem.currentPayment.id);

    setSubmitting(false);
    if (!error) {
      setSelectedInvoiceItem(null);
      await fetchDashboardData();
      showToast(`${targetUnitNo} 세금계산서 발행이 기록되었습니다.`);
    }
  }

  async function openDetailModal(item, initialTab = 'info') {
    setDetailUnit(item);
    setDetailTab(initialTab);
    setEditingInspection(null);
    const currentMaint = Number(item.activeLease?.maintenance_fee || 0);
    setEditForm({
      company_name: item.tenant?.company_name || '',
      tenant_name: item.tenant?.tenant_name || '',
      tenant_phone: formatPhoneInput(item.resolvedPhone || item.activeLease?.tenant_phone || ''),
      business_reg_no: formatBusinessRegNoInput(item.tenant?.business_reg_no || ''),
      tax_email: item.tenant?.tax_email || '',
      contact_note: item.tenant?.contact_note || '',
      payment_day: item.activeLease?.payment_day ? String(item.activeLease.payment_day) : '',
      deposit: item.activeLease?.deposit || 0,
      monthly_rent: item.activeLease?.monthly_rent || 0,
      maintenance_fee: currentMaint,
      direct_maintenance_fee: currentMaint === 0,
      vat_mode: item.activeLease?.vat_mode || 'separate',
      invoice_timing: item.activeLease?.invoice_timing || 'after_payment',
      invoice_issue_day: item.activeLease?.invoice_issue_day
        ? String(item.activeLease.invoice_issue_day)
        : '10',
      contract_date: item.activeLease?.contract_date || '',
      end_date: item.activeLease?.end_date || '',
      special_terms: item.activeLease?.special_terms || '',
      unit_memo: item.memo || '',
    });
    setPhotoTitle('');
    setPhotoMemo('');
    setPhotoFiles([]);
    await Promise.all([fetchInspections(item.id), fetchBrokerListings(item.id)]);
  }

  async function fetchInspections(unitId) {
    const { data } = await supabase
      .from('unit_inspections')
      .select('*')
      .eq('unit_id', unitId)
      .order('created_at', { ascending: false });
    setInspections(data || []);
  }

  async function fetchBrokerListings(unitId) {
    const { data } = await supabase
      .from('broker_listings')
      .select('*')
      .eq('unit_id', unitId)
      .order('updated_at', { ascending: false });
    setListings(data || []);
  }

  async function handleSaveUnitDetail(e) {
    e.preventDefault();
    if (!detailUnit || !canEditData) return false;
    setSavingDetail(true);

    try {
      const { error: unitErr } = await supabase
        .from('units')
        .update({ memo: editForm.unit_memo.trim() || null })
        .eq('id', detailUnit.id);
      if (unitErr) {
        alert('호실 메모를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return false;
      }

      if (detailUnit.tenant?.id) {
        const { error: tenantErr } = await supabase
          .from('tenants')
          .update({
            company_name: editForm.company_name.trim(),
            tenant_name: editForm.tenant_name.trim(),
            business_reg_no: editForm.business_reg_no.trim() || null,
            tax_email: editForm.tax_email.trim() || null,
            contact_note: editForm.contact_note.trim() || null,
          })
          .eq('id', detailUnit.tenant.id);
        if (tenantErr) {
          alert('임차인 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          return false;
        }
      }

      if (detailUnit.activeLease?.id) {
        const newRent = Number(editForm.monthly_rent || 0);
        const newMaint = editForm.direct_maintenance_fee
          ? 0
          : Number(editForm.maintenance_fee || 0);
        const newVatMode = editForm.vat_mode || 'separate';
        const newInvoiceTiming =
          editForm.invoice_timing === 'pre_billing' ? 'pre_billing' : 'after_payment';
        const newInvoiceIssueDay =
          newInvoiceTiming === 'pre_billing' && editForm.invoice_issue_day
            ? Math.min(Math.max(Number(editForm.invoice_issue_day), 1), 31)
            : null;

        const { error: leaseErr } = await supabase
          .from('leases')
          .update({
            payment_day: editForm.payment_day ? Number(editForm.payment_day) : null,
            deposit: Number(editForm.deposit || 0),
            tenant_phone: editForm.tenant_phone.trim() || null,
            monthly_rent: newRent,
            maintenance_fee: newMaint,
            vat_mode: newVatMode,
            invoice_timing: newInvoiceTiming,
            invoice_issue_day: newInvoiceIssueDay,
            contract_date: editForm.contract_date || detailUnit.activeLease.contract_date,
            end_date: editForm.end_date || null,
            special_terms: editForm.special_terms.trim() || null,
          })
          .eq('id', detailUnit.activeLease.id);
        if (leaseErr) {
          alert('계약 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          return false;
        }

        if (detailUnit.currentPayment && !detailUnit.currentPayment.is_paid) {
          const billed = calcBillingAmounts({
            rent: newRent,
            maintenanceFee: newMaint,
            vatMode: newVatMode,
          });
          const { error: payErr } = await supabase
            .from('rent_invoices_payments')
            .update({
              supply_amount: billed.supplyAmount,
              vat_amount: billed.vatAmount,
              maintenance_fee: newMaint,
              total_amount: billed.totalAmount,
            })
            .eq('id', detailUnit.currentPayment.id);
          if (payErr) {
            alert('청구 금액을 반영하지 못했습니다. 잠시 후 다시 시도해 주세요.');
            return false;
          }
        }
      }

      const refreshedUnits = await fetchDashboardData();
      const updatedUnit = refreshedUnits.find((u) => u.id === detailUnit.id);
      if (updatedUnit) {
        setDetailUnit(updatedUnit);
      }
      showToast(`${detailUnit.unit_no} 정보가 저장되었습니다.`);
      return true;
    } finally {
      setSavingDetail(false);
    }
  }

  async function handleEndLeaseToVacant() {
    if (!detailUnit?.activeLease?.id || !canEditData) return;
    if (
      !window.confirm(
        `${detailUnit.unit_no} (${detailUnit.tenant?.company_name || '임차인'}) 계약을 종료하고 공실로 전환할까요?\n\n과거 계약·수납·점검·중개 기록은 그대로 보존되며, 추후 새 계약을 바로 등록할 수 있습니다.`
      )
    ) {
      return;
    }

    const targetUnitNo = detailUnit.unit_no;
    setEndingLease(true);
    await supabase
      .from('leases')
      .update({ status: 'ended', end_date: editForm.end_date || todayStr })
      .eq('id', detailUnit.activeLease.id);
    await supabase.from('units').update({ status: 'vacant' }).eq('id', detailUnit.id);
    setEndingLease(false);
    setDetailUnit(null);
    await fetchDashboardData();
    showToast(`${targetUnitNo} 계약이 종료되고 공실로 전환되었습니다.`);
  }

  async function handleUploadInspection(e) {
    e.preventDefault();
    if (!detailUnit || photoFiles.length === 0 || !session?.user?.id || !canEditData) return false;
    setUploadingPhoto(true);

    try {
      const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;
      const baseTitle =
        photoTitle.trim() || (photoStage === 'contract' ? '임대차 계약서·특약' : '현장 점검 사진');
      const rowsToInsert = [];
      let hadUploadError = false;

      for (let i = 0; i < photoFiles.length; i += 1) {
        const file = photoFiles[i];
        const ext = file.name.split('.').pop() || 'jpg';
        const filePath = `${ownerUserId}/${detailUnit.id}/${photoStage}_${Date.now()}_${i}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('unit-inspections')
          .upload(filePath, file);

        if (uploadError) {
          hadUploadError = true;
          alert(`사진(${file.name})을 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.`);
          continue;
        }

        const { data: publicData } = supabase.storage
          .from('unit-inspections')
          .getPublicUrl(filePath);

        rowsToInsert.push({
          user_id: ownerUserId,
          unit_id: detailUnit.id,
          lease_id: detailUnit.activeLease?.id || null,
          stage: photoStage,
          title: photoFiles.length > 1 ? `${baseTitle} (${i + 1})` : baseTitle,
          memo: photoMemo.trim() || null,
          photo_url: publicData.publicUrl,
        });
      }

      if (rowsToInsert.length === 0) {
        return false;
      }

      const { error: insertError } = await supabase.from('unit_inspections').insert(rowsToInsert);
      if (insertError) {
        alert('사진 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return false;
      }

      setPhotoTitle('');
      setPhotoMemo('');
      setPhotoFiles([]);
      await fetchInspections(detailUnit.id);
      if (!hadUploadError) {
        showToast(`사진 ${rowsToInsert.length}장이 저장되었습니다.`);
      }
      return !hadUploadError;
    } finally {
      setUploadingPhoto(false);
    }
  }

  function startEditInspection(insp) {
    setEditingInspection(insp);
    setEditInspForm({
      stage: insp.stage || 'move_in',
      title: insp.title || '',
      memo: insp.memo || '',
      newFile: null,
    });
  }

  async function handleUpdateInspection(e) {
    e.preventDefault();
    if (!detailUnit || !editingInspection || !session?.user?.id || !canEditData) return false;
    setSavingInspectionEdit(true);

    try {
      let nextPhotoUrl = editingInspection.photo_url;
      if (editInspForm.newFile) {
        const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;
        const ext = editInspForm.newFile.name.split('.').pop() || 'jpg';
        const filePath = `${ownerUserId}/${detailUnit.id}/${editInspForm.stage}_${Date.now()}_edit.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('unit-inspections')
          .upload(filePath, editInspForm.newFile);

        if (uploadError) {
          alert('새 사진을 업로드하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          return false;
        }
        const { data: publicData } = supabase.storage
          .from('unit-inspections')
          .getPublicUrl(filePath);
        nextPhotoUrl = publicData.publicUrl;
      }

      const { error: updateError } = await supabase
        .from('unit_inspections')
        .update({
          stage: editInspForm.stage,
          title: editInspForm.title.trim() || '현장 점검 사진',
          memo: editInspForm.memo.trim() || null,
          photo_url: nextPhotoUrl,
        })
        .eq('id', editingInspection.id);

      if (updateError) {
        alert('사진 정보를 수정하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return false;
      }
      setEditingInspection(null);
      await fetchInspections(detailUnit.id);
      showToast('사진 정보가 수정되었습니다.');
      return true;
    } finally {
      setSavingInspectionEdit(false);
    }
  }

  async function handleDeleteInspection(inspId) {
    if (!detailUnit || !canEditData) return false;
    const { error } = await supabase.from('unit_inspections').delete().eq('id', inspId);
    if (error) {
      alert('사진을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return false;
    }
    if (editingInspection?.id === inspId) setEditingInspection(null);
    await fetchInspections(detailUnit.id);
    showToast('사진이 삭제되었습니다.');
    return true;
  }

  async function handleAddBrokerListing(e) {
    e.preventDefault();
    if (!detailUnit || !brokerForm.broker_name.trim() || !session?.user?.id || !canEditData) {
      return false;
    }
    const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;

    const { error } = await supabase.from('broker_listings').insert({
      user_id: ownerUserId,
      unit_id: detailUnit.id,
      listing_type: brokerForm.listing_type,
      broker_name: brokerForm.broker_name.trim(),
      broker_contact: brokerForm.broker_contact.trim() || null,
      asking_deposit:
        brokerForm.listing_type === 'lease' && brokerForm.asking_deposit !== ''
          ? Number(brokerForm.asking_deposit)
          : null,
      asking_rent:
        brokerForm.listing_type === 'lease' && brokerForm.asking_rent !== ''
          ? Number(brokerForm.asking_rent)
          : null,
      asking_price:
        brokerForm.listing_type === 'sale' && brokerForm.asking_price !== ''
          ? Number(brokerForm.asking_price)
          : null,
      status: 'active',
      memo: brokerForm.memo.trim() || null,
    });

    if (error) {
      alert('중개 매물을 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return false;
    }

    setBrokerForm(INITIAL_BROKER_FORM);
    await fetchBrokerListings(detailUnit.id);
    showToast('중개 매물 기록이 추가되었습니다.');
    return true;
  }

  async function handleUpdateBrokerListing(listingId, payload) {
    if (!detailUnit || !canEditData || !payload.broker_name?.trim()) return false;

    const { error } = await supabase
      .from('broker_listings')
      .update({
        listing_type: payload.listing_type,
        broker_name: payload.broker_name.trim(),
        broker_contact: payload.broker_contact?.trim() || null,
        asking_deposit:
          payload.listing_type === 'lease' && payload.asking_deposit !== ''
            ? Number(payload.asking_deposit)
            : null,
        asking_rent:
          payload.listing_type === 'lease' && payload.asking_rent !== ''
            ? Number(payload.asking_rent)
            : null,
        asking_price:
          payload.listing_type === 'sale' && payload.asking_price !== ''
            ? Number(payload.asking_price)
            : null,
        memo: payload.memo?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', listingId);

    if (error) {
      alert('중개 매물 정보를 수정하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return false;
    }

    await fetchBrokerListings(detailUnit.id);
    showToast('중개 매물 정보가 수정되었습니다.');
    return true;
  }

  async function handleDeleteBrokerListing(listingId) {
    if (!detailUnit || !canEditData) return false;

    const { error } = await supabase
      .from('broker_listings')
      .delete()
      .eq('id', listingId);

    if (error) {
      alert('중개 매물을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return false;
    }

    await fetchBrokerListings(detailUnit.id);
    showToast('중개 매물 기록이 삭제되었습니다.');
    return true;
  }

  async function handleToggleListingStatus(listing) {
    if (!canEditData) return;
    const nextStatus = listing.status === 'active' ? 'closed' : 'active';
    const { error } = await supabase
      .from('broker_listings')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', listing.id);

    if (error) {
      alert('매물 상태를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    if (detailUnit) await fetchBrokerListings(detailUnit.id);
    showToast(
      `중개 매물 상태가 "${nextStatus === 'active' ? '진행중' : '종료됨'}"으로 변경되었습니다.`
    );
  }

  const currentBuildingMembers = useMemo(
    () => memberships.filter((m) => m.building_id === memberBuildingId),
    [memberships, memberBuildingId]
  );

  const detailRenewalInfo = useMemo(
    () => getLeaseRenewalInfo(detailUnit?.activeLease, todayStr),
    [detailUnit?.activeLease, todayStr]
  );

  const preBillingDueItems = useMemo(() => {
    if (!notificationSettings.monthlyBilling) return [];
    return buildingScopedUnits.filter((u) => u.activeLease && u.preBillingInfo?.isDueOrToday);
  }, [buildingScopedUnits, notificationSettings.monthlyBilling]);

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
          <p className="text-[11px] text-slate-400">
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
                <h1 className="text-lg font-extrabold text-slate-900">
                  비밀번호가 변경되었습니다
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  이 창은 닫으시고, 기존에 열어두셨던 <strong>{APP_NAME}</strong> 창에서 새 비밀번호로 로그인해 주세요.
                </p>
              </div>
              <p className="text-[11px] text-slate-400">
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
                <div className="text-xs text-red-600 bg-red-50 border border-red-100 p-2.5 rounded-xl">
                  {recoveryMessage.text}
                </div>
              )}

              <input
                type="password"
                autoComplete="new-password"
                placeholder="새 비밀번호 (6자 이상)"
                value={recoveryPassword}
                onChange={(e) => setRecoveryPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="password"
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

  if (!session) {
    return (
      <LandingAuthView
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

  const isDataReady = hasLoadedOnce && !loading;
  const showNoBuildingState = isDataReady && buildings.length === 0;
  const showNoUnitInBuildingState =
    isDataReady && buildings.length > 0 && buildingScopedUnits.length === 0;

  return (
    <div translate="no" className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      <HeaderBar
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
        canEditData={canEditData}
        onOpenBuildingModal={() => setShowBuildingModal(true)}
        onOpenAddUnitModal={openAddUnitModal}
        onOpenMembersModal={openMembersModal}
        notificationSettings={notificationSettings}
        onToggleNotificationSetting={handleToggleNotificationSetting}
        notificationItems={notificationItems}
        unreadNotificationCount={unreadNotificationCount}
        onSelectNotificationFilter={(nextFilter) => setFilter(nextFilter)}
        onCloseBuildingMenu={() => setIsBuildingMenuOpen(false)}
        onGoHome={handleGoHome}
        onShiftMonth={handleShiftMonth}
        onSelectPickerMonth={handleSelectPickerMonth}
        onJumpToTodayMonth={handleJumpToTodayMonth}
        onOpenMyPage={handleOpenMyPage}
        onSignOut={() => supabase.auth.signOut()}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-5">
        {isViewerOnly && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-2.5 text-xs flex items-center gap-2">
            <Eye className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              현재 <strong>조회 전용</strong> 대리인 권한으로 접속 중입니다. 데이터 수정·수납·사진 등록은 건물 소유자 또는 실무 작성 권한 계정에서 가능합니다.
            </span>
          </div>
        )}

        {preBillingDueItems.length > 0 && (
          <div className="bg-indigo-50 border border-indigo-200 text-indigo-950 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 text-xs">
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
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
              >
                {filter === 'pre_billing_due' ? '전체 보기' : '대상만 보기'}
              </button>
              {canEditData && preBillingDueItems.length === 1 && (
                <button
                  type="button"
                  onClick={() => openTaxModal(preBillingDueItems[0])}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer"
                >
                  바로 청구 발행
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
          memberships={memberships}
          currentUserId={currentUserId}
          selectedBuildingId={selectedBuildingId}
          setSelectedBuildingId={setSelectedBuildingId}
          isBuildingMenuOpen={isBuildingMenuOpen}
          setIsBuildingMenuOpen={setIsBuildingMenuOpen}
          onCloseMonthPicker={() => setIsMonthPickerOpen(false)}
          canEditData={canEditData}
          onOpenBuildingModal={() => setShowBuildingModal(true)}
          onDeleteBuilding={handleDeleteBuilding}
          onOpenAddUnitModal={openAddUnitModal}
          onOpenMembersModal={openMembersModal}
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
              currentMonthLabel={currentMonthLabel}
              shortMonthLabel={shortMonthLabel}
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
              onBulkGenerateSchedule={handleBulkGenerateSchedule}
              onBulkMarkPaid={handleBulkMarkPaid}
            />

            {filteredAndSortedUnits.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                <div className="text-sm font-semibold text-slate-700">
                  선택한 조건에 맞는 호실이 없습니다
                </div>
                <p className="text-xs text-slate-400">
                  다른 필터를 선택하거나 전체 보기로 전환해 보세요.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="min-h-[40px] inline-flex items-center gap-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <span>전체 호실 보기</span>
                </button>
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
                    canEditData={canEditData}
                    onOpenDetailModal={openDetailModal}
                    onOpenSmsModal={openSmsModal}
                    onOpenPaymentModal={handleOpenPaymentModal}
                    onOpenTaxModal={openTaxModal}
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
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {recoveryMessage.text && (
              <div
                className={`text-xs p-2.5 rounded-xl border ${
                  recoveryMessage.type === 'success'
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                    : 'text-red-600 bg-red-50 border-red-100'
                }`}
              >
                {recoveryMessage.text}
              </div>
            )}

            <input
              type="password"
              autoComplete="new-password"
              placeholder="새 비밀번호 (6자 이상)"
              value={recoveryPassword}
              onChange={(e) => setRecoveryPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="password"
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

      <SmsModal
        smsModalItem={smsModalItem}
        smsTemplateKey={smsTemplateKey}
        smsBody={smsBody}
        setSmsBody={setSmsBody}
        smsCopied={smsCopied}
        onClose={() => setSmsModalItem(null)}
        onSelectTemplate={handleSelectSmsTemplate}
        onCopyBody={handleCopySmsBody}
      />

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
        buildings={buildings}
        newUnitForm={newUnitForm}
        setNewUnitForm={setNewUnitForm}
        currentMonthLabel={currentMonthLabel}
        savingNewUnit={savingNewUnit}
        isOnboardingFlow={isOnboardingUnitFlow}
        onClose={() => {
          setShowAddUnitModal(false);
          setIsOnboardingUnitFlow(false);
        }}
        onSubmit={handleCreateUnitAndLease}
      />

      <PaymentModal
        paymentModalItem={paymentModalItem}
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

      {paymentModalItem?.preBillingInfo?.isBilled && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] max-w-md w-[calc(100%-2rem)] bg-amber-900 text-amber-50 text-xs rounded-2xl px-4 py-3 shadow-lg flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
          <span>
            이미 {paymentModalItem.preBillingInfo.billedDate || '선발행일'}에{' '}
            <strong>청구 세금계산서</strong>가 발행된 건입니다. 입금 처리만 진행되며 계산서를 다시 발행하지 않습니다.
          </span>
        </div>
      )}

      <TaxInvoiceModal
        selectedInvoiceItem={selectedInvoiceItem}
        currentMonthLabel={currentMonthLabel}
        editableTaxEmail={editableTaxEmail}
        setEditableTaxEmail={setEditableTaxEmail}
        issuedDateInput={issuedDateInput}
        setIssuedDateInput={setIssuedDateInput}
        copiedField={copiedField}
        canEditData={canEditData}
        submitting={submitting}
        onClose={() => setSelectedInvoiceItem(null)}
        onCopyField={copyText}
        onCopyAllPayload={copyAllTaxPayload}
        onConfirmTaxIssued={handleConfirmTaxIssued}
      />

      <UnitDetailModal
        detailUnit={detailUnit}
        currentUserId={currentUserId}
        canEditData={canEditData}
        detailTab={detailTab}
        setDetailTab={setDetailTab}
        detailRenewalInfo={detailRenewalInfo}
        editForm={editForm}
        setEditForm={setEditForm}
        savingDetail={savingDetail}
        endingLease={endingLease}
        inspections={inspections}
        photoStage={photoStage}
        setPhotoStage={setPhotoStage}
        photoTitle={photoTitle}
        setPhotoTitle={setPhotoTitle}
        photoMemo={photoMemo}
        setPhotoMemo={setPhotoMemo}
        photoFiles={photoFiles}
        setPhotoFiles={setPhotoFiles}
        uploadingPhoto={uploadingPhoto}
        editingInspection={editingInspection}
        setEditingInspection={setEditingInspection}
        editInspForm={editInspForm}
        setEditInspForm={setEditInspForm}
        savingInspectionEdit={savingInspectionEdit}
        listings={listings}
        brokerForm={brokerForm}
        setBrokerForm={setBrokerForm}
        onClose={() => setDetailUnit(null)}
        onSaveDetail={handleSaveUnitDetail}
        onEndLeaseToVacant={handleEndLeaseToVacant}
        onUploadInspection={handleUploadInspection}
        onStartEditInspection={startEditInspection}
        onUpdateInspection={handleUpdateInspection}
        onDeleteInspection={handleDeleteInspection}
        onAddBrokerListing={handleAddBrokerListing}
        onUpdateBrokerListing={handleUpdateBrokerListing}
        onDeleteBrokerListing={handleDeleteBrokerListing}
        onToggleListingStatus={handleToggleListingStatus}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-[70] max-w-sm bg-slate-900 text-white text-xs font-semibold rounded-2xl px-4 py-3 shadow-xl border border-slate-700/80 flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}