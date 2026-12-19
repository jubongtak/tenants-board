-- =====================================================================
-- [STEP A·B·C 적용됨(2026-12-19)] 임대체크 DB 보안 하드닝
-- 각 STEP은 독립적으로 승인·실행합니다. 실행은 STEP 단위로 하나의 트랜잭션.
--
-- 사전 조회 결과 (2026-12-19)
--   - building_members: staff 1명, viewer 1명
--   - leases·units·rent_invoices_payments·unit_inspections·tenants 정책이 FOR ALL 1개씩
--     → DELETE는 USING(조회 조건)만 확인하므로 viewer도 API로 행 삭제 가능
--     → UPDATE는 WITH CHECK에 staff 조건이 있어 viewer는 이미 불가
--   - tenants WITH CHECK: "어느 건물이든 staff"면 임의 user_id로 INSERT 가능
--   - building_members.role CHECK ('staff','viewer') 는 이미 존재 → 추가 불필요
--   - anon: public 테이블 10개 전체 권한, 함수 2개(add_building_member_by_email, delete_my_account) 실행 권한
--     (RLS·함수 내부 auth.uid() 검사로 실제 노출은 없음. 불필요 권한 정리 목적)
--   - 고아 파일 15개: storage.objects 에 protect_objects_delete 트리거가 있어 SQL 삭제 불가 → STEP D 참고
--
-- 건드리지 않는 것: unit-inspections 버킷(public=false)과 storage 정책 3개,
--   can_access_inspection_object 함수, 기존 데이터(행 수정·삭제 없음)
-- =====================================================================


-- =====================================================================
-- STEP A. tenants 정책 분리 + INSERT 소유자 범위 제한
-- 영향: 소유자 본인 동작 변화 없음.
--       staff는 "자신을 초대한 소유자" user_id로만 임차인 생성 가능 (앱은 항상 소유자 ID로 저장)
--       viewer는 임차인 수정·삭제 불가 (화면에서도 이미 막혀 있음)
--       조회 범위는 기존과 동일
-- =====================================================================
begin;
drop policy if exists "tenants_member_or_owner" on public.tenants;

create policy "tenants_select_owner_or_member" on public.tenants
for select to authenticated
using (
  (auth.uid() = user_id) or exists (
    select 1 from public.leases l
    join public.units u on u.id = l.unit_id
    join public.building_members bm on bm.building_id = u.building_id
    where l.tenant_id = tenants.id and bm.member_user_id = auth.uid()
  )
);

create policy "tenants_insert_owner_or_staff" on public.tenants
for insert to authenticated
with check (
  (auth.uid() = user_id) or exists (
    select 1 from public.building_members bm
    where bm.member_user_id = auth.uid()
      and bm.role = 'staff'
      and bm.owner_user_id = tenants.user_id
  )
);

create policy "tenants_update_owner_or_staff" on public.tenants
for update to authenticated
using (
  (auth.uid() = user_id) or exists (
    select 1 from public.leases l
    join public.units u on u.id = l.unit_id
    join public.building_members bm on bm.building_id = u.building_id
    where l.tenant_id = tenants.id and bm.member_user_id = auth.uid() and bm.role = 'staff'
  )
)
with check (
  (auth.uid() = user_id) or exists (
    select 1 from public.building_members bm
    where bm.member_user_id = auth.uid()
      and bm.role = 'staff'
      and bm.owner_user_id = tenants.user_id
  )
);

create policy "tenants_delete_owner_or_staff" on public.tenants
for delete to authenticated
using (
  (auth.uid() = user_id) or exists (
    select 1 from public.leases l
    join public.units u on u.id = l.unit_id
    join public.building_members bm on bm.building_id = u.building_id
    where l.tenant_id = tenants.id and bm.member_user_id = auth.uid() and bm.role = 'staff'
  )
);
commit;

-- ROLLBACK A
-- begin;
-- drop policy if exists "tenants_select_owner_or_member" on public.tenants;
-- drop policy if exists "tenants_insert_owner_or_staff" on public.tenants;
-- drop policy if exists "tenants_update_owner_or_staff" on public.tenants;
-- drop policy if exists "tenants_delete_owner_or_staff" on public.tenants;
-- create policy "tenants_member_or_owner" on public.tenants for all to authenticated
--   using ((auth.uid() = user_id) or exists (select 1 from ((leases l join units u on (u.id = l.unit_id))
--          join building_members bm on (bm.building_id = u.building_id))
--          where (l.tenant_id = tenants.id) and (bm.member_user_id = auth.uid())))
--   with check ((auth.uid() = user_id) or exists (select 1 from building_members bm
--          where (bm.member_user_id = auth.uid()) and (bm.role = 'staff'::text)));
-- commit;


