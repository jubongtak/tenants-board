import React, { useEffect, useState } from 'react';
import { X, FileText, Shield } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import useBackLayer from '../../hooks/useBackLayer';

const EFFECTIVE_DATE = '2026년 12월 17일';

export default function PolicyModal({
  isOpen,
  initialTab = 'terms',
  onClose,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useBackLayer(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-xl p-5 sm:p-6 space-y-4 max-h-[88vh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <span className="text-sm font-bold text-blue-600">{APP_NAME}</span>
            <h2 className="text-lg font-extrabold text-slate-900">
              {activeTab === 'terms' ? '이용약관' : '개인정보 처리방침'}
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">시행일: {EFFECTIVE_DATE}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-700 rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-sm font-bold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('terms')}
            className={`min-h-[44px] py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === 'terms'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>이용약관</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`min-h-[44px] py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>개인정보 처리방침</span>
          </button>
        </div>

        <div className="overflow-y-auto pr-1 space-y-4 text-[15px] sm:text-[13px] text-slate-600 leading-relaxed">
          {activeTab === 'terms' ? (
            <>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">제1조 (목적)</h3>
                <p>
                  본 약관은 {APP_NAME}(이하 &ldquo;서비스&rdquo;)가 제공하는 호실 임대 관리, 수납·납부 일정 체크, 세금계산서 발행 정보 정리, 입·퇴실/계약 사진 및 중개 기록 관리 기능의 이용과 관련하여 서비스와 이용자 간의 권리·의무 및 책임사항을 정함을 목적으로 합니다.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">제2조 (서비스의 성격 및 면책)</h3>
                <p>
                  서비스는 이용자가 직접 입력한 임대·수납·일정·세무 관련 정보를 정리하고 안내 문구 복사 등을 지원하는 실무 보조 도구입니다. 실제 임대료 청구·수납 확인, 부가세 및 세금계산서 신고·발행 기한 준수, 임대차 계약 및 당사자 간 분쟁에 대한 최종 판단과 책임은 이용자 본인에게 있습니다.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">제3조 (계정 및 대리인 권한 관리)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>이용자는 본인의 계정 정보와 비밀번호를 안전하게 관리해야 하며, 타인에게 계정을 무단 양도·대여할 수 없습니다.</li>
                  <li>건물 소유자(owner)는 공동 임대인·담당자 등 대리인에게 실무 작성 권한(staff) 또는 조회 권한(viewer)을 부여하거나 해제할 수 있습니다. 대리인의 입력·수정·조회 행위로 인한 관리 책임은 권한을 부여한 소유자 및 해당 행위자에게 있습니다.</li>
                  <li>직무 종료·퇴사 등의 사유가 발생한 경우 건물 소유자는 즉시 대리인 연결을 해제해야 합니다.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">제4조 (이용자의 의무 및 금지행위)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>이용자는 정당한 권한 없이 타인의 건물·호실·임차인 정보에 접근하거나 이를 외부에 유출·오용해서는 안 됩니다.</li>
                  <li>서비스의 정상적인 운영을 방해하거나 비정상적인 방법으로 접근하는 행위를 금지합니다.</li>
                  <li>계약서·현장 사진 업로드 시 불필요한 민감정보나 주민등록번호가 노출되지 않도록 주의를 기울여야 합니다.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">제5조 (서비스 변경, 중단 및 회원탈퇴)</h3>
                <p>
                  서비스는 기능 개선, 점검 또는 운영상 필요에 따라 일부 기능을 변경·중단할 수 있으며, 중요한 변경 사항은 화면 또는 공지를 통해 안내합니다. 이용자는 언제든 마이페이지의 회원탈퇴 기능을 통해 이용계약을 해지할 수 있습니다.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">1. 처리하는 개인정보 항목</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>회원 및 프로필 정보:</strong> 이메일 주소, 비밀번호(인증 처리), 표시 이름(선택), 연락처(선택)
                  </li>
                  <li>
                    <strong>임대 관리 입력 정보:</strong> 건물명·주소, 호실 정보, 임차인/담당자 성명, 상호명, 사업자등록번호, 연락처 및 메모, 세금계산서 수신 이메일, 임대차 계약·수납·중개 기록, 계약서·입퇴실·수리 사진
                  </li>
                  <li>
                    <strong>서비스 이용 과정에서 생성되는 정보:</strong> 접속·인증 기록, 대리인 연결 정보
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">2. 개인정보의 수집 및 이용 목적</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>회원 식별, 로그인 유지, 비밀번호 재설정 및 계정 보안 관리</li>
                  <li>호실별 임대료·관리비 수납 현황 관리, 연체·선청구 일정 확인, 세금계산서 발행 정보 정리 및 안내 문구 생성</li>
                  <li>계약서·현장 점검 사진 및 중개 매물 이력 보관, 소유자가 지정한 대리인과의 업무 협업 지원</li>
                  <li>부정 이용 방지, 오류 개선 및 이용자 문의 대응</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">3. 보유 및 이용기간과 파기</h3>
                <p>
                  수집·입력된 정보는 서비스 이용 기간 동안 보관되며, 이용자가 해당 기록을 삭제하거나 회원탈퇴를 진행할 때 지체 없이 삭제·파기합니다. 다만 관련 법령에 따라 보존이 필요한 경우 또는 시스템 백업·보안 로그에 일시적으로 남은 기록은 법령 또는 내부 정책이 정한 기간 경과 후 파기합니다.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">4. 제3자 제공 및 처리위탁</h3>
                <p>
                  서비스는 원칙적으로 이용자 또는 임차인 정보를 외부에 판매·제공하지 않으며, 건물 소유자가 직접 지정한 대리인(staff/viewer)에게 해당 건물 범위 내 열람·처리 권한이 부여됩니다. 데이터베이스·인증·스토리지 인프라 등 서비스 운영에 필요한 범위 내에서만 클라우드 수탁사를 활용할 수 있습니다.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 text-[15px]">5. 안전성 확보 조치 및 권리 행사</h3>
                <p>
                  서비스는 계정 단위 접근제어(RLS)와 유휴 시간 자동 로그아웃 등 기술적·관리적 보호조치를 적용하고 있으며, 계약서 사진 등에 주민등록번호가 포함되지 않도록 마스킹 후 업로드를 권장합니다. 이용자는 언제든 내 정보를 수정·삭제하거나 탈퇴할 수 있으며, 정책 관련 문의는 서비스 운영자 안내 채널을 통해 접수할 수 있습니다.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl transition cursor-pointer"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
}