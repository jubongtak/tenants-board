import { useEffect, useRef, useState } from 'react';
import { registerBackLayer } from '../utils/backLayers';
import { showConfirm } from '../utils/appDialog';

// 열린 창 순서(나중에 열린 창이 위). 키 처리는 맨 위 창 하나만 받음
// → 호실 상세 창 위에 확인창이 뜨면 Esc는 확인창만 닫음
const dialogStack = [];
let dialogSeq = 0;

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * 화면 안 확인창 공통 키보드 처리 (role="dialog" / "alertdialog" 모두 동일하게)
 * - Esc: 포커스 위치와 무관하게 '취소'로 처리. 처리 중(busy)이면 닫지 않음(중복 방지 유지)
 *   다른 창(상세 모달·메뉴 등)의 Esc 처리까지 함께 실행되지 않도록 여기서 이벤트를 멈춤
 * - Tab: 포커스가 확인창 밖에 있으면 안으로 가져오고, 안에서는 처음↔끝으로 순환
 * - 열릴 때 initialFocusRef(없으면 첫 포커스 가능 요소)로 포커스, 닫힐 때 원래 요소로 복귀
 * - restoreFocusRef.current === false 로 닫히면 원래 요소로 돌아가지 않음
 *   (예: 오늘 할 일 목록에서 줄을 눌러 호실로 이동할 때 → 포커스는 그 호실로 감)
 * - returnFocusFallback(): 원래 요소가 사라졌을 때(예: 메뉴 서랍 안 항목) 대신 포커스할 요소
 * - 여러 창이 겹치면 맨 위 창만 처리. disabled 이면 키를 건드리지 않음
 *   (예: 호실 상세 창 안의 사진 크게 보기가 열려 있을 때 그 화면의 Esc·화살표 처리를 그대로 둠)
 * - 휴대폰 뒤로가기: Esc와 같은 동작으로 맨 위 창만 닫음 (busy 이면 무시)
 *   입력한 내용이 있으면 닫기 전에 한 번 물어봄. 아래 둘 중 하나로 알려 줌
 *   · dirty: 창이 직접 판단한 '입력 중' 여부
 *   · inputValue: 입력값 묶음. 열릴 때 값과 다르면 '입력 중'. savedSignal 이 바뀌면(저장 완료) 기준을 새로 잡음
 *   (onEscape 가 이미 직접 물어보는 창은 넘기지 않음 → 두 번 묻지 않게)
 */
export const DIALOG_OPEN_EVENT = 'imdaecheck:dialog-open';

export default function useDialogKeyboard(
  dialogRef,
  {
    onEscape,
    busy = false,
    initialFocusRef = null,
    disabled = false,
    restoreFocusRef = null,
    returnFocusFallback = null,
    dirty = false,
    inputValue = null,
    savedSignal = null,
  } = {}
) {
  const onEscapeRef = useRef(onEscape);
  const busyRef = useRef(busy);
  const disabledRef = useRef(disabled);
  const previousFocusRef = useRef(null);
  const fallbackRef = useRef(returnFocusFallback);
  const inputJson = JSON.stringify(inputValue);
  const [baseline, setBaseline] = useState({ json: inputJson, savedSignal });
  if (baseline.savedSignal !== savedSignal) setBaseline({ json: inputJson, savedSignal });
  const isDirty = dirty || inputJson !== baseline.json;
  const dirtyRef = useRef(isDirty);
  useEffect(() => {
    onEscapeRef.current = onEscape;
    busyRef.current = busy;
    disabledRef.current = disabled;
    fallbackRef.current = returnFocusFallback;
    dirtyRef.current = isDirty;
  });

  // 휴대폰 뒤로가기
  useEffect(
    () =>
      registerBackLayer(async () => {
        if (busyRef.current || disabledRef.current) return;
        if (dirtyRef.current) {
          const ok = await showConfirm({
            title: '입력 중인 내용이 있어요',
            message: '창을 닫으면 저장하지 않은 내용이 사라집니다. 닫을까요?',
            confirmLabel: '닫기',
            cancelLabel: '계속 입력',
          });
          if (!ok) return;
        }
        onEscapeRef.current?.();
      }),
    []
  );

  // 열릴 때 포커스 이동, 닫힐 때(언마운트) 원래 요소로 복귀
  useEffect(() => {
    // 개발 모드에서 effect가 두 번 실행돼도 '창을 열기 전 요소'를 유지 (창 안 요소는 기억하지 않음)
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (active && !dialogRef.current?.contains(active)) previousFocusRef.current = active;
    const previous = previousFocusRef.current;
    const target =
      initialFocusRef?.current || dialogRef.current?.querySelector(FOCUSABLE) || dialogRef.current;
    if (target && typeof target.focus === 'function') target.focus();
    // 창이 열렸음을 알림 → ☰ 사이드바가 열려 있으면 먼저 닫아 레이어가 겹치지 않게 함
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(DIALOG_OPEN_EVENT));
    const dialogNode = dialogRef.current;
    const restoreFlag = restoreFocusRef; // 닫히는 순간의 값(줄 클릭 여부)을 읽기 위한 플래그 객체
    const fallbackHolder = fallbackRef;
    return () => {
      // 실제로 닫혀 화면에서 빠진 뒤에만 복귀 (개발 모드의 재실행 등으로 포커스를 뺏지 않도록)
      setTimeout(() => {
        if (dialogNode?.isConnected) return;
        if (restoreFlag && restoreFlag.current === false) return;
        const usable =
          previous &&
          previous !== document.body &&
          typeof previous.focus === 'function' &&
          document.contains(previous);
        // 원래 요소가 사라졌으면(예: 사이드바 안 항목) 지정한 대체 요소, 없으면 ☰ 메뉴 버튼
        const target = usable
          ? previous
          : fallbackHolder.current?.() || document.querySelector('button[data-nav-menu-button]');
        if (target && typeof target.focus === 'function') target.focus();
      }, 0);
    };
    // ref 객체는 바뀌지 않으므로 열릴 때 한 번만 실행됨
  }, [dialogRef, initialFocusRef, restoreFocusRef]);

  useEffect(() => {
    dialogSeq += 1;
    const stackId = dialogSeq;
    dialogStack.push(stackId);
    function handleKeyDown(e) {
      const dialog = dialogRef.current;
      if (!dialog) return;
      if (dialogStack[dialogStack.length - 1] !== stackId) return; // 위에 다른 창이 열려 있음
      if (disabledRef.current) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (!busyRef.current) onEscapeRef.current?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = [...dialog.querySelectorAll(FOCUSABLE)];
      if (nodes.length === 0) {
        e.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    // capture 단계: 포커스가 어디에 있든 확인창이 가장 먼저 받음
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      const idx = dialogStack.lastIndexOf(stackId);
      if (idx >= 0) dialogStack.splice(idx, 1);
    };
  }, [dialogRef]);
}
