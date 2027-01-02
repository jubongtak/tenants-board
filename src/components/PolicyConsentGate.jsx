import React, { useEffect, useRef, useState } from 'react';
import { supabase, APP_NAME } from '../lib/supabase';
import { BUSINESS_INFO } from '../data/businessInfo';
import { AUTH_NETWORK_ERROR_MESSAGE, isAuthNetworkError } from '../utils/leaseHelpers';
import { signOutOnPurpose } from '../utils/signOut';
import { buildPolicyConsent } from '../utils/policyConsent';
import { LEGAL_DATES } from './legal/LegalContent';
import BrandMark from './BrandMark';
import PolicyModal from './modals/PolicyModal';

// 동의 기록이 없는 계정의 필수 동의 화면 (대시보드 진입 전 1회)
// - 새 계정(isNew): 간편 로그인으로 방금 가입. 자료가 없음
// - 기존 계정: 동의하지 않아도 수납 내역 백업과 회원탈퇴를 할 수 있음
// 동의가 저장되면 세션이 갱신되어(USER_UPDATED) App 이 대시보드로 넘어감
export default function PolicyConsentGate({
  accountEmail,
  isNew,
  dataStatus, // 'loading' | 'failed' | 'ready'
  ownsBuildings,
  onReload,
  onExportCsv,
  onDeleteAccount,
}) {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(''); // 'save' | 'logout' | ''
  const [error, setError] = useState('');
  const [policyTab, setPolicyTab] = useState(null); // 'terms' | 'privacy' | null
  const policyOpenerRef = useRef(null);
  const errorRef = useRef(null);

  // 작은 화면에서 안내가 화면 밖에 나오지 않게 함
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'center' });
  }, [error]);

  const run = async (kind, action, failMessage) => {
    if (busy) return;
    setBusy(kind);
    setError('');
    const { error: actionError } = await action().catch((err) => ({ error: err }));
    setBusy('');
    if (actionError) setError(isAuthNetworkError(actionError) ? AUTH_NETWORK_ERROR_MESSAGE : failMessage);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!agreed) return;
    run(
      'save',
      () => supabase.auth.updateUser({ data: buildPolicyConsent(LEGAL_DATES) }),
      '동의 내용을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'
    );
  };

  const handleSignOut = () =>
    run('logout', () => signOutOnPurpose(supabase), '로그아웃하지 못했습니다. 잠시 후 다시 시도해 주세요.');

  const openPolicy = (tab) => (e) => {
    policyOpenerRef.current = e.currentTarget;
    setPolicyTab(tab);
  };
  const closePolicy = () => {
    setPolicyTab(null);
    policyOpenerRef.current?.focus();
  };

  return (
    <div translate="no" className="min-h-dvh bg-slate-50 text-slate-900 flex p-4 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pb-4">
      <main className="m-auto w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6">
        <form onSubmit={handleSubmit} aria-labelledby="policy-consent-title" className="space-y-4">
          <div className="inline-flex items-center gap-2 text-[15px] font-extrabold tracking-tight">
            <BrandMark size={20} />
            <span>{APP_NAME}</span>
          </div>

          <div className="space-y-1.5 break-keep">
            <h1 id="policy-consent-title" className="text-lg font-extrabold">{isNew ? '약관에 동의하면 시작할 수 있어요' : '약관 동의를 한 번 확인해 주세요'}</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isNew
                ? '처음 이용하는 계정이라 필수 동의가 필요합니다. 동의는 한 번만 받습니다.'
                : '이 계정에는 동의 기록이 없어 한 번만 확인합니다. 동의하면 기존 자료 그대로 이어서 이용할 수 있습니다.'}
            </p>
            {accountEmail && <p className="text-[13px] text-slate-500 break-all">로그인한 계정: {accountEmail}</p>}
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
            {[
              ['terms', '이용약관', <>임차인 정보 처리 <span className="whitespace-nowrap">위탁·재위탁</span> 포함</>],
              ['privacy', '개인정보 처리방침', ''],
            ].map(([tab, title, note]) => (
              <div key={tab} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0 break-keep">
                  <div className="text-[15px] font-bold">{title}</div>
                  {note && <div className="text-[13px] text-slate-600">{note}</div>}
                  <div className="text-[13px] text-slate-500 tabular-nums">시행일 <span className="inline-block">{LEGAL_DATES[tab].effective}</span></div>
                </div>
                <button
                  type="button"
                  onClick={openPolicy(tab)}
                  aria-label={`${title} 내용 보기`}
                  className="min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap px-2 text-sm font-semibold text-blue-600 hover:text-blue-700 underline underline-offset-2 cursor-pointer"
                >
                  내용 보기
                </button>
              </div>
            ))}
          </div>

          <label className="min-h-[44px] flex items-center gap-2.5 text-[15px] font-semibold text-slate-800 leading-snug break-keep cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              required
              className="w-5 h-5 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>[필수] 이용약관 및 개인정보 처리방침에 동의합니다.</span>
          </label>

          {error && (
            <div ref={errorRef} role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 p-2.5 rounded-xl break-keep">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!agreed || Boolean(busy)}
            className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white text-[15px] font-semibold rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
          >
            {busy === 'save' ? '저장 중...' : isNew ? '동의하고 시작하기' : '동의하고 계속하기'}
          </button>

          <div className="pt-3 border-t border-slate-100 space-y-1">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={Boolean(busy)}
              className="w-full min-h-[44px] text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-60 cursor-pointer"
            >
              {busy === 'logout' ? '로그아웃 중...' : '동의하지 않고 로그아웃'}
            </button>
            {isNew ? (
              <p className="text-[13px] text-slate-500 leading-relaxed break-keep">
                로그아웃해도 방금 만들어진 계정은 남습니다. 계정 삭제를 원하시면{' '}
                <a href={`mailto:${BUSINESS_INFO.email}`} className="inline-block underline underline-offset-2">
                  {BUSINESS_INFO.email}
                </a>
                으로 알려 주세요.
              </p>
            ) : (
              <div className="space-y-2 break-keep">
                <p className="text-[13px] text-slate-500 leading-relaxed">
                  로그아웃해도 계정과 자료는 그대로 남습니다. 동의하지 않아도 아래 기능은 이용할 수 있습니다.
                </p>
                {dataStatus === 'failed' ? (
                  <>
                    <p role="alert" className="text-sm text-red-600">건물 정보를 불러오지 못했습니다.</p>
                    <button type="button" onClick={onReload} disabled={Boolean(busy)} className="w-full min-h-[44px] px-3 py-2.5 bg-white hover:bg-slate-100 disabled:opacity-60 border border-slate-300 text-slate-800 text-sm font-semibold rounded-xl transition cursor-pointer disabled:cursor-not-allowed">
                      다시 불러오기
                    </button>
                  </>
                ) : (
                  (dataStatus === 'loading' || ownsBuildings) && (
                    <button
                      type="button"
                      onClick={onExportCsv}
                      disabled={Boolean(busy) || dataStatus === 'loading'}
                      className="w-full min-h-[44px] px-3 py-2.5 bg-white hover:bg-slate-100 disabled:opacity-60 border border-slate-300 text-slate-800 text-sm font-semibold rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      {dataStatus === 'loading' ? '자료를 불러오는 중...' : <>최근 24개월 수납 내역 받기 <span className="whitespace-nowrap">(CSV)</span></>}
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={onDeleteAccount}
                  disabled={Boolean(busy)}
                  className="w-full min-h-[44px] text-sm font-semibold text-rose-700 underline underline-offset-2 disabled:opacity-60 cursor-pointer"
                >
                  회원탈퇴
                </button>
              </div>
            )}
          </div>
        </form>
      </main>

      <PolicyModal isOpen={Boolean(policyTab)} initialTab={policyTab || 'terms'} onClose={closePolicy} />
    </div>
  );
}