-- =====================================================================
-- STEP B. leases·units·rent_invoices_payments·unit_inspections FOR ALL → 4개 분리
-- 원칙: SELECT = 기존 USING(소유자·모든 멤버) 그대로
--       INSERT/UPDATE/DELETE = 기존 WITH CHECK(소유자 또는 staff) 그대로 재사용
-- 영향: viewer의 DELETE 차단. 소유자·staff 동작 변화 없음.
--       UPDATE의 USING도 staff 조건으로 좁아지지만 viewer는 원래 WITH CHECK에서 막히므로 결과 동일
--       FK CASCADE 삭제(건물 삭제 시 하위 행)는 RLS 대상이 아니므로 영향 없음
-- =====================================================================
begin;

-- leases
drop policy if exists "owner_leases" on public.leases;
create policy "leases_select_owner_or_member" on public.leases for select to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.units u
  where u.id = leases.unit_id and ((u.user_id = auth.uid()) or exists (select 1 from public.building_members bm
    where bm.building_id = u.building_id and bm.member_user_id = auth.uid()))));
create policy "leases_insert_owner_or_staff" on public.leases for insert to authenticated
with check ((auth.uid() = user_id) or exists (select 1 from public.units u
  join public.building_members bm on bm.building_id = u.building_id
  where u.id = leases.unit_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));
create policy "leases_update_owner_or_staff" on public.leases for update to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.units u
  join public.building_members bm on bm.building_id = u.building_id
  where u.id = leases.unit_id and bm.member_user_id = auth.uid() and bm.role = 'staff'))
with check ((auth.uid() = user_id) or exists (select 1 from public.units u
  join public.building_members bm on bm.building_id = u.building_id
  where u.id = leases.unit_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));
create policy "leases_delete_owner_or_staff" on public.leases for delete to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.units u
  join public.building_members bm on bm.building_id = u.building_id
  where u.id = leases.unit_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));

-- units
drop policy if exists "owner_units" on public.units;
create policy "units_select_owner_or_member" on public.units for select to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.building_members bm
  where bm.building_id = units.building_id and bm.member_user_id = auth.uid()));
create policy "units_insert_owner_or_staff" on public.units for insert to authenticated
with check ((auth.uid() = user_id) or exists (select 1 from public.building_members bm
  where bm.building_id = units.building_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));
create policy "units_update_owner_or_staff" on public.units for update to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.building_members bm
  where bm.building_id = units.building_id and bm.member_user_id = auth.uid() and bm.role = 'staff'))
with check ((auth.uid() = user_id) or exists (select 1 from public.building_members bm
  where bm.building_id = units.building_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));
create policy "units_delete_owner_or_staff" on public.units for delete to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.building_members bm
  where bm.building_id = units.building_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));

-- rent_invoices_payments
drop policy if exists "owner_payments" on public.rent_invoices_payments;
create policy "payments_select_owner_or_member" on public.rent_invoices_payments for select to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.leases l join public.units u on u.id = l.unit_id
  where l.id = rent_invoices_payments.lease_id and ((u.user_id = auth.uid()) or exists (select 1 from public.building_members bm
    where bm.building_id = u.building_id and bm.member_user_id = auth.uid()))));
create policy "payments_insert_owner_or_staff" on public.rent_invoices_payments for insert to authenticated
with check ((auth.uid() = user_id) or exists (select 1 from public.leases l join public.units u on u.id = l.unit_id
  join public.building_members bm on bm.building_id = u.building_id
  where l.id = rent_invoices_payments.lease_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));
create policy "payments_update_owner_or_staff" on public.rent_invoices_payments for update to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.leases l join public.units u on u.id = l.unit_id
  join public.building_members bm on bm.building_id = u.building_id
  where l.id = rent_invoices_payments.lease_id and bm.member_user_id = auth.uid() and bm.role = 'staff'))
with check ((auth.uid() = user_id) or exists (select 1 from public.leases l join public.units u on u.id = l.unit_id
  join public.building_members bm on bm.building_id = u.building_id
  where l.id = rent_invoices_payments.lease_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));
create policy "payments_delete_owner_or_staff" on public.rent_invoices_payments for delete to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.leases l join public.units u on u.id = l.unit_id
  join public.building_members bm on bm.building_id = u.building_id
  where l.id = rent_invoices_payments.lease_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));

-- unit_inspections
drop policy if exists "owner_inspections" on public.unit_inspections;
create policy "inspections_select_owner_or_member" on public.unit_inspections for select to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.units u
  where u.id = unit_inspections.unit_id and ((u.user_id = auth.uid()) or exists (select 1 from public.building_members bm
    where bm.building_id = u.building_id and bm.member_user_id = auth.uid()))));
