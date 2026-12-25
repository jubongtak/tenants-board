// 회원탈퇴 요청: 서버 기능(delete-account)이 DB 탈퇴 후 Storage 사진·PDF까지 정리한다.
// 서버 기능에 닿지 못할 때(배포 전 404, 네트워크·중계 오류)만 기존 탈퇴 함수로 DB 탈퇴를 진행해 탈퇴가 막히지 않게 한다.
// (이미 탈퇴된 뒤 다시 부르면 지울 행이 없어 그대로 끝나므로 두 번 불러도 안전)
function isUnreachable(error) {
  if (!error) return false;
  if (error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') return true;
  return error.name === 'FunctionsHttpError' && error.context?.status === 404;
}

export async function deleteMyAccount(client) {
  const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
  if (!error) return { error: null };
  if (!isUnreachable(error)) return { error };
  if (typeof console !== 'undefined') console.warn('탈퇴 서버 기능에 연결하지 못해 기본 탈퇴로 진행합니다.');
  const { error: rpcError } = await client.rpc('delete_my_account');
  return { error: rpcError || null };
}
