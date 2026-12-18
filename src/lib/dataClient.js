// 데이터 레이어 게이트웨이
// - 실제 모드: Supabase 클라이언트(from/rpc/storage)를 그대로 사용합니다.
// - 체험 모드(isDemoMode): 인메모리 데모 클라이언트로만 보내 Supabase read/write를 완전히 차단합니다.
// 인증(supabase.auth)은 로그인·가입 흐름 전용이라 이 게이트웨이를 거치지 않습니다.
import { supabase } from './supabase';
import { createDemoClient } from '../demo/demoClient';

let demoClient = null;

export function isDemoMode() {
  return demoClient !== null;
}

export function enableDemoMode() {
  if (demoClient) demoClient.dispose();
  demoClient = createDemoClient();
}

export function disableDemoMode() {
  if (demoClient) demoClient.dispose();
  demoClient = null;
}

export const db = {
  from(table) {
    return demoClient ? demoClient.from(table) : supabase.from(table);
  },
  rpc(fn, params) {
    return demoClient ? demoClient.rpc(fn, params) : supabase.rpc(fn, params);
  },
  get storage() {
    return demoClient ? demoClient.storage : supabase.storage;
  },
};
