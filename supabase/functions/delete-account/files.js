// 회원 폴더({사용자ID}/...) 아래 Storage 파일 경로를 모두 모은다.
// - 사용자 ID가 정확한 UUID가 아니면 아무것도 조회하지 않고 멈춘다 (빈 값이면 버킷 전체가 대상이 되는 사고 방지)
// - Storage list는 한 단계씩만 보여 주므로 폴더(id 없음)는 안으로 들어가 다시 조회한다
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listUserFiles(bucket, userId, { pageSize = 1000 } = {}) {
  if (typeof userId !== 'string' || !UUID.test(userId)) throw new Error('invalid_user_id');
  const files = [];
  const folders = [userId];
  while (folders.length > 0) {
    const folder = folders.pop();
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await bucket.list(folder, { limit: pageSize, offset });
      if (error) throw error;
      const items = data || [];
      for (const item of items) {
        if (!item?.name) continue;
        const path = `${folder}/${item.name}`;
        if (item.id) files.push(path);
        else folders.push(path);
      }
      if (items.length < pageSize) break;
    }
  }
  return files;
}

export function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
