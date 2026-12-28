import React from 'react';
import { sumFeeItems } from '../../utils/feeItems';
import { getUnitBillingSummary } from '../../utils/leaseHelpers';
import { formatDateLong } from '../../utils/dateFormat';
import { getRecentPaymentHistory, PAYMENT_STATUS_TONE } from '../../utils/statusLabels';

// 호실 상세 '계약 정보' 탭의 조회 화면. 값은 저장된 상태(editForm 기준값)를 글자로만 보여 줌 (새 계산 없음)
const won = (n) => `${Number(n || 0).toLocaleString()}원`;
const dateText = (v) => (v ? formatDateLong(v) : '');

function Row({ label, value, wide = false }) {
  return (
    <div className={wide ? 'min-[380px]:col-span-2' : ''}>
      <dt className="text-[13px] text-slate-500">{label}</dt>
      <dd className="text-[15px] font-semibold text-slate-800 break-words break-keep whitespace-pre-line">
        {value || <span className="text-slate-400 font-medium">—</span>}
      </dd>
    </div>
  );
}

function Group({ title, children }) {
  return (
    <section className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
      <h3 className="text-sm font-bold text-slate-700">{title}</h3>
      <dl className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-x-3 gap-y-2">{children}</dl>
    </section>
  );
}

export default function UnitInfoSummary({ detailUnit, editForm, canEditData, todayStr }) {
  const lease = detailUnit.activeLease;
  // [수정하기]는 하단 고정 버튼 하나만 둠 (좁은 화면에서 같은 버튼이 두 번 보이지 않게)
  const head = (
    <p className="text-[13px] text-slate-500">
      {canEditData ? '저장된 내용입니다. 고치려면 아래 [수정하기]를 눌러 주세요.' : '조회 전용 계정이라 내용을 볼 수만 있어요.'}
    </p>
  );

  if (!lease) {
    return (
      <div data-testid="unit-info-summary" className="space-y-3">
        {head}
        <Group title="공실">
          <Row label="상태" value="진행 중인 계약이 없습니다" wide />
          <Row label="호실 시설·관리 메모" value={editForm.unit_memo} wide />
        </Group>
      </div>
    );
  }

  const feeItems = editForm.fee_items || [];
  const maintText = editForm.direct_maintenance_fee
    ? '임차인 직접 납부 (0원)'
    : feeItems.length > 0
      ? [`${won(sumFeeItems(feeItems))} (항목 ${feeItems.length}개)`, ...feeItems.map((f) => `· ${f.name} ${won(f.amount)}${detailUnit.pendingFeeNames?.includes(f.name) ? ' (확인\u00a0필요)' : ''}`)].join('\n')
      : won(editForm.maintenance_fee);
  // 인상 적용 여부는 청구 계산과 같은 기준으로, 오늘이 속한 달로 판정 (상세는 '지금' 계약 상태)
  const { isScheduledRentActive, displayedRent } = getUnitBillingSummary(lease, null, todayStr.slice(0, 7));
  const rentText = isScheduledRentActive
    ? `${won(displayedRent)} (인상\u00a0적용\u00a0중)\n인상 전 ${won(editForm.monthly_rent)}`
    : won(editForm.monthly_rent);
  const invoiceText =
    editForm.invoice_timing === 'pre_billing'
      ? `선청구 발행 · 매월 ${editForm.invoice_issue_day || 10}일`
      : '입금 후 발행 (일반)';
  const history = getRecentPaymentHistory(lease, todayStr);

  return (
    <div data-testid="unit-info-summary" className="space-y-3">
      {head}

      <Group title="임차인">
        <Row label="상호명" value={editForm.company_name} />
        <Row label="임차인/담당자" value={editForm.tenant_name} />
        <Row label="연락처" value={editForm.tenant_phone} />
        <Row label="사업자등록번호" value={editForm.business_reg_no} />
        <Row label="세금계산서 수신 이메일" value={editForm.tax_email} wide />
      </Group>

      <Group title="계약 · 금액">
        <Row label="계약 시작일" value={dateText(editForm.contract_date)} />
        <Row label="입주일" value={dateText(editForm.move_in_date)} />
        <Row label="만기일" value={dateText(editForm.end_date)} />
        <Row label="매월 납부일" value={editForm.payment_day ? `매월 ${editForm.payment_day}일` : '미지정'} />
        <Row label="보증금" value={won(editForm.deposit)} />
        <Row label="월 임대료" value={rentText} />
        <Row label="월 관리비" value={maintText} />
        <Row label="부가세" value={editForm.vat_mode === 'inclusive' ? 'VAT 포함 (역산)' : 'VAT 별도 (+10%)'} />
        <Row label="세금계산서 발행" value={invoiceText} wide />
        {editForm.next_rent_agreed && (
          <Row
            label={isScheduledRentActive ? '임대료 인상 (적용 중)' : '임대료 인상 예정'}
            value={`${won(editForm.next_rent_amount)} · ${dateText(editForm.next_rent_effective_date)}부터`}
            wide
          />
        )}
      </Group>

      <section className="bg-white border border-slate-200 rounded-2xl p-3 space-y-2" data-testid="recent-payments">
        <h3 className="text-sm font-bold text-slate-700">최근 입금 내역 (최근 6개월 · 읽기 전용)</h3>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">아직 청구·입금 기록이 없습니다.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.map((h) => (
              <li key={h.yearMonth} className="flex items-center justify-between gap-2 py-2 text-[15px]">
                <span className="font-semibold text-slate-700 tabular-nums whitespace-nowrap shrink-0">
                  {`${h.yearMonth.slice(0, 4)}년 ${Number(h.yearMonth.slice(5, 7))}월`}
                </span>
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[13px] font-bold whitespace-nowrap ${
                      PAYMENT_STATUS_TONE[h.statusKey] || ''
                    }`}
                  >
                    {h.partial ? '일부 입금' : h.statusLabel}
                  </span>
                  <span className="text-right tabular-nums leading-tight">
                    <span className="block font-semibold text-slate-800 whitespace-nowrap">
                      {h.paidAmount > 0 ? won(h.paidAmount) : '—'}
                    </span>
                    {h.partial && (
                      <span className="block text-[13px] text-slate-500 whitespace-nowrap">청구 {won(h.totalAmount)}</span>
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Group title="메모">
        <Row label="임차인 일반 확인 메모" value={editForm.contact_note} wide />
        <Row label="계약 특약·갱신 협의 메모" value={editForm.special_terms} wide />
        <Row label="호실 시설·관리 메모" value={editForm.unit_memo} wide />
      </Group>
    </div>
  );
}
