import React, { useId, useState } from 'react';
import { ChevronDown, FileCheck2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

// 기기 시간대와 상관없이 한국 시각으로 표시
const recordedAtFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
});

// 설정 서랍 > 데이터 · 계정 > 내 약관 동의 기록
// - 서버 시각으로 남긴 policy_consents 의 마지막 한 줄을 펼칠 때만 조회 (RLS로 본인 기록만 읽힘)
// - 체험 모드는 로그인 계정이 없어 조회하지 않음 (Supabase 호출 없음)
export default function PolicyConsentRecord({ isDemoMode = false }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'failed' | 'ready'
  const [record, setRecord] = useState(null);

  const load = async () => {
    setStatus('loading');
    const { data, error } = await supabase
      .from('policy_consents')
      .select('terms_effective, privacy_effective, recorded_at')
      .order('recorded_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setRecord(data);
    setStatus(error ? 'failed' : 'ready');
  };

  const handleToggle = () => {
    if (!open && !isDemoMode && (status === 'idle' || status === 'failed')) load();
    setOpen((v) => !v);
  };

  return (
    <div className="rounded-2xl border border-slate-200">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="policy-consent-record-toggle"
        className="min-h-[44px] w-full flex items-center justify-between gap-2 px-3.5 py-3.5 rounded-2xl hover:bg-slate-50 transition text-left cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="theme-keep w-9 h-9 rounded-xl bg-[#0E1A33] text-[#7DD3FC] ring-1 ring-[#24345C] flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-slate-900">내 약관 동의 기록</div>
            <p className="text-[13px] text-slate-500 mt-0.5 break-keep">마지막 동의 일시와 시행일</p>
          </div>
        </div>
        <ChevronDown
          aria-hidden="true"
          className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <div
        id={panelId}
        hidden={!open}
        aria-live="polite"
        data-testid="policy-consent-record-panel"
        className="px-3.5 pb-3.5 text-[13px] text-slate-600 leading-snug break-keep"
      >
        {isDemoMode ? (
          <p>체험 모드는 로그인 계정이 없어 동의 기록이 없습니다.</p>
        ) : status === 'failed' ? (
          <>
            <p className="font-semibold text-rose-600">동의 기록을 불러오지 못했습니다.</p>
            <button
              type="button"
              onClick={load}
              className="mt-2 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 transition cursor-pointer"
            >
              다시 불러오기
            </button>
          </>
        ) : status !== 'ready' ? (
          <p>불러오는 중...</p>
        ) : record ? (
          <dl className="space-y-2 tabular-nums">
            {[
              ['마지막 동의 일시', recordedAtFormatter.format(new Date(record.recorded_at))],
              ['동의한 이용약관 시행일', record.terms_effective],
              ['동의한 개인정보 처리방침 시행일', record.privacy_effective],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-sm font-bold text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>서버에 남은 동의 기록이 없습니다. 기록 기능이 생기기 전에 동의한 계정은 표시되지 않습니다.</p>
        )}
      </div>
    </div>
  );
}
