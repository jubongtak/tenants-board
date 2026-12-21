import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileText,
  Camera,
  UserPlus,
  ArrowRight,
  ShieldCheck,
  X,
  KeyRound,
  BellRing,
  DoorOpen,
  FileCheck2,
  Wrench,
  FileClock,
  Copy,
  Check,
  PlayCircle,
  ChevronDown,
  ClipboardList,
  CalendarCheck,
  Receipt,
} from 'lucide-react';
import { supabase, APP_NAME, APP_TAGLINE } from '../lib/supabase';
import PolicyModal from './modals/PolicyModal';
import { GUIDE_ITEMS, LANDING_EXTRA_FAQ, LANDING_TAIL_FAQ } from '../data/guide';
import { BUSINESS_INFO, BUSINESS_INFO_FIELDS } from '../data/businessInfo';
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

const businessInfoRows = BUSINESS_INFO_FIELDS.map((f) => ({
  ...f,
  value: String(BUSINESS_INFO[f.key] || '').trim(),
})).filter((f) => f.value);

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

function SectionHeading({ id, eyebrow, title, desc }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-bold tracking-wide text-blue-600">{eyebrow}</p>
      <h2 id={id} className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
        {title}
      </h2>
      {desc && <p className="text-sm text-slate-500">{desc}</p>}
    </div>
  );
}

