// 회원탈퇴 서버 기능 (Supabase Edge Function)
// 1) 요청한 사람의 로그인 토큰으로 본인을 확인하고, 기존 탈퇴 함수(delete_my_account)를 본인 권한으로 실행
// 2) DB 탈퇴가 성공한 뒤에만 그 사람 폴더({사용자ID}/...)의 계약·현장 사진·PDF를 지운다
//    (DB 탈퇴가 실패하면 파일은 건드리지 않음 → 계정은 남고 사진만 사라지는 일 없음)
// - 파일 삭제에는 Supabase가 서버 기능에 자동으로 넣어 주는 관리 키(SUPABASE_SERVICE_ROLE_KEY)를 쓴다. 저장소에 키 없음
// - 토큰·파일 경로는 기록하지 않고 건수만 기록
// - 배포: JWT 검사를 켠 채 배포(기본값). 배포는 사용자 승인 후에만.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { listUserFiles, chunk } from './files.js';

const BUCKET = 'unit-inspections';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey) return json({ error: 'server_misconfigured' }, 500);

  const authorization = req.headers.get('authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);

  // 본인 권한 클라이언트: 토큰 확인 + 기존 탈퇴 함수 실행 (auth.uid()가 요청자)
  const asUser = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await asUser.auth.getUser();
  const userId = userData?.user?.id;
  if (userError || !userId) return json({ error: 'unauthorized' }, 401);

  const { error: rpcError } = await asUser.rpc('delete_my_account');
  // 최근에 본인 확인(실제 로그인)을 하지 않은 요청은 DB 함수가 거부 → 화면이 다시 확인을 안내
  if (rpcError?.message === 'reauth_required') return json({ error: 'reauth_required' }, 403);
  if (rpcError) return json({ error: 'delete_failed' }, 500);

  // 여기부터는 탈퇴가 끝난 상태: 파일 정리에 실패해도 탈퇴는 성공으로 응답 (남은 건수만 기록)
  let removed = 0;
  let failed = 0;
  try {
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const bucket = admin.storage.from(BUCKET);
    const paths = await listUserFiles(bucket, userId);
    for (const part of chunk(paths, 100)) {
      const { error } = await bucket.remove(part);
      if (error) failed += part.length;
      else removed += part.length;
    }
  } catch {
    failed = -1; // 목록 조회 자체 실패
  }
  if (failed !== 0) console.error(`delete-account: 파일 정리 미완료 (삭제 ${removed}, 실패 ${failed})`);
  return json({ ok: true, removed, failed }, 200);
});
