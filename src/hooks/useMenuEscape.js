import { useEffect, useRef } from 'react';

/**
 * 펼침 메뉴(종 알림·월 선택 달력·건물 선택) 공통 Esc 닫기: 메뉴만 닫고 포커스를 연 버튼으로 되돌림
 * - 위에 창(모달)이나 메뉴 서랍이 떠 있으면 그쪽만 닫히도록 메뉴는 건드리지 않음
 */
export default function useMenuEscape(open, onClose, buttonRef) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(e) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (
        document.querySelector(
          '[role="dialog"], [role="alertdialog"], [aria-modal="true"], [data-overlay-layer="nav-drawer"]'
        )
      ) {
        return;
      }
      e.preventDefault(); // 뒤에 펼쳐진 호실 카드까지 함께 닫히지 않게
      onCloseRef.current();
      buttonRef.current?.focus();
    }
    // capture 단계: 위에 뜬 창이 먼저 닫혀 사라지기 전에 겹침 여부를 확인
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, buttonRef]);
}
