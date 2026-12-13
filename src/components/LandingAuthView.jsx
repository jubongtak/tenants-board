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
} from 'lucide-react';
import { supabase, APP_NAME, APP_TAGLINE } from '../lib/supabase';

const FEATURES = [
  {
    icon: CheckCircle2,
    title: '월세 수납·납부일 한눈에 관리',
    desc: '연·월별 수납 현황과 입금일, 미납·선입금·특약 여부를 카드 단위로 빠르게 체크합니다.',
  },
  {
    icon: FileText,
    title: '전자세금계산서 발행 정보 정리',
    desc: '사업자등록번호, 공급가액·부가세, 수신 이메일을 간편하게 복사하고 발행 이력을 기록합니다.',
  },
  {
    icon: Camera,
    title: '입·퇴실 사진첩 & 중개 기록',
    desc: '현장 점검 사진과 부동산 매물 진행 내역을 호실별로 모아 분쟁과 누락을 줄입니다.',
  },
];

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
}) {
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [showEmailHelp, setShowEmailHelp] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState({ type: '', text: '' });

  const emailInputRef = useRef(null);
  const backdropDownRef = useRef(false);

  const openAuthModal = (nextMode) => {
    if (nextMode && setAuthMode) {
      setAuthMode(nextMode);
    }
    setIsResetMode(false);
    setShowEmailHelp(false);
    setResetMessage({ type: '', text: '' });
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

  const handleBrandHome = (e) => {
    e.preventDefault();
    closeAuthModal();
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
          text: '재설정 메일 요청이 많아 일시 제한되었습니다. 잠시 후 다시 시도해 주세요.',
        });
        return;
      }
      setResetMessage({
        type: 'error',
        text: '재설정 메일을 보내지 못했습니다. 이메일 주소를 확인한 뒤 다시 시도해 주세요.',
      });
      return;
    }

    setResetMessage({
      type: 'success',
      text: `${trimmedEmail} 주소로 비밀번호 재설정 링크를 보냈습니다. 받은편지함(또는 스팸함)을 확인해 주세요.`,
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
    <div translate="no" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 상단 네비게이션 */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3">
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

      {/* 히어로 + 주요 기능 본문 */}
      <main
        id="top"
        className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-16 sm:space-y-20"
      >
        <section className="max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{APP_TAGLINE}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
            복잡한 호실 임대 관리,
            <br />
            <span className="text-blue-600">오늘 확인할 것만</span> 깔끔하게
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            건물과 호실별 월세 수납 현황, 세금계산서 발행 정보, 입·퇴실 사진과
            중개 메모를 모바일·태블릿·PC 어디서든 정돈된 보드로 관리하세요.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="min-h-[46px] inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl shadow-xs transition cursor-pointer"
            >
              <span>무료로 시작하기</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#features"
              className="min-h-[46px] inline-flex items-center px-5 py-3 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-sm font-semibold rounded-xl transition"
            >
              주요 기능 보기
            </a>
          </div>
        </section>

        {/* 주요 기능 섹션 (#features) */}
        <section
          id="features"
          className="scroll-mt-20 space-y-5 pt-8 border-t border-slate-200/80"
        >
          <div className="space-y-1">
            <span className="text-xs font-bold text-blue-600">주요 기능</span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              현장에서 자주 쓰는 기능만 담았습니다
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{title}</h3>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* 하단 푸터 */}
      <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>{APP_NAME}</span>
          <span>월세 수납 · 세금계산서 · 입·퇴실 기록 관리</span>
        </div>
      </footer>

      {/* 로그인 / 회원가입 / 비밀번호 찾기 팝업 모달 */}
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
                가입할 때 사용한 이메일 주소를 입력하시면 비밀번호를 새로 설정할 수 있는 안내 링크를 보내드립니다.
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

              <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setResetMessage({ type: '', text: '' });
                  }}
                  className="hover:text-slate-800 font-semibold transition cursor-pointer"
                >
                  ← 로그인 화면으로 돌아가기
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

              <p className="text-xs text-slate-500 leading-relaxed">
                {authMode === 'login'
                  ? '임대인 또는 업무 대행 계정의 이메일과 비밀번호로 로그인하세요.'
                  : '새 계정을 만들면 내 건물·호실 관리 또는 업무 대행 연결을 시작할 수 있습니다.'}
              </p>

              {authMode === 'signup' && (
                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 leading-relaxed">
                  가입 후 이메일 인증이 필요한 설정인 경우 받은편지함(또는 스팸함)의 인증 링크를 먼저 확인해 주세요.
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
                      가입 이메일이 기억나지 않나요?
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
                      <p>1. 평소 자주 쓰는 개인·업무 이메일로 로그인해 보세요.</p>
                      <p>2. 대리인 초대를 받은 경우 건물 소유자에게 전달한 이메일을 확인하세요.</p>
                      <p>3. 회원가입 탭에 이메일을 넣어보면 이미 가입된 계정인지 확인할 수 있습니다.</p>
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