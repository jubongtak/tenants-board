-- =====================================================================
-- [초안 · 운영 미적용] 보안 P1: 쓰기(INSERT·UPDATE) 때 상위 객체 소유 확인
-- 작성 2026-12-27 · 적용은 최종 SQL 리뷰 후 사용자 명시 승인 시에만 · P0 적용 후 실행 권장
--
-- 문제 (2026-12-27 읽기 전용 점검)
--   units·leases·rent_invoices_payments·unit_inspections 의 INSERT·UPDATE 검사가
--   "user_id = 나"면 통과하고, 연결하는 상위 객체(건물·호실·계약·임차인)가 내 것인지는 보지 않음.
--   → 남의 호실 ID를 알면 그 호실에 내 이름으로 계약·입금 기록을 넣을 수 있고, 호실 주인 화면에 보임(데이터 오염)
--   → 계약의 tenant_id에 남의 임차인 ID를 넣고, 내 건물 대리인 계정으로 그 임차인 정보를 읽는 우회도 가능
--
-- 사전 조회 (2026-12-27, 개수만) — 새 조건에 어긋나는 기존 행 0건
--   - units.user_id ≠ 건물 주인: 0 / leases.user_id ≠ 건물 주인: 0
--   - leases의 임차인 user_id ≠ 건물 주인: 0
--   - 건물 주인·staff가 아닌 user_id의 입금 기록 0, 점검 사진 0
--   → 앱(소유자·staff 모두)은 항상 건물 주인 ID로 저장하므로 정상 사용은 막히지 않음
--
-- 바뀌는 것 (WITH CHECK에 조건을 "더하기"만 함. USING·SELECT·DELETE 정책은 그대로)
--   - units      : 건물이 내 것이거나 내가 그 건물 staff
--   - leases     : 호실이 위 조건 + tenant_id가 비었거나 그 건물 주인의 임차인
--   - payments   : 계약이 위 조건(계약 → 호실 → 건물)
--   - inspections: 호실이 위 조건 + lease_id가 비었거나 같은 호실의 계약
--   - 판정 함수 4개(SECURITY DEFINER, search_path ''): 기존 can_access_lease와 같은 방식.
--     staff가 아직 계약에 연결 안 된 새 임차인을 확인할 수 있어야 해서 DEFINER가 필요(RLS로는 안 보임)
-- 건드리지 않는 것: 기존 행, SELECT·DELETE 정책, tenants·broker_listings·fee_items 정책,
--   can_access_lease·can_access_inspection_object 함수, storage 정책
-- 실행: STEP 1 한 트랜잭션. 되돌리기는 맨 아래 ROLLBACK 블록
-- =====================================================================

-- STEP 1. 적용
begin;

-- 1-1. 판정 함수
create or replace function public.can_write_building(p_building_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.buildings b
    where b.id = p_building_id
      and (
        b.user_id = (select auth.uid())
        or exists (
          select 1 from public.building_members bm
          where bm.building_id = b.id
            and bm.member_user_id = (select auth.uid())
            and bm.role = 'staff'
        )
      )
  );
$$;

create or replace function public.can_write_unit(p_unit_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.units u
    where u.id = p_unit_id and public.can_write_building(u.building_id)
  );
$$;

create or replace function public.can_write_lease(p_lease_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.leases l
    where l.id = p_lease_id and public.can_write_unit(l.unit_id)
  );
$$;

