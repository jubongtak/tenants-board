# HANDOFF (낮·저녁 작업 인계)

작업을 끝낼 때마다 이 파일을 최신 상태로 고친다. 지난 기록은 쌓지 않는다(이력은 git에 남음).
작성 규칙은 `CLAUDE.md`의 "낮·저녁 교대 작업 규칙"을 따른다.

## 최종 갱신
- 2026-12-21 / 클라우드 세션

## 현재 기준
- 운영(`main`): 설정 정리 · 수납 내역 CSV 내보내기 · 기본 보기 방식 · 내 계정·권한 · 이용 가이드 3분류(8개) 병합 (`fe290fa`, QA·실기기 확인 후 사용자 승인)
  - 설정 서랍: 업무 설정 → 데이터·계정(CSV 내보내기, 내 계정·권한) → 도움말·소식, 맨 아래 로그아웃·회원 탈퇴
  - CSV: `src/utils/csvExport.js` (UTF-8 BOM, 수식 주입 방지, 임대인 계정·소유 건물만, 체험 모드는 `샘플_` 파일명·Supabase 0)
  - 기본 보기 방식은 기기 저장(`imdaecheck_unit_view_mode_v1`), DB 변경 없음
  - 이용 가이드 `GUIDE_SECTIONS`는 앱 모달 전용, 랜딩 FAQ 8개는 그대로
  - 이전 운영 기준: 랜딩 디자인 + 랜딩 FAQ 8개

## 진행 중
### '경리' 문구 제거 · '공동 운영·대리인 관리' 용어 통일 (브랜치 `claude/relaxed-ride-vjxnjj`, QA 대기)
- 대리인 모달 제목·설명, ☰ 메뉴 항목명, 이용약관 제3조 1문장의 '경리' 표현만 교체 (기능·권한 로직·DB 변경 없음)
- 약관 시행일(`EFFECTIVE_DATE`)은 그대로 둠: 의미가 바뀌지 않는 표현 정리라 시행일 변경 여부는 기획 판단 필요
- 남은 것: QA 통과 → 사용자 승인 → `main` 병합

### 랜딩 하단 사업자 정보 푸터 (보류)
- 사용자 지시로 보류. 구조만 `main`에 들어가 있고 값이 비어 있어 화면에는 나오지 않음
  (`src/data/businessInfo.js` 값 입력 시 `src/components/LandingAuthView.jsx` 푸터에 표시)
- 남은 것: 사업자등록증 기준 값(상호·대표자·사업자등록번호·주소·문의 이메일) 확인 → 입력 → 빌드·린트 → QA → 카카오 비즈니스 채널 재심사 제출(사용자)

## 다음 할 일
- 위 푸터 작업 외에 정해진 것 없음
- 참고: 로그인·가입 창에 `role="dialog"` 표시가 없음(접근성, 기존부터). 요청 시 수정

## 주의
- 사진 버킷 SQL 초안(`supabase/drafts/20261218_unit_inspections_private_storage.sql`)은 `main` 버전만 기준으로 삼는다.
  파일 기록상 STEP 1~3은 2026-12-19에 적용됨. 다시 실행하지 않는다.
- PC에만 있는 것(클라우드에서 안 보임): 백업 폴더 `tenants-board-backup-20261221`, git stash 1건,
  미커밋 파일 `AGENTS.md`·`public/lentCheck.png`·`public/og-image-old.jpg`·`public/og-image-B-수납현황형.jpg`
