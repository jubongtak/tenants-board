-- [초안 · 미적용] 선납 계약 1건 데이터 정리
-- 근거: 실제 계약은 2026-11-16 입주일에 첫 달분만 선납한 구조 (임대인 확인 2026-12-19)
-- 대상 계약: is_prepaid = true 이고 prepaid_until_month 가 비어 있는 계약 (현재 1건, 입주일 2026-11-16)
--
-- 1) leases.prepaid_until_month : NULL → '2026-11'
-- 2) rent_invoices_payments 2027-01 행 : tax_invoice_status 'prepaid_skip' → 'unissued'
--    (is_paid = false 는 그대로 유지)
-- ※ 2026-11, 2026-12 행은 변경하지 않습니다.
--
-- 안전장치
-- - 행 id를 저장소에 남기지 않도록, 대상 계약은 조건으로 찾고 "정확히 1건"일 때만 진행합니다.
-- - "현재 값"을 함께 조건으로 걸어, 그사이 값이 바뀌었으면 아무것도 바꾸지 않습니다.
-- - 두 UPDATE가 각각 정확히 1행이 아니면 예외를 발생시켜 전체를 되돌립니다(DO 블록 = 단일 트랜잭션).

-- [0] 적용 전 확인 (읽기 전용)
select l.id as lease_id, l.prepaid_until_month,
       p.id as payment_id, p.year_month, p.is_paid, p.tax_invoice_status
from public.leases l
join public.rent_invoices_payments p on p.lease_id = l.id
where l.is_prepaid = true
  and l.move_in_date = '2026-11-16'
order by p.year_month;

-- [1] 적용
do $$
declare
  v_lease_id uuid;
  v_lease_count int;
  v_lease_rows int;
  v_payment_rows int;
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

  if v_lease_rows <> 1 or v_payment_rows <> 1 then
    raise exception '예상과 다른 변경 행 수 (leases=%, payments=%) — 전체 롤백',
      v_lease_rows, v_payment_rows;
  end if;
end
$$;

-- [2] 적용 후 확인 (기대값: prepaid_until_month='2026-11',
--     2026-11 완납/prepaid_skip, 2026-12 완납/prepaid_skip(변경 없음), 2027-01 미납/unissued)
select l.id as lease_id, l.prepaid_until_month,
       p.id as payment_id, p.year_month, p.is_paid, p.tax_invoice_status
from public.leases l
join public.rent_invoices_payments p on p.lease_id = l.id
where l.is_prepaid = true
  and l.move_in_date = '2026-11-16'
order by p.year_month;
