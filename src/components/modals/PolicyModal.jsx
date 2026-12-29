import React, { useEffect, useState } from 'react';
import { X, FileText, Shield } from 'lucide-react';
import { APP_NAME } from '../../lib/appName';
import useBackLayer from '../../hooks/useBackLayer';
import LegalContent, { LEGAL_DATES } from '../legal/LegalContent';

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
            <p className="text-[13px] text-slate-500 mt-0.5">시행일: {(LEGAL_DATES[activeTab] || LEGAL_DATES.terms).effective}</p>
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
          <LegalContent tab={activeTab} />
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