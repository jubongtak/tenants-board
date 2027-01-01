import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Camera,
  UserPlus,
  ArrowRight,
  X,
  KeyRound,
  DoorOpen,
  FileCheck2,
  Wrench,
  Copy,
  Check,
  PlayCircle,
  ChevronDown,
  ClipboardList,
  CalendarCheck,
  Receipt,
} from 'lucide-react';
import { supabase, APP_NAME } from '../lib/supabase';
import BrandMark from './BrandMark';
import PolicyModal from './modals/PolicyModal';
import DialogKeyboard from './modals/DialogKeyboard';
import PasswordInput from './PasswordInput';
import { GUIDE_ITEMS, LANDING_EXTRA_FAQ, LANDING_TAIL_FAQ } from '../data/guide';
import BuildingFacade from './landing/BuildingFacade';
import {
  AUTH_NETWORK_ERROR_MESSAGE,
  getEmailRetrySeconds,
  getEmailSendError,
  isAuthNetworkError,
  PASSWORD_RULE_TEXT,
} from '../utils/leaseHelpers';
import { getBusinessInfoRows } from '../data/businessInfo';
import {
  OAUTH_PROVIDER_LABELS,
  markOAuthPending,
  clearOAuthPending,
  detectInAppBrowser,
  getKakaoTalkExternalOpenUrl,
  checkOAuthProviderEnabled,
  getOAuthErrorMessage,
} from '../utils/oauth';

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

// 네이버 N 로고 (네이버 로그인 버튼 사용 가이드: 흰색 로고, 완성형 16px 이상, 글자보다 커야 함)
function NaverLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
      <path fill="#FFFFFF" d="M16.273 12.845 7.376 0H0v24h7.726V11.156L16.624 24H24V0h-7.727v12.845Z" />
    </svg>
  );
}

function KakaoLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
      <path
        fill="#000000"
        d="M12 3C6.48 3 2 6.58 2 11c0 2.86 1.88 5.37 4.7 6.79l-.96 3.5c-.08.3.26.54.52.37l4.17-2.76c.51.06 1.03.1 1.57.1 5.52 0 10-3.58 10-8S17.52 3 12 3z"
      />
    </svg>
  );
}

const FEATURES = [
  {
    key: 'payment',
    icon: CheckCircle2,
    title: '월세 수납·납부일 체크',
    desc: '월별 입금 현황(입금대기·납부일 경과)과 인상예정·특약 여부를 빠르게 확인합니다.',
  },
  {
    key: 'tax',
    icon: FileText,
    title: '세금계산서 정보 정리',
    desc: '사업자 정보·공급가액·이메일을 복사해 홈택스에서 발급하고, 발급일을 기록합니다.',
  },
  {
    key: 'photo',
    icon: Camera,
    title: '입·퇴실 사진 & 부동산 기록',
    desc: '현장 점검 사진과 매물 진행 내역을 호실별로 모아 보관합니다.',
  },
];

// 가입 버튼 아래 신뢰 문구: 실제로 적용된 내용만 (사진은 비공개 버킷 + 소유자·권한 받은 계정만 접근하는 RLS)
const TRUST_POINTS = [
  '카드 등록 없이 시작',
  '계약·현장 사진 비공개 보관',
  '회원가입 없이 샘플 체험',
  '엑셀용 CSV 내보내기',
];

const businessInfoRows = getBusinessInfoRows();

// 처음 쓰는 흐름 3단계 (실제 앱 흐름: 호실·계약 등록 → 오늘 할 일 → 입금·계산서 기록)
// 랜딩 FAQ 표시 순서: 무료/유료 → 자동화 범위 → 보안 → 휴대폰·PC → 이용 가이드 4개(월별 vs 오늘 할 일 · 선청구 vs 입금 후 · 공실 관리비 · 부동산 기록)
const LANDING_FAQ_ORDER = [
  LANDING_EXTRA_FAQ[0],
  LANDING_TAIL_FAQ[0],
  LANDING_EXTRA_FAQ[1],
  LANDING_TAIL_FAQ[1],
  ...GUIDE_ITEMS,
];

const STEPS = [
  {
    key: 'register',
    icon: ClipboardList,
    title: '호실·계약 등록',
    desc: '호실과 임차인, 월세·관리비·납부일을 한 번만 입력해요.',
  },
  {
    key: 'today',
    icon: CalendarCheck,
    title: '오늘 할 일 확인',
    desc: '납부일 경과·계산서 발행필요·만기 임박을 오늘 날짜 기준으로 모아 보여 드려요.',
  },
  {
    key: 'record',
    icon: Receipt,
    title: '입금·계산서 기록',
    desc: '입금 완료로 기록하고, 홈택스에서 발급한 계산서의 발급일을 남겨요.',
  },
];

function SectionHeading({ id, title, desc }) {
  return (
    <div className="space-y-1.5">
      <h2 id={id} className="text-[1.375rem] sm:text-[1.75rem] leading-snug font-extrabold tracking-[-0.02em] text-slate-900 break-keep">
        {title}
      </h2>
      {desc && <p className="text-[15px] text-slate-500">{desc}</p>}
    </div>
  );
}

