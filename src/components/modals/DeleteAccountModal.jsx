import React, { useRef, useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import DialogKeyboard from './DialogKeyboard';
import PasswordInput from '../PasswordInput';
import { OAUTH_PROVIDER_LABELS, detectInAppBrowser } from '../../utils/oauth';

const CONFIRM_TEXT = '회원탈퇴';

const ERROR_TEXT = {
  wrong_password: '비밀번호가 일치하지 않습니다. 다시 확인해 주세요.',
  locked: '비밀번호를 여러 번 잘못 입력해 5분 동안 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.',
  rate_limited: '짧은 시간에 요청이 많아 일시 제한되었습니다. 잠시 후 다시 시도해 주세요.',
  network: '서버에 연결하지 못했습니다. 인터넷 연결(와이파이·데이터)을 확인한 뒤 다시 시도해 주세요.',
  reauth_required: '본인 확인 시간이 지났습니다. 다시 확인한 뒤 진행해 주세요.',
  social_failed: '소셜 로그인을 열지 못했습니다. 잠시 후 다시 시도해 주세요.',
  failed: '회원탈퇴 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
};

// 회원탈퇴: 삭제 범위 안내 → 백업 → 본인 확인(비밀번호 또는 소셜 재로그인) → 문구 입력 → 탈퇴
export default function DeleteAccountModal({
  ownedBuildingsCount,
  dataStatus, // 'loading' | 'failed' | 'ready': 삭제 범위를 정확히 보여 줄 수 있을 때만 탈퇴 가능
  onReload,
  methods,
  socialVerified,
  isConsentPending, // 약관 동의 화면에서 연 경우: 호실 화면·메뉴를 쓸 수 없어 안내가 다름
  onExportCsv,
  onSocialReauth,
  onDelete,
  onClose,
}) {
  const dialogRef = useRef(null);
  const titleRef = useRef(null); // 첫 포커스: 아래쪽 버튼에 두면 작은 화면에서 삭제 범위 안내가 가려진 채 열림
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const textMatches = typed.trim() === CONFIRM_TEXT;
  const dataReady = dataStatus === 'ready';
  const canDelete = !busy && dataReady && textMatches && (socialVerified || (methods.password && Boolean(password)));
  const googleMayBeBlocked = methods.social.includes('google') && Boolean(detectInAppBrowser());

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canDelete) return;
    setBusy(true);
    setError('');
    const code = await onDelete(password);
    if (!code) return; // 완료되면 창이 닫힘
    setPassword('');
    setError(code);
    setBusy(false);
  }

  async function handleSocial(provider) {
    setBusy(true);
    setError('');
    const started = await onSocialReauth(provider);
    if (!started) setError('social_failed');
    setBusy(false);
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-account-title"
        aria-describedby="delete-account-scope"
        aria-busy={busy || undefined}
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] max-h-[92dvh] overflow-y-auto overscroll-contain text-[15px] text-slate-700 break-keep tabular-nums"
      >
        <DialogKeyboard dialogRef={dialogRef} onEscape={onClose} busy={busy} initialFocusRef={titleRef} />

        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          <h2
            id="delete-account-title"
            ref={titleRef}
            tabIndex={-1}
            className="text-base font-bold text-slate-900 focus:outline-none"
          >
            회원탈퇴
          </h2>
        </div>

        <div id="delete-account-scope" className="space-y-2 leading-relaxed">
          {dataStatus === 'failed' ? (
            <>
              <p role="alert">
                건물 정보를 불러오지 못해 삭제되는 범위를 확인할 수 없습니다. 다시 불러온 뒤 탈퇴를 진행해 주세요.
              </p>
              <button
                type="button"
                onClick={onReload}
                disabled={busy}
                className="w-full min-h-[44px] px-3 py-2.5 bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 text-slate-800 font-bold rounded-xl transition"
              >
                다시 불러오기
              </button>
            </>
          ) : !dataReady ? (
            <p role="status">삭제되는 범위를 확인하고 있습니다.</p>
          ) : ownedBuildingsCount > 0 ? (
            <>
              <p>
                현재 보유 중인 건물({ownedBuildingsCount}개)과 아래 기록이 함께 삭제되며{' '}
                <strong className="text-rose-700">복구할 수 없습니다.</strong>
              </p>
              <ul className="list-disc pl-5 space-y-0.5">
                <li>건물과 호실</li>
                <li>임차인과 계약</li>
                <li>청구, 입금, 세금계산서 기록</li>
                <li>계약서와 현장 사진, PDF</li>
                <li>부동산 기록, 공동 운영과 대리인 연결</li>
                <li>내 계정과 프로필</li>
              </ul>
            </>
          ) : (
            <p>
              내 계정과 프로필이 삭제되며 복구할 수 없습니다. 연결된 업무 대행 권한이 해제되며, 임대인의
              건물·호실·수납 데이터는 그대로 유지됩니다.
            </p>
          )}
        </div>

        {dataReady && ownedBuildingsCount > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <p className="font-bold text-slate-900">먼저 백업해 두세요</p>
            <button
              type="button"
              onClick={onExportCsv}
              disabled={busy}
              className="w-full min-h-[44px] px-3 py-2.5 inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 text-slate-800 font-bold rounded-xl transition"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              최근 24개월 수납 내역 받기 (CSV)
            </button>
            <p className="text-[13px] text-slate-500">
              현재 계약 기준이라 끝난 계약의 기록은 담기지 않습니다.{' '}
              {isConsentPending
                ? '계약서와 현장 사진, 더 이전 기간은 약관에 동의한 뒤 호실 화면과 ☰ 메뉴에서 받을 수 있습니다.'
                : '계약서와 현장 사진도 호실 화면에서 따로 저장해 주세요. 더 이전 기간은 ☰ 메뉴의 데이터 내보내기에서 받을 수 있습니다.'}
            </p>
          </div>
        )}

        <div className="space-y-2">
          <p className="font-bold text-slate-900">본인 확인</p>
          {socialVerified ? (
            <p role="status" className="p-2.5 rounded-xl font-medium bg-emerald-50 text-emerald-700">
              본인 확인이 끝났습니다. 10분 안에 탈퇴를 진행해 주세요.
            </p>
          ) : (
            <>
              {methods.password && (
                <>
                  <label htmlFor="delete-account-password" className="block text-sm font-semibold text-slate-700">
                    로그인 비밀번호를 다시 입력해 주세요.
                  </label>
                  <PasswordInput
                    id="delete-account-password"
                    aria-label="로그인 비밀번호"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    className="text-base w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
                  />
                  <p className="text-[13px] text-slate-500">
                    잊으셨다면 로그아웃한 뒤 로그인 창의 비밀번호 찾기로 재설정해 주세요.
                  </p>
                </>
              )}
              {methods.social.length > 0 && (
                <>
                  <p className="text-sm font-semibold text-slate-700">
                    {methods.password ? '또는 연결된 소셜 계정으로 확인해 주세요.' : '가입한 소셜 계정으로 다시 로그인해 주세요.'}
                  </p>
                  {methods.social.map((provider) => (
                    <button
                      key={provider}
                      type="button"
                      onClick={() => handleSocial(provider)}
                      disabled={busy}
                      className="w-full min-h-[44px] px-3 py-2.5 bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-300 text-slate-800 font-semibold rounded-xl transition"
                    >
                      {OAUTH_PROVIDER_LABELS[provider]} 계정으로 확인하기
                    </button>
                  ))}
                  {googleMayBeBlocked && (
                    <p className="text-[13px] text-amber-800">
                      앱 안의 브라우저에서는 Google 확인이 차단될 수 있습니다. Chrome이나 Safari에서 로그인한 뒤
                      진행해 주세요.
                    </p>
                  )}
                </>
              )}
              {!methods.password && methods.social.length === 0 && (
                <p>본인 확인 방법을 찾지 못했습니다. 로그아웃한 뒤 다시 로그인하고 시도해 주세요.</p>
              )}
            </>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="delete-account-confirm" className="block text-sm font-semibold text-slate-700">
            탈퇴를 확정하려면 &quot;회원탈퇴&quot;를 정확히 입력해 주세요.
          </label>
          <input
            id="delete-account-confirm"
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={busy}
            autoComplete="off"
            spellCheck={false}
            placeholder={CONFIRM_TEXT}
            className="min-h-[44px] w-full px-3 py-2.5 border border-slate-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
          />
          {typed && !textMatches && (
            <p className="text-[13px] font-medium text-rose-600">입력한 내용이 일치하지 않습니다.</p>
          )}
        </div>

        {error && (
          <p role="alert" className="p-2.5 rounded-xl font-medium bg-red-50 text-red-600">
            {ERROR_TEXT[error] || ERROR_TEXT.failed}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl transition disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={!canDelete}
            className="min-h-[44px] py-2.5 text-white font-bold rounded-xl transition bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 disabled:cursor-not-allowed"
          >
            {busy ? '처리 중...' : '회원탈퇴'}
          </button>
        </div>
      </form>
    </div>
  );
}