create policy "inspections_insert_owner_or_staff" on public.unit_inspections for insert to authenticated
with check ((auth.uid() = user_id) or exists (select 1 from public.units u
  join public.building_members bm on bm.building_id = u.building_id
  where u.id = unit_inspections.unit_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));
create policy "inspections_update_owner_or_staff" on public.unit_inspections for update to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.units u
  join public.building_members bm on bm.building_id = u.building_id
  where u.id = unit_inspections.unit_id and bm.member_user_id = auth.uid() and bm.role = 'staff'))
with check ((auth.uid() = user_id) or exists (select 1 from public.units u
  join public.building_members bm on bm.building_id = u.building_id
  where u.id = unit_inspections.unit_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));
create policy "inspections_delete_owner_or_staff" on public.unit_inspections for delete to authenticated
using ((auth.uid() = user_id) or exists (select 1 from public.units u
  join public.building_members bm on bm.building_id = u.building_id
  where u.id = unit_inspections.unit_id and bm.member_user_id = auth.uid() and bm.role = 'staff'));

commit;

-- ROLLBACK B (원래 FOR ALL 정책 4개 복원, 조회 결과 그대로)
-- begin;
-- drop policy if exists "leases_select_owner_or_member" on public.leases;
-- drop policy if exists "leases_insert_owner_or_staff" on public.leases;
-- drop policy if exists "leases_update_owner_or_staff" on public.leases;
-- drop policy if exists "leases_delete_owner_or_staff" on public.leases;
-- create policy "owner_leases" on public.leases for all to authenticated
--   using ((auth.uid() = user_id) or exists (select 1 from units u where (u.id = leases.unit_id) and ((u.user_id = auth.uid())
--          or exists (select 1 from building_members bm where (bm.building_id = u.building_id) and (bm.member_user_id = auth.uid())))))
--   with check ((auth.uid() = user_id) or exists (select 1 from (units u join building_members bm on (bm.building_id = u.building_id))
--          where (u.id = leases.unit_id) and (bm.member_user_id = auth.uid()) and (bm.role = 'staff'::text)));
-- drop policy if exists "units_select_owner_or_member" on public.units;
-- drop policy if exists "units_insert_owner_or_staff" on public.units;
-- drop policy if exists "units_update_owner_or_staff" on public.units;
-- drop policy if exists "units_delete_owner_or_staff" on public.units;
-- create policy "owner_units" on public.units for all to authenticated
--   using ((auth.uid() = user_id) or exists (select 1 from building_members bm where (bm.building_id = units.building_id) and (bm.member_user_id = auth.uid())))
--   with check ((auth.uid() = user_id) or exists (select 1 from building_members bm where (bm.building_id = units.building_id)
--          and (bm.member_user_id = auth.uid()) and (bm.role = 'staff'::text)));
-- drop policy if exists "payments_select_owner_or_member" on public.rent_invoices_payments;
-- drop policy if exists "payments_insert_owner_or_staff" on public.rent_invoices_payments;
-- drop policy if exists "payments_update_owner_or_staff" on public.rent_invoices_payments;
-- drop policy if exists "payments_delete_owner_or_staff" on public.rent_invoices_payments;
-- create policy "owner_payments" on public.rent_invoices_payments for all to authenticated
--   using ((auth.uid() = user_id) or exists (select 1 from (leases l join units u on (u.id = l.unit_id))
--          where (l.id = rent_invoices_payments.lease_id) and ((u.user_id = auth.uid())
--          or exists (select 1 from building_members bm where (bm.building_id = u.building_id) and (bm.member_user_id = auth.uid())))))
--   with check ((auth.uid() = user_id) or exists (select 1 from ((leases l join units u on (u.id = l.unit_id))
--          join building_members bm on (bm.building_id = u.building_id))
--          where (l.id = rent_invoices_payments.lease_id) and (bm.member_user_id = auth.uid()) and (bm.role = 'staff'::text)));
-- drop policy if exists "inspections_select_owner_or_member" on public.unit_inspections;
-- drop policy if exists "inspections_insert_owner_or_staff" on public.unit_inspections;
-- drop policy if exists "inspections_update_owner_or_staff" on public.unit_inspections;
-- drop policy if exists "inspections_delete_owner_or_staff" on public.unit_inspections;
-- create policy "owner_inspections" on public.unit_inspections for all to authenticated
--   using ((auth.uid() = user_id) or exists (select 1 from units u where (u.id = unit_inspections.unit_id) and ((u.user_id = auth.uid())
--          or exists (select 1 from building_members bm where (bm.building_id = u.building_id) and (bm.member_user_id = auth.uid())))))
--   with check ((auth.uid() = user_id) or exists (select 1 from (units u join building_members bm on (bm.building_id = u.building_id))
--          where (u.id = unit_inspections.unit_id) and (bm.member_user_id = auth.uid()) and (bm.role = 'staff'::text)));
-- commit;


