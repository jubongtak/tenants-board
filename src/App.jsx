import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Copy,
  Check,
  AlertCircle,
  TrendingUp,
  Calendar,
  LogOut,
  X,
  SlidersHorizontal,
  Camera,
  Store,
  Trash2,
  Save,
  Plus,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  UserPlus,
  Users,
  Briefcase,
  Layers,
  User,
  Lock,
  Phone,
  MessageSquare,
  Send,
  Sparkles,
  CheckCheck,
  DoorOpen,
  ArrowUpDown,
  Eye,
  Megaphone,
} from 'lucide-react';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const APP_NAME = '임대체크';
const APP_TAGLINE = '임대인을 위한 스마트 관리 보드';
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1);
const DAY_OPTIONS = Array.from({ length: 31 }, (_, idx) => idx + 1);

function formatYearMonth(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function shiftYearMonth(year, month, deltaMonths) {
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function formatDateYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addYearsToDateStr(dateStr, yearsToAdd) {
  const base = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(base.getTime())) return null;
  const targetYear = base.getFullYear() + yearsToAdd;
  const targetMonth = base.getMonth();
  const targetDay = base.getDate();

  const candidate = new Date(targetYear, targetMonth, targetDay);
  if (candidate.getMonth() !== targetMonth) {
    return formatDateYmd(new Date(targetYear, targetMonth + 1, 0));
  }
  return formatDateYmd(candidate);
}

function calcBillingAmounts({ rent, maintenanceFee = 0, vatMode = 'separate' }) {
  const baseSum = Math.max(0, Number(rent || 0)) + Math.max(0, Number(maintenanceFee || 0));
  if (vatMode === 'inclusive') {
    const supplyAmount = Math.round(baseSum / 1.1);
    const vatAmount = Math.max(0, baseSum - supplyAmount);
    return {
      supplyAmount,
      vatAmount,
      totalAmount: baseSum,
    };
  }
  const supplyAmount = baseSum;
  const vatAmount = Math.round(supplyAmount * 0.1);
  return {
    supplyAmount,
    vatAmount,
    totalAmount: supplyAmount + vatAmount,
  };
}

function extractPhoneCandidate(rawPhone, fallbackNote) {
  const direct = (rawPhone || '').trim();
  if (direct) return direct;
  if (!fallbackNote) return '';
  const matched = String(fallbackNote).match(/01[016789][-\s]?\d{3,4}[-\s]?\d{4}/);
  return matched ? matched[0].replace(/\s+/g, '') : '';
}

function formatPhoneDisplay(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return phone || '';
}

function getInspectionStageLabel(stage) {
  if (stage === 'move_in') return '입실 시';
  if (stage === 'move_out') return '퇴실 점검';
  if (stage === 'contract') return '계약서·특약';
  return '수리·복구';
}

function getPaymentScheduleInfo(lease, payment, selectedYear, selectedMonth, todayStr) {
  if (!lease) return null;
  const payDay = Number(lease.payment_day || 0);
  const isPaid = Boolean(payment?.is_paid);

  if (!payDay || payDay < 1 || payDay > 31) {
    return {
      hasPayDay: false,
      payDay: null,
      dueDateStr: null,
      isPaid,
      isOverdue: false,
      overdueDays: 0,
      statusLabel: isPaid ? '완납' : '미납',
    };
  }

  const lastDayOfMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const clampedDay = Math.min(payDay, lastDayOfMonth);
  const dueDateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;

  if (isPaid) {
    return {
      hasPayDay: true,
      payDay,
      dueDateStr,
      isPaid: true,
      isOverdue: false,
      overdueDays: 0,
      statusLabel: `매월 ${payDay}일`,
    };
  }

  const dueDateObj = new Date(`${dueDateStr}T00:00:00`);
  const todayObj = new Date(`${todayStr}T00:00:00`);
  const diffDays = Math.floor((todayObj.getTime() - dueDateObj.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays > 0) {
    return {
      hasPayDay: true,
      payDay,
      dueDateStr,
      isPaid: false,
      isOverdue: true,
      overdueDays: diffDays,
      statusLabel: `${diffDays}일 경과`,
    };
  }

  return {
    hasPayDay: true,
    payDay,
    dueDateStr,
    isPaid: false,
    isOverdue: false,
    overdueDays: 0,
    statusLabel: `매월 ${payDay}일`,
  };
}

function getLeaseRenewalInfo(lease, todayStr) {
  if (!lease) return null;

  const baseEndStr =
    lease.end_date ||
    (lease.contract_date ? addYearsToDateStr(lease.contract_date, 1) : null);

  if (!baseEndStr) return null;

  const baseEndDate = new Date(`${baseEndStr}T00:00:00`);
  const todayDate = new Date(`${todayStr}T00:00:00`);
  if (Number.isNaN(baseEndDate.getTime()) || Number.isNaN(todayDate.getTime())) return null;

  let renewalCount = 0;
  let effectiveEndStr = baseEndStr;

  if (lease.status === 'active') {
    while (true) {
      const currentEndObj = new Date(`${effectiveEndStr}T00:00:00`);
      if (currentEndObj >= todayDate) break;
      renewalCount += 1;
      const nextEnd = addYearsToDateStr(baseEndStr, renewalCount);
      if (!nextEnd || nextEnd === effectiveEndStr) break;
      effectiveEndStr = nextEnd;
    }
  }

  const effectiveEndObj = new Date(`${effectiveEndStr}T00:00:00`);
  const diffDays = Math.ceil((effectiveEndObj.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));

  let tier = null;
  if (diffDays <= 30) tier = 'd30';
  else if (diffDays <= 60) tier = 'd60';
  else if (diffDays <= 90) tier = 'd90';

  const ddayLabel =
    diffDays > 0 ? `D-${diffDays}` : diffDays === 0 ? 'D-Day' : `만기 +${Math.abs(diffDays)}일`;

  return {
    baseEndStr,
    effectiveEndStr,
    renewalCount,
    isAutoRenewed: renewalCount > 0,
    diffDays,
    tier,
    ddayLabel,
  };
}

const SMS_TEMPLATES = [
  {
    key: 'overdue',
    label: '미납 안내',
    build: ({ buildingName, unitNo, companyName, monthLabel, totalAmount, payDay, overdueDays }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const duePart = payDay
        ? `약정 납부일(매월 ${payDay}일)${overdueDays > 0 ? `로부터 ${overdueDays}일이 경과하여` : ' 기준'}`
        : '';
      return `안녕하세요, ${bPrefix}${unitNo} ${companyName} 담당자님.\n${monthLabel}분 임대료·관리비 합계 ${totalAmount.toLocaleString()}원(VAT포함)이 ${duePart} 아직 입금 확인되지 않아 안내드립니다.\n확인 후 입금 부탁드리며, 이미 입금하셨다면 회신 부탁드립니다. 감사합니다.`;
    },
  },
  {
    key: 'upcoming',
    label: '납부일 사전 안내',
    build: ({ buildingName, unitNo, companyName, monthLabel, totalAmount, payDay }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      const dayText = payDay ? `매월 ${payDay}일` : '이번 달 납부일';
      return `안녕하세요, ${bPrefix}${unitNo} ${companyName} 담당자님.\n${monthLabel}분 임대료·관리비 청구 내역 안내드립니다.\n• 청구금액: ${totalAmount.toLocaleString()}원 (VAT포함)\n• 약정 납부일: ${dayText}\n입금 확인 후 전자세금계산서를 발행해 드리겠습니다. 감사합니다.`;
    },
  },
  {
    key: 'paid_tax',
    label: '입금확인·계산서 안내',
    build: ({ buildingName, unitNo, companyName, monthLabel, totalAmount }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      return `안녕하세요, ${bPrefix}${unitNo} ${companyName} 담당자님.\n${monthLabel}분 임대료·관리비 ${totalAmount.toLocaleString()}원 입금 확인되었습니다.\n등록된 이메일로 전자세금계산서 발행 진행하겠습니다. 감사합니다.`;
    },
  },
  {
    key: 'notice',
    label: '건물 점검·공지',
    build: ({ buildingName, unitNo, companyName }) => {
      const bPrefix = buildingName ? `[${buildingName}] ` : '';
      return `안녕하세요, ${bPrefix}${unitNo} ${companyName} 담당자님.\n건물 시설 점검 및 관리 안내드립니다.\n• 일시: \n• 내용: \n협조해 주셔서 감사합니다.`;
    },
  },
];

export default function App() {
  const now = useMemo(() => new Date(), []);
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayStr = useMemo(() => formatDateYmd(now), [now]);

  // 인증(로그인 / 회원가입) 상태
  const [session, setSession] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // 마이페이지 모달 상태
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

  // 조회 기준 연·월 상태
  const [selectedYear, setSelectedYear] = useState(todayYear);
  const [selectedMonth, setSelectedMonth] = useState(todayMonth);

  // 연·월 팝오버 달력 & 커스텀 건물 드롭다운 상태
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(todayYear);
  const monthPickerRef = useRef(null);

  const [isBuildingMenuOpen, setIsBuildingMenuOpen] = useState(false);
  const buildingMenuRef = useRef(null);

  // 건물·멤버십·호실 데이터
  const [buildings, setBuildings] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState('all');
  const [unitsData, setUnitsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('unit_no');
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [copiedBroadcast, setCopiedBroadcast] = useState(false);

  // 건물 추가 모달 상태
  const [showBuildingModal, setShowBuildingModal] = useState(false);
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingAddress, setNewBuildingAddress] = useState('');
  const [savingBuilding, setSavingBuilding] = useState(false);

  // 실무 대리인 관리 모달 상태
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [memberBuildingId, setMemberBuildingId] = useState('');
  const [memberEmailInput, setMemberEmailInput] = useState('');
  const [memberRoleInput, setMemberRoleInput] = useState('staff');
  const [savingMember, setSavingMember] = useState(false);
  const [memberError, setMemberError] = useState('');

  // 안내 문자 템플릿 모달 상태
  const [smsModalItem, setSmsModalItem] = useState(null);
  const [smsTemplateKey, setSmsTemplateKey] = useState('overdue');
  const [smsBody, setSmsBody] = useState('');
  const [smsCopied, setSmsCopied] = useState(false);

  // 신규 호실 / 계약 추가 모달 상태
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [savingNewUnit, setSavingNewUnit] = useState(false);
  const [newUnitForm, setNewUnitForm] = useState({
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
    vat_mode: 'separate',
    is_prepaid: false,
  });

  // 입금일·실제 입금액 지정 모달 상태
  const [paymentModalItem, setPaymentModalItem] = useState(null);
  const [paidDateInput, setPaidDateInput] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  // 세금계산서 발행 모달 상태
  const [selectedInvoiceItem, setSelectedInvoiceItem] = useState(null);
  const [editableTaxEmail, setEditableTaxEmail] = useState('');
  const [issuedDateInput, setIssuedDateInput] = useState(todayStr);
  const [copiedField, setCopiedField] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 호실 상세/수정 모달 상태
  const [detailUnit, setDetailUnit] = useState(null);
  const [detailTab, setDetailTab] = useState('info');
  const [savingDetail, setSavingDetail] = useState(false);
  const [endingLease, setEndingLease] = useState(false);

  // 상세 모달 - 정보 수정 폼 (계약일자 contract_date 포함)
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
    vat_mode: 'separate',
    contract_date: '',
    end_date: '',
    special_terms: '',
    unit_memo: '',
  });

  // 상세 모달 - 계약·입·퇴실 사진첩 (다중 업로드)
  const [inspections, setInspections] = useState([]);
  const [photoStage, setPhotoStage] = useState('move_in');
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoMemo, setPhotoMemo] = useState('');
  const [photoFiles, setPhotoFiles] = useState([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // 상세 모달 - 기존 사진 항목 수정 상태
  const [editingInspection, setEditingInspection] = useState(null);
  const [editInspForm, setEditInspForm] = useState({
    stage: 'move_in',
    title: '',
    memo: '',
    newFile: null,
  });
  const [savingInspectionEdit, setSavingInspectionEdit] = useState(false);

  // 상세 모달 - 중개사 매물 메모
  const [listings, setListings] = useState([]);
  const [brokerForm, setBrokerForm] = useState({
    listing_type: 'lease',
    broker_name: '',
    broker_contact: '',
    asking_deposit: '',
    asking_rent: '',
    asking_price: '',
    memo: '',
  });

  const currentYearMonth = formatYearMonth(selectedYear, selectedMonth);
  const currentMonthLabel = `${selectedYear}년 ${selectedMonth}월`;
  const shortMonthLabel = `${selectedMonth}월분`;
  const currentUserId = session?.user?.id || null;

  useEffect(() => {
    function handleOutsideClick(event) {
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target)) {
        setIsMonthPickerOpen(false);
      }
      if (buildingMenuRef.current && !buildingMenuRef.current.contains(event.target)) {
        setIsBuildingMenuOpen(false);
      }
    }
    if (isMonthPickerOpen || isBuildingMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isMonthPickerOpen, isBuildingMenuOpen]);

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
    if (activeBuilding) {
      return activeBuilding.user_id !== currentUserId;
    }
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
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = useCallback(async (userId) => {
    if (!userId) return;
    const { data } = await supabase
      .from('profiles')
      .select('display_name, phone')
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      setProfileForm({
        display_name: data.display_name || '',
        phone: data.phone || '',
      });
    } else {
      setProfileForm({ display_name: '', phone: '' });
    }
  }, []);

  const fetchDashboardData = useCallback(async () => {
    if (!session?.user?.id) return;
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
              tax_invoice_issued_date
            )
          )
        `)
        .order('unit_no', { ascending: true }),
    ]);

    if (!buildingsRes.error && buildingsRes.data) {
      setBuildings(buildingsRes.data);
      if (buildingsRes.data.length === 1) {
        setSelectedBuildingId((prev) =>
          prev === 'all' ? buildingsRes.data[0].id : prev
        );
      } else if (buildingsRes.data.length === 0) {
        setSelectedBuildingId('all');
      }
    }

    if (!membersRes.error && membersRes.data) {
      setMemberships(membersRes.data);
    }

    if (!unitsRes.error && unitsRes.data) {
      const formatted = unitsRes.data.map((unit) => {
        const activeLease = unit.leases?.find((l) => l.status === 'active') || null;
        const currentPayment =
          activeLease?.rent_invoices_payments?.find(
            (p) => p.year_month === targetYm
          ) || null;
        const resolvedPhone = extractPhoneCandidate(
          activeLease?.tenant_phone,
          activeLease?.tenants?.contact_note
        );
        return {
          ...unit,
          activeLease,
          tenant: activeLease?.tenants || null,
          currentPayment,
          resolvedPhone,
        };
      });
      setUnitsData(formatted);
    }
    setLoading(false);
  }, [session?.user?.id, selectedYear, selectedMonth]);

  useEffect(() => {
    if (session?.user?.id) {
      fetchProfile(session.user.id);
      fetchDashboardData();
    } else {
      setBuildings([]);
      setMemberships([]);
      setUnitsData([]);
    }
  }, [session?.user?.id, fetchProfile, fetchDashboardData]);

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
    if (error) {
      setProfileMessage({ type: 'error', text: `저장 실패: ${error.message}` });
      return;
    }

    setProfileMessage({ type: 'success', text: '연락처 및 프로필 정보가 저장되었습니다.' });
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
      setPasswordMessage({ type: 'error', text: `비밀번호 변경 실패: ${error.message}` });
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

    const firstConfirm = window.confirm(
      `정말 회원탈퇴를 진행하시겠습니까?\n\n${roleSummary}`
    );
    if (!firstConfirm) return;

    const typed = window.prompt(
      '탈퇴를 확정하려면 아래에 "회원탈퇴"를 정확히 입력해 주세요.'
    );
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
        text: `회원탈퇴 처리 중 오류가 발생했습니다: ${error.message}`,
      });
      return;
    }

    await supabase.auth.signOut();
    setDeletingAccount(false);
    setShowMyPageModal(false);
    setSession(null);
  }

  function handleShiftMonth(delta) {
    const next = shiftYearMonth(selectedYear, selectedMonth, delta);
    setSelectedYear(next.year);
    setSelectedMonth(next.month);
    setPickerYear(next.year);
  }

  function handleToggleMonthPicker() {
    if (!isMonthPickerOpen) {
      setPickerYear(selectedYear);
      setIsBuildingMenuOpen(false);
    }
    setIsMonthPickerOpen((prev) => !prev);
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
    if (buildings.length > 1) {
      setSelectedBuildingId('all');
    }
    setIsMonthPickerOpen(false);
    setIsBuildingMenuOpen(false);
    setDetailUnit(null);
    setEditingInspection(null);
    setSelectedInvoiceItem(null);
    setPaymentModalItem(null);
    setSmsModalItem(null);
    setShowBuildingModal(false);
    setShowAddUnitModal(false);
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
      const { data, error } = await supabase.auth.signUp({ email, password });
      setAuthSubmitting(false);

      if (error) {
        setAuthError(`회원가입 실패: ${error.message}`);
        return;
      }

      if (data?.session) {
        setSession(data.session);
      } else {
        setAuthNotice('계정이 등록되었습니다. 로그인해 주세요.');
        setAuthMode('login');
      }
      return;
    }

    setAuthSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setAuthSubmitting(false);
    if (error) {
      setAuthError('로그인 실패: 이메일 또는 비밀번호를 확인하세요.');
    }
  }

  async function handleCreateBuilding(e) {
    e.preventDefault();
    if (!newBuildingName.trim() || !session?.user?.id) return;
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
    } else if (error) {
      alert(`건물 등록 오류: ${error.message}`);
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
      alert(`건물 삭제 실패: ${error.message}`);
      return;
    }

    if (selectedBuildingId === building.id) {
      setSelectedBuildingId('all');
    }
    setIsBuildingMenuOpen(false);
    await fetchDashboardData();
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
      setMemberError(error.message);
      return;
    }

    setMemberEmailInput('');
    await fetchDashboardData();
  }

  async function handleRemoveMember(memberId) {
    await supabase.from('building_members').delete().eq('id', memberId);
    await fetchDashboardData();
  }

  function openSmsModal(item) {
    const lease = item.activeLease;
    const payment = item.currentPayment;
    const schedule = getPaymentScheduleInfo(lease, payment, selectedYear, selectedMonth, todayStr);
    const isScheduledRentActive =
      lease?.next_rent_agreed &&
      lease?.next_rent_effective_date &&
      `${currentYearMonth}-01` >= lease.next_rent_effective_date;
    const displayedRent = Number(
      isScheduledRentActive
        ? lease.next_rent_amount || lease.monthly_rent
        : lease?.monthly_rent || 0
    );
    const displayedMaint = Number(
      payment ? payment.maintenance_fee || 0 : lease?.maintenance_fee || 0
    );
    const billed = calcBillingAmounts({
      rent: displayedRent,
      maintenanceFee: displayedMaint,
      vatMode: lease?.vat_mode || 'separate',
    });
    const totalAmount = payment ? Number(payment.total_amount || 0) : billed.totalAmount;

    const initialKey = payment?.is_paid
      ? 'paid_tax'
      : schedule?.isOverdue
      ? 'overdue'
      : 'upcoming';

    const tmpl = SMS_TEMPLATES.find((t) => t.key === initialKey) || SMS_TEMPLATES[0];
    const generatedText = tmpl.build({
      buildingName: item.buildings?.name || '',
      unitNo: item.unit_no,
      companyName: item.tenant?.company_name || '임차인',
      monthLabel: currentMonthLabel,
      totalAmount,
      payDay: schedule?.payDay || null,
      overdueDays: schedule?.overdueDays || 0,
    });

    setSmsModalItem({
      ...item,
      computedTotalAmount: totalAmount,
      scheduleInfo: schedule,
    });
    setSmsTemplateKey(initialKey);
    setSmsBody(generatedText);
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
    setTimeout(() => setSmsCopied(false), 1600);
  }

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
      `대상 호실: ${targets
        .map((u) => `${u.unit_no}(${u.tenant?.company_name || ''})`)
        .join(', ')}`,
    ].join('\n');
    navigator.clipboard.writeText(text);
    setCopiedBroadcast(true);
    setTimeout(() => setCopiedBroadcast(false), 1800);
  }

  function openAddUnitModal() {
    if (buildings.length === 0) {
      setShowBuildingModal(true);
      return;
    }
    const editableBuildings = buildings.filter((b) => {
      if (b.user_id === currentUserId) return true;
      return memberships.some(
        (m) => m.building_id === b.id && m.member_user_id === currentUserId && m.role === 'staff'
      );
    });
    const defaultBuildingId =
      selectedBuildingId !== 'all' && editableBuildings.some((b) => b.id === selectedBuildingId)
        ? selectedBuildingId
        : editableBuildings[0]?.id || buildings[0].id;

    setNewUnitForm({
      building_id: defaultBuildingId,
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
      vat_mode: 'separate',
      is_prepaid: false,
    });
    setShowAddUnitModal(true);
  }

  async function handleCreateUnitAndLease(e) {
    e.preventDefault();
    if (!session?.user?.id || !newUnitForm.building_id || !newUnitForm.unit_no.trim()) return;
    setSavingNewUnit(true);

    const targetBuilding = buildings.find((b) => b.id === newUnitForm.building_id);
    const ownerUserId = targetBuilding?.user_id || session.user.id;
    const isLeased = newUnitForm.unit_status === 'leased';

    const { data: unitRow, error: unitErr } = await supabase
      .from('units')
      .insert({
        user_id: ownerUserId,
        building_id: newUnitForm.building_id,
        unit_no: newUnitForm.unit_no.trim(),
        status: isLeased ? 'leased' : 'vacant',
        memo: newUnitForm.unit_memo.trim() || null,
      })
      .select()
      .single();

    if (unitErr || !unitRow) {
      setSavingNewUnit(false);
      alert(`호실 등록 실패: ${unitErr?.message || '중복된 호실 번호인지 확인해 주세요.'}`);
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
        alert(`임차인 등록 실패: ${tenantErr?.message}`);
        return;
      }

      const rentAmount = Number(newUnitForm.monthly_rent || 0);
      const maintFee = Number(newUnitForm.maintenance_fee || 0);
      const depositAmount = Number(newUnitForm.deposit || 0);
      const payDayNum = newUnitForm.payment_day ? Number(newUnitForm.payment_day) : null;
      const vatMode = newUnitForm.vat_mode || 'separate';
      const contractStart = newUnitForm.contract_date || todayStr;
      const computedEndDate =
        newUnitForm.end_date || addYearsToDateStr(contractStart, 1) || null;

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
          payment_day: payDayNum,
          deposit: depositAmount,
          tenant_phone: newUnitForm.tenant_phone.trim() || null,
          monthly_rent: rentAmount,
          maintenance_fee: maintFee,
          vat_mode: vatMode,
          is_prepaid: newUnitForm.is_prepaid,
          next_rent_agreed: false,
        })
        .select()
        .single();

      if (leaseErr || !leaseRow) {
        setSavingNewUnit(false);
        alert(`계약 등록 실패: ${leaseErr?.message}`);
        return;
      }

      const billed = calcBillingAmounts({
        rent: rentAmount,
        maintenanceFee: maintFee,
        vatMode,
      });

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
    await fetchDashboardData();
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
    let expiring90Count = 0;
    let autoRenewedCount = 0;
    let missingScheduleCount = 0;

    buildingScopedUnits.forEach((item) => {
      if (item.status === 'leased' && item.activeLease) {
        leasedCount += 1;
        const lease = item.activeLease;
        const isScheduledRentActive =
          lease.next_rent_agreed &&
          lease.next_rent_effective_date &&
          `${currentYearMonth}-01` >= lease.next_rent_effective_date;
        const rent = Number(
          isScheduledRentActive ? lease.next_rent_amount || lease.monthly_rent : lease.monthly_rent || 0
        );
        const maint = Number(lease.maintenance_fee || 0);
        const deposit = Number(lease.deposit || 0);
        const billed = calcBillingAmounts({
          rent,
          maintenanceFee: maint,
          vatMode: lease.vat_mode || 'separate',
        });
        const totalBilled = item.currentPayment
          ? Number(item.currentPayment.total_amount || 0)
          : billed.totalAmount;

        totalDeposit += deposit;
        currentTotalRent += rent;
        currentTotalMaint += maint;

        const scheduleInfo = getPaymentScheduleInfo(
          lease,
          item.currentPayment,
          selectedYear,
          selectedMonth,
          todayStr
        );

        const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
        if (renewalInfo?.isAutoRenewed) {
          autoRenewedCount += 1;
        }
        if (renewalInfo && renewalInfo.diffDays <= 90) {
          expiring90Count += 1;
        }

        const isPaid = item.currentPayment
          ? Boolean(item.currentPayment.is_paid)
          : Boolean(lease.is_prepaid);
        if (!item.currentPayment) {
          missingScheduleCount += 1;
        }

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
      expiring90Count,
      autoRenewedCount,
      missingScheduleCount,
    };
  }, [buildingScopedUnits, currentYearMonth, selectedYear, selectedMonth, todayStr]);

  const filteredAndSortedUnits = useMemo(() => {
    const filtered = buildingScopedUnits.filter((item) => {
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
        return item.activeLease?.is_prepaid || item.activeLease?.next_rent_agreed;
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
        return String(a.unit_no).localeCompare(String(b.unit_no), 'ko');
      });
    }

    return filtered;
  }, [buildingScopedUnits, filter, sortBy, selectedYear, selectedMonth, todayStr]);

  async function ensurePaymentRecord(item) {
    if (item.currentPayment) return item.currentPayment;
    if (!item.activeLease?.id || !session?.user?.id) return null;

    const ownerUserId = item.user_id || item.buildings?.user_id || session.user.id;
    const lease = item.activeLease;
    const isEffectiveChange =
      lease.next_rent_agreed &&
      lease.next_rent_effective_date &&
      `${currentYearMonth}-01` >= lease.next_rent_effective_date;

    const baseRent = Number(
      isEffectiveChange ? lease.next_rent_amount || lease.monthly_rent : lease.monthly_rent || 0
    );
    const maintFee = Number(lease.maintenance_fee || 0);
    const vatMode = lease.vat_mode || 'separate';
    const billed = calcBillingAmounts({
      rent: baseRent,
      maintenanceFee: maintFee,
      vatMode,
    });

    const { data, error } = await supabase
      .from('rent_invoices_payments')
      .insert({
        user_id: ownerUserId,
        lease_id: lease.id,
        year_month: currentYearMonth,
        is_paid: Boolean(lease.is_prepaid),
        paid_date: lease.is_prepaid ? lease.move_in_date || todayStr : null,
        paid_amount: lease.is_prepaid ? billed.totalAmount : null,
        supply_amount: billed.supplyAmount,
        vat_amount: billed.vatAmount,
        maintenance_fee: maintFee,
        total_amount: billed.totalAmount,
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

    const confirmed = window.confirm(
      `${currentMonthLabel} 기준으로 청구 항목이 없는 ${targets.length}개 임대 호실의 월세·관리비 스케줄을 한 번에 생성할까요?`
    );
    if (!confirmed) return;

    setBulkProcessing(true);
    const rows = targets.map((item) => {
      const lease = item.activeLease;
      const ownerUserId = item.user_id || item.buildings?.user_id || session.user.id;
      const isEffectiveChange =
        lease.next_rent_agreed &&
        lease.next_rent_effective_date &&
        `${currentYearMonth}-01` >= lease.next_rent_effective_date;
      const baseRent = Number(
        isEffectiveChange ? lease.next_rent_amount || lease.monthly_rent : lease.monthly_rent || 0
      );
      const maintFee = Number(lease.maintenance_fee || 0);
      const vatMode = lease.vat_mode || 'separate';
      const billed = calcBillingAmounts({
        rent: baseRent,
        maintenanceFee: maintFee,
        vatMode,
      });

      return {
        user_id: ownerUserId,
        lease_id: lease.id,
        year_month: currentYearMonth,
        is_paid: Boolean(lease.is_prepaid),
        paid_date: lease.is_prepaid ? lease.move_in_date || todayStr : null,
        paid_amount: lease.is_prepaid ? billed.totalAmount : null,
        supply_amount: billed.supplyAmount,
        vat_amount: billed.vatAmount,
        maintenance_fee: maintFee,
        total_amount: billed.totalAmount,
        tax_invoice_status: lease.is_prepaid ? 'prepaid_skip' : 'unissued',
      };
    });

    const { error } = await supabase.from('rent_invoices_payments').insert(rows);
    setBulkProcessing(false);
    if (error) {
      alert(`일괄 스케줄 생성 실패: ${error.message}`);
      return;
    }
    await fetchDashboardData();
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

    const confirmed = window.confirm(
      `${currentMonthLabel} 미납 ${unpaidItems.length}개 호실을 오늘(${todayStr}) 입금완료로 일괄 처리할까요?`
    );
    if (!confirmed) return;

    setBulkProcessing(true);
    for (const item of unpaidItems) {
      const payment = await ensurePaymentRecord(item);
      if (payment) {
        await supabase
          .from('rent_invoices_payments')
          .update({
            is_paid: true,
            paid_date: todayStr,
            paid_amount: payment.total_amount,
          })
          .eq('id', payment.id);
      }
    }
    setBulkProcessing(false);
    await fetchDashboardData();
  }

  async function handleEndLeaseToVacant() {
    if (!detailUnit?.activeLease?.id || !canEditData) return;
    const confirmed = window.confirm(
      `${detailUnit.unit_no} (${detailUnit.tenant?.company_name || '임차인'}) 계약을 종료하고 공실로 전환할까요?\n\n과거 계약·수납·점검·중개 기록은 그대로 보존되며, 추후 새 계약을 바로 등록할 수 있습니다.`
    );
    if (!confirmed) return;

    setEndingLease(true);
    await supabase
      .from('leases')
      .update({
        status: 'ended',
        end_date: editForm.end_date || todayStr,
      })
      .eq('id', detailUnit.activeLease.id);

    await supabase
      .from('units')
      .update({ status: 'vacant' })
      .eq('id', detailUnit.id);

    setEndingLease(false);
    setDetailUnit(null);
    await fetchDashboardData();
  }

  async function handleOpenPaymentModal(item) {
    if (!canEditData) return;
    const payment = await ensurePaymentRecord(item);
    if (!payment) return;
    setPaymentModalItem({ ...item, currentPayment: payment });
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

    const { error } = await supabase
      .from('rent_invoices_payments')
      .update({
        is_paid: true,
        paid_date: paidDateInput,
        paid_amount: finalPaidAmount,
      })
      .eq('id', paymentModalItem.currentPayment.id);

    setSavingPayment(false);
    if (!error) {
      const updatedItem = {
        ...paymentModalItem,
        currentPayment: {
          ...paymentModalItem.currentPayment,
          is_paid: true,
          paid_date: paidDateInput,
          paid_amount: finalPaidAmount,
        },
      };
      setPaymentModalItem(null);
      await fetchDashboardData();
      if (paymentModalItem.currentPayment.tax_invoice_status === 'unissued') {
        openTaxModal(updatedItem);
      }
    }
  }

  async function handleCancelPayment() {
    if (!paymentModalItem?.currentPayment) return;
    setSavingPayment(true);

    const { error } = await supabase
      .from('rent_invoices_payments')
      .update({
        is_paid: false,
        paid_date: null,
        paid_amount: null,
      })
      .eq('id', paymentModalItem.currentPayment.id);

    setSavingPayment(false);
    if (!error) {
      setPaymentModalItem(null);
      await fetchDashboardData();
    }
  }

  async function openTaxModal(item) {
    const payment = await ensurePaymentRecord(item);
    setSelectedInvoiceItem({ ...item, currentPayment: payment });
    setEditableTaxEmail(item.tenant?.tax_email || '');
    setIssuedDateInput(payment?.tax_invoice_issued_date || todayStr);
    setCopiedField('');
  }

  function copyText(label, text) {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    setCopiedField(label);
    setTimeout(() => setCopiedField(''), 1500);
  }

  function copyAllTaxPayload(item) {
    const t = item.tenant;
    const p = item.currentPayment;
    const buildingLabel = item.buildings?.name ? `[${item.buildings.name}] ` : '';
    const summaryText = [
      `[${APP_NAME} 전자세금계산서 발행정보 - ${buildingLabel}${item.unit_no}]`,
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
  }

  async function handleConfirmTaxIssued() {
    if (!selectedInvoiceItem?.currentPayment || !canEditData) return;
    setSubmitting(true);

    if (
      selectedInvoiceItem.tenant?.id &&
      editableTaxEmail.trim() !== (selectedInvoiceItem.tenant.tax_email || '')
    ) {
      await supabase
        .from('tenants')
        .update({ tax_email: editableTaxEmail.trim() || null })
        .eq('id', selectedInvoiceItem.tenant.id);
    }

    const { error } = await supabase
      .from('rent_invoices_payments')
      .update({
        tax_invoice_status: 'issued',
        tax_invoice_issued_date: issuedDateInput || todayStr,
      })
      .eq('id', selectedInvoiceItem.currentPayment.id);

    setSubmitting(false);
    if (!error) {
      setSelectedInvoiceItem(null);
      await fetchDashboardData();
    }
  }

  async function openDetailModal(item, initialTab = 'info') {
    setDetailUnit(item);
    setDetailTab(initialTab);
    setEditingInspection(null);
    setEditForm({
      company_name: item.tenant?.company_name || '',
      tenant_name: item.tenant?.tenant_name || '',
      tenant_phone: item.resolvedPhone || item.activeLease?.tenant_phone || '',
      business_reg_no: item.tenant?.business_reg_no || '',
      tax_email: item.tenant?.tax_email || '',
      contact_note: item.tenant?.contact_note || '',
      payment_day: item.activeLease?.payment_day ? String(item.activeLease.payment_day) : '',
      deposit: item.activeLease?.deposit || 0,
      monthly_rent: item.activeLease?.monthly_rent || 0,
      maintenance_fee: item.activeLease?.maintenance_fee || 0,
      vat_mode: item.activeLease?.vat_mode || 'separate',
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
    if (!detailUnit || !canEditData) return;
    setSavingDetail(true);

    await supabase
      .from('units')
      .update({ memo: editForm.unit_memo.trim() || null })
      .eq('id', detailUnit.id);

    if (detailUnit.tenant?.id) {
      await supabase
        .from('tenants')
        .update({
          company_name: editForm.company_name.trim(),
          tenant_name: editForm.tenant_name.trim(),
          business_reg_no: editForm.business_reg_no.trim() || null,
          tax_email: editForm.tax_email.trim() || null,
          contact_note: editForm.contact_note.trim() || null,
        })
        .eq('id', detailUnit.tenant.id);
    }

    if (detailUnit.activeLease?.id) {
      const newRent = Number(editForm.monthly_rent || 0);
      const newMaint = Number(editForm.maintenance_fee || 0);
      const newDeposit = Number(editForm.deposit || 0);
      const newPayDay = editForm.payment_day ? Number(editForm.payment_day) : null;
      const newVatMode = editForm.vat_mode || 'separate';

      await supabase
        .from('leases')
        .update({
          payment_day: newPayDay,
          deposit: newDeposit,
          tenant_phone: editForm.tenant_phone.trim() || null,
          monthly_rent: newRent,
          maintenance_fee: newMaint,
          vat_mode: newVatMode,
          contract_date: editForm.contract_date || detailUnit.activeLease.contract_date,
          end_date: editForm.end_date || null,
          special_terms: editForm.special_terms.trim() || null,
        })
        .eq('id', detailUnit.activeLease.id);

      if (detailUnit.currentPayment && !detailUnit.currentPayment.is_paid) {
        const billed = calcBillingAmounts({
          rent: newRent,
          maintenanceFee: newMaint,
          vatMode: newVatMode,
        });
        await supabase
          .from('rent_invoices_payments')
          .update({
            supply_amount: billed.supplyAmount,
            vat_amount: billed.vatAmount,
            maintenance_fee: newMaint,
            total_amount: billed.totalAmount,
          })
          .eq('id', detailUnit.currentPayment.id);
      }
    }

    setSavingDetail(false);
    await fetchDashboardData();
    setDetailUnit(null);
  }

  // 계약·입·퇴실 사진 다중 업로드
  async function handleUploadInspection(e) {
    e.preventDefault();
    if (!detailUnit || photoFiles.length === 0 || !session?.user?.id || !canEditData) return;
    setUploadingPhoto(true);

    const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;
    const baseTitle =
      photoTitle.trim() ||
      (photoStage === 'contract' ? '임대차 계약서·특약' : '현장 점검 사진');
    const rowsToInsert = [];

    for (let i = 0; i < photoFiles.length; i += 1) {
      const file = photoFiles[i];
      const ext = file.name.split('.').pop() || 'jpg';
      const filePath = `${ownerUserId}/${detailUnit.id}/${photoStage}_${Date.now()}_${i}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('unit-inspections')
        .upload(filePath, file);

      if (uploadError) {
        alert(`사진 업로드 실패 (${file.name}): ${uploadError.message}`);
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

    if (rowsToInsert.length > 0) {
      const { error: insertError } = await supabase
        .from('unit_inspections')
        .insert(rowsToInsert);

      if (insertError) {
        alert(`DB 저장 실패: ${insertError.message}`);
      }
    }

    setPhotoTitle('');
    setPhotoMemo('');
    setPhotoFiles([]);
    setUploadingPhoto(false);
    await fetchInspections(detailUnit.id);
  }

  // 기존 사진 항목 수정 시작
  function startEditInspection(insp) {
    setEditingInspection(insp);
    setEditInspForm({
      stage: insp.stage || 'move_in',
      title: insp.title || '',
      memo: insp.memo || '',
      newFile: null,
    });
  }

  // 기존 사진 항목 수정 저장 (구분·제목·메모·사진 교체)
  async function handleUpdateInspection(e) {
    e.preventDefault();
    if (!detailUnit || !editingInspection || !session?.user?.id || !canEditData) return;
    setSavingInspectionEdit(true);

    let nextPhotoUrl = editingInspection.photo_url;

    if (editInspForm.newFile) {
      const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;
      const ext = editInspForm.newFile.name.split('.').pop() || 'jpg';
      const filePath = `${ownerUserId}/${detailUnit.id}/${editInspForm.stage}_${Date.now()}_edit.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('unit-inspections')
        .upload(filePath, editInspForm.newFile);

      if (uploadError) {
        alert(`사진 교체 실패: ${uploadError.message}`);
        setSavingInspectionEdit(false);
        return;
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

    setSavingInspectionEdit(false);
    if (updateError) {
      alert(`수정 저장 실패: ${updateError.message}`);
      return;
    }

    setEditingInspection(null);
    await fetchInspections(detailUnit.id);
  }

  async function handleDeleteInspection(inspId) {
    if (!detailUnit || !canEditData) return;
    await supabase.from('unit_inspections').delete().eq('id', inspId);
    if (editingInspection?.id === inspId) {
      setEditingInspection(null);
    }
    await fetchInspections(detailUnit.id);
  }

  async function handleAddBrokerListing(e) {
    e.preventDefault();
    if (!detailUnit || !brokerForm.broker_name.trim() || !session?.user?.id || !canEditData) return;

    const ownerUserId = detailUnit.user_id || detailUnit.buildings?.user_id || session.user.id;

    await supabase.from('broker_listings').insert({
      user_id: ownerUserId,
      unit_id: detailUnit.id,
      listing_type: brokerForm.listing_type,
      broker_name: brokerForm.broker_name.trim(),
      broker_contact: brokerForm.broker_contact.trim() || null,
      asking_deposit: brokerForm.asking_deposit ? Number(brokerForm.asking_deposit) : null,
      asking_rent: brokerForm.asking_rent ? Number(brokerForm.asking_rent) : null,
      asking_price: brokerForm.asking_price ? Number(brokerForm.asking_price) : null,
      status: 'active',
      memo: brokerForm.memo.trim() || null,
    });

    setBrokerForm({
      listing_type: 'lease',
      broker_name: '',
      broker_contact: '',
      asking_deposit: '',
      asking_rent: '',
      asking_price: '',
      memo: '',
    });
    await fetchBrokerListings(detailUnit.id);
  }

  async function handleToggleListingStatus(listing) {
    if (!canEditData) return;
    const nextStatus = listing.status === 'active' ? 'closed' : 'active';
    await supabase
      .from('broker_listings')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', listing.id);
    if (detailUnit) await fetchBrokerListings(detailUnit.id);
  }

  const currentBuildingMembers = useMemo(() => {
    return memberships.filter((m) => m.building_id === memberBuildingId);
  }, [memberships, memberBuildingId]);

  const detailRenewalInfo = useMemo(() => {
    return getLeaseRenewalInfo(detailUnit?.activeLease, todayStr);
  }, [detailUnit?.activeLease, todayStr]);

  // 로그인 / 회원가입 화면
  if (!session) {
    return (
      <div translate="no" className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <form
          onSubmit={handleAuthSubmit}
          className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4"
        >
          <div>
            <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
              <Building2 className="w-5 h-5 text-blue-600" />
              <span>{APP_NAME}</span>
            </div>
            <div className="text-xs font-medium text-blue-600 mt-1">{APP_TAGLINE}</div>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
                setAuthNotice('');
              }}
              className={`py-2.5 rounded-lg transition ${
                authMode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthError('');
                setAuthNotice('');
              }}
              className={`py-2.5 rounded-lg flex items-center justify-center gap-1 transition ${
                authMode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>회원가입</span>
            </button>
          </div>

          <p className="text-xs text-slate-500">
            {authMode === 'login'
              ? '임대인 또는 업무 대행 계정의 이메일·비밀번호로 로그인하세요.'
              : '새 계정을 만들면 내 건물·호실 관리 또는 임대인의 업무 대행 연결이 가능합니다.'}
          </p>

          {authError && (
            <div className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{authError}</div>
          )}
          {authNotice && (
            <div className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded-lg">
              {authNotice}
            </div>
          )}

          <input
            type="email"
            placeholder="이메일 주소"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="password"
            placeholder={authMode === 'signup' ? '비밀번호 (6자 이상)' : '비밀번호'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {authMode === 'signup' && (
            <input
              type="password"
              placeholder="비밀번호 확인"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}

          <button
            type="submit"
            disabled={authSubmitting}
            className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition"
          >
            {authSubmitting
              ? '처리 중...'
              : authMode === 'login'
              ? '로그인'
              : '계정 만들기'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div translate="no" className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-wrap">
            <button
              type="button"
              onClick={handleGoHome}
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
                  onClick={() => handleShiftMonth(-1)}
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
                  onClick={() => handleShiftMonth(1)}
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
                    <span className="text-sm font-extrabold text-slate-900">
                      {pickerYear}년
                    </span>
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
                      const isSelected =
                        pickerYear === selectedYear && m === selectedMonth;
                      const isToday =
                        pickerYear === todayYear && m === todayMonth;

                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleSelectPickerMonth(m)}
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
                      onClick={handleJumpToTodayMonth}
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
              onClick={handleOpenMyPage}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              title="마이페이지"
            >
              <User className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">마이페이지</span>
            </button>
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition"
              title="로그아웃"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 본문 영역 */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-5">
        {isViewerOnly && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-2.5 text-xs flex items-center gap-2">
            <Eye className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              현재 <strong>조회 전용</strong> 대리인 권한으로 접속 중입니다. 데이터 수정·수납·사진 등록은 건물 소유자 또는 실무 작성 권한 계정에서 가능합니다.
            </span>
          </div>
        )}

        {/* 건물 선택 & 빠른 관리 바 */}
        {buildings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h1 className="text-base font-bold text-slate-900">등록된 건물이 없습니다</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                첫 건물을 등록해 호실과 월세 수납을 관리해 보세요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBuildingModal(true)}
              className="min-h-[40px] px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition"
            >
              + 첫 건물 등록
            </button>
          </div>
        ) : (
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
                          setIsMonthPickerOpen(false);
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
                              const unitCount = unitsData.filter(
                                (u) => u.building_id === b.id
                              ).length;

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
                                        <span className="text-xs font-extrabold truncate">
                                          {b.name}
                                        </span>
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
                                        handleDeleteBuilding(b);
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
                                setShowBuildingModal(true);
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
                          onClick={() => handleDeleteBuilding(activeBuilding)}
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
                onClick={() => setShowBuildingModal(true)}
                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>건물 추가</span>
              </button>

              {canEditData && (
                <button
                  type="button"
                  onClick={openAddUnitModal}
                  className="min-h-[38px] inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>호실·계약 추가</span>
                </button>
              )}

              {ownedBuildings.length > 0 && (
                <button
                  type="button"
                  onClick={openMembersModal}
                  className="min-h-[38px] inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl transition"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    대리인
                    {memberships.filter((m) => m.owner_user_id === currentUserId).length > 0
                      ? ` (${memberships.filter((m) => m.owner_user_id === currentUserId).length})`
                      : ''}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* KPI 요약 바 + 수납 비율 게이지 */}
        <div className="space-y-2.5 sm:space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex sm:block items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-slate-500">임대 현황 · 보증금</div>
                <div className="text-lg sm:text-xl font-extrabold mt-0.5 sm:mt-1">
                  {summary.leasedCount}개 호실
                  {summary.totalDeposit > 0 && (
                    <span className="text-xs sm:text-sm font-bold text-slate-600 ml-1.5">
                      · 보증금 {(summary.totalDeposit / 10000).toLocaleString()}만
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs text-emerald-600 font-semibold sm:mt-1 text-right sm:text-left">
                공실 {summary.vacantCount}개 · 묵시적갱신 {summary.autoRenewedCount}개
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex sm:block items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-slate-500">{currentMonthLabel} 월세</div>
                <div className="text-lg sm:text-xl font-extrabold mt-0.5 sm:mt-1 text-blue-700">
                  {(summary.currentTotalRent / 10000).toLocaleString()}만 원
                </div>
              </div>
              <div className="text-xs text-slate-500 font-medium sm:mt-1 text-right sm:text-left">
                관리비 {(summary.currentTotalMaint / 10000).toLocaleString()}만 원 별도
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex sm:block items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-slate-500">{shortMonthLabel} 할 일</div>
                <div className="text-lg sm:text-xl font-extrabold mt-0.5 sm:mt-1 text-amber-600">
                  미납 {summary.unpaidCount} · 발행 {summary.unissuedTaxCount}
                </div>
              </div>
              <div className="text-xs text-slate-400 sm:mt-1 text-right sm:text-left">
                {summary.overdueCount > 0 ? (
                  <span className="text-rose-600 font-bold">
                    납부일 경과 {summary.overdueCount}건
                  </span>
                ) : (
                  `만기 90일내 ${summary.expiring90Count}개`
                )}
              </div>
            </div>
          </div>

          {summary.leasedCount > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700">
                  {currentMonthLabel} 수납 현황 (VAT 포함 청구 기준)
                </span>
                <span className="font-bold text-emerald-700">
                  수납률 {summary.paidPct}% ({summary.paidCount}/{summary.leasedCount}호실)
                </span>
              </div>

              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                {summary.paidPct > 0 && (
                  <div
                    style={{ width: `${summary.paidPct}%` }}
                    className="bg-emerald-500 h-full transition-all"
                  />
                )}
                {summary.scheduledPct > 0 && (
                  <div
                    style={{ width: `${summary.scheduledPct}%` }}
                    className="bg-amber-400 h-full transition-all"
                  />
                )}
                {summary.overduePct > 0 && (
                  <div
                    style={{ width: `${summary.overduePct}%` }}
                    className="bg-rose-500 h-full transition-all"
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] pt-0.5">
                <div className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>완납</span>
                  <strong className="text-slate-900">
                    {(summary.paidAmountSum / 10000).toLocaleString()}만
                  </strong>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                  <span>예정·대기</span>
                  <strong className="text-slate-900">
                    {(summary.scheduledAmountSum / 10000).toLocaleString()}만
                  </strong>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  <span>납부일 경과</span>
                  <strong className="text-rose-700">
                    {(summary.overdueAmountSum / 10000).toLocaleString()}만
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 일괄 처리 & 공지 복사 액션 바 */}
        {buildingScopedUnits.length > 0 && (
          <div className="flex items-center justify-between gap-2.5 flex-wrap bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-xs">
            <div className="text-slate-600 font-medium">
              {canEditData
                ? summary.missingScheduleCount > 0
                  ? `미생성 청구 스케줄 ${summary.missingScheduleCount}건`
                  : `${currentMonthLabel} 청구 스케줄 준비 완료`
                : `${currentMonthLabel} 운영 현황`}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleCopyAllNoticeList}
                className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {copiedBroadcast ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>공지 문구 복사됨</span>
                  </>
                ) : (
                  <>
                    <Megaphone className="w-3.5 h-3.5 text-slate-600" />
                    <span>입주사 공지 문구 복사</span>
                  </>
                )}
              </button>

              {canEditData && summary.missingScheduleCount > 0 && (
                <button
                  type="button"
                  onClick={handleBulkGenerateSchedule}
                  disabled={bulkProcessing}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 transition disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{shortMonthLabel} 일괄 생성</span>
                </button>
              )}
              {canEditData && summary.unpaidCount > 0 && (
                <button
                  type="button"
                  onClick={handleBulkMarkPaid}
                  disabled={bulkProcessing}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition disabled:opacity-50"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>미납 일괄 입금</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 필터 탭 & 정렬 전환 */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {[
              { key: 'all', label: `전체 (${buildingScopedUnits.length})` },
              { key: 'overdue', label: `납부일 경과 (${summary.overdueCount})` },
              { key: 'unpaid', label: `입금대기 (${summary.unpaidCount})` },
              { key: 'tax_needed', label: `계산서 발행필요 (${summary.unissuedTaxCount})` },
              { key: 'expiring_90', label: `만기 90일내 (${summary.expiring90Count})` },
              { key: 'auto_renewed', label: `묵시적 갱신 (${summary.autoRenewedCount})` },
              { key: 'special', label: '인상예정·선입금' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`min-h-[36px] px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  filter === tab.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) => (prev === 'unit_no' ? 'payment_day' : 'unit_no'))
            }
            className={`min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border transition shrink-0 ${
              sortBy === 'payment_day'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
            title="호실 번호순 / 납부일·연체순 전환"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>{sortBy === 'payment_day' ? '납부일·연체순' : '호실순'}</span>
          </button>
        </div>

        {/* 호실 카드 그리드 */}
        {loading ? (
          <div className="text-center py-12 text-sm text-slate-400">
            {currentMonthLabel} 데이터 불러오는 중...
          </div>
        ) : filteredAndSortedUnits.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
            <div className="text-sm font-semibold text-slate-700">표시할 호실이 없습니다</div>
            <p className="text-xs text-slate-400">
              {buildings.length === 0
                ? '먼저 관리할 건물을 등록하거나 임대인에게 업무 대행 초대를 받아 보세요.'
                : '새 호실과 임차인 계약을 등록해 관리를 시작하세요.'}
            </p>
            {canEditData && (
              <button
                type="button"
                onClick={buildings.length === 0 ? () => setShowBuildingModal(true) : openAddUnitModal}
                className="min-h-[42px] inline-flex items-center gap-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{buildings.length === 0 ? '첫 건물 등록하기' : '신규 호실·계약 추가'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
            {filteredAndSortedUnits.map((item) => {
              const lease = item.activeLease;
              const tenant = item.tenant;
              const payment = item.currentPayment;
              const isItemDelegated = item.user_id && item.user_id !== currentUserId;
              const renewalInfo = getLeaseRenewalInfo(lease, todayStr);
              const scheduleInfo = getPaymentScheduleInfo(
                lease,
                payment,
                selectedYear,
                selectedMonth,
                todayStr
              );

              const isScheduledRentActive =
                lease?.next_rent_agreed &&
                lease?.next_rent_effective_date &&
                `${currentYearMonth}-01` >= lease.next_rent_effective_date;
              const displayedRent = Number(
                isScheduledRentActive
                  ? lease.next_rent_amount || lease.monthly_rent
                  : lease?.monthly_rent || 0
              );
              const displayedMaint = Number(
                payment ? payment.maintenance_fee || 0 : lease?.maintenance_fee || 0
              );
              const vatMode = lease?.vat_mode || 'separate';
              const computedBilling = calcBillingAmounts({
                rent: displayedRent,
                maintenanceFee: displayedMaint,
                vatMode,
              });
              const displayedTotalWithVat = payment
                ? Number(payment.total_amount || 0)
                : computedBilling.totalAmount;

              const ddayBadgeClass =
                renewalInfo?.tier === 'd30'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : renewalInfo?.tier === 'd60'
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-orange-50 text-orange-700 border border-orange-200';

              const cleanTelHref = item.resolvedPhone
                ? `tel:${item.resolvedPhone.replace(/[^0-9+]/g, '')}`
                : '';

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-3">
                    {(selectedBuildingId === 'all' && buildings.length > 1 && item.buildings?.name) ||
                    isItemDelegated ? (
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        {selectedBuildingId === 'all' &&
                        buildings.length > 1 &&
                        item.buildings?.name ? (
                          <span className="font-medium text-slate-400 flex items-center gap-1 truncate">
                            <Building2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">{item.buildings.name}</span>
                          </span>
                        ) : (
                          <span />
                        )}
                        {isItemDelegated && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-indigo-50 text-indigo-700 shrink-0">
                            <Briefcase className="w-2.5 h-2.5" />
                            <span>업무 대행 중</span>
                          </span>
                        )}
                      </div>
                    ) : null}

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-base font-extrabold text-slate-900 shrink-0">
                            {item.unit_no}
                          </span>
                          <span className="text-sm font-bold text-slate-800 truncate">
                            {tenant?.company_name || '공실'}
                          </span>
                          {tenant?.tenant_name && (
                            <span className="text-xs text-slate-500 truncate">
                              · {tenant.tenant_name}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                          {scheduleInfo?.isOverdue && (
                            <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                              미납 {scheduleInfo.overdueDays}일 경과
                            </span>
                          )}
                          {scheduleInfo?.hasPayDay && !scheduleInfo.isOverdue && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-slate-100 text-slate-700">
                              매월 {scheduleInfo.payDay}일
                            </span>
                          )}
                          {renewalInfo?.isAutoRenewed && (
                            <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-teal-50 text-teal-700 border border-teal-200">
                              묵시적 갱신 ({renewalInfo.renewalCount}차)
                            </span>
                          )}
                          {renewalInfo && renewalInfo.tier && (
                            <span
                              className={`px-2 py-0.5 text-[11px] font-bold rounded-md ${ddayBadgeClass}`}
                            >
                              만기 {renewalInfo.ddayLabel}
                            </span>
                          )}
                          {lease?.is_prepaid && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold bg-purple-50 text-purple-700 rounded-md">
                              선입금
                            </span>
                          )}
                          {lease?.next_rent_agreed && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-blue-700 rounded-md">
                              {isScheduledRentActive ? '인상적용중' : '인상예정'}
                            </span>
                          )}
                          {!lease && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-md">
                              공실
                            </span>
                          )}
                        </div>

                        {lease && (
                          <div className="flex items-center gap-1.5 flex-wrap mt-2">
                            {cleanTelHref ? (
                              <a
                                href={cleanTelHref}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                                title={formatPhoneDisplay(item.resolvedPhone)}
                              >
                                <Phone className="w-3 h-3 text-slate-600" />
                                <span>전화</span>
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openDetailModal(item, 'info')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 hover:bg-slate-100 text-slate-400 border border-dashed border-slate-200 transition"
                              >
                                <Phone className="w-3 h-3" />
                                <span>연락처 등록</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openSmsModal(item)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                                scheduleInfo?.isOverdue
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                  : 'bg-blue-50 hover:bg-blue-100 text-blue-700'
                              }`}
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>안내 문자</span>
                            </button>
                          </div>
                        )}

                        {tenant?.contact_note && (
                          <div className="text-[11px] text-amber-700 mt-1.5 line-clamp-1">
                            * {tenant.contact_note}
                          </div>
                        )}
                        {item.memo && (
                          <div className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                            메모: {item.memo}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openDetailModal(item, 'info')}
                        className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition shrink-0"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>상세</span>
                      </button>
                    </div>

                    {lease && (
                      <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 flex-wrap">
                          <span className="text-slate-500 shrink-0">
                            월세 ({vatMode === 'inclusive' ? 'VAT 포함' : 'VAT 별도'})
                          </span>
                          <div className="text-right">
                            <span className="font-extrabold text-sm text-slate-900">
                              {(displayedRent / 10000).toLocaleString()}만 원
                            </span>
                            {displayedMaint > 0 && (
                              <span className="text-slate-600 font-semibold">
                                {' '}
                                + 관리비 {(displayedMaint / 10000).toLocaleString()}만
                              </span>
                            )}
                            <span className="text-slate-400 font-normal block sm:inline">
                              {' '}
                              ({displayedTotalWithVat.toLocaleString()}원)
                            </span>
                          </div>
                        </div>

                        {Number(lease.deposit || 0) > 0 && (
                          <div className="flex items-center justify-between text-slate-500">
                            <span>보증금</span>
                            <span className="font-semibold text-slate-700">
                              {(Number(lease.deposit) / 10000).toLocaleString()}만 원
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-slate-500 flex-wrap gap-1 pt-0.5">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              계약 {lease.contract_date} ~{' '}
                              {renewalInfo?.effectiveEndStr || lease.end_date || '-'}
                            </span>
                          </span>
                          {lease.move_in_date && (
                            <span className="text-purple-700 font-medium">
                              입주 {lease.move_in_date}
                            </span>
                          )}
                        </div>

                        {renewalInfo?.isAutoRenewed && (
                          <div className="text-[11px] text-teal-700 font-medium pt-0.5">
                            1년 단위 자동연장 적용 중 (최초 만기 {renewalInfo.baseEndStr})
                          </div>
                        )}

                        {lease.next_rent_agreed && (
                          <div className="flex items-center gap-1.5 text-blue-700 font-medium pt-1.5 border-t border-slate-200/70">
                            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                            <span className="line-clamp-1">
                              {lease.next_rent_effective_date}부터{' '}
                              {(lease.next_rent_amount / 10000).toLocaleString()}만 원 인상 합의
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {lease && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleOpenPaymentModal(item)}
                        disabled={!canEditData}
                        className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                          payment?.is_paid
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                        } disabled:opacity-60`}
                      >
                        {payment?.is_paid ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span className="truncate">
                              {lease?.is_prepaid
                                ? `선입금 완료 (${payment.paid_date || ''})`
                                : `입금완료 (${payment.paid_date || '완료'})`}
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4 shrink-0" />
                            <span className="truncate">{shortMonthLabel} 입금확인</span>
                          </>
                        )}
                      </button>

                      {payment?.tax_invoice_status === 'issued' ? (
                        <button
                          type="button"
                          onClick={() => openTaxModal(item)}
                          className="min-h-[42px] flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">
                            계산서 완료 ({payment.tax_invoice_issued_date})
                          </span>
                        </button>
                      ) : payment?.tax_invoice_status === 'prepaid_skip' ? (
                        <button
                          type="button"
                          onClick={() => openTaxModal(item)}
                          className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                        >
                          <span className="truncate">선입금 정산 (계산서 확인)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openTaxModal(item)}
                          className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                            payment?.is_paid
                              ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {payment?.is_paid ? '세금계산서 발행' : '계산서 정보 확인'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* 안내 문자 템플릿 모달 */}
      {smsModalItem && (
        <div
          translate="no"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-blue-600">
                  {APP_NAME} · 안내 문자 템플릿
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  {smsModalItem.unit_no} · {smsModalItem.tenant?.company_name || '임차인'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSmsModalItem(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl text-xs">
              <span className="text-slate-500">수신 연락처</span>
              <span className="font-bold text-slate-900">
                {smsModalItem.resolvedPhone
                  ? formatPhoneDisplay(smsModalItem.resolvedPhone)
                  : '연락처 미등록 (상세에서 입력 가능)'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {SMS_TEMPLATES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => handleSelectSmsTemplate(t.key)}
                  className={`py-2 px-2.5 rounded-xl font-semibold border transition text-left ${
                    smsTemplateKey === t.key
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                발송 문구 (필요시 계좌번호 등을 직접 수정하세요)
              </label>
              <textarea
                rows={6}
                value={smsBody}
                onChange={(e) => setSmsBody(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs leading-relaxed border border-slate-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopySmsBody}
                className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
              >
                {smsCopied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>문구 복사됨!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>문구 복사 (카톡용)</span>
                  </>
                )}
              </button>

              <a
                href={`sms:${(smsModalItem.resolvedPhone || '').replace(
                  /[^0-9+]/g,
                  ''
                )}?body=${encodeURIComponent(smsBody)}`}
                className="min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
              >
                <Send className="w-4 h-4" />
                <span>문자 앱으로 보내기</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 마이페이지 모달 */}
      {showMyPageModal && (
        <div
          translate="no"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
                <h2 className="text-lg font-bold text-slate-900">마이페이지</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowMyPageModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3.5 text-xs space-y-1.5">
              <div className="text-slate-500">로그인 계정</div>
              <div className="font-bold text-slate-900 text-sm">{session?.user?.email}</div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-1">
                <span>보유 건물 {ownedBuildings.length}개</span>
                <span>·</span>
                <span>업무 대행 중 {delegatedBuildings.length}개</span>
              </div>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="border border-slate-200 rounded-2xl p-4 space-y-3 text-xs"
            >
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                <User className="w-4 h-4 text-blue-600" />
                <span>개인정보 수정</span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">표시 이름 (선택)</label>
                <input
                  type="text"
                  placeholder="예: 홍길동 임대인"
                  value={profileForm.display_name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, display_name: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>연락처 (휴대폰 번호)</span>
                  </span>
                </label>
                <input
                  type="tel"
                  placeholder="010-0000-0000"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {profileMessage.text && (
                <div
                  className={`p-2.5 rounded-xl font-medium ${
                    profileMessage.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-red-50 text-red-600'
                  }`}
                >
                  {profileMessage.text}
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full min-h-[42px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-xl transition"
              >
                {savingProfile ? '저장 중...' : '개인정보 저장'}
              </button>
            </form>

            <form
              onSubmit={handleChangePassword}
              className="border border-slate-200 rounded-2xl p-4 space-y-3 text-xs"
            >
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                <Lock className="w-4 h-4 text-slate-700" />
                <span>비밀번호 변경</span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">새 비밀번호 *</label>
                <input
                  type="password"
                  placeholder="6자 이상 입력"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">새 비밀번호 확인 *</label>
                <input
                  type="password"
                  placeholder="새 비밀번호 한 번 더 입력"
                  value={newPasswordConfirm}
                  onChange={(e) => setNewPasswordConfirm(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {passwordMessage.text && (
                <div
                  className={`p-2.5 rounded-xl font-medium ${
                    passwordMessage.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-red-50 text-red-600'
                  }`}
                >
                  {passwordMessage.text}
                </div>
              )}

              <button
                type="submit"
                disabled={savingPassword}
                className="w-full min-h-[42px] py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-xl transition"
              >
                {savingPassword ? '변경 중...' : '비밀번호 변경하기'}
              </button>
            </form>

            <div className="border border-rose-200 bg-rose-50/40 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="font-bold text-rose-700 text-sm">회원탈퇴</div>
              <p className="text-slate-600 leading-relaxed">
                {ownedBuildings.length > 0
                  ? `보유 건물 ${ownedBuildings.length}개의 데이터가 함께 삭제됩니다. 퇴사 직원 권한 해제는 상단 '대리인' 메뉴에서 먼저 진행할 수 있습니다.`
                  : '계정 삭제 시 로그인이 즉시 종료되며, 임대인이 관리 중인 건물·호실 데이터는 유지됩니다.'}
              </p>

              {accountMessage.text && (
                <div
                  className={`p-2.5 rounded-xl font-medium ${
                    accountMessage.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-red-50 text-red-600'
                  }`}
                >
                  {accountMessage.text}
                </div>
              )}

              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deletingAccount}
                className="w-full min-h-[40px] py-2 bg-white hover:bg-rose-50 disabled:opacity-50 text-rose-600 border border-rose-300 font-bold rounded-xl transition cursor-pointer"
              >
                {deletingAccount ? '탈퇴 처리 중...' : '회원탈퇴'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 실무 대리인 관리 모달 */}
      {showMembersModal && (
        <div
          translate="no"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-indigo-600">
                  {APP_NAME} · 공동 운영 권한
                </span>
                <h2 className="text-lg font-bold text-slate-900">경리·실무 대리인 관리</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowMembersModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              경리 담당자나 가족·대리인이 먼저 <strong>임대체크</strong>에 회원가입한 뒤, 가입
              이메일을 아래에 등록하면 해당 건물의 업무 대행 권한이 부여됩니다.
            </p>

            <form
              onSubmit={handleAddMember}
              className="bg-slate-50 p-3.5 rounded-2xl space-y-2.5 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">대상 건물</label>
                <select
                  value={memberBuildingId}
                  onChange={(e) => setMemberBuildingId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                >
                  {ownedBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  대리인 가입 이메일 *
                </label>
                <input
                  type="email"
                  placeholder="staff@example.com"
                  value={memberEmailInput}
                  onChange={(e) => setMemberEmailInput(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">권한 범위</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { value: 'staff', label: '실무 작성·수정 (추천)' },
                    { value: 'viewer', label: '조회 전용' },
                  ].map((r) => (
                    <button
                      type="button"
                      key={r.value}
                      onClick={() => setMemberRoleInput(r.value)}
                      className={`py-2 rounded-lg font-semibold border ${
                        memberRoleInput === r.value
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {memberError && (
                <div className="text-red-600 bg-red-50 p-2 rounded-lg">{memberError}</div>
              )}

              <button
                type="submit"
                disabled={savingMember}
                className="w-full min-h-[42px] py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl transition"
              >
                {savingMember ? '연결 중...' : '업무 대행 권한 부여하기'}
              </button>
            </form>

            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-700">
                현재 연결된 대리인 ({currentBuildingMembers.length}명)
              </div>
              {currentBuildingMembers.length === 0 ? (
                <div className="text-center py-4 text-slate-400 bg-slate-50 rounded-xl">
                  아직 연결된 실무 대리인이 없습니다.
                </div>
              ) : (
                currentBuildingMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-3 border border-slate-200 rounded-xl"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {m.member_email || m.member_user_id}
                      </div>
                      <div className="text-[11px] text-indigo-600 font-medium mt-0.5">
                        {m.role === 'staff' ? '업무 대행 (수납·사진·메모 작성 가능)' : '조회 전용'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                      title="권한 해제"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 새 건물 추가 모달 */}
      {showBuildingModal && (
        <div
          translate="no"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleCreateBuilding}
            className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
                <h2 className="text-lg font-bold text-slate-900">관리 건물 등록</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowBuildingModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">건물 명칭 *</label>
                <input
                  type="text"
                  placeholder="예: 판교 테크노밸리 타워"
                  value={newBuildingName}
                  onChange={(e) => setNewBuildingName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">주소 (선택)</label>
                <input
                  type="text"
                  placeholder="예: 경기도 성남시 분당구..."
                  value={newBuildingAddress}
                  onChange={(e) => setNewBuildingAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingBuilding}
              className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition"
            >
              {savingBuilding ? '등록 중...' : '건물 저장하기'}
            </button>
          </form>
        </div>
      )}

      {/* 신규 호실 / 계약 추가 모달 */}
      {showAddUnitModal && (
        <div
          translate="no"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleCreateUnitAndLease}
            className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
                <h2 className="text-lg font-bold text-slate-900">신규 호실 · 계약 추가</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUnitModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">건물 선택 *</label>
                  <select
                    value={newUnitForm.building_id}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, building_id: e.target.value })
                    }
                    required
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white"
                  >
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">호실 번호 *</label>
                  <input
                    type="text"
                    placeholder="예: 901호"
                    value={newUnitForm.unit_no}
                    onChange={(e) =>
                      setNewUnitForm({ ...newUnitForm, unit_no: e.target.value })
                    }
                    required
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">현재 상태</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { value: 'leased', label: '임대 중 (계약 등록)' },
                    { value: 'vacant', label: '공실로 등록' },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() =>
                        setNewUnitForm({ ...newUnitForm, unit_status: opt.value })
                      }
                      className={`py-2 rounded-xl font-semibold border transition ${
                        newUnitForm.unit_status === opt.value
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {newUnitForm.unit_status === 'leased' && (
                <>
                  <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        임차인 상호명 *
                      </label>
                      <input
                        type="text"
                        placeholder="예: (주)동탄테크"
                        value={newUnitForm.company_name}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, company_name: e.target.value })
                        }
                        required
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        대표자/담당자 성명 *
                      </label>
                      <input
                        type="text"
                        placeholder="예: 홍길동"
                        value={newUnitForm.tenant_name}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, tenant_name: e.target.value })
                        }
                        required
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        임차인 휴대폰 연락처
                      </label>
                      <input
                        type="tel"
                        placeholder="010-0000-0000"
                        value={newUnitForm.tenant_phone}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, tenant_phone: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        매월 약정 납부일
                      </label>
                      <select
                        value={newUnitForm.payment_day}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, payment_day: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      >
                        <option value="">미지정</option>
                        {DAY_OPTIONS.map((d) => (
                          <option key={d} value={d}>
                            매월 {d}일
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-slate-600 mb-1">사업자등록번호</label>
                      <input
                        type="text"
                        placeholder="000-00-00000"
                        value={newUnitForm.business_reg_no}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, business_reg_no: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        세금계산서 수신 이메일
                      </label>
                      <input
                        type="email"
                        placeholder="tax@company.com"
                        value={newUnitForm.tax_email}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, tax_email: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-slate-600 mb-1">보증금 (원)</label>
                      <input
                        type="number"
                        placeholder="예: 3000000"
                        value={newUnitForm.deposit}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, deposit: e.target.value })
                        }
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        월 임대료 (원) *
                      </label>
                      <input
                        type="number"
                        placeholder="예: 350000"
                        value={newUnitForm.monthly_rent}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, monthly_rent: e.target.value })
                        }
                        required
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">월 관리비 (원)</label>
                      <input
                        type="number"
                        placeholder="예: 50000"
                        value={newUnitForm.maintenance_fee}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, maintenance_fee: e.target.value })
                        }
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      부가세(VAT) 기준
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { value: 'separate', label: 'VAT 별도 (+10%)' },
                        { value: 'inclusive', label: 'VAT 포함 (역산)' },
                      ].map((vm) => (
                        <button
                          type="button"
                          key={vm.value}
                          onClick={() =>
                            setNewUnitForm({ ...newUnitForm, vat_mode: vm.value })
                          }
                          className={`py-2 rounded-xl font-semibold border transition ${
                            newUnitForm.vat_mode === vm.value
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {vm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-slate-600 mb-1">계약 시작일</label>
                      <input
                        type="date"
                        value={newUnitForm.contract_date}
                        onChange={(e) => {
                          const nextStart = e.target.value;
                          const suggestedEnd = nextStart ? addYearsToDateStr(nextStart, 1) || '' : '';
                          setNewUnitForm({
                            ...newUnitForm,
                            contract_date: nextStart,
                            end_date: suggestedEnd,
                          });
                        }}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">1년 만기일</label>
                      <input
                        type="date"
                        value={newUnitForm.end_date}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, end_date: e.target.value })
                        }
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">입주일 (선택)</label>
                      <input
                        type="date"
                        value={newUnitForm.move_in_date}
                        onChange={(e) =>
                          setNewUnitForm({ ...newUnitForm, move_in_date: e.target.value })
                        }
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="text-[11px] text-teal-700 bg-teal-50/70 px-2.5 py-1.5 rounded-lg">
                    1년 단위 계약 기준 · 만기 전 별도 언급이 없으면 1년 단위로 묵시적 갱신 처리됩니다.
                  </div>

                  <label className="flex items-center gap-2 bg-purple-50/70 p-2.5 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUnitForm.is_prepaid}
                      onChange={(e) =>
                        setNewUnitForm({ ...newUnitForm, is_prepaid: e.target.checked })
                      }
                      className="rounded text-purple-600"
                    />
                    <span className="text-purple-900 font-medium">
                      선입금 계약 ({currentMonthLabel} 수납 완료로 처리)
                    </span>
                  </label>
                </>
              )}

              <div>
                <label className="block text-slate-600 mb-1">호실 메모 (선택)</label>
                <input
                  type="text"
                  placeholder="예: 출입카드 2장 지급, 보증금 300만"
                  value={newUnitForm.unit_memo}
                  onChange={(e) =>
                    setNewUnitForm({ ...newUnitForm, unit_memo: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingNewUnit}
              className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition"
            >
              {savingNewUnit ? '저장 중...' : '호실·계약 등록하기'}
            </button>
          </form>
        </div>
      )}

      {/* 입금일·실제 입금액 지정 / 수정 모달 */}
      {paymentModalItem && (
        <div
          translate="no"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleConfirmPayment}
            className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-emerald-600">
                  {APP_NAME} · {currentMonthLabel} 월세 수납 처리
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  {paymentModalItem.unit_no} · {paymentModalItem.tenant?.company_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalItem(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl space-y-1">
              <div>
                청구 기준 합계:{' '}
                <strong className="text-slate-900">
                  {Number(paymentModalItem.currentPayment?.total_amount || 0).toLocaleString()}원
                </strong>{' '}
                (공급가{' '}
                {Number(paymentModalItem.currentPayment?.supply_amount || 0).toLocaleString()}원 +
                VAT {Number(paymentModalItem.currentPayment?.vat_amount || 0).toLocaleString()}원)
              </div>
              {paymentModalItem.activeLease?.payment_day && (
                <div className="text-slate-600">
                  약정 납부일: 매월 {paymentModalItem.activeLease.payment_day}일
                </div>
              )}
              {paymentModalItem.activeLease?.move_in_date && (
                <div className="text-purple-700">
                  입주일 참고: {paymentModalItem.activeLease.move_in_date}
                </div>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  실제 입금일 선택 (입주일·과거 날짜 지정 가능)
                </label>
                <input
                  type="date"
                  value={paidDateInput}
                  onChange={(e) => setPaidDateInput(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  실제 입금액 (원)
                </label>
                <input
                  type="number"
                  value={paidAmountInput}
                  onChange={(e) => setPaidAmountInput(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="submit"
                disabled={savingPayment}
                className="w-full min-h-[44px] py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition"
              >
                {savingPayment ? '저장 중...' : '입금완료 저장하기'}
              </button>

              {paymentModalItem.currentPayment?.is_paid && (
                <button
                  type="button"
                  onClick={handleCancelPayment}
                  disabled={savingPayment}
                  className="w-full min-h-[40px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-xl transition"
                >
                  입금대기 상태로 되돌리기
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* 반자동 전자세금계산서 발행 모달 */}
      {selectedInvoiceItem && (
        <div
          translate="no"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-blue-600">
                  {currentMonthLabel} 전자세금계산서 발행 준비
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedInvoiceItem.unit_no} · {selectedInvoiceItem.tenant?.company_name}
                </h2>
              </div>
              <button
                onClick={() => setSelectedInvoiceItem(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">사업자등록번호</span>
                <button
                  onClick={() =>
                    copyText('reg', selectedInvoiceItem.tenant?.business_reg_no)
                  }
                  className="flex items-center gap-1 font-bold text-slate-900 hover:text-blue-600"
                >
                  <span>{selectedInvoiceItem.tenant?.business_reg_no || '-'}</span>
                  {copiedField === 'reg' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500">상호 / 대표자(담당)</span>
                <span className="font-semibold text-slate-900">
                  {selectedInvoiceItem.tenant?.company_name} /{' '}
                  {selectedInvoiceItem.tenant?.ceo_name ||
                    selectedInvoiceItem.tenant?.tenant_name}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">수신 이메일</span>
                  {!editableTaxEmail && (
                    <span className="flex items-center gap-1 text-[11px] text-amber-600 font-medium">
                      <AlertCircle className="w-3 h-3" /> 이메일 미등록 (입력 시 자동 저장)
                    </span>
                  )}
                </div>
                <input
                  type="email"
                  value={editableTaxEmail}
                  onChange={(e) => setEditableTaxEmail(e.target.value)}
                  disabled={!canEditData}
                  placeholder="예: tax@company.com"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-slate-500">계산서 발행 완료일</label>
                <input
                  type="date"
                  value={issuedDateInput}
                  onChange={(e) => setIssuedDateInput(e.target.value)}
                  disabled={!canEditData}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                />
              </div>

              <div className="border-t border-slate-200 pt-2 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">공급가액</span>
                  <span className="font-semibold">
                    {Number(
                      selectedInvoiceItem.currentPayment?.supply_amount || 0
                    ).toLocaleString()}
                    원
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">부가세 (10%)</span>
                  <span className="font-semibold">
                    {Number(
                      selectedInvoiceItem.currentPayment?.vat_amount || 0
                    ).toLocaleString()}
                    원
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-blue-700 pt-1">
                  <span>합계금액</span>
                  <span>
                    {Number(
                      selectedInvoiceItem.currentPayment?.total_amount || 0
                    ).toLocaleString()}
                    원
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => copyAllTaxPayload(selectedInvoiceItem)}
                className="w-full min-h-[42px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition"
              >
                {copiedField === 'all' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>발행 정보 전체 복사됨!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>홈택스/발행용 정보 한 번에 복사</span>
                  </>
                )}
              </button>

              {canEditData && (
                <button
                  onClick={handleConfirmTaxIssued}
                  disabled={submitting}
                  className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition"
                >
                  {submitting ? '저장 중...' : '세금계산서 발행 완료로 기록하기'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 호실 상세·수정 모달 */}
      {detailUnit && (
        <div
          translate="no"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-blue-600">
                    {APP_NAME} · 호실 통합 관리
                  </span>
                  {detailUnit.user_id && detailUnit.user_id !== currentUserId && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                      업무 대행 중
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {detailUnit.unit_no} · {detailUnit.tenant?.company_name || '공실'}
                </h2>
              </div>
              <button
                onClick={() => setDetailUnit(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailRenewalInfo && (
              <div className="bg-teal-50/80 border border-teal-200 rounded-2xl p-3 text-xs text-teal-900 space-y-1">
                <div className="font-bold">
                  1년 단위 계약 ·{' '}
                  {detailRenewalInfo.isAutoRenewed
                    ? `묵시적 갱신 ${detailRenewalInfo.renewalCount}차 적용 중`
                    : '기본 1년 계약 기간 중'}
                </div>
                <div className="text-[11px] text-teal-800">
                  최초 만기일 {detailRenewalInfo.baseEndStr} → 현재 유효 만기일{' '}
                  <strong>{detailRenewalInfo.effectiveEndStr}</strong> ({detailRenewalInfo.ddayLabel})
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setDetailTab('info')}
                className={`py-2 rounded-lg transition ${
                  detailTab === 'info' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                정보·메모 수정
              </button>
              <button
                onClick={() => setDetailTab('photos')}
                className={`py-2 rounded-lg flex items-center justify-center gap-1 transition ${
                  detailTab === 'photos' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>계약·현장 사진 ({inspections.length})</span>
              </button>
              <button
                onClick={() => setDetailTab('brokers')}
                className={`py-2 rounded-lg flex items-center justify-center gap-1 transition ${
                  detailTab === 'brokers' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>중개 매물 ({listings.length})</span>
              </button>
            </div>

            {detailTab === 'info' && (
              <form onSubmit={handleSaveUnitDetail} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-500 mb-1">상호명</label>
                    <input
                      type="text"
                      value={editForm.company_name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, company_name: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">임차인/담당자 성명</label>
                    <input
                      type="text"
                      value={editForm.tenant_name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, tenant_name: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-500 mb-1">임차인 휴대폰 연락처</label>
                    <input
                      type="tel"
                      placeholder="010-0000-0000"
                      value={editForm.tenant_phone}
                      onChange={(e) =>
                        setEditForm({ ...editForm, tenant_phone: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">매월 약정 납부일</label>
                    <select
                      value={editForm.payment_day}
                      onChange={(e) =>
                        setEditForm({ ...editForm, payment_day: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white disabled:bg-slate-100"
                    >
                      <option value="">미지정</option>
                      {DAY_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          매월 {d}일
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-500 mb-1">계약 시작일</label>
                    <input
                      type="date"
                      value={editForm.contract_date}
                      onChange={(e) =>
                        setEditForm({ ...editForm, contract_date: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">1년 만기일</label>
                    <input
                      type="date"
                      value={editForm.end_date}
                      onChange={(e) =>
                        setEditForm({ ...editForm, end_date: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">사업자등록번호</label>
                  <input
                    type="text"
                    value={editForm.business_reg_no}
                    onChange={(e) =>
                      setEditForm({ ...editForm, business_reg_no: e.target.value })
                    }
                    disabled={!canEditData}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-slate-500 mb-1">보증금 (원)</label>
                    <input
                      type="number"
                      value={editForm.deposit}
                      onChange={(e) =>
                        setEditForm({ ...editForm, deposit: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">월 임대료 (원)</label>
                    <input
                      type="number"
                      value={editForm.monthly_rent}
                      onChange={(e) =>
                        setEditForm({ ...editForm, monthly_rent: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">월 관리비 (원)</label>
                    <input
                      type="number"
                      value={editForm.maintenance_fee}
                      onChange={(e) =>
                        setEditForm({ ...editForm, maintenance_fee: e.target.value })
                      }
                      disabled={!canEditData}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">부가세(VAT) 계산 기준</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { value: 'separate', label: 'VAT 별도 (+10%)' },
                      { value: 'inclusive', label: 'VAT 포함 (역산)' },
                    ].map((vm) => (
                      <button
                        type="button"
                        key={vm.value}
                        disabled={!canEditData}
                        onClick={() => setEditForm({ ...editForm, vat_mode: vm.value })}
                        className={`py-2 rounded-xl font-semibold border transition ${
                          editForm.vat_mode === vm.value
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {vm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">세금계산서 수신 이메일</label>
                  <input
                    type="email"
                    value={editForm.tax_email}
                    onChange={(e) => setEditForm({ ...editForm, tax_email: e.target.value })}
                    disabled={!canEditData}
                    placeholder="미등록 시 여기에 입력 후 저장"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">임차인 일반 확인 메모</label>
                  <input
                    type="text"
                    value={editForm.contact_note}
                    onChange={(e) =>
                      setEditForm({ ...editForm, contact_note: e.target.value })
                    }
                    disabled={!canEditData}
                    placeholder="예: 세금계산서 발행 전 문자 요청"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">계약 특약·갱신 협의 메모</label>
                  <textarea
                    rows={2}
                    value={editForm.special_terms}
                    onChange={(e) =>
                      setEditForm({ ...editForm, special_terms: e.target.value })
                    }
                    disabled={!canEditData}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">호실 시설·관리 메모</label>
                  <textarea
                    rows={2}
                    value={editForm.unit_memo}
                    onChange={(e) => setEditForm({ ...editForm, unit_memo: e.target.value })}
                    disabled={!canEditData}
                    placeholder="예: 시스템에어컨 리모컨 2개, 출입카드 3장 지급"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                  />
                </div>

                {canEditData && (
                  <div className="space-y-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingDetail}
                      className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingDetail ? '저장 중...' : '변경 내용 저장하기'}</span>
                    </button>

                    {detailUnit.activeLease && (
                      <button
                        type="button"
                        onClick={handleEndLeaseToVacant}
                        disabled={endingLease}
                        className="w-full min-h-[40px] py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
                      >
                        <DoorOpen className="w-4 h-4" />
                        <span>
                          {endingLease
                            ? '퇴실 처리 중...'
                            : '임차인 퇴실 · 공실 전환 (이력 보존)'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </form>
            )}

            {detailTab === 'photos' && (
              <div className="space-y-4 text-xs">
                {canEditData && (
                  <form
                    onSubmit={handleUploadInspection}
                    className="bg-slate-50 p-3.5 rounded-2xl space-y-2.5"
                  >
                    <div className="font-bold text-slate-800">계약서·현장 사진 등록</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {[
                        { value: 'contract', label: '계약서·특약' },
                        { value: 'move_in', label: '입실 시' },
                        { value: 'move_out', label: '퇴실 점검' },
                        { value: 'repair', label: '수리·복구' },
                      ].map((st) => (
                        <button
                          type="button"
                          key={st.value}
                          onClick={() => setPhotoStage(st.value)}
                          className={`py-1.5 rounded-lg font-semibold border ${
                            photoStage === st.value
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      placeholder={
                        photoStage === 'contract'
                          ? '제목 (예: 임대차 계약서 1~2면, 특약서)'
                          : '위치/제목 (예: 출입문 훼손 여부, 바닥 상태)'
                      }
                      value={photoTitle}
                      onChange={(e) => setPhotoTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                    />
                    <input
                      type="text"
                      placeholder="상세 메모 (선택)"
                      value={photoMemo}
                      onChange={(e) => setPhotoMemo(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                    />
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => setPhotoFiles(Array.from(e.target.files || []))}
                      required
                      className="w-full text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold"
                    />
                    {photoFiles.length > 0 && (
                      <div className="text-[11px] text-blue-600 font-medium break-all">
                        선택된 파일 {photoFiles.length}장 (
                        {photoFiles.map((f) => f.name).join(', ')})
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={uploadingPhoto || photoFiles.length === 0}
                      className="w-full min-h-[42px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-xl"
                    >
                      {uploadingPhoto
                        ? `${photoFiles.length}장 업로드 중...`
                        : `사진첩에 저장하기${photoFiles.length > 1 ? ` (${photoFiles.length}장)` : ''}`}
                    </button>
                  </form>
                )}

                <div className="space-y-2.5">
                  {inspections.length === 0 ? (
                    <div className="text-center py-6 text-slate-400">
                      등록된 계약서·현장 사진이 없습니다.
                    </div>
                  ) : (
                    inspections.map((insp) => (
                      <div
                        key={insp.id}
                        className="border border-slate-200 rounded-2xl p-3 space-y-2"
                      >
                        {editingInspection?.id === insp.id ? (
                          <form
                            onSubmit={handleUpdateInspection}
                            className="space-y-2 bg-slate-50 p-2.5 rounded-xl"
                          >
                            <div className="grid grid-cols-2 gap-1.5">
                              {[
                                { value: 'contract', label: '계약서·특약' },
                                { value: 'move_in', label: '입실 시' },
                                { value: 'move_out', label: '퇴실 점검' },
                                { value: 'repair', label: '수리·복구' },
                              ].map((st) => (
                                <button
                                  type="button"
                                  key={st.value}
                                  onClick={() =>
                                    setEditInspForm({ ...editInspForm, stage: st.value })
                                  }
                                  className={`py-1 rounded-md text-[11px] font-semibold border ${
                                    editInspForm.stage === st.value
                                      ? 'bg-slate-900 text-white border-slate-900'
                                      : 'bg-white text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {st.label}
                                </button>
                              ))}
                            </div>

                            <input
                              type="text"
                              value={editInspForm.title}
                              onChange={(e) =>
                                setEditInspForm({ ...editInspForm, title: e.target.value })
                              }
                              placeholder="위치/제목"
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                            />
                            <input
                              type="text"
                              value={editInspForm.memo}
                              onChange={(e) =>
                                setEditInspForm({ ...editInspForm, memo: e.target.value })
                              }
                              placeholder="상세 메모 (선택)"
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                            />
                            <div>
                              <div className="text-[11px] text-slate-500 mb-1">
                                사진 교체 (선택 시 새 사진으로 변경)
                              </div>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) =>
                                  setEditInspForm({
                                    ...editInspForm,
                                    newFile: e.target.files?.[0] || null,
                                  })
                                }
                                className="w-full text-[11px] text-slate-600"
                              />
                            </div>

                            <div className="flex gap-1.5 pt-1">
                              <button
                                type="submit"
                                disabled={savingInspectionEdit}
                                className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-lg"
                              >
                                {savingInspectionEdit ? '저장 중...' : '수정 저장'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingInspection(null)}
                                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-lg"
                              >
                                취소
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`px-2 py-0.5 rounded-md font-semibold shrink-0 ${
                                    insp.stage === 'contract'
                                      ? 'bg-blue-50 text-blue-700'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {getInspectionStageLabel(insp.stage)}
                                </span>
                                <span className="font-bold text-slate-900 truncate">
                                  {insp.title}
                                </span>
                              </div>
                              {canEditData && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => startEditInspection(insp)}
                                    className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md"
                                  >
                                    수정
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteInspection(insp.id)}
                                    className="text-slate-400 hover:text-red-500 p-1"
                                    title="삭제"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                            {insp.memo && <p className="text-slate-600">{insp.memo}</p>}
                            {insp.photo_url && (
                              <a href={insp.photo_url} target="_blank" rel="noreferrer">
                                <img
                                  src={insp.photo_url}
                                  alt={insp.title}
                                  className="w-full max-h-56 object-cover rounded-xl border border-slate-100"
                                />
                              </a>
                            )}
                            <div className="text-[11px] text-slate-400">
                              {new Date(insp.created_at).toLocaleDateString('ko-KR')}
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {detailTab === 'brokers' && (
              <div className="space-y-4 text-xs">
                {canEditData && (
                  <form
                    onSubmit={handleAddBrokerListing}
                    className="bg-slate-50 p-3.5 rounded-2xl space-y-2.5"
                  >
                    <div className="font-bold text-slate-800">중개사 매물 등록 기록 추가</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { value: 'lease', label: '임대 내놓기' },
                        { value: 'sale', label: '매매 내놓기' },
                      ].map((tp) => (
                        <button
                          type="button"
                          key={tp.value}
                          onClick={() => setBrokerForm({ ...brokerForm, listing_type: tp.value })}
                          className={`py-1.5 rounded-lg font-semibold border ${
                            brokerForm.listing_type === tp.value
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {tp.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="부동산 상호명 *"
                        value={brokerForm.broker_name}
                        onChange={(e) =>
                          setBrokerForm({ ...brokerForm, broker_name: e.target.value })
                        }
                        required
                        className="px-3 py-2 bg-white border border-slate-300 rounded-xl"
                      />
                      <input
                        type="text"
                        placeholder="연락처 (선택)"
                        value={brokerForm.broker_contact}
                        onChange={(e) =>
                          setBrokerForm({ ...brokerForm, broker_contact: e.target.value })
                        }
                        className="px-3 py-2 bg-white border border-slate-300 rounded-xl"
                      />
                    </div>

                    {brokerForm.listing_type === 'lease' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          placeholder="제시 보증금 (원)"
                          value={brokerForm.asking_deposit}
                          onChange={(e) =>
                            setBrokerForm({ ...brokerForm, asking_deposit: e.target.value })
                          }
                          className="px-3 py-2 bg-white border border-slate-300 rounded-xl"
                        />
                        <input
                          type="number"
                          placeholder="제시 월세 (원)"
                          value={brokerForm.asking_rent}
                          onChange={(e) =>
                            setBrokerForm({ ...brokerForm, asking_rent: e.target.value })
                          }
                          className="px-3 py-2 bg-white border border-slate-300 rounded-xl"
                        />
                      </div>
                    ) : (
                      <input
                        type="number"
                        placeholder="제시 매매가 (원)"
                        value={brokerForm.asking_price}
                        onChange={(e) =>
                          setBrokerForm({ ...brokerForm, asking_price: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                      />
                    )}

                    <input
                      type="text"
                      placeholder="조건 메모 / 반응 피드백"
                      value={brokerForm.memo}
                      onChange={(e) => setBrokerForm({ ...brokerForm, memo: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                    />

                    <button
                      type="submit"
                      className="w-full min-h-[42px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl flex items-center justify-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      <span>중개 기록 추가</span>
                    </button>
                  </form>
                )}

                <div className="space-y-2">
                  {listings.length === 0 ? (
                    <div className="text-center py-6 text-slate-400">
                      등록된 중개사 매물 기록이 없습니다.
                    </div>
                  ) : (
                    listings.map((item) => (
                      <div
                        key={item.id}
                        className="border border-slate-200 rounded-2xl p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md font-semibold bg-blue-50 text-blue-700">
                              {item.listing_type === 'lease' ? '임대' : '매매'}
                            </span>
                            <span className="font-bold text-slate-900">{item.broker_name}</span>
                            {item.broker_contact && (
                              <span className="text-slate-500">({item.broker_contact})</span>
                            )}
                          </div>
                          <button
                            onClick={() => handleToggleListingStatus(item)}
                            disabled={!canEditData}
                            className={`px-2 py-0.5 rounded-md font-semibold ${
                              item.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {item.status === 'active' ? '진행중' : '종료됨'}
                          </button>
                        </div>

                        <div className="text-slate-700 font-medium">
                          {item.listing_type === 'lease'
                            ? `보증금 ${(Number(item.asking_deposit || 0) / 10000).toLocaleString()}만 / 월 ${(Number(item.asking_rent || 0) / 10000).toLocaleString()}만`
                            : `매매가 ${(Number(item.asking_price || 0) / 10000).toLocaleString()}만 원`}
                        </div>
                        {item.memo && <p className="text-slate-500">{item.memo}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}