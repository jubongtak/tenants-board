import React, { useRef, useState } from 'react';
import ModalNightHeader from './ModalNightHeader';
import PendingFeeNotice from '../PendingFeeNotice';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { Copy, Check, Send } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import { EVENTS, trackEvent } from '../../lib/trackEvent';
import { SMS_TEMPLATES, formatPhoneDisplay } from '../../utils/leaseHelpers';
import { getSmsTemplateBlockReason, needsPendingFeeSmsAck } from '../../utils/actionGuards';
import { findEmptyNoticeFields } from '../../utils/noticeTemplate';

export default function SmsModal({
  statusKey = null,
  smsModalItem,
  smsTemplateKey,
  smsBody,
  setSmsBody,
  smsCopied,
  onClose,
  onSelectTemplate,
  onCopyBody,
  bankAccountText = '',
}) {
  const dialogRef = useRef(null);
  // Esc 닫기·Tab 순환·포커스 복귀 (위에 확인창이 뜨면 확인창만 반응)
  // 직접 고친 문구가 있을 때만 뒤로가기에서 확인 (템플릿을 고르기만 한 경우는 묻지 않음)
  const [editedBody, setEditedBody] = useState(null);
  // 관리비 미입력 호실: 예정 금액임을 확인해야 복사·발송 (창을 열 때마다 새로 확인)
  const [pendingFeeAcked, setPendingFeeAcked] = useState(false);
  useDialogKeyboard(dialogRef, { onEscape: onClose, dirty: editedBody !== null && editedBody === smsBody });

  if (!smsModalItem) return null;

  // 완료형 템플릿 가드: 입금 전 '입금 확인' 문구, 미발행 '발행해 드렸습니다' 문구는 선택·복사·발송 불가
  const guardState = {
    isPaid: smsModalItem.isPaid,
    isPartial: smsModalItem.partialPaidAmount > 0,
    isTaxIssued: smsModalItem.isTaxIssued,
  };
  const blockedTemplates = SMS_TEMPLATES.map((t) => ({
    ...t,
    reason: getSmsTemplateBlockReason(t.key, guardState),
  })).filter((t) => t.reason);
  const activeBlockReason = getSmsTemplateBlockReason(smsTemplateKey, guardState);
  // 입주 전·기록 없음 달: 어떤 템플릿이든 복사·발송 불가
  const monthBlockReason = smsModalItem.recordlessBlockReason || '';
  const showPendingFeeAck =
    !activeBlockReason && !monthBlockReason && needsPendingFeeSmsAck(smsTemplateKey, smsModalItem.pendingFeeNames);
  const pendingFeeBlockReason =
    showPendingFeeAck && !pendingFeeAcked ? '예정 금액(관리비 미입력) 확인란을 체크하면 보낼 수 있습니다.' : '';
  const blockTitle = monthBlockReason || activeBlockReason || pendingFeeBlockReason;
  const sendBlocked = Boolean(blockTitle);

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sms-modal-title"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <ModalNightHeader
          eyebrow={`${APP_NAME} · 안내 문자 템플릿`}
          title={`${smsModalItem.unit_no} · ${smsModalItem.tenant?.company_name || '임차인'}`}
          titleId="sms-modal-title"
          statusKey={statusKey}
          onClose={onClose}
        />

        <PendingFeeNotice names={smsModalItem.pendingFeeNames} />

        <div className="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl text-sm">
          <span className="text-slate-500">수신 연락처</span>
          <span className="font-bold text-slate-900">
            {smsModalItem.resolvedPhone
              ? formatPhoneDisplay(smsModalItem.resolvedPhone)
              : '연락처 미등록 (상세에서 입력 가능)'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-sm">
          {SMS_TEMPLATES.map((t) => {
            const blocked = blockedTemplates.some((b) => b.key === t.key);
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onSelectTemplate(t.key)}
                disabled={blocked}
                aria-disabled={blocked}
                title={blocked ? getSmsTemplateBlockReason(t.key, guardState) : undefined}
                className={`min-h-[44px] py-2 px-2.5 leading-snug break-keep rounded-xl font-semibold border transition text-left disabled:cursor-not-allowed ${
                  blocked
                    ? 'bg-slate-50 text-slate-400 border-dashed border-slate-200'
                    : smsTemplateKey === t.key
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {t.label}
                {blocked && <span className="block text-[13px] font-medium">사용 불가</span>}
              </button>
            );
          })}
        </div>

        {blockedTemplates.length > 0 && (
          <ul
            role="note"
            aria-label="사용할 수 없는 템플릿 안내"
            className="px-3.5 py-2.5 rounded-xl text-[13px] font-medium bg-amber-50 text-amber-800 border border-amber-200 space-y-1"
          >
            {blockedTemplates.map((t) => (
              <li key={t.key}>
                <strong>{t.label}</strong>: {t.reason}
              </li>
            ))}
          </ul>
        )}

        {monthBlockReason && (
          <div
            role="alert"
            data-testid="sms-month-block"
            className="px-3.5 py-2.5 rounded-xl text-sm font-bold bg-slate-100 text-slate-700 border border-dashed border-slate-300"
          >
            {monthBlockReason}
          </div>
        )}

        {!monthBlockReason && activeBlockReason && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-xl text-sm font-bold bg-rose-50 text-rose-700 border border-rose-200"
          >
            {activeBlockReason} 다른 템플릿을 선택해 주세요.
          </div>
        )}

        <div>
          <label htmlFor="sms-body" className="block text-sm font-semibold text-slate-700 mb-1">
            발송 문구 (필요시 계좌번호 등을 직접 수정하세요)
          </label>
          <textarea
            id="sms-body"
            rows={6}
            value={smsBody}
            onChange={(e) => {
              setSmsBody(e.target.value);
              setEditedBody(e.target.value);
            }}
            className="min-h-[44px] w-full px-3.5 py-2.5 text-base leading-relaxed border border-slate-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {(() => {
            // '• 입금 계좌: ' 처럼 값이 지워진 줄 → 보내기 전 주의 안내
            const emptyFields = findEmptyNoticeFields(smsBody);
            return emptyFields.length > 0 ? (
              <p
                role="status"
                data-testid="sms-empty-warning"
                className="mt-1 text-[13px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5"
              >
                {emptyFields.map((f) => `'${f}'`).join('·')}이(가) 비어 있습니다. 보내기 전에 채워 주세요.
              </p>
            ) : null;
          })()}
          <p data-testid="sms-account-source" className="mt-1 text-[13px] text-slate-500">
            {bankAccountText
              ? `입금 계좌: ☰ 설정 > 반복 설정에서 불러옴 (${bankAccountText})`
              : '입금 계좌: 반복 설정에 등록된 계좌가 없어 계좌 줄을 넣지 않았습니다. (☰ 설정 > 반복 설정)'}
          </p>
        </div>

        {showPendingFeeAck && (
          <label
            data-testid="sms-pending-fee-ack"
            className="min-h-[44px] flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-sm font-semibold text-amber-800 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={pendingFeeAcked}
              onChange={(e) => setPendingFeeAcked(e.target.checked)}
              className="w-5 h-5 accent-blue-600 shrink-0"
            />
            <span className="break-keep">
              문자 속 금액은 관리비 {smsModalItem.pendingFeeNames.join('·')} 금액이 빠진{' '}
              <span className="whitespace-nowrap">예정 금액(관리비 미입력)입니다.</span> 확인했고 이대로 보냅니다.
            </span>
          </label>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCopyBody}
            disabled={sendBlocked}
            title={blockTitle || undefined}
            className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition disabled:opacity-50 disabled:cursor-not-allowed"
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

          {sendBlocked ? (
            <button
              type="button"
              disabled
              title={blockTitle}
              className="min-h-[44px] py-2.5 bg-slate-300 text-slate-700 text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              <span>문자 앱으로 보내기</span>
            </button>
          ) : (
            <a
              href={`sms:${(smsModalItem.resolvedPhone || '').replace(
                /[^0-9+]/g,
                ''
              )}?body=${encodeURIComponent(smsBody)}`}
              onClick={() => trackEvent(EVENTS.SMS_OPENED)}
              className="min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
            >
              <Send className="w-4 h-4" />
              <span>문자 앱으로 보내기</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}