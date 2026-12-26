-- =====================================================================
-- [최종 제안, 적용 안 함 — 사용자 승인 후 STEP 0 → 1 → 2 → 3 순서로 실행] 관리비 항목별 명세
-- 작성일: 2026-12-26 (PM 결정 반영: Q1·Q2·Q3 초안 기본값 채택)
--
-- 목적: 호실(계약)별 관리비를 항목(공용관리비·전기·수도 등)으로 나눠 저장·고지
-- 원칙
--   - 기존 컬럼(leases.maintenance_fee, rent_invoices_payments.maintenance_fee)은 그대로 두고
--     "합계"로 계속 사용한다. 청구·부가세·문자·CSV 계산은 바뀌지 않는다.
--   - 항목 테이블은 합계의 "내역"이다. 항목이 없는 계약은 지금과 똑같이 동작한다.
--   - 기존 데이터는 옮기거나 바꾸지 않는다. (새 테이블 2개 추가만)
--   - 키는 기존과 같이 uuid. 금액은 기존 컬럼과 같이 원 단위 정수(bigint)
--   - 권한은 rent_invoices_payments와 같다: 읽기 = 소유자·건물 구성원, 쓰기 = 소유자·관리자(staff)
--
-- 테이블
--   1) lease_fee_items    : 계약별 "매달 기본 항목" (예: 공용관리비 50,000 / 전기 0(달마다 입력))
--   2) payment_fee_items  : 달별 "청구 항목" 스냅샷 (그 달 고지서에 찍힌 항목·금액)
--      → 기본 항목을 나중에 바꿔도 지난달 고지 내역은 남는다
--
-- PM 결정 (2026-12-26)
--   Q1. 부가세: 계약의 부가세 방식(vat_mode)을 관리비 합계에 그대로 적용 (항목별 과세 구분 없음)
--   Q2. 배분: 자동 배분 제외, 호실별 직접 입력
--   Q3. 합계: 저장할 때 앱이 항목 합계로 maintenance_fee를 맞춰 씀 (DB 강제 없음)
--   + 안내 문자: 계약별 [항목별 내역 포함] 옵션을 켠 호실만 세부 내역 표시 → leases 컬럼 1개 추가(STEP 1-3)
-- =====================================================================


-- ---------------------------------------------------------------------
-- STEP 0. 적용 전 확인 (조회만): 같은 이름이 없어야 함 → 0, 0, 0
-- ---------------------------------------------------------------------
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('lease_fee_items', 'payment_fee_items')) as tables_exist,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'leases' and column_name = 'notice_fee_items') as column_exists,
  (select count(*) from pg_proc where proname = 'can_access_lease') as function_exists;


-- ---------------------------------------------------------------------
-- STEP 1. 테이블 (적용 시)
-- ---------------------------------------------------------------------
create table public.lease_fee_items (
  id          uuid primary key default gen_random_uuid(),
  lease_id    uuid not null references public.leases(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id),
  name        text not null check (char_length(btrim(name)) between 1 and 30),
  amount      bigint not null default 0 check (amount >= 0),
  is_variable boolean not null default false,   -- true: 달마다 금액을 새로 입력(전기·수도 등 검침)
  sort_order  smallint not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index lease_fee_items_lease_id_idx on public.lease_fee_items (lease_id, sort_order);

create table public.payment_fee_items (
  id          uuid primary key default gen_random_uuid(),
  payment_id  uuid not null references public.rent_invoices_payments(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id),
  name        text not null check (char_length(btrim(name)) between 1 and 30),
  amount      bigint not null default 0 check (amount >= 0),
  sort_order  smallint not null default 0,
  created_at  timestamptz not null default now()
);
create index payment_fee_items_payment_id_idx on public.payment_fee_items (payment_id, sort_order);

-- 1-3) 안내 문자에 항목별 내역을 넣을지 (기존 계약은 모두 false = 지금과 같은 문자)
alter table public.leases
  add column notice_fee_items boolean not null default false;


-- ---------------------------------------------------------------------
-- STEP 2. RLS (rent_invoices_payments 정책과 같은 기준, auth.uid()는 select로 감싸 행마다 다시 계산하지 않게 함)
-- ---------------------------------------------------------------------
alter table public.lease_fee_items   enable row level security;
alter table public.payment_fee_items enable row level security;

-- 계약 기준 접근 함수 (읽기: 소유자·구성원 / 쓰기: 소유자·staff)
create or replace function public.can_access_lease(p_lease_id uuid, p_need_write boolean)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.leases l
    join public.units u on u.id = l.unit_id
    where l.id = p_lease_id
      and (
        l.user_id = (select auth.uid())
        or u.user_id = (select auth.uid())
        or exists (
          select 1 from public.building_members bm
          where bm.building_id = u.building_id
            and bm.member_user_id = (select auth.uid())
            and (not p_need_write or bm.role = 'staff')
        )
      )
  );
$$;
revoke all on function public.can_access_lease(uuid, boolean) from public, anon;
grant execute on function public.can_access_lease(uuid, boolean) to authenticated;

create policy lease_fee_items_select on public.lease_fee_items
  for select to authenticated using (public.can_access_lease(lease_id, false));
create policy lease_fee_items_insert on public.lease_fee_items
  for insert to authenticated with check (public.can_access_lease(lease_id, true));
create policy lease_fee_items_update on public.lease_fee_items
  for update to authenticated using (public.can_access_lease(lease_id, true))
  with check (public.can_access_lease(lease_id, true));
create policy lease_fee_items_delete on public.lease_fee_items
  for delete to authenticated using (public.can_access_lease(lease_id, true));

create policy payment_fee_items_select on public.payment_fee_items
  for select to authenticated using (
    public.can_access_lease((select p.lease_id from public.rent_invoices_payments p where p.id = payment_id), false));
create policy payment_fee_items_insert on public.payment_fee_items
  for insert to authenticated with check (
    public.can_access_lease((select p.lease_id from public.rent_invoices_payments p where p.id = payment_id), true));
create policy payment_fee_items_update on public.payment_fee_items
  for update to authenticated using (
    public.can_access_lease((select p.lease_id from public.rent_invoices_payments p where p.id = payment_id), true))
  with check (
    public.can_access_lease((select p.lease_id from public.rent_invoices_payments p where p.id = payment_id), true));
create policy payment_fee_items_delete on public.payment_fee_items
  for delete to authenticated using (
    public.can_access_lease((select p.lease_id from public.rent_invoices_payments p where p.id = payment_id), true));


-- ---------------------------------------------------------------------
-- STEP 3. 확인 (조회만)
-- ---------------------------------------------------------------------
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' and tablename in ('lease_fee_items', 'payment_fee_items')
order by tablename, cmd;


-- ---------------------------------------------------------------------
-- ROLLBACK (새로 만든 것만 지움, 기존 테이블·데이터 영향 없음)
-- ---------------------------------------------------------------------
-- alter table public.leases drop column if exists notice_fee_items;
-- drop table if exists public.payment_fee_items;
-- drop table if exists public.lease_fee_items;
-- drop function if exists public.can_access_lease(uuid, boolean);
