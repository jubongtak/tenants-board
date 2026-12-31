-- =====================================================================
-- [운영 적용 완료 2026-12-29] 회원탈퇴 서버 검증: 최근 10분 안에 실제로 로그인한 요청만 허용
-- 적용은 사용자 승인 후에만. 순서: ① 화면(main) 배포 → ② delete-account 서버 기능 배포 → ③ 이 SQL
--   (화면보다 먼저 적용하면 예전 화면 사용자는 로그인 10분 뒤부터 탈퇴가 실패함)
--
-- 원리: 로그인 토큰의 amr 에 비밀번호(password)·소셜(oauth) 로그인 시각이 들어 있고,
--       토큰이 자동 갱신돼도 이 시각은 바뀌지 않는다. 토큰은 서버가 서명해 화면에서 바꿀 수 없다.
-- 화면을 거치지 않은 직접 호출(rpc)과 서버 기능을 통한 호출을 모두 막는다.
-- 바뀌는 것: 함수 앞부분의 확인 1개. 테이블·RLS·기존 데이터·실행 권한은 그대로.
-- =====================================================================
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception '로그인이 필요합니다.';
  end if;

  -- 최근 10분 안의 실제 로그인 확인 (화면·서버 기능이 이 문구로 구분하므로 바꾸지 않기)
  if not exists (
    select 1
    from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as a
    where a ->> 'method' in ('password', 'oauth')
      and (a ->> 'timestamp')::bigint > extract(epoch from now()) - 600
  ) then
    raise exception 'reauth_required';
  end if;

  -- 1. 본인 소유 건물 삭제 (CASCADE 설정된 하위 units·leases·building_members 등 연쇄 삭제)
  delete from public.buildings where user_id = v_user_id;

  -- 2. 본인 user_id로 남은 임차인(tenants) 및 부속 행 정리
  delete from public.rent_invoices_payments where user_id = v_user_id;
  delete from public.unit_inspections where user_id = v_user_id;
  delete from public.broker_listings where user_id = v_user_id;
  delete from public.tenants where user_id = v_user_id;

  -- 3. 대리인 멤버십 및 프로필 정리
  delete from public.building_members
    where member_user_id = v_user_id or owner_user_id = v_user_id;
  delete from public.profiles where id = v_user_id;

  -- 4. auth.users에서 본인 계정 삭제
  delete from auth.users where id = v_user_id;
end;
$function$;

-- =====================================================================
-- ROLLBACK (확인 1개만 뺀 현재 운영 함수)
-- =====================================================================
-- create or replace function public.delete_my_account()
-- returns void
-- language plpgsql
-- security definer
-- set search_path to 'public', 'auth'
-- as $function$
-- declare
--   v_user_id uuid := auth.uid();
-- begin
--   if v_user_id is null then
--     raise exception '로그인이 필요합니다.';
--   end if;
--   delete from public.buildings where user_id = v_user_id;
--   delete from public.rent_invoices_payments where user_id = v_user_id;
--   delete from public.unit_inspections where user_id = v_user_id;
--   delete from public.broker_listings where user_id = v_user_id;
--   delete from public.tenants where user_id = v_user_id;
--   delete from public.building_members
--     where member_user_id = v_user_id or owner_user_id = v_user_id;
--   delete from public.profiles where id = v_user_id;
--   delete from auth.users where id = v_user_id;
-- end;
-- $function$;
