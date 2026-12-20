import { useEffect, useRef } from 'react';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * 화면 안 확인창 공통 키보드 처리 (role="dialog" / "alertdialog" 모두 동일하게)
 * - Esc: 포커스 위치와 무관하게 '취소'로 처리. 처리 중(busy)이면 닫지 않음(중복 방지 유지)
 *   다른 창(상세 모달·메뉴 등)의 Esc 처리까지 함께 실행되지 않도록 여기서 이벤트를 멈춤
 * - Tab: 포커스가 확인창 밖에 있으면 안으로 가져오고, 안에서는 처음↔끝으로 순환
 * - 열릴 때 initialFocusRef(없으면 첫 포커스 가능 요소)로 포커스, 닫힐 때 원래 요소로 복귀
 */
export default function useDialogKeyboard(dialogRef, { onEscape, busy = false, initialFocusRef = null } = {}) {
  const onEscapeRef = useRef(onEscape);
  const busyRef = useRef(busy);
  useEffect(() => {
    onEscapeRef.current = onEscape;
    busyRef.current = busy;
  });

  // 열릴 때 포커스 이동, 닫힐 때(언마운트) 원래 요소로 복귀
  useEffect(() => {
    const previous = typeof document !== 'undefined' ? document.activeElement : null;
    const target =
      initialFocusRef?.current || dialogRef.current?.querySelector(FOCUSABLE) || dialogRef.current;
    if (target && typeof target.focus === 'function') target.focus();
    const dialogNode = dialogRef.current;
    return () => {
      // 실제로 닫혀 화면에서 빠진 뒤에만 복귀 (개발 모드의 재실행 등으로 포커스를 뺏지 않도록)
      setTimeout(() => {
        if (dialogNode?.isConnected) return;
        if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
          previous.focus();
        }
      }, 0);
    };
    // ref 객체는 바뀌지 않으므로 열릴 때 한 번만 실행됨
  }, [dialogRef, initialFocusRef]);

  useEffect(() => {
    function handleKeyDown(e) {
      const dialog = dialogRef.current;
      if (!dialog) return;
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
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [dialogRef]);
}
