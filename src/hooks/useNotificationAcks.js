import { useCallback, useMemo, useState } from 'react';

// 상단 종 알림 '확인(읽음)' 상태 저장
// - 계정별 localStorage 키에 확인한 알림 키 목록을 보관 (DB 저장 없음)
// - 알림 키에 만기일·건수·월 등 내용이 들어가므로, 내용이 바뀌면 새 알림으로 다시 표시됨
const STORAGE_PREFIX = 'imdaecheck_notification_ack_v1';
const MAX_STORED_KEYS = 300;

function storageKeyFor(scopeId) {
  return `${STORAGE_PREFIX}:${scopeId || 'guest'}`;
}

function loadAcks(scopeId) {
  try {
    const raw = window.localStorage.getItem(storageKeyFor(scopeId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((k) => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

export default function useNotificationAcks(scopeId) {
  const [ackState, setAckState] = useState(() => ({ scopeId, keys: loadAcks(scopeId) }));

  // 계정이 바뀌면(로그인 계정 변경·체험 모드 전환) 해당 계정의 저장 목록을 읽음
  const ackedKeys = useMemo(
    () => (ackState.scopeId === scopeId ? ackState.keys : loadAcks(scopeId)),
    [ackState, scopeId]
  );

  const acknowledgeKeys = useCallback(
    (keys) => {
      const list = (keys || []).filter(Boolean);
      if (list.length === 0) return;
      setAckState((prev) => {
        const base = prev.scopeId === scopeId ? prev.keys : loadAcks(scopeId);
        const merged = [...base.filter((k) => !list.includes(k)), ...list].slice(-MAX_STORED_KEYS);
        try {
          window.localStorage.setItem(storageKeyFor(scopeId), JSON.stringify(merged));
        } catch {
          // 저장 불가(사생활 보호 모드 등)여도 현재 화면에서는 확인 처리 유지
        }
        return { scopeId, keys: merged };
      });
    },
    [scopeId]
  );

  return { ackedKeys, acknowledgeKeys };
}
