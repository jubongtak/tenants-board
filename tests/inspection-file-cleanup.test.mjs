// 사진 파일 정리 결과 확인 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { removeFilesFromBucket } from '../src/utils/inspectionFileCleanup.js';

function fakeBucket(result) {
  const calls = [];
  return { calls, async remove(paths) { calls.push(paths); return typeof result === 'function' ? result(paths) : result; } };
}

test('요청한 파일이 모두 지워지면 남은 개수 0', async () => {
  const b = fakeBucket((paths) => ({ data: paths.map((name) => ({ name })), error: null }));
  const r = await removeFilesFromBucket(b, ['a/1.jpg', 'a/2.pdf']);
  assert.deepEqual(r, { error: null, missing: 0 });
});

test('오류 없이 일부만 지워지면 남은 개수를 알려 준다 (권한·이미 없음 등)', async () => {
  const b = fakeBucket({ data: [{ name: 'a/1.jpg' }], error: null });
  const r = await removeFilesFromBucket(b, ['a/1.jpg', 'a/2.jpg'], { warn: () => {} });
  assert.equal(r.missing, 1);
  assert.equal(r.error, null);
});

test('삭제 오류면 전부 남은 것으로 본다', async () => {
  const err = new Error('boom');
  const b = fakeBucket({ data: null, error: err });
  const r = await removeFilesFromBucket(b, ['a/1.jpg', 'a/2.jpg'], { warn: () => {} });
  assert.deepEqual(r, { error: err, missing: 2 });
});

test('빈 값·중복은 걸러 내고, 대상이 없으면 호출하지 않는다', async () => {
  const b = fakeBucket((paths) => ({ data: paths.map((name) => ({ name })), error: null }));
  await removeFilesFromBucket(b, ['a/1.jpg', null, '', 'a/1.jpg']);
  assert.deepEqual(b.calls, [['a/1.jpg']]);
  const empty = fakeBucket({ data: [], error: null });
  assert.deepEqual(await removeFilesFromBucket(empty, [null]), { error: null, missing: 0 });
  assert.equal(empty.calls.length, 0);
});

test('남은 파일이 있으면 경고를 남긴다 (경로는 남기지 않음)', async () => {
  const logs = [];
  const b = fakeBucket({ data: [], error: null });
  await removeFilesFromBucket(b, ['u/x/secret.jpg'], { warn: (...a) => logs.push(a.join(' ')) });
  assert.equal(logs.length, 1);
  assert.ok(!logs[0].includes('secret.jpg'));
});
