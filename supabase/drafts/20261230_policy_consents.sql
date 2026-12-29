-- =====================================================================
-- [운영 적용 완료 2026-12-30 · 다시 실행하지 않음] 약관·처리방침 동의 기록을 서버 시각으로 따로 보관
-- 적용은 사용자 승인 후에만. main 병합보다 먼저 적용 (먼저 받은 동의는 서버 시각이 남지 않고 다시 묻지도 않음)
--
-- 왜: 앱은 동의를 user_metadata.policy_consent 에 저장한다. 이 값은 가입자가 고칠 수 있고
--     시각도 기기 시계 기준이라, 나중에 증빙으로 쓰기에는 약하다.
-- 무엇을: 그 값이 처음 저장되거나 바뀔 때 서버 시각과 함께 한 줄을 쌓는다. 앱 코드 변경 없음
--     (이메일 가입은 인증 전이라 화면에서 표에 직접 쓸 수 없어 트리거로 처리)
-- 안전: 기록에 실패해도 가입·로그인은 막지 않음(경고만 남김). 본인 기록 읽기만 허용, 수정·삭제 불가
--     회원탈퇴 시 함께 삭제됨(ON DELETE CASCADE)
-- 한계: 적용 전에 동의한 계정은 자동으로 옮기지 않음(서버 시각을 알 수 없음)
-- =====================================================================
begin;

create table public.policy_consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_effective text not null check (char_length(terms_effective) between 1 and 40),
  privacy_effective text not null check (char_length(privacy_effective) between 1 and 40),
  recorded_at timestamptz not null default now()
);
create index policy_consents_user_id_idx on public.policy_consents (user_id);

alter table public.policy_consents enable row level security;
revoke all on public.policy_consents from public, anon, authenticated;
grant select on public.policy_consents to authenticated;
create policy policy_consents_select_own on public.policy_consents
  for select to authenticated using ((select auth.uid()) = user_id);

create function public.record_policy_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.policy_consents (user_id, terms_effective, privacy_effective)
  values (
    new.id,
    new.raw_user_meta_data -> 'policy_consent' ->> 'terms',
    new.raw_user_meta_data -> 'policy_consent' ->> 'privacy'
  );
  return new;
exception when others then
  raise warning 'policy_consents 기록 실패: %', sqlstate;
  return new;
end;
$function$;
revoke all on function public.record_policy_consent() from public, anon, authenticated;

create trigger record_policy_consent_insert
  after insert on auth.users for each row
  when (new.raw_user_meta_data -> 'policy_consent' is not null)
  execute function public.record_policy_consent();
create trigger record_policy_consent_update
  after update of raw_user_meta_data on auth.users for each row
  when (new.raw_user_meta_data -> 'policy_consent' is not null
        and new.raw_user_meta_data -> 'policy_consent' is distinct from old.raw_user_meta_data -> 'policy_consent')
  execute function public.record_policy_consent();

commit;

-- ROLLBACK (되돌리기 · 승인 후에만. 쌓인 동의 기록도 지워지므로 먼저 보관 여부 확인)
-- begin;
-- drop trigger if exists record_policy_consent_insert on auth.users;
-- drop trigger if exists record_policy_consent_update on auth.users;
-- drop function if exists public.record_policy_consent();
-- drop table if exists public.policy_consents;
-- commit;
