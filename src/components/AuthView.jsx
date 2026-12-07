import React from 'react';
import { Building2, UserPlus } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../lib/supabase';

export default function AuthView({
  authMode,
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
  return (
    <div translate="no" className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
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
          {authSubmitting ? '처리 중...' : authMode === 'login' ? '로그인' : '계정 만들기'}
        </button>
      </form>
    </div>
  );
}