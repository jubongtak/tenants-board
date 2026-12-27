-- =====================================================================
-- [초안 · 운영 미적용] 보안 P0: 대리인 권한(building_members) 직접 쓰기 차단
-- 작성 2026-12-27 · 적용은 최종 SQL 리뷰 후 사용자 명시 승인 시에만
--
-- 문제 (2026-12-27 읽기 전용 점검)
--   정책 building_members_owner_manage (FOR ALL) 가 "owner_user_id = 나"만 확인하고
--   그 건물이 정말 내 건물인지는 확인하지 않음.
--   → 로그인한 누구나 API로 {building_id: 남의 건물, owner_user_id: 나, member_user_id: 나, role: 'staff'}
--     를 넣어 남의 건물 staff가 될 수 있음. 권한을 삭제당한 예전 대리인도 같은 방법으로 복귀 가능.
--
-- 사전 조회 (2026-12-27, 개수만)
--   - 건물 주인과 owner_user_id가 다른 building_members 행: 0건 (악용 흔적 없음)
--   - 앱의 직접 쓰기: 삭제만 (App.jsx handleDeleteMember → .delete().eq('id', ...))
--   - 추가·권한 변경: 서버 함수 add_building_member_by_email (SECURITY DEFINER, 건물 소유 확인)
--
-- 바뀌는 것
--   - INSERT·UPDATE: authenticated 직접 권한 회수 → 서버 함수로만 가능 (함수는 소유자 권한으로 실행되어 영향 없음)
--   - DELETE: 정책 owner_user_id = 나 + 그 건물의 소유자가 나 일 때만
--   - SELECT: 기존 building_members_select_policy 그대로 (소유자·본인 대리인 행 조회)
-- 건드리지 않는 것: 기존 행, add_building_member_by_email·delete_my_account 함수, 다른 테이블
-- 실행: STEP 1 한 트랜잭션. 되돌리기는 맨 아래 ROLLBACK 블록
-- =====================================================================

-- STEP 1. 적용
begin;

drop policy if exists building_members_owner_manage on public.building_members;

create policy building_members_owner_delete on public.building_members
  for delete to authenticated
  using (
    (select auth.uid()) = owner_user_id
    and exists (
      select 1 from public.buildings b
      where b.id = building_members.building_id
        and b.user_id = (select auth.uid())
    )
  );

revoke insert, update on public.building_members from authenticated;

commit;

-- STEP 1 적용 후 확인 (읽기 전용)
--   select policyname, cmd from pg_policies where schemaname = 'public' and tablename = 'building_members' order by 1;
--     → building_members_owner_delete(DELETE), building_members_select_policy(SELECT) 2개
--   select string_agg(privilege_type, ',' order by privilege_type) from information_schema.role_table_grants
--    where table_schema = 'public' and table_name = 'building_members' and grantee = 'authenticated';
--     → DELETE,REFERENCES,SELECT,TRIGGER,TRUNCATE  (INSERT·UPDATE 없음)


-- =====================================================================
-- ROLLBACK (문제가 생겼을 때만, 적용 전 상태로 정확히 되돌림)
-- =====================================================================
-- begin;
-- drop policy if exists building_members_owner_delete on public.building_members;
-- create policy building_members_owner_manage on public.building_members
--   for all to authenticated
--   using (auth.uid() = owner_user_id)
--   with check (auth.uid() = owner_user_id);
-- grant insert, update on public.building_members to authenticated;
-- commit;
