// 화면 안 공통 대화상자 서비스 (브라우저 기본 alert / confirm / prompt 대체)
// - 일부 환경(다른 페이지 안에 들어간 화면, 일부 앱 내장 브라우저 등)에서는 기본 대화상자가 뜨지 않아
//   버튼이 무반응처럼 보이거나 저장 실패 안내가 사라질 수 있어, 앱이 직접 그리는 대화상자로 통일합니다.
// - 화면 표시는 <AppDialogHost />가 담당하고, 이 모듈은 요청을 큐로 전달만 합니다.

let listener = null;
let pending = [];
let seq = 0;

function emit(event) {
  if (listener) listener(event);
  else pending.push(event);
}

// AppDialogHost가 마운트될 때 연결. 연결 전에 들어온 요청은 순서대로 넘겨 줌
export function connectAppDialogHost(nextListener) {
  listener = nextListener;
  const queued = pending;
  pending = [];
  queued.forEach((event) => nextListener(event));
  return () => {
    if (listener === nextListener) listener = null;
  };
}

/**
 * 확인 모달. 확인 시 true, 취소·닫기 시 false로 resolve.
 * options:
 * - title, message: 제목과 본문 (본문의 줄바꿈 유지)
 * - confirmLabel(기본 '확인'), cancelLabel(기본 '취소'), tone: 'default' | 'danger'
 * - requireText: 이 문자열을 정확히 입력해야 확인 버튼 활성 (기존 prompt 대체)
 * - requireTextLabel: 입력칸 안내 문구
 * - preview: { summary, rows: [{ key, label, note, amount }] } 본문 아래 대상 미리보기 목록
 * - requireReason: { label, placeholder, hint } 사유를 적어야 확인 버튼 활성 (공백만은 불가)
 * - action: async 함수. 지정하면 확인 버튼을 누른 뒤 이 작업이 끝날 때까지 모달을 유지하고
 *   버튼을 비활성화(중복 클릭 방지)한 다음 닫힘. action이 false를 반환하면 결과도 false.
 */
export function showConfirm(options = {}) {
  return new Promise((resolve) => {
    seq += 1;
    emit({ type: 'confirm', id: seq, options, resolve });
  });
}

/**
 * 화면 안 안내(배너). 기본 대화상자 alert 대체.
 * - tone 'error' | 'warning': 사용자가 닫을 때까지 유지 (저장 실패를 놓치지 않도록)
 * - tone 'info' | 'success': 몇 초 뒤 자동으로 사라짐
 */
export function showNotice(message, { tone = 'error', title = '' } = {}) {
  if (!message) return;
  seq += 1;
  emit({ type: 'notice', id: seq, message: String(message), tone, title });
}

// 테스트·정리용: 연결 상태 초기화
export function resetAppDialogForTests() {
  listener = null;
  pending = [];
}
