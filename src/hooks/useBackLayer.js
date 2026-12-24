import { useEffect, useRef } from 'react';
import { registerBackLayer } from '../utils/backLayers';

/**
 * 공통 창 훅(useDialogKeyboard)을 쓰지 않는 화면(메뉴 서랍·알림·약관·사진 크게 보기 등)의 뒤로가기 닫기
 * - open 인 동안만 등록. 여러 개가 겹치면 나중에 열린 것부터 닫힘
 */
export default function useBackLayer(open, onBack) {
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });
  useEffect(() => {
    if (!open) return undefined;
    return registerBackLayer(() => onBackRef.current?.());
  }, [open]);
}
