import useDialogKeyboard from '../../hooks/useDialogKeyboard';

/**
 * 창 안에 넣어 쓰는 공통 키보드 처리 (Esc 닫기·Tab 순환·포커스 복귀)
 * - 창 컴포넌트가 "닫혀 있으면 return null" 구조라 훅을 바로 못 쓸 때, 열린 화면 안에 이 컴포넌트를 둠
 *   → 창이 열릴 때만 등록되고 닫히면 자동으로 해제됨
 */
export default function DialogKeyboard({ dialogRef, ...options }) {
  useDialogKeyboard(dialogRef, options);
  return null;
}
