import React from 'react';

// '달마다 변동' 관리비가 아직 0원인 달: 입금·문자·계산서 창에서 금액을 먼저 넣도록 안내
export default function PendingFeeNotice({ names }) {
  if (!names?.length) return null;
  return (
    <p
      role="note"
      data-testid="pending-fee-notice"
      className="px-3.5 py-2.5 rounded-xl text-[13px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 break-keep"
    >
      관리비 확인 필요: {names.join('·')} 금액이 0원입니다. 호실 상세에서 이 달 금액을 먼저 입력해 주세요.
    </p>
  );
}