function FeaturePreview({ type }) {
  if (type === 'payment') {
    return (
      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-[13px]">
        <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-slate-200/70">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-extrabold text-slate-800 shrink-0">901호</span>
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[13px] inline-flex items-center gap-0.5 shrink-0">
              <Check className="w-2.5 h-2.5" />
              완납
            </span>
          </div>
          <span className="font-bold text-slate-900 tabular-nums shrink-0">385,000원</span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-amber-200/80">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-extrabold text-slate-800 shrink-0">526호</span>
            <span className="px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[13px] shrink-0">
              입금대기
            </span>
          </div>
          <span className="font-semibold text-slate-500 tabular-nums shrink-0">매월 25일</span>
        </div>
      </div>
    );
  }

  if (type === 'tax') {
    return (
      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-[13px]">
        <div className="flex items-center justify-between text-slate-500">
          <span className="font-medium">공급가액 (VAT 별도)</span>
          <span className="font-extrabold text-slate-900 tabular-nums">350,000원</span>
        </div>
        <div className="flex items-center gap-1.5 pt-0.5">
          <span className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-[13px] group-hover:border-blue-300 group-hover:text-blue-700 transition">
            <Copy className="w-3 h-3" />
            정보 복사
          </span>
          <span className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[13px]">
            <CheckCircle2 className="w-3 h-3" />
            발행완료
          </span>
        </div>
        <p data-testid="landing-hometax-flow" className="text-[13px] text-slate-500 leading-snug">
          정보 복사 → 홈택스에서 발급 → 임대체크에 발급일 기록
        </p>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-[13px]">
      <div className="flex items-center gap-1.5">
        <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-bold text-[13px]">
          입실 시
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-semibold text-[13px]">
          퇴실 점검
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-semibold text-[13px]">
          부동산 기록
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        <div
          title="입실 점검"
          className="h-9 rounded-lg bg-blue-50/90 border border-blue-100 flex items-center justify-center text-blue-600"
        >
          <DoorOpen className="w-4 h-4" />
        </div>
        <div
          title="계약·특약"
          className="h-9 rounded-lg bg-indigo-50/90 border border-indigo-100 flex items-center justify-center text-indigo-600"
        >
          <FileCheck2 className="w-4 h-4" />
        </div>
        <div
          title="수리·점검"
          className="h-9 rounded-lg bg-amber-50/90 border border-amber-100 flex items-center justify-center text-amber-600"
        >
          <Wrench className="w-4 h-4" />
        </div>
        <div className="h-9 rounded-lg bg-white border border-dashed border-slate-300 flex items-center justify-center text-[13px] font-bold text-slate-400">
          +3
        </div>
      </div>
    </div>
  );
}

const EMAIL_RESEND_SECONDS = 60;

export default function LandingAuthView({
  authMode = 'login',
  setAuthMode,
  email,
  setEmail,
  password,
  setPassword,
  passwordConfirm,
  setPasswordConfirm,
  authError,
  setAuthError,
  authNotice,
  setAuthNotice,
  unconfirmedSignup,
  setUnconfirmedSignup,
  authSubmitting,
  onSubmit,
  onStartDemo,
  openAuthOnMount = false,
}) {
  // 체험 모드 배너의 [무료로 시작하기]로 돌아온 경우 가입 창을 바로 연 상태로 시작
  const [isAuthOpen, setIsAuthOpen] = useState(openAuthOnMount);
  const [isResetMode, setIsResetMode] = useState(false);
  const [showEmailHelp, setShowEmailHelp] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState({ type: '', text: '' });
  const [policyTab, setPolicyTab] = useState(null); // 'terms' | 'privacy' | null
  const [agreedPolicy, setAgreedPolicy] = useState(false);
  const [oauthStarting, setOauthStarting] = useState(''); // 'google' | 'custom:naver' | 'kakao' | ''
  const [inAppBrowser] = useState(() => detectInAppBrowser());

  const emailInputRef = useRef(null);
  const backdropDownRef = useRef(false);
  // 작은 휴대폰에서 아래쪽 [계정 만들기]를 눌러도 위쪽의 안내가 보이도록 그 자리로 옮김
  const authMessageRef = useRef(null);
  const showAuthMessage = () => {
    authMessageRef.current?.scrollIntoView({ block: 'nearest' });
  };
  useEffect(showAuthMessage, [authError, authNotice]);

  // [인증 메일 다시 받기]: 서버가 같은 주소로는 60초에 한 번만 보내므로 그동안 버튼을 잠금
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendWait, setResendWait] = useState(0);
  useEffect(() => {
    if (unconfirmedSignup?.justSent) setResendWait(EMAIL_RESEND_SECONDS);
  }, [unconfirmedSignup]);
  useEffect(() => {
    if (!resendWait) return undefined;
    const timer = window.setTimeout(() => setResendWait(resendWait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendWait]);

  const reopenAuthAfterPolicyRef = useRef(null); // 'signup' | null
  const authDialogRef = useRef(null); // 로그인·가입·비밀번호 재설정 창 (화면 전환 시 같은 ref를 이어 씀)
  // 포커스 복귀는 이 파일에서 직접 처리 (탭·화면 전환, 약관 왕복을 거쳐도 처음 창을 연 버튼으로 돌아가도록)
  // → 공통 훅의 자동 복귀는 끔
  const authRestoreFocusRef = useRef(false);
  const authOpenerRef = useRef(null); // 처음 창을 연 버튼 (약관 왕복 중에는 유지)
  const headerLoginButtonRef = useRef(null);
  const termsButtonRef = useRef(null);
  const privacyButtonRef = useRef(null);
  // 창이 열릴 때 첫 포커스: 'email' | 'terms' | 'privacy' (약관을 닫고 돌아오면 그 약관 버튼으로)
  const [authFocusTarget, setAuthFocusTarget] = useState('email');

  const openAuthModal = (nextMode, { preserveAgreedPolicy = false, focusTarget = 'email' } = {}) => {
    reopenAuthAfterPolicyRef.current = null;
    if (focusTarget === 'email') {
      // 새로 여는 경우에만 여는 버튼을 기억 (약관에서 돌아올 땐 처음 버튼 유지)
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      authOpenerRef.current = active && active !== document.body ? active : null;
    }
    setAuthFocusTarget(focusTarget);
    if (nextMode && setAuthMode) {
      setAuthMode(nextMode);
    }
    setIsResetMode(false);
    setShowEmailHelp(false);
    setResetMessage({ type: '', text: '' });
    if (!preserveAgreedPolicy) {
      setAgreedPolicy(false);
    }
    setAuthError?.('');
    setAuthNotice?.('');
    setUnconfirmedSignup?.(null);
    backdropDownRef.current = false;
    setIsAuthOpen(true);
    if (focusTarget === 'email') {
      window.setTimeout(() => {
        emailInputRef.current?.focus();
      }, 80);
    }
  };

  // 로그인 / 회원가입 탭 (클릭과 ←·→·Home·End 키 모두 같은 처리)
  const loginTabRef = useRef(null);
  const signupTabRef = useRef(null);
  const selectAuthTab = (mode) => {
    setAuthMode?.(mode);
    setAuthError?.('');
    setAuthNotice?.('');
    setUnconfirmedSignup?.(null);
    setShowEmailHelp(false);
  };
  const handleAuthTabKeyDown = (e) => {
    let next = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') next = authMode === 'login' ? 'signup' : 'login';
    else if (e.key === 'Home') next = 'login';
    else if (e.key === 'End') next = 'signup';
    if (!next) return;
    e.preventDefault();
    selectAuthTab(next);
    (next === 'login' ? loginTabRef : signupTabRef).current?.focus();
  };

  // toPolicy: 가입 중 약관 보기로 잠시 넘어가는 경우 (포커스는 약관 창이 가짐)
  // (버튼 onClick 으로 바로 쓰여 이벤트 객체가 들어와도 toPolicy 는 없음)
  const closeAuthModal = ({ toPolicy = false } = {}) => {
    backdropDownRef.current = false;
    setIsAuthOpen(false);
    setIsResetMode(false);
    setShowEmailHelp(false);
    setResetMessage({ type: '', text: '' });
    if (toPolicy) return;
    const opener = authOpenerRef.current;
    authOpenerRef.current = null;
    window.setTimeout(() => {
      // 처음 연 버튼이 화면에 없으면(창이 자동으로 열린 경우 등) 헤더 '로그인'으로
      const target = opener && opener.isConnected ? opener : headerLoginButtonRef.current;
      if (target && target.isConnected && typeof target.focus === 'function') target.focus();
    }, 0);
  };

  const openPolicyFromSignup = (tab) => {
    reopenAuthAfterPolicyRef.current = 'signup';
    closeAuthModal({ toPolicy: true });
    setPolicyTab(tab);
  };

  const closePolicyModal = () => {
    const returnMode = reopenAuthAfterPolicyRef.current;
    const openedTab = policyTab; // 약관 창을 연 버튼('이용약관' / '개인정보 처리방침')으로 포커스 복귀
    reopenAuthAfterPolicyRef.current = null;
    setPolicyTab(null);
    if (returnMode) {
      openAuthModal(returnMode, {
        preserveAgreedPolicy: true,
        focusTarget: openedTab === 'privacy' ? 'privacy' : 'terms',
      });
    }
  };

  const handleBrandHome = (e) => {
    e.preventDefault();
    reopenAuthAfterPolicyRef.current = null;
    setPolicyTab(null);
    closeAuthModal();
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  async function handleOAuthLogin(provider) {
    if (oauthStarting) return;
    const label = OAUTH_PROVIDER_LABELS[provider];
    setAuthError?.('');
    setAuthNotice?.('');
    setUnconfirmedSignup?.(null);
    if (authMode === 'signup' && !agreedPolicy) {
      setAuthError?.('회원가입을 위해 이용약관 및 개인정보 처리방침에 동의해 주세요.');
      return;
    }

    setOauthStarting(provider);
    // Supabase에서 해당 로그인이 꺼져 있으면 오류 페이지로 이동하지 않고 안내
    const enabled = await checkOAuthProviderEnabled(provider);
    if (enabled === false) {
      setOauthStarting('');
      setAuthError?.(`${label} 로그인은 현재 준비 중입니다. 이메일로 로그인해 주세요.`);
      return;
    }

    markOAuthPending(provider);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin, skipBrowserRedirect: true },
    });
    if (error || !data?.url) {
      clearOAuthPending();
      setOauthStarting('');
      setAuthError?.(getOAuthErrorMessage(provider, '', error?.message || ''));
      return;
    }
    window.location.assign(data.url);
  }

  async function handleResendConfirmation() {
    if (resendingEmail || resendWait) return;
    setAuthError?.('');
    setAuthNotice?.('');
    setResendingEmail(true);
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: unconfirmedSignup.email,
      options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}?verified=1` },
    });
    setResendingEmail(false);
    if (error) {
      setResendWait(getEmailRetrySeconds(error));
      setAuthError?.(
        isAuthNetworkError(error)
          ? AUTH_NETWORK_ERROR_MESSAGE
          : getEmailSendError(error) || '인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.'
      );
      return;
    }
    setResendWait(EMAIL_RESEND_SECONDS);
    setAuthNotice?.('인증 메일을 다시 보냈습니다. 받은편지함과 스팸함을 확인해 주세요.');
  }

  async function handleSendPasswordReset(e) {
    e.preventDefault();
    setResetMessage({ type: '', text: '' });

    const trimmedEmail = String(email || '').trim();
    if (!trimmedEmail) {
      setResetMessage({ type: 'error', text: '가입한 이메일 주소를 입력해 주세요.' });
      return;
    }

    setSendingReset(true);
    const redirectTo = `${window.location.origin}${window.location.pathname}?reset=1`;
    const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
      redirectTo,
    });
    setSendingReset(false);

    if (error) {
      if (isAuthNetworkError(error)) {
        setResetMessage({ type: 'error', text: AUTH_NETWORK_ERROR_MESSAGE });
        return;
      }
      const msg = error.message?.toLowerCase() || '';
      if (msg.includes('rate limit')) {
        setResetMessage({
          type: 'error',
          text: '요청이 많아 일시 제한되었습니다. 잠시 후 다시 시도해 주세요.',
        });
        return;
      }
      setResetMessage({
        type: 'error',
        text: '재설정 메일을 보내지 못했습니다. 이메일 주소를 확인해 주세요.',
      });
      return;
    }

    setResetMessage({
      type: 'success',
      text: `${trimmedEmail}로 재설정 링크를 보냈습니다. 받은편지함이나 스팸함을 확인해 주세요.`,
    });
  }

  return (
    <div
      translate="no"
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col"
    >
      <header data-notice-anchor className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <a
            href="#top"
            onClick={handleBrandHome}
            className="min-h-[44px] min-w-[44px] inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-slate-900 hover:opacity-80 transition shrink-0"
          >
            <BrandMark size={22} />
            <span className="max-[379px]:sr-only">{APP_NAME}</span>
          </a>

          <nav className="flex items-center whitespace-nowrap gap-1 min-[380px]:gap-1.5 sm:gap-3 text-sm sm:text-[15px] font-semibold">
            <a
              href="#features"
              className="min-h-[44px] inline-flex items-center text-slate-600 hover:text-slate-900 px-2 min-[380px]:px-2.5 py-2 rounded-xl transition"
            >
              주요 기능
            </a>
            <button
              type="button"
              ref={headerLoginButtonRef}
              onClick={() => openAuthModal('login')}
              className="min-h-[44px] text-slate-700 hover:text-slate-900 hover:bg-slate-100 px-2 min-[380px]:px-3 py-2 rounded-xl transition cursor-pointer"
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-xl transition cursor-pointer"
            >
              무료 시작
            </button>
          </nav>
        </div>
      </header>

      <main
        id="top"
        className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-16 space-y-12 sm:space-y-16"
      >
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <h1 className="text-[2rem] leading-[1.18] sm:text-[3.25rem] sm:leading-[1.12] font-extrabold tracking-[-0.03em] text-slate-900 break-keep">
              어느 호실이 냈고
              <br />
              누가 늦었는지,
              <br />
              건물째로 한눈에
            </h1>

            <p className="text-[15px] sm:text-lg text-slate-600 max-w-[34rem] leading-relaxed break-keep">
              호실 몇 개부터 건물 하나까지, 월세 수납·세금계산서·입퇴실 기록을 한 화면에서 챙기세요.
            </p>

            <div className="grid grid-cols-1 min-[350px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={() => openAuthModal('signup')}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 bg-blue-600 hover:bg-blue-700 hover:-translate-y-0.5 text-white text-[15px] font-bold rounded-xl shadow-xs transition cursor-pointer"
              >
                <span>무료로 시작하기</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              {onStartDemo && (
                <button
                  type="button"
                  onClick={onStartDemo}
                  aria-label="샘플 데이터로 둘러보기"
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-5 py-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-[15px] font-bold rounded-xl transition cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4 shrink-0 text-blue-600" />
                  <span className="sm:hidden">샘플로 둘러보기</span>
                  <span className="hidden sm:inline">샘플 데이터로 둘러보기</span>
                </button>
              )}
            </div>
            <p data-testid="landing-signup-note" className="text-sm text-slate-500">
              카드 등록 없이 무료로 시작 · 베타 기간 모든 기능 무료
            </p>
            <ul
              data-testid="landing-trust"
              aria-label="안심하고 시작할 수 있는 이유"
              className="grid grid-cols-1 min-[480px]:grid-cols-[auto_auto] min-[480px]:justify-start gap-x-6 gap-y-1.5 text-[15px] font-semibold text-slate-700"
            >
              {TRUST_POINTS.map((point) => (
                <li key={point} className="flex items-center gap-1.5">
                  <Check aria-hidden="true" className="w-4 h-4 shrink-0 text-blue-600" />
                  <span className="whitespace-nowrap">{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 예시 건물: 호실 창마다 이번 달 수납 상태로 불이 켜짐. 창을 누르면 그 호실 상황 표시 */}
          <div className="lg:col-span-6 lg:pl-4">
            <BuildingFacade />
          </div>
        </section>

        {/* 이렇게 써요: 처음 쓰는 흐름 3단계 */}
        <section aria-labelledby="landing-steps-title" data-testid="landing-steps" className="space-y-5">
          <SectionHeading
            id="landing-steps-title"
            title="등록은 한 번, 매달은 확인과 기록만"
          />
          {/* 실제 순서가 있는 흐름이라 번호와 이어지는 선으로 표시 (모바일: 세로, PC: 가로) */}
          <ol className="relative grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            <span
              aria-hidden="true"
              className="absolute left-[15px] top-4 bottom-4 w-px bg-slate-300 md:left-4 md:right-4 md:top-[15px] md:bottom-auto md:w-auto md:h-px"
            />
            {STEPS.map(({ key, icon: Icon, title, desc }, idx) => (
              <li key={key} className="relative flex md:flex-col gap-3.5 md:gap-4">
                <span className="relative z-10 w-8 h-8 shrink-0 rounded-full bg-blue-600 text-white text-[15px] font-extrabold flex items-center justify-center tabular-nums ring-4 ring-slate-50">
                  {idx + 1}
                </span>
                <div className="min-w-0 space-y-1 pt-1 md:pt-0">
                  <h3 className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
                    <Icon aria-hidden="true" className="w-4 h-4 text-blue-600" />
                    {title}
                  </h3>
                  <p className="text-[15px] text-slate-600 leading-relaxed break-keep max-w-[22rem]">{desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="features"
          aria-labelledby="landing-features-title"
          className="scroll-mt-20 space-y-5 animate-fade-up"
          style={{ animationDelay: '0.18s' }}
        >
          <SectionHeading
            id="landing-features-title"
            title="임대인이 매달 챙기는 일을 한곳에"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FEATURES.map(({ key, icon: Icon, title, desc }) => (
              <div
                key={key}
                className="group bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between transition hover:border-blue-200 hover:shadow-xs hover:-translate-y-0.5"
              >
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{title}</h3>
                  <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">{desc}</p>
                </div>

                <FeaturePreview type={key} />
              </div>
            ))}
          </div>
        </section>

        {/* 자주 묻는 질문: 요금·보안(랜딩 전용) + 이용 가이드와 같은 내용(src/data/guide.js)을 접이식으로 */}
        <section id="faq" aria-labelledby="landing-faq-title" className="scroll-mt-20 space-y-5">
          <SectionHeading id="landing-faq-title" title="자주 묻는 질문" />
          <div className="space-y-2">
            {LANDING_FAQ_ORDER.map((item) => (
              <details
                key={item.q}
                data-testid="landing-faq-item"
                className="group bg-white rounded-2xl border border-slate-200 open:border-blue-200"
              >
                <summary className="flex items-start justify-between gap-3 px-4 py-3.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[15px] font-bold text-slate-900">
                  <span>Q. {item.q}</span>
                  <ChevronDown aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
                </summary>
                <ul className="px-4 pb-4 -mt-1 space-y-1 text-sm sm:text-[15px] text-slate-600 leading-relaxed list-disc pl-8">
                  {item.a.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>

        {/* 마무리 가입 영역: FAQ까지 읽은 뒤 맨 위로 올라가지 않고 바로 시작. 브랜드 파랑 고정(theme-keep) */}
        <section
          data-testid="landing-final-cta"
          aria-labelledby="landing-final-cta-title"
          className="theme-keep rounded-3xl bg-blue-600 text-white px-5 py-8 sm:px-10 sm:py-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
        >
          <div className="space-y-1.5">
            <h2 id="landing-final-cta-title" className="text-xl sm:text-2xl font-extrabold tracking-tight">
              베타 기간에는 모든 기능이 무료예요
            </h2>
            <p className="text-[15px] text-blue-100">
              카드 등록 없이 가입하고, 먼저 샘플 데이터로 둘러볼 수도 있어요.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:flex gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 sm:px-6 py-3 bg-white hover:bg-blue-50 text-blue-700 text-[15px] font-bold rounded-xl transition cursor-pointer"
            >
              <span>무료로 시작하기</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            {onStartDemo && (
              <button
                type="button"
                onClick={onStartDemo}
                className="min-h-[48px] inline-flex items-center justify-center px-4 sm:px-5 py-3 bg-blue-700 hover:bg-blue-800 text-white border border-blue-400/60 text-[15px] font-bold rounded-xl transition cursor-pointer"
              >
                샘플로 둘러보기
              </button>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
          <span>{APP_NAME}</span>
          <div className="flex items-center gap-3">
            <a
              href="/terms"
              className="min-h-[44px] inline-flex items-center hover:text-slate-800 underline underline-offset-2 transition cursor-pointer"
            >
              이용약관
            </a>
            <a
              href="/privacy"
              className="min-h-[44px] inline-flex items-center hover:text-slate-800 underline underline-offset-2 transition cursor-pointer"
            >
              개인정보 처리방침
            </a>
          </div>
        </div>
        {/* 사업자 정보 (카카오 비즈니스 채널 등 서비스명-사업자 연관 확인용). 값이 있는 항목만 표시 */}
        {businessInfoRows.length > 0 && (
          <address
            data-testid="landing-business-info"
            aria-label={`${APP_NAME} 사업자 정보`}
            className="max-w-5xl mx-auto mt-3 pt-3 border-t border-slate-100 not-italic text-[13px] leading-relaxed text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5"
          >
            {businessInfoRows.map((f) => (
              <span key={f.key} className="break-keep">
                <span className="font-semibold text-slate-600">{f.label}</span>{' '}
                {f.isEmail ? (
                  <a href={`mailto:${f.value}`} className="min-h-[44px] inline-flex items-center hover:text-slate-800 underline underline-offset-2">
                    {f.value}
                  </a>
                ) : (
                  f.value
                )}
              </span>
            ))}
          </address>
        )}
      </footer>

      <PolicyModal
        isOpen={Boolean(policyTab)}
        initialTab={policyTab || 'terms'}
        onClose={closePolicyModal}
      />

      {isAuthOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex overflow-y-auto overscroll-contain p-4 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pb-4"
          onMouseDown={(e) => {
            backdropDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (backdropDownRef.current && e.target === e.currentTarget) {
              closeAuthModal();
            }
            backdropDownRef.current = false;
          }}
        >
          {/* 창이 화면보다 길면 바깥 래퍼가 스크롤됨. 가운데 정렬은 창의 m-auto로 (items-center는 위·아래가 잘림) */}
          {/* Esc 닫기·Tab 순환·포커스 복귀 (공통). 열리면 이메일 입력칸으로 포커스 */}
          <DialogKeyboard
            dialogRef={authDialogRef}
            onEscape={closeAuthModal}
            initialFocusRef={
              authFocusTarget === 'terms'
                ? termsButtonRef
                : authFocusTarget === 'privacy'
                ? privacyButtonRef
                : emailInputRef
            }
            restoreFocusRef={authRestoreFocusRef}
          />
          {isResetMode ? (
            <form
              ref={authDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="auth-reset-title"
              onSubmit={handleSendPasswordReset}
              onMouseDown={() => {
                backdropDownRef.current = false;
              }}
              onClick={(e) => e.stopPropagation()}
              className="m-auto w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-[15px] font-extrabold text-blue-600">
                  <KeyRound className="w-4 h-4" />
                  <span id="auth-reset-title">비밀번호 재설정</span>
                </div>
                <button
                  type="button"
                  onClick={closeAuthModal}
                  aria-label="닫기"
                  className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-1.5 text-slate-500 hover:text-slate-700 rounded-lg transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-slate-500 leading-relaxed">
                가입한 이메일 주소를 입력하시면 재설정 링크를 보내드립니다.
              </p>

              {resetMessage.text && (
                <div
                  className={`text-sm p-2.5 rounded-xl border ${
                    resetMessage.type === 'success'
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                      : 'text-red-600 bg-red-50 border-red-100'
                  }`}
                >
                  {resetMessage.text}
                </div>
              )}

              <input
                ref={emailInputRef}
                type="email"
                autoComplete="email"
                aria-label="가입한 이메일 주소"
                placeholder="가입한 이메일 주소"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="min-h-[44px] w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <button
                type="submit"
                disabled={sendingReset}
                className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white text-[15px] font-semibold rounded-xl transition cursor-pointer"
              >
                {sendingReset ? '발송 중...' : '재설정 링크 보내기'}
              </button>

              <div className="pt-1 text-sm text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setResetMessage({ type: '', text: '' });
                  }}
                  className="min-h-[44px] inline-flex items-center hover:text-slate-800 font-semibold transition cursor-pointer"
                >
                  ← 로그인으로 돌아가기
                </button>
              </div>
            </form>
          ) : (
            <form
              ref={authDialogRef}
              role="dialog"
              aria-modal="true"
              aria-label={authMode === 'signup' ? '회원가입' : '로그인'}
              onSubmit={(e) => {
                showAuthMessage(); // 같은 오류가 반복되면 위 effect 가 다시 실행되지 않음
                onSubmit(e);
              }}
              onMouseDown={() => {
                backdropDownRef.current = false;
              }}
              onClick={(e) => e.stopPropagation()}
              className="m-auto w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-2 text-[15px] font-extrabold tracking-tight text-slate-900">
                  <BrandMark size={20} />
                  <span>{APP_NAME}</span>
                </div>
                <button
                  type="button"
                  onClick={closeAuthModal}
                  aria-label="닫기"
                  className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-1.5 text-slate-500 hover:text-slate-700 rounded-lg transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                role="tablist"
                aria-label="로그인 또는 회원가입"
                onKeyDown={handleAuthTabKeyDown}
                className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl text-sm font-semibold"
              >
                <button
                  ref={loginTabRef}
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  tabIndex={authMode === 'login' ? 0 : -1}
                  onClick={() => selectAuthTab('login')}
                  className={`min-h-[44px] py-2.5 rounded-lg transition cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  로그인
                </button>
                <button
                  ref={signupTabRef}
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'signup'}
                  tabIndex={authMode === 'signup' ? 0 : -1}
                  onClick={() => selectAuthTab('signup')}
                  className={`min-h-[44px] py-2.5 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer ${
                    authMode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>회원가입</span>
                </button>
              </div>

              <p className="text-sm text-slate-500">
                {authMode === 'login'
                  ? '소셜 계정 또는 이메일·비밀번호로 로그인하세요.'
                  : '계정 생성 후 건물·호실 관리를 시작하세요.'}
              </p>

              {authMode === 'signup' && (
                <p className="text-[13px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                  이메일 인증이 필요한 경우 받은편지함 또는 스팸함을 확인해 주세요.
                </p>
              )}

              {authError && (
                <div ref={authMessageRef} className="scroll-my-4 break-keep text-sm text-red-600 bg-red-50 border border-red-100 p-2.5 rounded-xl">
                  {authError}
                </div>
              )}
              {authNotice && (
                <div ref={authMessageRef} className="scroll-my-4 break-keep text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 p-2.5 rounded-xl">
                  {authNotice}
                </div>
              )}
              {/* 주소를 고쳐 적으면 숨김: 고치기 전 주소로 보내지 않도록 */}
              {unconfirmedSignup?.email === email && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resendingEmail || resendWait > 0}
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white hover:bg-slate-50 disabled:bg-slate-100 border border-slate-300 text-slate-800 disabled:text-slate-600 text-[15px] font-semibold rounded-xl transition cursor-pointer disabled:cursor-default tabular-nums break-keep"
                >
                  {resendingEmail
                    ? '보내는 중...'
                    : resendWait > 0
                    ? `${resendWait}초 뒤에 인증 메일 다시 받기`
                    : '인증 메일 다시 받기'}
                </button>
              )}

              {/* 소셜 로그인: 이메일 로그인과 별도 버튼(type=button)이라 이메일 입력·제출에는 영향 없음 */}
              <div className="space-y-2">
                {inAppBrowser && (
                  <div className="text-[13px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 space-y-1.5">
                    <p>
                      앱 안의 브라우저에서는 Google 로그인이 차단될 수 있습니다. Chrome·Safari 등
                      기본 브라우저에서 열어 주세요.
                    </p>
                    {inAppBrowser === 'kakaotalk' && (
                      <a
                        href={getKakaoTalkExternalOpenUrl(window.location.href)}
                        className="min-h-[44px] inline-flex items-center font-bold underline underline-offset-2"
                      >
                        기본 브라우저로 열기
                      </a>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOAuthLogin('google')}
                    disabled={Boolean(oauthStarting) || authSubmitting}
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-[15px] font-semibold border border-slate-300 rounded-xl transition cursor-pointer"
                  >
                    <GoogleLogo />
                    <span>{oauthStarting === 'google' ? '연결 중...' : 'Google로 계속하기'}</span>
                  </button>
                  {/* 네이버 로그인 버튼 사용 가이드: 배경 #03A94D, 로고·글자 흰색, 로고-글자 간격 8px(gap-2)
                      글자 크기는 구글·카카오 버튼과 같게(사용자 결정 2026-12-25). 흰 글자/녹색 대비 3.09:1은
                      네이버가 색 변경을 금지해 브랜드 예외로 둠 */}
                  <button
                    type="button"
                    onClick={() => handleOAuthLogin('custom:naver')}
                    disabled={Boolean(oauthStarting) || authSubmitting}
                    className="theme-keep min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-[#03A94D] hover:brightness-95 disabled:opacity-60 text-white text-[15px] font-semibold rounded-xl transition cursor-pointer"
                  >
                    <NaverLogo />
                    <span>{oauthStarting === 'custom:naver' ? '연결 중...' : '네이버로 계속하기'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOAuthLogin('kakao')}
                    disabled={Boolean(oauthStarting) || authSubmitting}
                    className="theme-keep min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-[#FEE500] hover:brightness-95 disabled:opacity-60 text-black/85 text-[15px] font-semibold rounded-xl transition cursor-pointer"
                  >
                    <KakaoLogo />
                    <span>{oauthStarting === 'kakao' ? '연결 중...' : '카카오로 계속하기'}</span>
                  </button>
                </div>
                {authMode === 'login' && (
                  <p className="text-[13px] text-slate-500 leading-snug">
                    처음 이용하시면 자동으로 계정이 생성됩니다.
                  </p>
                )}
                <div className="flex items-center gap-2 text-[13px] text-slate-500">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span>또는 이메일로 {authMode === 'login' ? '로그인' : '가입'}</span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>
              </div>

              <div className="space-y-2.5">
                <input
                  ref={emailInputRef}
                  type="email"
                  autoComplete="email"
                  aria-label="이메일 주소"
                  placeholder="이메일 주소"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="min-h-[44px] w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <PasswordInput
                  key={authMode}
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  aria-label="비밀번호"
                  aria-describedby={authMode === 'signup' ? 'signup-password-rule' : undefined}
                  placeholder="비밀번호"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {authMode === 'signup' && (
                  <p id="signup-password-rule" className="text-[13px] text-slate-500 leading-snug break-keep">{PASSWORD_RULE_TEXT}</p>
                )}
                {authMode === 'signup' && (
                  <PasswordInput
                    autoComplete="new-password"
                    aria-label="비밀번호 확인"
                    placeholder="비밀번호 확인"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                )}
              </div>

              {authMode === 'signup' && (
                <label className="min-h-[44px] flex items-center gap-2.5 text-sm text-slate-600 leading-snug cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedPolicy}
                    aria-label="이용약관 및 개인정보 처리방침에 동의합니다"
                    onChange={(e) => setAgreedPolicy(e.target.checked)}
                    required
                    className="w-5 h-5 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    <button
                      ref={termsButtonRef}
                      type="button"
                      onClick={() => openPolicyFromSignup('terms')}
                      className="min-h-[44px] inline-flex items-center underline font-semibold text-slate-800 hover:text-blue-600 cursor-pointer"
                    >
                      이용약관
                    </button>
                    (임차인 정보 처리 위탁·재위탁 포함){' 및 '}
                    <button
                      ref={privacyButtonRef}
                      type="button"
                      onClick={() => openPolicyFromSignup('privacy')}
                      className="min-h-[44px] inline-flex items-center underline font-semibold text-slate-800 hover:text-blue-600 cursor-pointer"
                    >
                      개인정보 처리방침
                    </button>
                    에 동의합니다.
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white text-[15px] font-semibold rounded-xl transition cursor-pointer"
              >
                {authSubmitting
                  ? '처리 중...'
                  : authMode === 'login'
                  ? '로그인'
                  : '계정 만들기'}
              </button>

              {authMode === 'login' && (
                <div className="pt-1 space-y-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-[13px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => {
                        setShowEmailHelp((prev) => !prev);
                        setResetMessage({ type: '', text: '' });
                      }}
                      className="min-h-[44px] inline-flex items-center hover:text-slate-800 underline underline-offset-2 transition cursor-pointer"
                    >
                      가입 이메일 찾기
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsResetMode(true);
                        setResetMessage({ type: '', text: '' });
                        setAuthError?.('');
                        window.setTimeout(() => emailInputRef.current?.focus(), 60);
                      }}
                      className="min-h-[44px] inline-flex items-center text-blue-600 hover:text-blue-700 font-semibold transition cursor-pointer"
                    >
                      비밀번호 찾기
                    </button>
                  </div>

                  {showEmailHelp && (
                    <div className="text-[13px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5 leading-relaxed space-y-1">
                      <div className="font-bold text-slate-800">가입 이메일 확인 팁</div>
                      <p>1. 자주 쓰는 개인·업무 이메일로 시도해 보세요.</p>
                      <p>2. 대리인 초대라면 소유자에게 전달한 이메일을 확인하세요.</p>
                      <p>3. 회원가입 탭에서 가입 여부를 확인할 수 있습니다.</p>
                    </div>
                  )}
                </div>
              )}
            </form>
          )}
        </div>
      )}
    </div>
  );
}