-- =====================================================================
-- STEP C. 함수 p_role 검증 + anon 권한 회수
-- 영향: 대리인 등록 시 잘못된 역할 값은 친절한 오류 메시지로 거절 (기존에도 CHECK 제약으로 거절됨)
--       비로그인 화면은 auth API만 사용하므로 anon 회수 영향 없음 (프론트 코드 확인 완료)
--       building_members.role CHECK 는 이미 있어 추가하지 않음
-- =====================================================================
begin;

-- C-1. add_building_member_by_email: p_role 검증 추가 (나머지 로직은 기존과 동일)
create or replace function public.add_building_member_by_email(
  p_building_id uuid, p_member_email text, p_role text default 'staff'::text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_target_user_id uuid;
  v_clean_email text := lower(trim(p_member_email));
  v_role text := coalesce(p_role, 'staff');
begin
  if v_owner_id is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if v_role not in ('staff', 'viewer') then
    raise exception '대리인 권한은 staff 또는 viewer만 지정할 수 있습니다.';
  end if;
  if not exists (select 1 from buildings where id = p_building_id and user_id = v_owner_id) then
    raise exception '해당 건물의 소유자만 대리인을 등록할 수 있습니다.';
  end if;
  select id into v_target_user_id from auth.users where lower(email) = v_clean_email limit 1;
  if v_target_user_id is null then
    raise exception '해당 이메일로 가입된 임대체크 계정을 찾을 수 없습니다. 대리인이 먼저 회원가입을 완료해야 합니다.';
  end if;
  if v_target_user_id = v_owner_id then
    raise exception '본인 계정은 대리인으로 추가할 수 없습니다.';
  end if;
  insert into building_members (building_id, owner_user_id, member_user_id, member_email, role)
  values (p_building_id, v_owner_id, v_target_user_id, v_clean_email, v_role)
  on conflict (building_id, member_user_id)
  do update set role = excluded.role, member_email = excluded.member_email;
  return jsonb_build_object('member_user_id', v_target_user_id, 'member_email', v_clean_email, 'role', v_role);
end;
$function$;

-- C-2. anon 권한 회수 (테이블·시퀀스·함수) + 앞으로 만들 객체에도 자동 부여되지 않도록 기본 권한 조정
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon;
-- 함수는 기본으로 PUBLIC(모든 역할)에도 실행 권한이 있어 anon 회수만으로는 남음 → PUBLIC 회수, authenticated는 명시 부여 유지
revoke execute on all functions in schema public from public;
grant execute on function public.add_building_member_by_email(uuid, text, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
alter default privileges for role postgres in schema public revoke execute on functions from public;

commit;

-- ROLLBACK C
-- begin;
-- (C-1) 기존 함수 본문 복원: 위 함수에서 v_role 검증 IF 블록을 빼고 v_role 대신 COALESCE(p_role, 'staff') 사용
-- grant all on all tables in schema public to anon;
-- grant all on all sequences in schema public to anon;
-- grant execute on all functions in schema public to anon;
-- grant execute on function public.add_building_member_by_email(uuid, text, text) to public;
-- grant execute on function public.delete_my_account() to public;
-- alter default privileges for role postgres in schema public grant all on tables to anon;
-- alter default privileges for role postgres in schema public grant all on sequences to anon;
-- alter default privileges for role postgres in schema public grant execute on functions to anon;
-- alter default privileges for role postgres in schema public grant execute on functions to public;
-- commit;


-- =====================================================================
-- 실행 후 확인 (조회만)
-- =====================================================================
-- select tablename, policyname, cmd, roles from pg_policies where schemaname = 'public' order by tablename, cmd;
-- select count(*) as anon_table_grants from information_schema.role_table_grants
--   where grantee = 'anon' and table_schema = 'public';
-- select count(*) as anon_function_exec from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE');


-- =====================================================================
-- STEP D. 고아 파일 15개 정리 (SQL 불가)
-- storage.objects 에 protect_objects_delete 트리거가 있어 SQL DELETE는 차단됨.
-- Storage API(remove) 또는 Supabase 대시보드 Storage 화면에서 삭제해야 실제 파일까지 지워짐.
-- 대상 판정 기준: unit_inspections.photo_url(경로 또는 공개 URL)과 연결되지 않은 unit-inspections 객체
-- =====================================================================
