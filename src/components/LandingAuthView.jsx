import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Camera,
  ArrowRight,
  X,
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
import DialogKeyboard from './modals/DialogKeyboard';
import { GUIDE_ITEMS, LANDING_EXTRA_FAQ, LANDING_TAIL_FAQ } from '../data/guide';
import BuildingFacade from './landing/BuildingFacade';
import { getBusinessInfoRows } from '../data/businessInfo';
import {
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

export default function LandingAuthView({
  authError,
  setAuthError,
  onStartDemo,
  openAuthOnMount = false,
}) {
  // 체험 모드 배너의 [무료로 시작하기]로 돌아온 경우 로그인 창을 바로 연 상태로 시작
  const [isAuthOpen, setIsAuthOpen] = useState(openAuthOnMount);
  const [oauthStarting, setOauthStarting] = useState(''); // 'google' | 'custom:naver' | 'kakao' | ''
  const [inAppBrowser] = useState(() => detectInAppBrowser());

  const backdropDownRef = useRef(false);
  // 작은 휴대폰에서도 안내가 보이도록 그 자리로 옮김
  const authMessageRef = useRef(null);
  // 창이 열리거나 안내가 끼어들면 버튼 자리가 바뀜 → 빠르게 두 번 누른 두 번째 탭이 다른 버튼이나 창 바깥(닫기)에 닿지 않도록 잠깐 무시
  const buttonsMovedAtRef = useRef(0);
  const isSecondTap = () => Date.now() - buttonsMovedAtRef.current < 500;
  useEffect(() => {
    buttonsMovedAtRef.current = Date.now();
    authMessageRef.current?.scrollIntoView({ block: 'nearest' });
  }, [authError, isAuthOpen]);
  // 로그인 화면에서 뒤로 돌아오면 브라우저가 떠날 때의 화면을 그대로 되살림 → 버튼이 '연결 중...'에 멈추지 않게 함
  useEffect(() => {
    const handlePageShow = (e) => {
      if (e.persisted) setOauthStarting('');
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);
  const authDialogRef = useRef(null);
  const authTitleRef = useRef(null); // 첫 포커스: 특정 로그인 버튼이 미리 골라지지 않도록 제목에 둠
  // 처음 연 버튼이 화면에 없으면(창이 자동으로 열린 경우 등) 헤더 '로그인'으로 돌아가도록 포커스 복귀는 직접 처리
  // → 공통 훅의 자동 복귀는 끔
  const authRestoreFocusRef = useRef(false);
  const authOpenerRef = useRef(null);
  const headerLoginButtonRef = useRef(null);

  const openAuthModal = () => {
    const active = document.activeElement;
    authOpenerRef.current = active && active !== document.body ? active : null;
    setAuthError('');
    backdropDownRef.current = false;
    setIsAuthOpen(true);
  };

  const closeAuthModal = () => {
    backdropDownRef.current = false;
    setIsAuthOpen(false);
    const opener = authOpenerRef.current;
    authOpenerRef.current = null;
    window.setTimeout(() => {
      const target = opener && opener.isConnected ? opener : headerLoginButtonRef.current;
      if (target && target.isConnected && typeof target.focus === 'function') target.focus();
    }, 0);
  };

  const handleBrandHome = (e) => {
    e.preventDefault();
    closeAuthModal();
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  async function handleOAuthLogin(provider) {
    if (oauthStarting || isSecondTap()) return;
    setAuthError('');
    setOauthStarting(provider);
    // Supabase에서 해당 로그인이 꺼져 있으면 오류 페이지로 이동하지 않고 안내
    const enabled = await checkOAuthProviderEnabled(provider);
    if (enabled === false) {
      setOauthStarting('');
      setAuthError(getOAuthErrorMessage(provider, '', 'not enabled'));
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
      setAuthError(getOAuthErrorMessage(provider, '', error?.message || ''));
      return;
    }
    window.location.assign(data.url);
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
              onClick={openAuthModal}
              className="min-h-[44px] text-slate-700 hover:text-slate-900 hover:bg-slate-100 px-2 min-[380px]:px-3 py-2 rounded-xl transition cursor-pointer"
            >
              로그인
            </button>
            <button
              type="button"
              onClick={openAuthModal}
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
                onClick={openAuthModal}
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
              onClick={openAuthModal}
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

      {isAuthOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex overflow-y-auto overscroll-contain p-4 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pb-4"
          onMouseDown={(e) => {
            backdropDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (backdropDownRef.current && e.target === e.currentTarget && !isSecondTap()) {
              closeAuthModal();
            }
            backdropDownRef.current = false;
          }}
        >
          {/* 창이 화면보다 길면 바깥 래퍼가 스크롤됨. 가운데 정렬은 창의 m-auto로 (items-center는 위·아래가 잘림) */}
          {/* Esc 닫기·Tab 순환·포커스 복귀 (공통). 열리면 창 제목으로 포커스 */}
          <DialogKeyboard
            dialogRef={authDialogRef}
            onEscape={closeAuthModal}
            initialFocusRef={authTitleRef}
            restoreFocusRef={authRestoreFocusRef}
          />
          <div
            ref={authDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
            onMouseDown={() => {
              backdropDownRef.current = false;
            }}
            onClick={(e) => e.stopPropagation()}
            className="m-auto w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-6 space-y-4 break-keep"
          >
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-[15px] font-extrabold tracking-tight text-slate-900">
                <BrandMark size={20} />
                <span>{APP_NAME}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isSecondTap()) closeAuthModal();
                }}
                aria-label="닫기"
                className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-1.5 text-slate-500 hover:text-slate-700 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <h2
                id="auth-title"
                ref={authTitleRef}
                tabIndex={-1}
                className="text-lg font-extrabold text-slate-900 focus:outline-none"
              >
                간편 로그인으로 시작하기
              </h2>
              <p className="text-[15px] text-slate-600 leading-relaxed">
                쓰고 계신 계정을 눌러 주세요. 비밀번호를 새로 만들지 않아도 됩니다.
              </p>
            </div>

            {authError && (
              <div ref={authMessageRef} role="alert" className="scroll-my-4 text-[15px] text-red-600 bg-red-50 border border-red-100 p-2.5 rounded-xl">
                {authError}
              </div>
            )}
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
                  disabled={Boolean(oauthStarting)}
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
                  disabled={Boolean(oauthStarting)}
                  className="theme-keep min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-[#03A94D] hover:brightness-95 disabled:opacity-60 text-white text-[15px] font-semibold rounded-xl transition cursor-pointer"
                >
                  <NaverLogo />
                  <span>{oauthStarting === 'custom:naver' ? '연결 중...' : '네이버로 계속하기'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOAuthLogin('kakao')}
                  disabled={Boolean(oauthStarting)}
                  className="theme-keep min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-[#FEE500] hover:brightness-95 disabled:opacity-60 text-black/85 text-[15px] font-semibold rounded-xl transition cursor-pointer"
                >
                  <KakaoLogo />
                  <span>{oauthStarting === 'kakao' ? '연결 중...' : '카카오로 계속하기'}</span>
                </button>
              </div>
              <p className="pt-1 text-sm text-slate-600 leading-relaxed">
                처음이면 계정이 자동으로 만들어집니다. 약관 동의는 로그인한 다음에 받습니다.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}