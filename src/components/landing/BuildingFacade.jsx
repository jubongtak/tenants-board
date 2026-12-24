import React, { useState } from 'react';

// 비로그인 랜딩 첫 화면: 예시 건물(하늘타워)을 밤 건물 정면처럼 그리고, 호실 창마다 이번 달 수납 상태로 불을 켬.
// 창을 누르면 그 호실의 상황과 오늘 할 일을 아래에 보여 줌. 실제 데이터가 아닌 예시.
// 색은 테마와 무관하게 고정(theme-keep): 밤 건물이라 라이트·다크 모두 같은 모습
const STATUS = {
  paid: {
    label: '입금완료',
    window: 'bg-[#34D399] shadow-[0_0_14px_rgba(52,211,153,0.55)]',
    pill: 'bg-[#D1FAE5] text-[#065F46]',
    swatch: 'bg-[#34D399]',
  },
  awaiting: {
    label: '입금대기',
    window: 'bg-[#FBBF24] shadow-[0_0_14px_rgba(251,191,36,0.55)]',
    pill: 'bg-[#FEF3C7] text-[#92400E]',
    swatch: 'bg-[#FBBF24]',
  },
  overdue: {
    label: '납부일 경과',
    window: 'bg-[#FB7185] shadow-[0_0_16px_rgba(251,113,133,0.7)]',
    pill: 'bg-[#FFE4E6] text-[#9F1239]',
    swatch: 'bg-[#FB7185]',
  },
  vacant: {
    label: '공실',
    window: 'bg-transparent border border-dashed border-[#5B6B8C]',
    pill: 'bg-[#E2E8F0] text-[#334155]',
    swatch: 'border border-dashed border-[#5B6B8C]',
  },
};

// 위층부터. 1층은 상가 2칸(넓은 창)
const FLOORS = [
  {
    floor: '5층',
    units: [
      { no: '501호', tenant: '온정세무회계', status: 'paid', amount: 1650000, note: '12월 5일 입금 기록됨. 세금계산서도 발행완료예요.' },
      { no: '502호', tenant: '바른디자인', status: 'paid', amount: 1430000, note: '12월 8일 입금 기록됨. 이번 달 할 일 없음.' },
      { no: '503호', tenant: null, status: 'vacant', amount: 0, note: '공실이에요. 부동산 세 곳에 내놓은 기록이 있어요.' },
    ],
  },
  {
    floor: '4층',
    units: [
      { no: '401호', tenant: '하람치과 기공소', status: 'paid', amount: 1980000, note: '12월 3일 입금 기록됨. 계약 만기 90일 전 알림이 곧 떠요.' },
      { no: '402호', tenant: '그린스터디', status: 'awaiting', amount: 1210000, note: '납부일은 12월 25일이에요. 아직 기다리는 중.' },
      { no: '403호', tenant: '한빛보험 지점', status: 'paid', amount: 1540000, note: '12월 10일 입금 기록됨. 계산서 발행일만 남기면 끝.' },
    ],
  },
  {
    floor: '3층',
    units: [
      { no: '301호', tenant: '(주)샘플오피스', status: 'overdue', amount: 1265000, note: '납부일이 3일 지났어요. 안내 문자를 복사해 보내 보세요.' },
      { no: '302호', tenant: '모아필라테스', status: 'paid', amount: 2200000, note: '선청구 계산서를 10일에 발행하고 입금도 받았어요.' },
      { no: '303호', tenant: '도담 공부방', status: 'awaiting', amount: 990000, note: '납부일은 12월 28일이에요. 아직 기다리는 중.' },
    ],
  },
  {
    floor: '2층',
    units: [
      { no: '201호', tenant: '늘봄한의원', status: 'paid', amount: 2750000, note: '12월 1일 입금 기록됨. 이번 달 할 일 없음.' },
      { no: '202호', tenant: null, status: 'vacant', amount: 0, note: '공실이에요. 관리비는 임대인 부담으로 따로 빠져요.' },
      { no: '203호', tenant: '소리음악학원', status: 'paid', amount: 1320000, note: '12월 9일 입금 기록됨. 입실 사진 6장 보관 중.' },
    ],
  },
  {
    floor: '1층',
    wide: true,
    units: [
      { no: '101호', tenant: '골목커피', status: 'paid', amount: 3300000, note: '12월 2일 입금 기록됨. 세금계산서 발행완료.' },
      { no: '102호', tenant: '동네편의점', status: 'awaiting', amount: 3080000, note: '납부일은 12월 26일이에요. 아직 기다리는 중.' },
    ],
  },
];

const ALL_UNITS = FLOORS.flatMap((f) => f.units);
const COUNTS = ALL_UNITS.reduce((acc, u) => ({ ...acc, [u.status]: (acc[u.status] || 0) + 1 }), {});

