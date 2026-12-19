-- [초안 · 미적용] 선납 계약 1건 데이터 정리
-- 근거: 실제 계약은 2026-11-16 입주일에 첫 달분만 선납한 구조 (임대인 확인 2026-12-19)
-- 대상 계약: is_prepaid = true 이고 prepaid_until_month 가 비어 있는 계약 (현재 1건, 입주일 2026-11-16)
--
-- 1) leases.prepaid_until_month : NULL → '2026-11'
-- 2) rent_invoices_payments 2027-01 행 : tax_invoice_status 'prepaid_skip' → 'unissued'
--    (is_paid = false 는 그대로 유지)
-- 3) rent_invoices_payments 2026-12 행 : tax_invoice_status 'prepaid_skip' → 'issued' (실제 발행 완료)
--    is_paid = true, paid_date, paid_amount 는 그대로 유지
--    tax_invoice_issued_date 는 아래 v_issued_date 에 실제 홈택스 발행일을 직접 입력
--    (이 계약은 invoice_timing = 'after_payment' 이라, 앱과 동일하게 tax_invoice_billed_date 는 건드리지 않음)
-- ※ 2026-11 행은 변경하지 않습니다.
--
-- 발행일 입력 방법
-- - v_issued_date 의 '[실제 홈택스 발행일 입력]' 을 'YYYY-MM-DD' 로 바꿔 주세요.
-- - 바꾸지 않고 실행하면 date 변환 오류로 블록 전체가 실패하며, 아무것도 변경되지 않습니다.
-- - 생략도 가능합니다(컬럼 NULL 허용, CHECK 제약 없음): 값을 NULL 로 바꾸면 상태만 'issued' 로 바뀝니다.
--   단, 이 경우 앱의 발행 확인 창을 다시 열면 발행일 기본값이 '오늘'로 채워지므로 실제 날짜 입력을 권장합니다.
--
-- 안전장치
-- - 행 id를 저장소에 남기지 않도록, 대상 계약은 조건으로 찾고 "정확히 1건"일 때만 진행합니다.
-- - "현재 값"을 함께 조건으로 걸어, 그사이 값이 바뀌었으면 아무것도 바꾸지 않습니다.
-- - 두 UPDATE가 각각 정확히 1행이 아니면 예외를 발생시켜 전체를 되돌립니다(DO 블록 = 단일 트랜잭션).

-- [0] 적용 전 확인 (읽기 전용)
-- 기대값: 3행 / 2026-11 완납·prepaid_skip, 2026-12 완납·prepaid_skip·발행일 없음, 2027-01 미납·prepaid_skip
select l.id as lease_id, l.prepaid_until_month, l.invoice_timing,
       p.id as payment_id, p.year_month, p.is_paid, p.paid_date, p.paid_amount,
       p.tax_invoice_status, p.tax_invoice_issued_date, p.tax_invoice_billed_date
from public.leases l
join public.rent_invoices_payments p on p.lease_id = l.id
where l.is_prepaid = true
  and l.move_in_date = '2026-11-16'
order by p.year_month;

-- [1] 적용
do $$
declare
  v_issued_date date := '[실제 홈택스 발행일 입력]';  -- 예: '2026-12-10' / 생략 시 NULL
  v_lease_id uuid;
  v_lease_count int;
  v_lease_rows int;
  v_payment_rows int;
  v_dec_rows int;
begin
  select count(*), min(id::text)::uuid
    into v_lease_count, v_lease_id
    from public.leases
   where is_prepaid = true
     and prepaid_until_month is null
     and move_in_date = '2026-11-16';

  if v_lease_count <> 1 then
    raise exception '대상 계약이 1건이 아닙니다 (%건) — 중단', v_lease_count;
  end if;

  update public.leases
     set prepaid_until_month = '2026-11',
         updated_at = now()
   where id = v_lease_id
     and is_prepaid = true
     and prepaid_until_month is null;
  get diagnostics v_lease_rows = row_count;

  update public.rent_invoices_payments
     set tax_invoice_status = 'unissued'
   where lease_id = v_lease_id
     and year_month = '2027-01'
     and is_paid = false
     and tax_invoice_status = 'prepaid_skip';
  get diagnostics v_payment_rows = row_count;

  -- 2026-12 행: 납부 정보는 그대로, 세금계산서 상태·발행일만 변경
  update public.rent_invoices_payments
     set tax_invoice_status = 'issued',
         tax_invoice_issued_date = v_issued_date
   where lease_id = v_lease_id
     and year_month = '2026-12'
     and is_paid = true
     and tax_invoice_status = 'prepaid_skip'
     and tax_invoice_issued_date is null;
  get diagnostics v_dec_rows = row_count;

  if v_lease_rows <> 1 or v_payment_rows <> 1 or v_dec_rows <> 1 then
    raise exception '예상과 다른 변경 행 수 (leases=%, 2027-01=%, 2026-12=%) — 전체 롤백',
      v_lease_rows, v_payment_rows, v_dec_rows;
  end if;
end
$$;

-- [2] 적용 후 확인 (기대값: prepaid_until_month='2026-11',
--     2026-11 완납/prepaid_skip(변경 없음),
--     2026-12 완납/납부일·금액 동일/issued/발행일=입력값(또는 NULL),
--     2027-01 미납/unissued)
select l.id as lease_id, l.prepaid_until_month, l.invoice_timing,
       p.id as payment_id, p.year_month, p.is_paid, p.paid_date, p.paid_amount,
       p.tax_invoice_status, p.tax_invoice_issued_date, p.tax_invoice_billed_date
from public.leases l
join public.rent_invoices_payments p on p.lease_id = l.id
where l.is_prepaid = true
  and l.move_in_date = '2026-11-16'
order by p.year_month;
