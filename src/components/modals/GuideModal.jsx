import React, { useRef } from 'react';
import { BookOpen, X } from 'lucide-react';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';

// 짧은 이용 가이드: 처음 쓰는 임대인이 자주 헷갈리는 4가지만
const GUIDE_ITEMS = [
  {
    q: "'월별 수납 현황'과 '오늘 할 일'은 무엇이 다른가요?",
    a: [
      '월별 수납 현황: 상단 달력에서 고른 달의 청구 기준입니다. (예: 11월분 입금완료·입금대기)',
      '오늘 할 일: 고른 달과 무관하게 오늘 날짜 기준으로 지금 챙길 일입니다. (납부일 경과, 납부일 임박, 계산서 발행필요, 만기 임박)',
      '오늘 할 일의 건수를 누르면 대상 호실 목록이 열리고, 줄을 누르면 그 달·그 호실로 바로 이동합니다.',
    ],
  },
  {
    q: '세금계산서 선청구 발행과 입금 후 발행은 무엇이 다른가요?',
    a: [
      '입금 후 발행(일반): 입금을 확인한 뒤 발행합니다. 입금 전에는 발행 예정일 전, 입금 후 아직 발행하지 않았으면 발행필요로 표시됩니다.',
      '선청구 발행: 매월 정한 발행일에 입금 전이라도 먼저 발행합니다. 발행일 전에는 발행 예정일 전, 발행일 당일부터는 발행필요로 표시됩니다.',
      "계약마다 호실 상세 > 계약 정보 수정 > 정보·메모 탭의 '세금계산서 발행 시점'에서 고를 수 있습니다.",
    ],
  },
  {
    q: '공실일 때 관리비는 어떻게 되나요?',
    a: [
      '공실 기간의 관리비·공과금은 임대인 부담으로 보고, 임대료 수납·청구 합계에서 빠집니다.',
      '새 계약을 등록하면 그때 입력한 월 관리비가 그 계약의 청구에 포함됩니다.',
    ],
  },
  {
    q: '부동산 기록은 무엇인가요?',
    a: [
      '공실을 여러 부동산에 내놓았을 때, 부동산별 제시 조건·연락처·반응을 적어 두는 내부 메모입니다.',
      '외부 매물 사이트에 자동으로 등록되지 않습니다. 호실 상세 > 부동산 기록 탭에서 관리합니다.',
    ],
  },
];

export default function GuideModal({ open, onClose }) {
  if (!open) return null;
  return <GuideDialog onClose={onClose} />;
}

function GuideDialog({ onClose }) {
  const dialogRef = useRef(null);
  useDialogKeyboard(dialogRef, {
    onEscape: onClose,
    // 메뉴 서랍 안 항목은 닫힐 때 사라지므로 ☰ 메뉴 버튼으로 포커스를 돌려줌
    returnFocusFallback: () => document.querySelector('button[data-nav-menu-button]'),
  });
  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-modal-title"
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <h2 id="guide-modal-title" className="inline-flex items-center gap-1.5 text-lg font-bold text-slate-900">
            <BookOpen className="w-5 h-5 text-blue-600" />
            이용 가이드
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto space-y-2.5 pr-0.5">
          {GUIDE_ITEMS.map((item) => (
            <section key={item.q} className="border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">Q. {item.q}</h3>
              <ul className="space-y-1 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                {item.a.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 w-full min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-bold text-slate-700"
        >
          확인
        </button>
      </div>
    </div>
  );
}
