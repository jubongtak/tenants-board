import React, { useRef } from 'react';
import { X, Trash2 } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';

export default function MembersModal({ showMembersModal, ...props }) {
  if (!showMembersModal) return null;
  return <MembersDialog {...props} />;
}

function MembersDialog({
  ownedBuildings,
  memberBuildingId,
  setMemberBuildingId,
  memberEmailInput,
  setMemberEmailInput,
  memberRoleInput,
  setMemberRoleInput,
  savingMember,
  memberError,
  currentBuildingMembers,
  onClose,
  onAddMember,
  onRemoveMember,
}) {
  const dialogRef = useRef(null);
  // Esc 닫기·Tab 순환·포커스 복귀. 권한 부여 처리 중에는 닫지 않음.
  // 메뉴 서랍에서 열었다면 그 항목이 사라지므로 ☰ 메뉴 버튼으로 포커스를 돌려줌
  useDialogKeyboard(dialogRef, {
    onEscape: onClose,
    busy: savingMember,
    dirty: Boolean(memberEmailInput.trim()),
    returnFocusFallback: () => document.querySelector('button[data-nav-menu-button]'),
  });

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="members-modal-title"
        aria-describedby="members-modal-desc"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-indigo-600">
              {APP_NAME} · 공동 운영 권한
            </span>
            <h2 id="members-modal-title" className="text-lg font-bold text-slate-900">공동 운영·대리인 관리</h2>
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

        <p id="members-modal-desc" className="text-sm text-slate-500 leading-relaxed">
          함께 관리할 공동 임대인·담당자가 먼저 <strong>임대체크</strong>에 회원가입한 뒤, 가입
          이메일을 아래에 등록하면 해당 건물의 업무 대행 권한이 부여됩니다.
        </p>

        <form onSubmit={onAddMember} className="bg-slate-50 p-3.5 rounded-2xl space-y-2.5 text-[15px]">
          <div>
            <label htmlFor="members-building" className="block font-semibold text-slate-700 mb-1">대상 건물</label>
            <select
              id="members-building"
              value={memberBuildingId}
              onChange={(e) => setMemberBuildingId(e.target.value)}
              className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
            >
              {ownedBuildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="members-email" className="block font-semibold text-slate-700 mb-1">대리인 가입 이메일 *</label>
            <input
              id="members-email"
              type="email"
              placeholder="staff@example.com"
              value={memberEmailInput}
              onChange={(e) => setMemberEmailInput(e.target.value)}
              required
              className="min-h-[44px] text-base w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
            />
            <p className="mt-1 text-[13px] text-slate-500">
              대리인이 임대체크 로그인에 사용하는 이메일을 입력하세요
            </p>
          </div>

          <div>
            <span id="members-role-label" className="block font-semibold text-slate-700 mb-1">권한 범위</span>
            <div role="group" aria-labelledby="members-role-label" className="grid grid-cols-2 gap-1.5">
              {[
                { value: 'staff', label: '실무 작성·수정 (추천)' },
                { value: 'viewer', label: '조회 전용' },
              ].map((r) => (
                <button
                  type="button"
                  key={r.value}
                  onClick={() => setMemberRoleInput(r.value)}
                  className={`min-h-[44px] py-2 rounded-lg font-semibold border ${
                    memberRoleInput === r.value
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {memberError && (
            <div className="text-red-600 bg-red-50 p-2 rounded-lg">{memberError}</div>
          )}

          <button
            type="submit"
            disabled={savingMember}
            className="w-full min-h-[44px] py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white font-bold rounded-xl transition"
          >
            {savingMember ? '연결 중...' : '업무 대행 권한 부여하기'}
          </button>
        </form>

        <div className="space-y-2 text-[15px]">
          <div className="font-bold text-slate-700">
            현재 연결된 대리인 ({currentBuildingMembers.length}명)
          </div>
          {currentBuildingMembers.length === 0 ? (
            <div className="text-center py-4 text-slate-500 bg-slate-50 rounded-xl">
              아직 연결된 실무 대리인이 없습니다.
            </div>
          ) : (
            currentBuildingMembers.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between p-3 border border-slate-200 rounded-xl"
              >
                <div>
                  <div className="font-bold text-slate-900">
                    {m.member_email || m.member_user_id}
                  </div>
                  <div className="text-[13px] text-indigo-600 font-medium mt-0.5">
                    {m.role === 'staff' ? '업무 대행 (수납·사진·메모 작성 가능)' : '조회 전용'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveMember(m)}
                  className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-1.5 text-slate-500 hover:text-red-600 rounded-lg"
                  title="권한 해제"
                  aria-label="권한 해제"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}