// 휴대폰 뒤로가기 → 앱을 나가지 않고 맨 위에 열린 창만 닫기
// - 창이 열려 있는 동안 같은 주소의 기록(history)을 2칸 쌓아 두고, 뒤로가기로 한 칸 빠질 때 맨 위 창에 알림
//   (2칸인 이유: 뒤로가기 → '닫을까요?' 확인창 → 다시 뒤로가기까지 화면을 누르지 않아도 앱에 머물게)
// - ✕·Esc 등으로 닫으면 쌓인 칸이 남는데, 이때 history.back()으로 바로 지우지 않음
//   (카카오 주소 검색 iframe 의 이동도 같은 기록에 섞여 엉뚱한 화면으로 갈 수 있음)
//   → 다음 창이 다시 쓰고, 창이 없을 때 뒤로가기를 누르면 남은 칸을 건너뛰어 원래 가려던 이전 화면으로 이동
const STATE_KEY = 'imdaecheckBack';
const TARGET_DEPTH = 2;

const layers = [];
let lastDepth = 0;
let installed = false;

// 우리가 표시한 기록이면 칸 번호(0 = 창을 열기 전 화면), 아니면 null
function readDepth(state) {
  const depth = state?.[STATE_KEY];
  return typeof depth === 'number' ? depth : null;
}

function fillGuard() {
  let depth = readDepth(window.history.state);
  if (depth === null) {
    window.history.replaceState({ ...window.history.state, [STATE_KEY]: 0 }, '');
    depth = 0;
  }
  while (depth < TARGET_DEPTH) {
    depth += 1;
    window.history.pushState({ [STATE_KEY]: depth }, '');
  }
  lastDepth = depth;
}

function handlePopState(e) {
  const from = lastDepth;
  const depth = readDepth(e.state);
  lastDepth = depth ?? 0;
  if (depth !== null && depth >= from) return; // 앞으로 가기 등: 닫지 않음

  const top = layers[layers.length - 1];
  if (top) {
    top.onBack();
    // 남은 칸이 없는데 창이 아직 열려 있으면(확인창·저장 중 등) 다시 채움
    window.setTimeout(() => {
      if (layers.length > 0 && !readDepth(window.history.state)) fillGuard();
    }, 0);
    return;
  }
  if (depth === null || from === 0) return;
  if (depth > 0) window.history.go(-depth);
  else window.history.back();
  // go(-depth) 뒤 0번 칸에 도착하면 이 함수가 다시 불려 한 칸 더 뒤로 감
  lastDepth = depth > 0 ? depth : 0;
}

// 뒤로가기를 한 번 쓴 뒤 화면을 다시 누르면 칸을 채움
// (브라우저는 사용자 조작 없이 쌓은 기록을 뒤로가기에서 건너뛰므로 조작 시점에 채움)
function handleUserAction(e) {
  if (e.type === 'keydown' && e.key === 'Escape') return;
  if (layers.length > 0 && (readDepth(window.history.state) ?? 0) < TARGET_DEPTH) fillGuard();
}

function install() {
  if (installed) return;
  installed = true;
  lastDepth = readDepth(window.history.state) ?? 0;
  window.addEventListener('popstate', handlePopState);
  window.addEventListener('click', handleUserAction, true);
  window.addEventListener('keydown', handleUserAction, true);
}

/** 열린 창 등록. 반환된 함수로 해제. onBack: 이 창이 맨 위일 때 뒤로가기를 누르면 실행 */
export function registerBackLayer(onBack) {
  install();
  const layer = { onBack };
  layers.push(layer);
  fillGuard();
  return () => {
    const idx = layers.indexOf(layer);
    if (idx >= 0) layers.splice(idx, 1);
  };
}

// 새로고침 뒤에도 남은 칸을 건너뛸 수 있게 앱 시작 때 한 번 연결
if (typeof window !== 'undefined') install();
