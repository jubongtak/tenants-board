-- =====================================================================
-- [STEP 1 적용됨(2026-12-23), 다시 실행하지 않음] 계약·현장 사진 버킷(unit-inspections) 허용 형식·용량 제한
-- 작성일: 2026-12-23
-- 적용 전 값: file_size_limit = null, allowed_mime_types = null, public = false
-- 적용 전 파일: image/jpeg 21개(최대 4,603,458바이트), application/pdf 1개(746,090바이트)
--
-- 목적: 앱 화면을 거치지 않은 업로드도 서버에서 형식·용량을 거르기
-- 범위: storage.buckets 설정 1행만 변경 (테이블·RLS·기존 파일 변경 없음)
--       제한은 새 업로드에만 적용되고, 기존 파일 조회·삭제에는 적용되지 않음
--
-- 적용 순서
--   0) 프론트 코드 배포 (형식 정보가 빈 HEIC 보정, src/utils/photoUpload.js) ← SQL보다 먼저
--      먼저 배포하지 않으면 일부 기기의 HEIC 업로드가 막힐 수 있음
--   1) STEP 0 조회 결과 보관 → STEP 1 실행 → STEP 2 확인
--   2) 앱에서 JPG·HEIC·PDF 업로드 확인. 문제 발생 시 ROLLBACK
--
-- 제한값
--   - 용량 16MB: 앱 상한 15MB(사진 원본·PDF)보다 조금 크게 잡아 경계값 파일이 막히지 않게 함
--     (프로젝트 전체 업로드 한도가 더 작으면 그 값이 우선)
--   - 형식: 앱이 올리는 JPEG·PDF + 압축하지 못해 원본으로 올리는 이미지 형식
--     SVG는 스크립트를 담을 수 있어 제외 (앱에서는 보통 JPEG로 변환되어 올라감)
--   - 버킷은 분류를 구분하지 못하므로 'PDF는 계약서·특약만' 규칙은 계속 앱에서 확인
--   - 서버는 전달된 형식 정보만 확인하고 파일 내용은 검사하지 않음
-- =====================================================================


-- ---------------------------------------------------------------------
-- STEP 0. 현재 상태 확인 (조회만, 결과를 보관)
-- ---------------------------------------------------------------------
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'unit-inspections';

-- 지금까지 올라간 형식·최대 용량. STEP 1 목록에 없는 형식이 있으면 적용 전에 검토
select metadata->>'mimetype' as mimetype,
       count(*) as files,
       max((metadata->>'size')::bigint) as max_bytes
from storage.objects
where bucket_id = 'unit-inspections'
group by 1
order by 2 desc;


-- ---------------------------------------------------------------------
-- STEP 1. 제한 적용 (승인 후 실행)
-- ---------------------------------------------------------------------
update storage.buckets
set file_size_limit = 16777216, -- 16MB
    allowed_mime_types = array[
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/heic',
      'image/heif',
      'image/bmp',
      'image/tiff',
      'image/avif',
      'application/pdf'
    ]
where id = 'unit-inspections';


-- ---------------------------------------------------------------------
-- STEP 2. 적용 확인 (public = false 유지, 용량 16777216, 형식 10개)
-- ---------------------------------------------------------------------
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'unit-inspections';


-- ---------------------------------------------------------------------
-- ROLLBACK (STEP 0에서 두 값이 null이었던 경우. 값이 있었다면 그 값으로 복원)
-- ---------------------------------------------------------------------
-- update storage.buckets
-- set file_size_limit = null, allowed_mime_types = null
-- where id = 'unit-inspections';
