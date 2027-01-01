import React, { useEffect, useRef } from 'react';
import { X, User, Phone, Lock } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import DialogKeyboard from './DialogKeyboard';
import PasswordInput from '../PasswordInput';
import { PASSWORD_RULE_TEXT } from '../../utils/leaseHelpers';

export default function MyPageModal({
  showMyPageModal,
  userEmail,
  ownedBuildingsCount,
  delegatedBuildingsCount,
  profileForm,
  setProfileForm,
  savingProfile,
  profileMessage,
  newPassword,
  setNewPassword,
  newPasswordConfirm,
  setNewPasswordConfirm,
  savingPassword,
  passwordMessage,
  deletingAccount,
  accountMessage,
  onClose,
  onSaveProfile,
  onChangePassword,
  onDeleteAccount,
}) {
  const dialogRef = useRef(null);
  // 안내가 버튼 바로 위에 생기며 아래로 밀려 작은 휴대폰에서 잘리지 않도록 그 자리로 옮김
  const passwordMessageRef = useRef(null);
  useEffect(() => {
    passwordMessageRef.current?.scrollIntoView({ block: 'nearest' });
  }, [passwordMessage]);
  if (!showMyPageModal) return null;

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="my-page-modal-title"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <DialogKeyboard
          dialogRef={dialogRef}
          onEscape={onClose}
          busy={savingProfile || savingPassword || deletingAccount}
          inputValue={[profileForm, newPassword, newPasswordConfirm]}
          savedSignal={profileMessage.type === 'success' ? profileMessage : null}
        />
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-blue-600">{APP_NAME}</span>
            <h2 id="my-page-modal-title" className="text-lg font-bold text-slate-900">마이페이지</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 rounded-2xl p-3.5 text-[15px] space-y-1.5">
          <div className="text-slate-500">로그인 계정</div>
          <div className="font-bold text-slate-900 text-[15px] break-all">{userEmail}</div>
          <div className="flex items-center gap-3 text-[13px] text-slate-500 pt-1">
            <span>보유 건물 {ownedBuildingsCount}개</span>
            <span>·</span>
            <span>업무 대행 중 {delegatedBuildingsCount}개</span>
          </div>
        </div>

        <form
          onSubmit={onSaveProfile}
          className="border border-slate-200 rounded-2xl p-4 space-y-3 text-[15px]"
        >
          <div className="flex items-center gap-1.5 font-bold text-slate-900 text-[15px]">
            <User className="w-4 h-4 text-blue-600" />
            <span>개인정보 수정</span>
          </div>

          <div>
            <label htmlFor="my-page-display-name" className="block font-semibold text-slate-700 mb-1">표시 이름 (선택)</label>
            <input
              id="my-page-display-name"
              type="text"
              placeholder="예: 홍길동 임대인"
              value={profileForm.display_name}
              onChange={(e) => setProfileForm({ ...profileForm, display_name: e.target.value })}
              className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="my-page-phone" className="block font-semibold text-slate-700 mb-1">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-500" />
                <span>연락처 (휴대폰 번호)</span>
              </span>
            </label>
            <input
              id="my-page-phone"
              type="tel"
              placeholder="010-0000-0000"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="min-h-[44px] text-base w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white font-bold rounded-xl transition"
          >
            {savingProfile ? '저장 중...' : '개인정보 저장'}
          </button>
        </form>

        <form
          onSubmit={onChangePassword}
          className="border border-slate-200 rounded-2xl p-4 space-y-3 text-[15px]"
        >
          <div className="flex items-center gap-1.5 font-bold text-slate-900 text-[15px]">
            <Lock className="w-4 h-4 text-slate-700" />
            <span>비밀번호 변경</span>
          </div>

          <div>
            <label htmlFor="my-page-new-password" className="block font-semibold text-slate-700 mb-1">새 비밀번호 *</label>
            <PasswordInput
              id="my-page-new-password"
              aria-label="새 비밀번호"
              autoComplete="new-password"
              placeholder="새 비밀번호 입력"
              aria-describedby="my-page-password-rule"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="text-base w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p id="my-page-password-rule" className="mt-1 text-[13px] text-slate-500 leading-snug break-keep">{PASSWORD_RULE_TEXT}</p>
          </div>

          <div>
            <label htmlFor="my-page-new-password-confirm" className="block font-semibold text-slate-700 mb-1">새 비밀번호 확인 *</label>
            <PasswordInput
              id="my-page-new-password-confirm"
              aria-label="새 비밀번호 확인"
              autoComplete="new-password"
              placeholder="새 비밀번호 한 번 더 입력"
              value={newPasswordConfirm}
              onChange={(e) => setNewPasswordConfirm(e.target.value)}
              required
              className="text-base w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {passwordMessage.text && (
            <div
              ref={passwordMessageRef}
              className={`scroll-my-4 break-keep p-2.5 rounded-xl font-medium ${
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
            className="w-full min-h-[44px] py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white font-bold rounded-xl transition"
          >
            {savingPassword ? '변경 중...' : '비밀번호 변경하기'}
          </button>
        </form>

        <div className="border border-rose-200 bg-rose-50/40 rounded-2xl p-4 space-y-2.5 text-[15px]">
          <div className="font-bold text-rose-700 text-[15px]">회원탈퇴</div>
          <p className="text-slate-600 leading-relaxed">
            {ownedBuildingsCount > 0
              ? `보유 건물 ${ownedBuildingsCount}개의 데이터가 함께 삭제됩니다. 퇴사 직원 권한 해제는 ☰ 메뉴의 '공동 운영·대리인 관리'에서 먼저 진행할 수 있습니다.`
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
            onClick={onDeleteAccount}
            disabled={deletingAccount}
            className="w-full min-h-[44px] py-2 bg-white hover:bg-rose-50 disabled:opacity-50 text-rose-600 border border-rose-300 font-bold rounded-xl transition cursor-pointer"
          >
            {deletingAccount ? '탈퇴 처리 중...' : '회원탈퇴'}
          </button>
        </div>
      </div>
    </div>
  );
}