export default function BuildingFacade() {
  const [selectedNo, setSelectedNo] = useState('301호');
  const selected = ALL_UNITS.find((u) => u.no === selectedNo) || ALL_UNITS[0];
  const st = STATUS[selected.status];
  // 불이 켜지는 순서: 아래층부터 위로 (총 층수 기준 역순)
  let litIndex = 0;
  const litOrder = new Map();
  [...FLOORS].reverse().forEach((f) => f.units.forEach((u) => litOrder.set(u.no, litIndex++)));

  return (
    <figure
      data-testid="landing-facade"
      aria-label="예시 건물 하늘타워의 이번 달 호실별 수납 현황"
      className="theme-keep relative"
    >
      <div className="rounded-[28px] bg-[#0E1A33] text-white p-4 sm:p-5 pb-0 sm:pb-0 overflow-hidden border border-[#24345C] shadow-[0_24px_60px_-28px_rgba(14,26,51,0.65)]">
        <div className="flex items-start justify-between gap-3 px-1">
          <div className="min-w-0">
            <p className="text-[15px] font-extrabold tracking-tight">하늘타워 (예시)</p>
            <p className="text-[13px] text-[#8E9DC0] mt-0.5">창을 누르면 그 호실 상황이 아래에 보여요</p>
          </div>
          <p className="text-sm text-[#A9B7D6] tabular-nums shrink-0">2026년 12월</p>
        </div>

        {/* 옥상 난간 */}
        <div aria-hidden="true" className="mt-3 mx-3 h-1.5 rounded-t bg-[#1F2E52]" />

        <div className="bg-[#16244A] rounded-t-xl px-3 sm:px-4 pt-3 pb-0">
          <ul className="space-y-2.5" aria-label="층별 호실">
            {FLOORS.map((f) => (
              <li key={f.floor} className="flex items-center gap-2.5">
                <span className="w-7 shrink-0 text-[13px] font-semibold text-[#7F8FB3] tabular-nums">{f.floor}</span>
                <div className={`flex-1 grid gap-2 ${f.wide ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  {f.units.map((u) => {
                    const s = STATUS[u.status];
                    const isSelected = u.no === selected.no;
                    return (
                      <button
                        key={u.no}
                        type="button"
                        onClick={() => setSelectedNo(u.no)}
                        aria-pressed={isSelected}
                        aria-label={`${u.no} ${s.label}`}
                        data-testid="facade-window"
                        className={`facade-window relative h-11 rounded-md cursor-pointer outline-none transition-transform focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#16244A] ${s.window} ${
                          isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#16244A] scale-[1.04]' : 'hover:scale-[1.03]'
                        }`}
                        style={{ animationDelay: `${120 + litOrder.get(u.no) * 70}ms` }}
                      >
                        <span
                          className={`absolute left-1.5 top-1 text-[13px] font-bold tabular-nums ${
                            u.status === 'vacant' ? 'text-[#7F8FB3]' : 'text-[#0E1A33]/85'
                          }`}
                        >
                          {u.no.replace('호', '')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
          {/* 1층 출입구 + 바닥 */}
          <div aria-hidden="true" className="mt-3 flex items-end justify-center gap-2">
            <div className="w-14 h-5 rounded-t-md bg-[#0E1A33] border-x border-t border-[#2B3D69]" />
          </div>
        </div>
        <div aria-hidden="true" className="h-2 -mx-5 bg-[#24345C]" />

        <ul className="flex flex-wrap gap-x-3.5 gap-y-1.5 px-1 pt-3 pb-5 text-[13px] text-[#C9D4EC]" aria-label="창 색 안내">
          {['paid', 'awaiting', 'overdue', 'vacant'].map((key) => (
            <li key={key} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-sm ${STATUS[key].swatch}`} />
              <span>
                {STATUS[key].label} {COUNTS[key] || 0}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* 고른 호실 상세 */}
      <figcaption
        data-testid="facade-detail"
        aria-live="polite"
        className="relative -mt-3 mx-3 sm:mx-5 rounded-2xl bg-white text-[#0F172A] border border-[#E2E8F0] shadow-[0_12px_30px_-18px_rgba(15,23,42,0.45)] px-4 py-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[15px] font-extrabold tracking-tight min-w-0 break-keep">
            {selected.no}
            <span className="font-semibold text-[#475569]"> {selected.tenant || '비어 있음'}</span>
          </p>
          <span className={`shrink-0 px-2 py-0.5 rounded-full text-[13px] font-bold ${st.pill}`}>{st.label}</span>
        </div>
        <p className="mt-1 text-sm text-[#475569] leading-relaxed">{selected.note}</p>
        {selected.amount > 0 && (
          <p className="mt-1.5 text-sm text-[#64748B]">
            이번 달 청구{' '}
            <span className="font-extrabold text-[#0F172A] tabular-nums">{selected.amount.toLocaleString()}원</span>
          </p>
        )}
      </figcaption>
    </figure>
  );
}
