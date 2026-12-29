import React, { useEffect } from 'react';
import { FileText, Shield, ArrowLeft } from 'lucide-react';
import { APP_NAME } from '../../lib/appName';
import { getBusinessInfoRows } from '../../data/businessInfo';
import LegalContent, { LEGAL_DATES } from './LegalContent';

// /terms·/privacy 주소로 바로 여는 약관 페이지 (로그인 없이 열람, 결제 대행사 심사용)
const TABS = [
  { key: 'terms', href: '/terms', label: '이용약관', Icon: FileText },
  { key: 'privacy', href: '/privacy', label: '개인정보 처리방침', Icon: Shield },
];

export default function LegalPage({ tab }) {
  const current = TABS.find((t) => t.key === tab) || TABS[0];
  const businessRows = getBusinessInfoRows();

  useEffect(() => {
    document.title = `${current.label} | ${APP_NAME}`;
  }, [current.label]);

  return (
    <div translate="no" className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3 min-h-[56px]">
          <a href="/" className="min-h-[44px] inline-flex items-center text-base font-extrabold text-blue-600">
            {APP_NAME}
          </a>
          <a
            href="/"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            {APP_NAME}로 돌아가기
          </a>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 py-6">
        <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{current.label}</h1>
            <p className="text-[13px] text-slate-500 mt-1">시행일: {LEGAL_DATES[current.key].effective}</p>
          </div>

          <nav aria-label="약관 종류" className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-sm font-bold">
            {TABS.map(({ key, href, label, Icon }) => (
              <a
                key={key}
                href={href}
                aria-current={key === current.key ? 'page' : undefined}
                className={`min-h-[44px] py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition ${
                  key === current.key ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </a>
            ))}
          </nav>

          <div className="space-y-4 text-[15px] text-slate-600 leading-relaxed">
            <LegalContent tab={current.key} />
          </div>
        </div>
      </main>

      {businessRows.length > 0 && (
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-4">
          <address
            aria-label={`${APP_NAME} 사업자 정보`}
            className="max-w-3xl mx-auto not-italic text-[13px] leading-relaxed text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5"
          >
            {businessRows.map((f) => (
              <span key={f.key} className="break-keep">
                <span className="font-semibold text-slate-600">{f.label}</span>{' '}
                {f.isEmail ? (
                  <a href={`mailto:${f.value}`} className="underline underline-offset-2 hover:text-slate-800">
                    {f.value}
                  </a>
                ) : (
                  f.value
                )}
              </span>
            ))}
          </address>
        </footer>
      )}
    </div>
  );
}
