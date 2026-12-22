# HANDOFF (낮·저녁 작업 인계)

작업을 끝낼 때마다 이 파일을 최신 상태로 고친다. 지난 기록은 쌓지 않는다(이력은 git에 남음).
작성 규칙은 `CLAUDE.md`의 "낮·저녁 교대 작업 규칙"을 따른다.

## 최종 갱신
- 2026-12-22 / 클라우드 세션

## 현재 기준
- 운영(`main`): 앱 리디자인 5단계 병합 (`12c2c4b`, 사용자 승인): 다크 모드 글자 대비 보정(점검 33곳 → 0곳, `gen-dark-theme` slate-400/300 매핑 제거)
- 운영(`main`): 앱 리디자인 4단계 병합 (`b9967c9`, 사용자 승인): 호실 상세·입금·세금계산서·문자 창 공통 남색 머리 `ModalNightHeader`(상태 색 창 칸)
- 운영(`main`): 앱 리디자인 3단계 병합 (`ebb5dac`, 사용자 승인): 로고 마크 `BrandMark`, 달 선택 남색, 메뉴 서랍 머리 `DrawerNightBand`, 설정 아이콘 타일 남색
- 운영(`main`): 앱 리디자인 2단계 대시보드 병합 (`e4606d2`, QA 통과·사용자 승인)
  - 순서: 오늘 할 일(맨 위) → 건물 정면 `src/components/DashboardFacade.jsx`(호실 창 = 이번 달 수납 상태 색) → 필터·호실 목록
  - 창 클릭 → 인라인 호실 카드(`UnitCard` isPreview, data-unit-id 없음). 같은 창·X·Esc로 닫기, 닫히면 그 창으로 포커스 복귀
  - Esc 격리: 모달·`data-overlay-layer`(메뉴 서랍·달력·알림·건물 메뉴)가 떠 있으면 그쪽만 닫음
  - 상태 색 공통 기준 `src/utils/statusLight.js`(랜딩 예시 건물과 같은 값), 호실 카드·리스트 왼쪽 색 띠
- 운영(`main`): 8차 배치(CSV 기간·소급 생성 경고·저장 버튼 변경 감지·필터 칩 힌트·미래 달 복사 안내·대리인 모달 접근성) + 랜딩 디자인 개편(예시 건물 정면) 병합 (`5c3fb07`, 사용자 승인)
- 운영(`main`): 앱 내 '경리' 문구 제거 · '공동 운영·대리인 관리' 용어 통일 병합 (`150693c`, 사용자 승인). 이용약관 시행일은 그대로(변경 여부는 기획 판단)
- 운영(`main`): 설정 정리 · 수납 내역 CSV 내보내기 · 기본 보기 방식 · 내 계정·권한 · 이용 가이드 3분류(8개) 병합 (`fe290fa`, QA·실기기 확인 후 사용자 승인)
  - 설정 서랍: 업무 설정 → 데이터·계정(CSV 내보내기, 내 계정·권한) → 도움말·소식, 맨 아래 로그아웃·회원 탈퇴
  - CSV: `src/utils/csvExport.js` (UTF-8 BOM, 수식 주입 방지, 임대인 계정·소유 건물만, 체험 모드는 `샘플_` 파일명·Supabase 0)
  - 기본 보기 방식은 기기 저장(`imdaecheck_unit_view_mode_v1`), DB 변경 없음
  - 이용 가이드 `GUIDE_SECTIONS`는 앱 모달 전용, 랜딩 FAQ 8개는 그대로
  - 이전 운영 기준: 랜딩 디자인 + 랜딩 FAQ 8개

## 진행 중
### 리디자인 마무리: Esc 4개 창·라이트 글자 대비 (브랜치 `claude/relaxed-ride-vjxnjj`, QA 대기)
- Esc: 공통 `src/components/modals/DialogKeyboard.jsx`(useDialogKeyboard를 창 안에서 실행)를 호실·계약 추가(`AddUnitModal`)·건물 등록(`BuildingModal`)·건물·호실 관리(`PropertyManagerModal`)·내 계정(`MyPageModal`)에 적용, role=dialog·aria-labelledby 추가
  - 호실·계약 추가: 열린 뒤 입력이 바뀌었으면 Esc·✕ 모두 확인창('계속 입력'/'닫기')
  - 건물 등록: 주소 검색 레이어가 열려 있으면 Esc는 그 레이어만 닫음
  - 첫 포커스: 기존 autoFocus(호실 번호·건물 명칭)를 initialFocusRef로 옮김 → 입력 포커스 유지 + 닫으면 여는 버튼으로 복귀
  - 내 계정은 체험 모드에서 열 수 없어 브라우저 테스트 못 함(코드만 확인) → 로그인 계정으로 확인 필요
- 라이트 대비(WCAG 4.5:1): 점검 36곳 → 0곳. 정보 글자 30줄 text-slate-400 → 500, 비활성 탭·단계 이름·되돌리기 버튼 500 → 600. 다크 매핑상 다크 화면은 그대로
  - 그대로 둔 것: 비활성·제외 상태 글자, 아이콘(✕·화살표, 비텍스트 3:1 기준 미달 가능 → 후보), 사진 뷰어(어두운 배경), 일시 중지된 사업자 정보 푸터
- 남은 것: QA → 승인 → `main` 병합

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
