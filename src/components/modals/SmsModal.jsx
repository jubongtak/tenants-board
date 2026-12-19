import React from 'react';
import { X, Copy, Check, Send } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import { SMS_TEMPLATES, formatPhoneDisplay } from '../../utils/leaseHelpers';

export default function SmsModal({
  smsModalItem,
  smsTemplateKey,
  smsBody,
  setSmsBody,
  smsCopied,
  onClose,
  onSelectTemplate,
  onCopyBody,
}) {
  if (!smsModalItem) return null;

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-blue-600">
              {APP_NAME} · 안내 문자 템플릿
            </span>
            <h2 className="text-lg font-bold text-slate-900">
              {smsModalItem.unit_no} · {smsModalItem.tenant?.company_name || '임차인'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl text-xs">
          <span className="text-slate-500">수신 연락처</span>
          <span className="font-bold text-slate-900">
            {smsModalItem.resolvedPhone
              ? formatPhoneDisplay(smsModalItem.resolvedPhone)
              : '연락처 미등록 (상세에서 입력 가능)'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-xs">
          {SMS_TEMPLATES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => onSelectTemplate(t.key)}
              className={`py-2 px-2.5 rounded-xl font-semibold border transition text-left ${
                smsTemplateKey === t.key
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {smsTemplateKey === 'pre_billing' && !smsModalItem.isTaxIssued && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-xl text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200"
          >
            이 호실의 세금계산서는 아직 발행완료 상태가 아닙니다. '청구 발행해 드렸습니다' 문구는
            계산서를 실제로 발행한 뒤에 보내세요.
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            발송 문구 (필요시 계좌번호 등을 직접 수정하세요)
          </label>
          <textarea
            rows={6}
            value={smsBody}
            onChange={(e) => setSmsBody(e.target.value)}
            className="w-full px-3.5 py-2.5 text-xs leading-relaxed border border-slate-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCopyBody}
            className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
          >
            {smsCopied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span>문구 복사됨!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>문구 복사 (카톡용)</span>
              </>
            )}
          </button>

          <a
            href={`sms:${(smsModalItem.resolvedPhone || '').replace(
              /[^0-9+]/g,
              ''
            )}?body=${encodeURIComponent(smsBody)}`}
            className="min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
          >
            <Send className="w-4 h-4" />
            <span>문자 앱으로 보내기</span>
          </a>
        </div>
      </div>
    </div>
  );
}