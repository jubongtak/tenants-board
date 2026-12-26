// Storage 파일 삭제 후 실제로 지워진 개수를 확인한다.
// - 권한이 없거나 이미 없는 파일은 오류 없이 결과에서 빠질 수 있어, 요청 수와 결과 수를 비교한다
// - 경고에는 경로를 남기지 않고 건수만 남긴다
export async function removeFilesFromBucket(bucket, paths, { warn = console.warn } = {}) {
  const targets = [...new Set((paths || []).filter(Boolean))];
  if (targets.length === 0) return { error: null, missing: 0 };
  const { data, error } = await bucket.remove(targets);
  const missing = error ? targets.length : Math.max(0, targets.length - (Array.isArray(data) ? data.length : 0));
  if (missing > 0) warn(`사진 파일 정리에 실패했습니다. (남은 파일 ${missing}개)`, error?.message || '');
  return { error: error || null, missing };
}
