-- =====================================================================
-- [STEP 1·2·3 적용됨(2026-12-19), STEP 4(선택) 미적용] 계약·현장 사진 버킷(unit-inspections) Private 전환 + 사용자별 경로 RLS
-- 작성일: 2026-12-18
--
-- 전제
--   - 저장 경로 규칙: {소유자 user_id}/{unit_id}/{stage}_{timestamp}_{n}.{ext}
--     (storage.foldername(name))[1] = 소유자 ID, [2] = 호실 ID
--   - 권한: 소유자 본인 = 조회·업로드·삭제
--           대리인(building_members) staff = 해당 건물 호실의 조회·업로드·삭제
--           대리인 viewer = 해당 건물 호실의 조회만
--
-- 적용 순서 (반드시 순서대로, 단계마다 앱에서 사진 표시 확인)
--   0) 프론트 코드 배포 (서명 URL 조회 + 경로 저장 + remove) ← SQL보다 먼저
--   1) STEP 1: 권한 확인 함수 + 신규 정책 추가 (기존 정책 유지, 추가만 하므로 깨지지 않음)
--   2) 앱에서 사진 목록 열기 → Network 탭에서 /object/sign/ 요청 성공 확인
--   3) STEP 2: 기존 정책 목록 확인 후, 소유자 확인 없는 기존 정책 삭제
--   4) STEP 3: 버킷 Private 전환
--   5) (선택) STEP 4: 과거 공개 URL 값을 경로로 정리
--   문제 발생 시: ROLLBACK 섹션 실행 (버킷만 다시 Public으로 되돌리면 즉시 복구)
-- =====================================================================


-- ---------------------------------------------------------------------
-- STEP 0. 현재 상태 확인 (조회만)
-- ---------------------------------------------------------------------
select id, public from storage.buckets where id = 'unit-inspections';

select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;
-- ※ qual/with_check에 bucket 조건이 없거나 auth.uid() 확인이 없는 정책은
--   다른 버킷 포함 전체에 적용되므로 STEP 2에서 반드시 정리 대상인지 검토


-- ---------------------------------------------------------------------
-- STEP 1. 권한 확인 함수 + 신규 정책 (추가만, 기존 동작 영향 없음)
-- ---------------------------------------------------------------------
-- building_members/units 자체 RLS에 막히지 않도록 security definer 사용,
-- search_path 고정으로 함수 하이재킹 방지
create or replace function public.can_access_inspection_object(
  p_object_name text,
  p_need_write boolean
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and (
      -- 소유자 본인 폴더
      (storage.foldername(p_object_name))[1] = auth.uid()::text
      or
      -- 대리인: 경로의 호실이 해당 소유자의 건물에 속하고, 그 건물에 연결된 경우만
      exists (
        select 1
        from public.units u
        join public.building_members m
          on m.building_id = u.building_id
        where u.id::text = (storage.foldername(p_object_name))[2]
          and u.user_id::text = (storage.foldername(p_object_name))[1]
          and m.member_user_id = auth.uid()
          and (not p_need_write or m.role = 'staff')
      )
    );
$$;

revoke all on function public.can_access_inspection_object(text, boolean) from public;
-- Supabase는 anon에 실행 권한을 직접 부여하므로 public 회수만으로는 남음 → anon도 명시적으로 회수
revoke execute on function public.can_access_inspection_object(text, boolean) from anon;
grant execute on function public.can_access_inspection_object(text, boolean) to authenticated;

-- 조회(서명 URL 발급 포함)
create policy "unit_inspections_select_owner_or_member"
on storage.objects for select to authenticated
using (
  bucket_id = 'unit-inspections'
  and public.can_access_inspection_object(name, false)
);

-- 업로드
create policy "unit_inspections_insert_owner_or_staff"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'unit-inspections'
  and public.can_access_inspection_object(name, true)
);

-- 삭제 (기록 삭제·사진 교체 시 remove)
create policy "unit_inspections_delete_owner_or_staff"
on storage.objects for delete to authenticated
using (
  bucket_id = 'unit-inspections'
  and public.can_access_inspection_object(name, true)
);
-- update(덮어쓰기) 정책은 만들지 않음: 앱은 항상 새 경로로 업로드하므로 불필요


-- ---------------------------------------------------------------------
-- STEP 2. 소유자 확인 없는 기존 정책 삭제
-- ---------------------------------------------------------------------
-- STEP 0 결과에서 확인한 기존 정책 이름으로 하나씩 삭제 (아래는 예시 이름)
-- drop policy if exists "기존 정책 이름" on storage.objects;
--
-- 참고: unit-inspections 버킷을 참조하는 정책 중 이번에 만든 3개를 제외한 목록
select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and (coalesce(qual, '') || coalesce(with_check, '')) like '%unit-inspections%'
  and policyname not in (
    'unit_inspections_select_owner_or_member',
    'unit_inspections_insert_owner_or_staff',
    'unit_inspections_delete_owner_or_staff'
  );


-- ---------------------------------------------------------------------
-- STEP 3. 버킷 Private 전환 (이 시점부터 공개 URL은 열리지 않음)
-- ---------------------------------------------------------------------
update storage.buckets set public = false where id = 'unit-inspections';


-- ---------------------------------------------------------------------
-- STEP 4. (선택) 과거 공개 URL 값을 경로로 정리
--   프론트가 읽을 때 자동 변환하므로 필수는 아님. DB에 공개 URL 흔적을 남기지 않으려면 실행
-- ---------------------------------------------------------------------
-- 미리보기
select id, photo_url,
       regexp_replace(photo_url, '^https?://[^?#]*/object/public/unit-inspections/([^?#]+).*$', '\1') as next_path
from public.unit_inspections
where photo_url ~ '^https?://.*/object/public/unit-inspections/';

-- 실행
-- update public.unit_inspections
-- set photo_url = regexp_replace(photo_url, '^https?://[^?#]*/object/public/unit-inspections/([^?#]+).*$', '\1')
-- where photo_url ~ '^https?://.*/object/public/unit-inspections/';
-- ※ 파일명에 한글·공백이 있으면 URL 인코딩(%EC..)이 남을 수 있음. 미리보기에서 % 포함 행은 별도 확인


-- ---------------------------------------------------------------------
-- ROLLBACK (사진이 안 보이는 등 문제 발생 시)
-- ---------------------------------------------------------------------
-- update storage.buckets set public = true where id = 'unit-inspections';
-- drop policy if exists "unit_inspections_select_owner_or_member" on storage.objects;
-- drop policy if exists "unit_inspections_insert_owner_or_staff" on storage.objects;
-- drop policy if exists "unit_inspections_delete_owner_or_staff" on storage.objects;
-- drop function if exists public.can_access_inspection_object(text, boolean);
-- (STEP 2에서 삭제한 기존 정책은 STEP 0 조회 결과를 보관해 두었다가 그대로 재생성)
-- STEP 2에서 삭제한 기존 정책 (2026-12-19 삭제 전 조회 결과 그대로):
-- create policy "authenticated_storage_inspections" on storage.objects
--   for all to authenticated
--   using (bucket_id = 'unit-inspections')
--   with check (bucket_id = 'unit-inspections');
