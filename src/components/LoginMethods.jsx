import React from 'react';
import { OAUTH_PROVIDER_LABELS } from '../utils/oauth';
import { GoogleLogo, KakaoLogo, NaverLogo } from './SocialLogos';

const LOGOS = {
  google: [GoogleLogo, 'bg-white ring-1 ring-slate-300'],
  'custom:naver': [NaverLogo, 'bg-[#03A94D]'],
  kakao: [KakaoLogo, 'bg-[#FEE500]'],
};

// 설정 > 내 계정 · 권한 카드의 로그인 수단 한 줄 (표시만)
export default function LoginMethods({ providers }) {
  return (
    <p data-testid="login-methods" className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] font-bold text-slate-700 break-keep">
      {providers.map((p) => {
        const [Logo, tone] = LOGOS[p];
        return (
          <span key={p} className={`theme-keep w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 [&>svg]:w-3.5 [&>svg]:h-3.5 ${tone}`}>
            <Logo />
          </span>
        );
      })}
      <span>
        {providers.length > 0
          ? `${providers.map((p) => OAUTH_PROVIDER_LABELS[p]).join(' · ')}로 로그인`
          : '연결된 간편 로그인 없음'}
      </span>
    </p>
  );
}
