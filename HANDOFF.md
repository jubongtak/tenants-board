# HANDOFF (낮·저녁 작업 인계)

작업을 끝낼 때마다 이 파일을 최신 상태로 고친다. 지난 기록은 쌓지 않는다(이력은 git에 남음).
작성 규칙은 `CLAUDE.md`의 "낮·저녁 교대 작업 규칙"을 따른다.

## 최종 갱신
- 2026-12-21 저녁 / PC 클로드 코드

## 현재 기준
- 운영(`main`) 앱 코드: `9bc1c40` (호실 상세 모달 모바일 줄바꿈 수정까지 배포, QA 통과)

## 진행 중
### 랜딩 하단 사업자 정보 푸터
- 브랜치: `claude/relaxed-ride-vjxnjj` (커밋 `2c14e7e`, `main` 미병합)
- 한 것: 푸터 구조 추가 (`src/components/LandingAuthView.jsx`, `src/data/businessInfo.js`). 빈 항목은 화면에서 숨김
- 남은 것: 사업자등록증 기준으로 값 입력 → 최신 `main` 반영 → 빌드·린트 → QA
- 필요한 것: 사용자가 공개할 사업자 정보 값 확인

## 다음 할 일
- 위 푸터 작업 외에 정해진 것 없음

## 주의
- 사진 버킷 SQL 초안(`supabase/drafts/20261218_unit_inspections_private_storage.sql`)은 `main` 버전만 기준으로 삼는다.
  파일 기록상 STEP 1~3은 2026-12-19에 적용됨. 다시 실행하지 않는다.
- PC에만 있는 것(클라우드에서 안 보임): 백업 폴더 `tenants-board-backup-20261221`, git stash 1건,
  미커밋 파일 `AGENTS.md`·`public/lentCheck.png`·`public/og-image-old.jpg`·`public/og-image-B-수납현황형.jpg`