-- 계약에 거는 임차인은 그 호실 건물 주인의 임차인이어야 함 (비어 있으면 통과)
create or replace function public.tenant_belongs_to_unit_owner(p_tenant_id uuid, p_unit_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_tenant_id is null or exists (
    select 1
    from public.tenants t
    join public.units u on u.id = p_unit_id
    join public.buildings b on b.id = u.building_id
    where t.id = p_tenant_id and t.user_id = b.user_id
  );
$$;

revoke all on function public.can_write_building(uuid) from public, anon;
revoke all on function public.can_write_unit(uuid) from public, anon;
revoke all on function public.can_write_lease(uuid) from public, anon;
revoke all on function public.tenant_belongs_to_unit_owner(uuid, uuid) from public, anon;
grant execute on function public.can_write_building(uuid) to authenticated;
grant execute on function public.can_write_unit(uuid) to authenticated;
grant execute on function public.can_write_lease(uuid) to authenticated;
grant execute on function public.tenant_belongs_to_unit_owner(uuid, uuid) to authenticated;

-- 1-2. units: 기존 조건 + 상위 건물 쓰기 권한
drop policy if exists units_insert_owner_or_staff on public.units;
create policy units_insert_owner_or_staff on public.units
  for insert to authenticated
  with check (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM building_members bm
      WHERE ((bm.building_id = units.building_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
    and public.can_write_building(building_id)
  );

drop policy if exists units_update_owner_or_staff on public.units;
create policy units_update_owner_or_staff on public.units
  for update to authenticated
  using (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM building_members bm
      WHERE ((bm.building_id = units.building_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
  )
  with check (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM building_members bm
      WHERE ((bm.building_id = units.building_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
    and public.can_write_building(building_id)
  );

-- 1-3. leases: 기존 조건 + 호실 쓰기 권한 + 임차인 소유 일치
drop policy if exists leases_insert_owner_or_staff on public.leases;
create policy leases_insert_owner_or_staff on public.leases
  for insert to authenticated
  with check (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM (units u
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((u.id = leases.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
    and public.can_write_unit(unit_id)
    and public.tenant_belongs_to_unit_owner(tenant_id, unit_id)
  );

drop policy if exists leases_update_owner_or_staff on public.leases;
create policy leases_update_owner_or_staff on public.leases
  for update to authenticated
  using (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM (units u
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((u.id = leases.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
  )
  with check (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM (units u
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((u.id = leases.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
    and public.can_write_unit(unit_id)
    and public.tenant_belongs_to_unit_owner(tenant_id, unit_id)
  );

-- 1-4. rent_invoices_payments: 기존 조건 + 계약 쓰기 권한
drop policy if exists payments_insert_owner_or_staff on public.rent_invoices_payments;
create policy payments_insert_owner_or_staff on public.rent_invoices_payments
  for insert to authenticated
  with check (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM ((leases l
         JOIN units u ON ((u.id = l.unit_id)))
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((l.id = rent_invoices_payments.lease_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
    and public.can_write_lease(lease_id)
  );

drop policy if exists payments_update_owner_or_staff on public.rent_invoices_payments;
create policy payments_update_owner_or_staff on public.rent_invoices_payments
  for update to authenticated
  using (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM ((leases l
         JOIN units u ON ((u.id = l.unit_id)))
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((l.id = rent_invoices_payments.lease_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
  )
  with check (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM ((leases l
         JOIN units u ON ((u.id = l.unit_id)))
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((l.id = rent_invoices_payments.lease_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
    and public.can_write_lease(lease_id)
  );

-- 1-5. unit_inspections: 기존 조건 + 호실 쓰기 권한 + 같은 호실의 계약만
drop policy if exists inspections_insert_owner_or_staff on public.unit_inspections;
create policy inspections_insert_owner_or_staff on public.unit_inspections
  for insert to authenticated
  with check (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM (units u
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((u.id = unit_inspections.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
    and public.can_write_unit(unit_id)
    and (lease_id is null or exists (
      select 1 from public.leases l where l.id = unit_inspections.lease_id and l.unit_id = unit_inspections.unit_id
    ))
  );

drop policy if exists inspections_update_owner_or_staff on public.unit_inspections;
create policy inspections_update_owner_or_staff on public.unit_inspections
  for update to authenticated
  using (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM (units u
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((u.id = unit_inspections.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
  )
  with check (
    ((auth.uid() = user_id) OR (EXISTS ( SELECT 1
       FROM (units u
         JOIN building_members bm ON ((bm.building_id = u.building_id)))
      WHERE ((u.id = unit_inspections.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text)))))
    and public.can_write_unit(unit_id)
    and (lease_id is null or exists (
      select 1 from public.leases l where l.id = unit_inspections.lease_id and l.unit_id = unit_inspections.unit_id
    ))
  );

commit;

-- STEP 1 적용 후 확인 (읽기 전용)
--   select tablename, policyname, cmd from pg_policies
--    where schemaname = 'public' and tablename in ('units','leases','rent_invoices_payments','unit_inspections')
--    order by 1, 2;   → 테이블마다 4개(select·insert·update·delete) 그대로
--   select proname from pg_proc where pronamespace = 'public'::regnamespace
--    and (proname like 'can_write_%' or proname = 'tenant_belongs_to_unit_owner');   → 4개


-- =====================================================================
-- ROLLBACK (문제가 생겼을 때만, 적용 전 정책으로 정확히 되돌림)
-- =====================================================================
-- begin;
-- drop policy if exists units_insert_owner_or_staff on public.units;
-- create policy units_insert_owner_or_staff on public.units for insert to authenticated
--   with check (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM building_members bm
--     WHERE ((bm.building_id = units.building_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))));
-- drop policy if exists units_update_owner_or_staff on public.units;
-- create policy units_update_owner_or_staff on public.units for update to authenticated
--   using (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM building_members bm
--     WHERE ((bm.building_id = units.building_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))))
--   with check (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM building_members bm
--     WHERE ((bm.building_id = units.building_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))));
--
-- drop policy if exists leases_insert_owner_or_staff on public.leases;
-- create policy leases_insert_owner_or_staff on public.leases for insert to authenticated
--   with check (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM (units u JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((u.id = leases.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))));
-- drop policy if exists leases_update_owner_or_staff on public.leases;
-- create policy leases_update_owner_or_staff on public.leases for update to authenticated
--   using (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM (units u JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((u.id = leases.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))))
--   with check (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM (units u JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((u.id = leases.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))));
--
-- drop policy if exists payments_insert_owner_or_staff on public.rent_invoices_payments;
-- create policy payments_insert_owner_or_staff on public.rent_invoices_payments for insert to authenticated
--   with check (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM ((leases l JOIN units u ON ((u.id = l.unit_id)))
--     JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((l.id = rent_invoices_payments.lease_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))));
-- drop policy if exists payments_update_owner_or_staff on public.rent_invoices_payments;
-- create policy payments_update_owner_or_staff on public.rent_invoices_payments for update to authenticated
--   using (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM ((leases l JOIN units u ON ((u.id = l.unit_id)))
--     JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((l.id = rent_invoices_payments.lease_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))))
--   with check (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM ((leases l JOIN units u ON ((u.id = l.unit_id)))
--     JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((l.id = rent_invoices_payments.lease_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))));
--
-- drop policy if exists inspections_insert_owner_or_staff on public.unit_inspections;
-- create policy inspections_insert_owner_or_staff on public.unit_inspections for insert to authenticated
--   with check (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM (units u JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((u.id = unit_inspections.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))));
-- drop policy if exists inspections_update_owner_or_staff on public.unit_inspections;
-- create policy inspections_update_owner_or_staff on public.unit_inspections for update to authenticated
--   using (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM (units u JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((u.id = unit_inspections.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))))
--   with check (((auth.uid() = user_id) OR (EXISTS ( SELECT 1 FROM (units u JOIN building_members bm ON ((bm.building_id = u.building_id)))
--     WHERE ((u.id = unit_inspections.unit_id) AND (bm.member_user_id = auth.uid()) AND (bm.role = 'staff'::text))))));
--
-- drop function if exists public.tenant_belongs_to_unit_owner(uuid, uuid);
-- drop function if exists public.can_write_lease(uuid);
-- drop function if exists public.can_write_unit(uuid);
-- drop function if exists public.can_write_building(uuid);
-- commit;