function FeaturePreview({ type }) {
  if (type === 'payment') {
    return (
      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-[11px]">
        <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-slate-200/70">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-extrabold text-slate-800 shrink-0">901호</span>
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px] inline-flex items-center gap-0.5 shrink-0">
              <Check className="w-2.5 h-2.5" />
              완납
            </span>
          </div>
          <span className="font-bold text-slate-900 tabular-nums shrink-0">385,000원</span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-amber-200/80">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-extrabold text-slate-800 shrink-0">526호</span>
            <span className="px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[11px] shrink-0">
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
      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-[11px]">
        <div className="flex items-center justify-between text-slate-500">
          <span className="font-medium">공급가액 (VAT 별도)</span>
          <span className="font-extrabold text-slate-900 tabular-nums">350,000원</span>
        </div>
        <div className="flex items-center gap-1.5 pt-0.5">
          <span className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-[11px] group-hover:border-blue-300 group-hover:text-blue-700 transition">
            <Copy className="w-3 h-3" />
            정보 복사
          </span>
          <span className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[11px]">
            <CheckCircle2 className="w-3 h-3" />
            발행완료
          </span>
        </div>
        <p data-testid="landing-hometax-flow" className="text-[11px] text-slate-500 leading-snug">
          정보 복사 → 홈택스에서 발급 → 임대체크에 발급일 기록
        </p>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-[11px]">
      <div className="flex items-center gap-1.5">
        <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-bold text-[11px]">
          입실 시
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-semibold text-[11px]">
          퇴실 점검
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-semibold text-[11px]">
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
        <div className="h-9 rounded-lg bg-white border border-dashed border-slate-300 flex items-center justify-center text-[11px] font-bold text-slate-400">
          +3
        </div>
      </div>
    </div>
  );
}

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
  const [oauthStarting, setOauthStarting] = useState(''); // 'google' | 'kakao' | ''
  const [inAppBrowser] = useState(() => detectInAppBrowser());

  const emailInputRef = useRef(null);
  const backdropDownRef = useRef(false);
  const reopenAuthAfterPolicyRef = useRef(null); // 'signup' | null

  const openAuthModal = (nextMode, { preserveAgreedPolicy = false } = {}) => {
    reopenAuthAfterPolicyRef.current = null;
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
    backdropDownRef.current = false;
    setIsAuthOpen(true);
    window.setTimeout(() => {
      emailInputRef.current?.focus();
    }, 80);
  };

  const closeAuthModal = () => {
    backdropDownRef.current = false;
    setIsAuthOpen(false);
    setIsResetMode(false);
    setShowEmailHelp(false);
    setResetMessage({ type: '', text: '' });
  };

  const openPolicyFromSignup = (tab) => {
    reopenAuthAfterPolicyRef.current = 'signup';
    closeAuthModal();
    setPolicyTab(tab);
  };

  const closePolicyModal = () => {
    const returnMode = reopenAuthAfterPolicyRef.current;
    reopenAuthAfterPolicyRef.current = null;
    setPolicyTab(null);
    if (returnMode) {
      openAuthModal(returnMode, { preserveAgreedPolicy: true });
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

  useEffect(() => {
    if (!isAuthOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAuthOpen]);

  return (
    <div
      translate="no"
      className="min-h-screen bg-slate-50 bg-[radial-gradient(ellipse_at_top_right,_rgba(219,234,254,0.65),_transparent_52%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.16),_transparent_52%)] text-slate-900 flex flex-col"
    >
      <header data-notice-anchor className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <a
            href="#top"
            onClick={handleBrandHome}
            className="inline-flex items-center gap-2 text-base font-extrabold text-blue-600 hover:text-blue-700 transition shrink-0"
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>{APP_NAME}</span>
          </a>

          <nav className="flex items-center gap-1.5 sm:gap-3 text-xs sm:text-sm font-semibold">
            <a
              href="#features"
              className="text-slate-600 hover:text-slate-900 px-2.5 py-2 rounded-xl transition"
            >
              주요 기능
            </a>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="text-slate-700 hover:text-slate-900 hover:bg-slate-100 px-3 py-2 rounded-xl transition cursor-pointer"
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-xl transition cursor-pointer"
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
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-4 animate-fade-up">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{APP_TAGLINE}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
              호실 임대 관리,
              <br />
              <span className="text-blue-600">오늘 할 일만</span> 깔끔하게
            </h1>

            <p className="text-sm sm:text-base text-slate-600 max-w-xl">
              호실 몇 개부터 건물 하나까지, 월세 수납·세금계산서·입퇴실 기록을 한 화면에서 챙기세요.
            </p>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={() => openAuthModal('signup')}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 bg-blue-600 hover:bg-blue-700 hover:-translate-y-0.5 text-white text-sm font-bold rounded-xl shadow-xs transition cursor-pointer"
              >
                <span>무료로 시작하기</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              {onStartDemo && (
                <button
                  type="button"
                  onClick={onStartDemo}
                  aria-label="샘플 데이터로 둘러보기"
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-5 py-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-bold rounded-xl transition cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4 shrink-0 text-blue-600" />
                  <span className="sm:hidden">샘플로 둘러보기</span>
                  <span className="hidden sm:inline">샘플 데이터로 둘러보기</span>
                </button>
              )}
            </div>
            <p data-testid="landing-signup-note" className="text-xs text-slate-500">
              카드 등록 없이 무료로 시작 · 베타 기간 모든 기능 무료
            </p>
          </div>

          {/* 벤치마킹 플로팅 알림 프리뷰 카드 */}
          <div
            className="lg:col-span-5 relative pt-3 pb-4 animate-fade-up"
            style={{ animationDelay: '0.1s' }}
          >
            {/* 상단 우측 플로팅 알림 뱃지 */}
            <div className="sm:ml-auto sm:max-w-[300px] mb-3 bg-white border border-amber-200/90 rounded-2xl px-3.5 py-2.5 shadow-md flex items-start gap-2.5 animate-float-gentle transition hover:-translate-y-0.5">
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="min-w-0 text-xs">
                <div className="font-extrabold text-slate-900">리마인드 알림 준비됨</div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  901호 납부일 경과 3일 · 안내 문자 바로 복사
                </p>
              </div>
            </div>

            {/* 샘플 청구 요약 카드 */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3 transition hover:shadow-md">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-blue-600">하늘타워 (예시)</span>
                  <div className="text-sm font-extrabold text-slate-900">
                    901호 · (주)샘플오피스
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                  납부일 경과 3일
                </span>
              </div>

              <div className="bg-slate-50 rounded-2xl p-3 flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-500">이번 달 청구 합계</span>
                <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                  385,000원
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                <span>약정일 매월 10일 · VAT 별도</span>
                <span className="font-semibold text-blue-600">세금계산서 대기</span>
              </div>
            </div>

            {/* 하단 좌측 세금계산서 알림 뱃지 */}
            <div
              className="max-w-[300px] mt-3 sm:ml-auto sm:mr-3 bg-white border border-indigo-200/90 rounded-2xl px-3.5 py-2.5 shadow-md flex items-center gap-2.5 relative z-10 animate-float-gentle transition hover:-translate-y-0.5"
              style={{ animationDelay: '1.2s' }}
            >
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <FileClock className="w-4 h-4" />
              </div>
              <div className="min-w-0 text-xs">
                <div className="font-bold text-indigo-950">선청구 발행일 알림</div>
                <p className="text-[11px] text-indigo-700 truncate">
                  매월 10일 청구 발행 대상 1건 확인
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 이렇게 써요: 처음 쓰는 흐름 3단계 */}
        <section aria-labelledby="landing-steps-title" data-testid="landing-steps" className="space-y-5">
          <SectionHeading
            id="landing-steps-title"
            eyebrow="이렇게 써요"
            title="등록은 한 번, 매달은 확인과 기록만"
          />
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
            {STEPS.map(({ key, icon: Icon, title, desc }, idx) => (
              <li
                key={key}
                className="relative bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex md:flex-col gap-3"
              >
                <div className="flex items-center gap-2 shrink-0">
                  <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center tabular-nums">
                    {idx + 1}
                  </span>
                  <Icon aria-hidden="true" className="hidden md:block w-5 h-5 text-blue-600" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">{title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{desc}</p>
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
            eyebrow="주요 기능"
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
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">{title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{desc}</p>
                </div>

                <FeaturePreview type={key} />
              </div>
            ))}
          </div>
        </section>

        {/* 자주 묻는 질문: 요금·보안(랜딩 전용) + 이용 가이드와 같은 내용(src/data/guide.js)을 접이식으로 */}
        <section id="faq" aria-labelledby="landing-faq-title" className="scroll-mt-20 space-y-5">
          <SectionHeading id="landing-faq-title" eyebrow="FAQ" title="자주 묻는 질문" />
          <div className="space-y-2">
            {LANDING_FAQ_ORDER.map((item) => (
              <details
                key={item.q}
                data-testid="landing-faq-item"
                className="group bg-white rounded-2xl border border-slate-200 open:border-blue-200"
              >
                <summary className="flex items-start justify-between gap-3 px-4 py-3.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-sm font-bold text-slate-900">
                  <span>Q. {item.q}</span>
                  <ChevronDown aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                <ul className="px-4 pb-4 -mt-1 space-y-1 text-xs sm:text-sm text-slate-600 leading-relaxed list-disc pl-8">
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
            <p className="text-sm text-blue-100">
              카드 등록 없이 가입하고, 먼저 샘플 데이터로 둘러볼 수도 있어요.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:flex gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 sm:px-6 py-3 bg-white hover:bg-blue-50 text-blue-700 text-sm font-bold rounded-xl transition cursor-pointer"
            >
              <span>무료로 시작하기</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            {onStartDemo && (
              <button
                type="button"
                onClick={onStartDemo}
                className="min-h-[48px] inline-flex items-center justify-center px-4 sm:px-5 py-3 bg-blue-700 hover:bg-blue-800 text-white border border-blue-400/60 text-sm font-bold rounded-xl transition cursor-pointer"
              >
                샘플로 둘러보기
              </button>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>{APP_NAME}</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                reopenAuthAfterPolicyRef.current = null;
                setPolicyTab('terms');
              }}
              className="hover:text-slate-800 underline underline-offset-2 transition cursor-pointer"
            >
              이용약관
            </button>
            <button
              type="button"
              onClick={() => {
                reopenAuthAfterPolicyRef.current = null;
                setPolicyTab('privacy');
              }}
              className="hover:text-slate-800 underline underline-offset-2 transition cursor-pointer"
            >
              개인정보 처리방침
            </button>
          </div>
        </div>
        {/* 사업자 정보 (카카오 비즈니스 채널 등 서비스명-사업자 연관 확인용). 값이 있는 항목만 표시 */}
        {businessInfoRows.length > 0 && (
          <address
            data-testid="landing-business-info"
            aria-label={`${APP_NAME} 사업자 정보`}
            className="max-w-5xl mx-auto mt-3 pt-3 border-t border-slate-100 not-italic text-[11px] leading-relaxed text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5"
          >
            {businessInfoRows.map((f) => (
              <span key={f.key} className="break-keep">
                <span className="text-slate-400">{f.label}</span>{' '}
                {f.isEmail ? (
                  <a href={`mailto:${f.value}`} className="hover:text-slate-800 underline underline-offset-2">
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
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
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
          {isResetMode ? (
            <form
              onSubmit={handleSendPasswordReset}
              onMouseDown={() => {
                backdropDownRef.current = false;
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-blue-600">
                  <KeyRound className="w-4 h-4" />
                  <span>비밀번호 재설정</span>
                </div>
                <button
                  type="button"
                  onClick={closeAuthModal}
                  aria-label="닫기"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                가입한 이메일 주소를 입력하시면 재설정 링크를 보내드립니다.
              </p>

              {resetMessage.text && (
                <div
                  className={`text-xs p-2.5 rounded-xl border ${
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
                placeholder="가입한 이메일 주소"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <button
                type="submit"
                disabled={sendingReset}
                className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                {sendingReset ? '발송 중...' : '재설정 링크 보내기'}
              </button>

              <div className="pt-1 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setResetMessage({ type: '', text: '' });
                  }}
                  className="hover:text-slate-800 font-semibold transition cursor-pointer"
                >
                  ← 로그인으로 돌아가기
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={onSubmit}
              onMouseDown={() => {
                backdropDownRef.current = false;
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-blue-600">
                  <Building2 className="w-4 h-4" />
                  <span>{APP_NAME}</span>
                </div>
                <button
                  type="button"
                  onClick={closeAuthModal}
                  aria-label="닫기"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode?.('login');
                    setAuthError?.('');
                    setAuthNotice?.('');
                    setShowEmailHelp(false);
                  }}
                  className={`py-2.5 rounded-lg transition cursor-pointer ${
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
                    setAuthMode?.('signup');
                    setAuthError?.('');
                    setAuthNotice?.('');
                    setShowEmailHelp(false);
                  }}
                  className={`py-2.5 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer ${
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
                  ? '소셜 계정 또는 이메일·비밀번호로 로그인하세요.'
                  : '계정 생성 후 건물·호실 관리를 시작하세요.'}
              </p>

              {authMode === 'signup' && (
                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                  이메일 인증이 필요한 경우 받은편지함 또는 스팸함을 확인해 주세요.
                </p>
              )}

              {authError && (
                <div className="text-xs text-red-600 bg-red-50 border border-red-100 p-2.5 rounded-xl">
                  {authError}
                </div>
              )}
              {authNotice && (
                <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 p-2.5 rounded-xl">
                  {authNotice}
                </div>
              )}

              {/* 소셜 로그인: 이메일 로그인과 별도 버튼(type=button)이라 이메일 입력·제출에는 영향 없음 */}
              <div className="space-y-2">
                {inAppBrowser && (
                  <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 space-y-1.5">
                    <p>
                      앱 안의 브라우저에서는 Google 로그인이 차단될 수 있습니다. Chrome·Safari 등
                      기본 브라우저에서 열어 주세요.
                    </p>
                    {inAppBrowser === 'kakaotalk' && (
                      <a
                        href={getKakaoTalkExternalOpenUrl(window.location.href)}
                        className="inline-block font-bold underline underline-offset-2"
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
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-sm font-semibold border border-slate-300 rounded-xl transition cursor-pointer"
                  >
                    <GoogleLogo />
                    <span>{oauthStarting === 'google' ? '연결 중...' : 'Google로 계속하기'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOAuthLogin('kakao')}
                    disabled={Boolean(oauthStarting) || authSubmitting}
                    className="theme-keep min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-[#FEE500] hover:brightness-95 disabled:opacity-60 text-black/85 text-sm font-semibold rounded-xl transition cursor-pointer"
                  >
                    <KakaoLogo />
                    <span>{oauthStarting === 'kakao' ? '연결 중...' : '카카오로 계속하기'}</span>
                  </button>
                </div>
                {authMode === 'login' && (
                  <p className="text-[10px] text-slate-400 leading-snug">
                    소셜 계정으로 처음 이용하시면 이용약관 및 개인정보 처리방침에 동의한 것으로 봅니다.
                  </p>
                )}
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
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
                  placeholder="이메일 주소"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="password"
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder={authMode === 'signup' ? '비밀번호 (6자 이상)' : '비밀번호'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {authMode === 'signup' && (
                  <input
                    type="password"
                    autoComplete="new-password"
                    placeholder="비밀번호 확인"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                )}
              </div>

              {authMode === 'signup' && (
                <label className="flex items-start gap-2 text-[11px] text-slate-600 leading-snug cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedPolicy}
                    onChange={(e) => setAgreedPolicy(e.target.checked)}
                    required
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    <button
                      type="button"
                      onClick={() => openPolicyFromSignup('terms')}
                      className="underline font-semibold text-slate-800 hover:text-blue-600 cursor-pointer"
                    >
                      이용약관
                    </button>
                    {' 및 '}
                    <button
                      type="button"
                      onClick={() => openPolicyFromSignup('privacy')}
                      className="underline font-semibold text-slate-800 hover:text-blue-600 cursor-pointer"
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
                className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                {authSubmitting
                  ? '처리 중...'
                  : authMode === 'login'
                  ? '로그인'
                  : '계정 만들기'}
              </button>

              {authMode === 'login' && (
                <div className="pt-1 space-y-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => {
                        setShowEmailHelp((prev) => !prev);
                        setResetMessage({ type: '', text: '' });
                      }}
                      className="hover:text-slate-800 underline underline-offset-2 transition cursor-pointer"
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
                      className="text-blue-600 hover:text-blue-700 font-semibold transition cursor-pointer"
                    >
                      비밀번호 찾기
                    </button>
                  </div>

                  {showEmailHelp && (
                    <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5 leading-relaxed space-y-1">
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