# HANDOFF (낮·저녁 작업 인계)

작업을 끝낼 때마다 이 파일을 최신 상태로 고친다. 지난 기록은 쌓지 않는다(이력은 git에 남음).
작성 규칙은 `CLAUDE.md`의 "낮·저녁 교대 작업 규칙"을 따른다.

## 최종 갱신
- 2026-12-21 / 클라우드 세션

## 현재 기준
- 운영(`main`): 랜딩 디자인 다듬기 + 랜딩 FAQ 8개(QA 순서: 무료/유료 → 자동화 → 보안 → 휴대폰·PC → 이용 가이드 4개, 휴대폰·PC 답변에 테마 기기별 저장 안내) 병합
  - 이전 운영 기준(`9bc1c40`·`7019876`)의 호실 상세 모달 수정·문서 규칙 포함

## 진행 중
### 설정 정리 · CSV 내보내기 · 이용 가이드 3분류 (브랜치 `claude/relaxed-ride-vjxnjj`, QA 대기)
- 설정 서랍: 업무 설정 → 데이터·계정(CSV 내보내기, 내 계정·권한) → 도움말·소식, 맨 아래 로그아웃·회원 탈퇴
- CSV: `src/utils/csvExport.js` (UTF-8 BOM, 수식 주입 방지, 소유 건물만, 임대인 계정 전용, 체험 모드는 파일명 `샘플_` 접두·Supabase 0)
- 기본 보기 방식(카드/리스트) 설정은 기기 저장(`imdaecheck_unit_view_mode_v1`), DB 변경 없음
- 이용 가이드: `GUIDE_SECTIONS`(3분류·8개)는 앱 모달 전용. 랜딩 FAQ 8개(`GUIDE_ITEMS`·`LANDING_*`)는 그대로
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
