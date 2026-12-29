import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Eye, Lock, Megaphone, PenLine, RotateCcw, X } from 'lucide-react';
import useDialogKeyboard from '../../hooks/useDialogKeyboard';
import { showConfirm } from '../../utils/appDialog';
import { NOTICE_TEMPLATE_MAX } from '../../hooks/useUserSettings';
import {
  DEFAULT_NOTICE_TEMPLATE,
  NOTICE_PLACEHOLDERS,
  UNITS_TOKEN,
  findEmptyNoticeFields,
  findUnfilledNoticeTokens,
  getNoticeTemplate,
  renderNoticeTemplate,
} from '../../utils/noticeTemplate';

// 미리보기의 [복사] 버튼 표시 여부. false 로 바꾸면 버튼 없이 드래그 선택만 사용
const NOTICE_SHOW_COPY_BUTTON = true;

// 입주사 공지 문구: 틀을 작성·저장(계정)하고, 지금 건물·월로 채운 문구를 미리보기에서 선택·복사
export default function NoticePreviewModal({ preview, ...rest }) {
  if (!preview) return null;
  return <NoticeTemplateDialog preview={preview} {...rest} />;
}

function NoticeTemplateDialog({ preview, savedTemplate, canEdit, onSave, onCopy, onClose }) {
  const dialogRef = useRef(null);
  const textRef = useRef(null);
  const initialTemplate = getNoticeTemplate(savedTemplate);
  const [baseline, setBaseline] = useState(initialTemplate);
  const [draft, setDraft] = useState(initialTemplate);
  const [tab, setTab] = useState('preview');
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  // 대상 호실 목록 넣기: 다른 입주사 상호가 실수로 나가지 않게 창을 열 때마다 꺼짐 (저장 안 함)
  const [includeUnits, setIncludeUnits] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);

  const dirty = canEdit && draft !== baseline;
  const rendered = useMemo(() => renderNoticeTemplate(draft, { ...preview, omitUnits: !includeUnits }), [draft, preview, includeUnits]);
  // '• 일시: ' 처럼 비어 있는 항목 → 복사 전 주의 안내
  const emptyFields = useMemo(() => findEmptyNoticeFields(rendered), [rendered]);
  // '{계좌}'처럼 자동으로 채워지지 않는 낱말 → 그대로 복사되지 않게 안내
  const unfilledTokens = useMemo(() => findUnfilledNoticeTokens(rendered), [rendered]);
  const hasFillWarning = emptyFields.length > 0 || unfilledTokens.length > 0;

  // 미리보기·작성 탭 공통 주의 안내 (비어 있는 항목, 채워지지 않는 낱말)
  function renderFillWarning(where) {
    if (!hasFillWarning) return null;
    let action = ' 작성 탭에서 채우면 복사할 수 있습니다.';
    if (!canEdit) action = ' 채워진 뒤에 복사할 수 있습니다.';
    else if (where === 'edit') action = ' 채우면 복사할 수 있습니다.';
    return (
      <p
        role="status"
        id={`notice-fill-warning-${where}`}
        data-testid={where === 'edit' ? 'notice-empty-warning-edit' : 'notice-empty-warning'}
        className="mt-1.5 text-[13px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 shrink-0"
      >
        {emptyFields.length > 0 && `${emptyFields.map((f) => `'${f}'`).join('·')}이(가) 비어 있습니다.`}
        {emptyFields.length > 0 && unfilledTokens.length > 0 && ' '}
        {unfilledTokens.length > 0 && `${unfilledTokens.join('·')}은(는) 자동으로 채워지지 않는 낱말입니다.`}
        {action}
      </p>
    );
  }

  async function requestClose() {
    if (saving || confirmingClose) return;
    if (!dirty) {
      onClose();
      return;
    }
    setConfirmingClose(true);
    const ok = await showConfirm({
      title: '저장하지 않은 문구',
      message: '저장하지 않은 문구가 있습니다. 닫을까요?',
      confirmLabel: '닫기',
      cancelLabel: '계속 작성',
      tone: 'warning',
    });
    setConfirmingClose(false);
    if (ok) onClose();
  }

  useDialogKeyboard(dialogRef, { onEscape: requestClose, busy: saving || copying });

  function insertToken(token) {
    if (!canEdit) return;
    const el = textRef.current;
    const start = el ? el.selectionStart : draft.length;
    const end = el ? el.selectionEnd : draft.length;
    const next = (draft.slice(0, start) + token + draft.slice(end)).slice(0, NOTICE_TEMPLATE_MAX);
    setDraft(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = Math.min(start + token.length, next.length);
      el.setSelectionRange(pos, pos);
    });
  }

  async function handleSave() {
    if (!dirty || saving) return;
    setSaving(true);
    try {
      // 기본 문구와 같으면 '' 로 저장 → 이후 기본 문구가 바뀌면 그대로 따라감
      const toStore = draft.trim() && draft !== DEFAULT_NOTICE_TEMPLATE ? draft : '';
      const ok = await onSave?.(toStore);
      if (ok !== false) {
        const nextBase = getNoticeTemplate(toStore);
        setBaseline(nextBase);
        setDraft(nextBase);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy() {
    // 비어 있는 항목·채워지지 않는 낱말이 있으면 복사하지 않음 (빈 공지가 그대로 나가는 것 방지)
    if (copying || hasFillWarning) return;
    setCopying(true);
    try {
      const ok = await onCopy?.(rendered, { emptyFields });
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } finally {
      setCopying(false);
    }
  }

  const tabClass = (key) =>
    `flex-1 min-h-[44px] inline-flex items-center justify-center gap-1 rounded-lg text-sm font-semibold transition ${
      tab === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-800'
    }`;

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notice-preview-title"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700">
              <Megaphone className="w-3.5 h-3.5" />
              입주사 공지 문구 · {preview.monthLabel}
            </span>
            <h2 id="notice-preview-title" className="text-lg font-bold text-slate-900">
              대상 입주사 {preview.count}곳
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={saving}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p
          role="note"
          data-testid="notice-month-scope"
          className={`text-[13px] font-semibold rounded-lg px-3 py-2 break-keep tabular-nums shrink-0 ${
            preview.isCurrentMonth
              ? 'text-blue-700 bg-blue-50'
              : 'text-amber-800 bg-amber-50 border border-amber-200'
          }`}
        >
          {preview.isCurrentMonth
            ? `현재 달 공지 · ${preview.monthLabel}`
            : `현재 달 공지가 아닙니다. ${preview.isPastMonth ? '지난 달인' : '아직 오지 않은'} ${preview.monthLabel} 기준 문구이니 달을 확인한 뒤 복사해 주세요.`}
        </p>

        <div role="tablist" aria-label="공지 문구 보기" className="flex gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
          <button type="button" role="tab" aria-selected={tab === 'preview'} onClick={() => setTab('preview')} className={tabClass('preview')}>
            <Eye className="w-3.5 h-3.5" />
            미리보기
          </button>
          <button type="button" role="tab" aria-selected={tab === 'edit'} onClick={() => setTab('edit')} className={tabClass('edit')}>
            {canEdit ? <PenLine className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            {canEdit ? '작성' : '틀 보기'}
            {dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-label="저장 안 됨" />}
          </button>
        </div>

        {!canEdit && (
          <p className="text-[13px] text-slate-500 bg-slate-50 rounded-lg px-3 py-2 shrink-0">
            보기 전용 권한입니다. 문구 편집·저장은 소유자·담당자만 할 수 있고, 선택·복사는 할 수 있습니다.
          </p>
        )}

        {tab === 'preview' ? (
          <div className="relative min-h-0 flex-1 flex flex-col">
            <div
              aria-label="공지 문구 미리보기"
              className="min-h-[9rem] flex-1 overflow-y-auto px-3 py-2.5 pr-20 text-[15px] leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-2xl whitespace-pre-wrap break-words select-text cursor-text"
              style={{ userSelect: 'text', WebkitUserSelect: 'text' }}
            >
              {rendered}
            </div>
            {NOTICE_SHOW_COPY_BUTTON && (
              <button
                type="button"
                onClick={handleCopy}
                disabled={copying || !rendered.trim() || hasFillWarning}
                aria-label="공지 문구 복사"
                aria-describedby={hasFillWarning ? 'notice-fill-warning-preview' : undefined}
                title={hasFillWarning ? '비어 있는 항목을 채운 뒤 복사할 수 있습니다' : '복사'}
                className="absolute top-2 right-2 inline-flex items-center gap-1 min-h-[44px] px-2 rounded-lg bg-white/90 border border-slate-200 text-[13px] font-semibold text-slate-600 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '복사됨' : '복사'}
              </button>
            )}
            {draft.includes(UNITS_TOKEN) && (
              <label className="mt-1.5 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={includeUnits}
                  onChange={(e) => setIncludeUnits(e.target.checked)}
                  className="w-5 h-5 accent-blue-600 shrink-0"
                />
                <span className="break-keep">대상 호실 목록 넣기 (단톡방용 · 다른 입주사 상호가 보여요)</span>
              </label>
            )}
            {renderFillWarning('preview')}
            <p className="mt-1.5 text-[13px] text-slate-500 shrink-0">
              문구를 길게 누르거나 드래그해 원하는 부분만 선택할 수 있습니다.
            </p>
          </div>
        ) : (
          <div className="min-h-0 flex-1 flex flex-col gap-2">
            <label htmlFor="notice-template-text" className="sr-only">
              공지 문구 틀
            </label>
            <textarea
              id="notice-template-text"
              ref={textRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              readOnly={!canEdit}
              maxLength={NOTICE_TEMPLATE_MAX}
              rows={8}
              className="w-full min-h-[9rem] flex-1 px-3 py-2.5 text-base leading-relaxed bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none read-only:text-slate-600"
            />
            <div className="flex items-center justify-between gap-2 text-[13px] text-slate-500 shrink-0">
              <span>{'{ }'} 안 낱말은 열 때마다 지금 건물·달로 채워집니다.</span>
              <span className="tabular-nums shrink-0">
                {draft.length.toLocaleString()}/{NOTICE_TEMPLATE_MAX.toLocaleString()}
              </span>
            </div>
            {renderFillWarning('edit')}
            {canEdit && (
              <div className="flex flex-wrap gap-1.5 shrink-0" aria-label="자동 채움 낱말 넣기">
                {NOTICE_PLACEHOLDERS.map((ph) => (
                  <button
                    key={ph.token}
                    type="button"
                    onClick={() => insertToken(ph.token)}
                    title={ph.desc}
                    aria-label={`${ph.label} 넣기 (${ph.desc})`}
                    className="min-h-[44px] px-2.5 rounded-full border border-blue-200 bg-blue-50 text-[13px] font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    + {ph.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setDraft(DEFAULT_NOTICE_TEMPLATE)}
                  disabled={draft === DEFAULT_NOTICE_TEMPLATE}
                  className="min-h-[44px] px-2.5 inline-flex items-center gap-1 rounded-full border border-slate-200 text-[13px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <RotateCcw className="w-3 h-3" />
                  기본 문구로
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={requestClose}
            disabled={saving}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-[15px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            닫기
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={handleSave}
              disabled={!dirty || saving}
              className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-[15px] font-semibold hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700"
            >
              {saving ? '저장 중...' : '저장'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
