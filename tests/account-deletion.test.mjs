// 회원탈퇴 시 Storage 파일 정리 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listUserFiles, chunk } from '../supabase/functions/delete-account/files.js';
import { deleteMyAccount } from '../src/utils/accountDeletion.js';

const UID = '11111111-2222-4333-8444-555555555555';

// 폴더 구조를 흉내 내는 가짜 버킷: list(path) → 바로 아래 항목 (폴더는 id 없음)
function fakeBucket(tree) {
  const calls = [];
  return {
    calls,
    async list(path, { limit, offset }) {
      calls.push(path);
      const all = tree[path] || [];
      return { data: all.slice(offset, offset + limit), error: null };
    },
  };
}

test('회원 폴더 아래 파일만 모두 찾는다 (호실 폴더 안까지)', async () => {
  const b = fakeBucket({
    [UID]: [{ name: 'unitA', id: null }, { name: 'unitB', id: null }, { name: 'loose.jpg', id: 'f0' }],
    [`${UID}/unitA`]: [{ name: 'a.jpg', id: 'f1' }, { name: 'b.pdf', id: 'f2' }],
    [`${UID}/unitB`]: [{ name: 'c.jpg', id: 'f3' }],
  });
  const files = await listUserFiles(b, UID);
  assert.deepEqual(files.sort(), [`${UID}/loose.jpg`, `${UID}/unitA/a.jpg`, `${UID}/unitA/b.pdf`, `${UID}/unitB/c.jpg`]);
  assert.ok(b.calls.every((p) => p.startsWith(UID)), '다른 폴더는 조회하지 않음');
});

test('파일이 많아도 끝까지 넘겨 가며 찾는다', async () => {
  const many = Array.from({ length: 250 }, (_, i) => ({ name: `p${i}.jpg`, id: `f${i}` }));
  const files = await listUserFiles(fakeBucket({ [UID]: many }), UID, { pageSize: 100 });
  assert.equal(files.length, 250);
});

test('ID가 정확한 형식이 아니면 아무것도 조회하지 않는다 (전체 삭제 사고 방지)', async () => {
  for (const bad of ['', null, undefined, '../x', `${UID}/..`, 'abc']) {
    const b = fakeBucket({ '': [{ name: 'other-user', id: null }] });
    await assert.rejects(() => listUserFiles(b, bad));
    assert.equal(b.calls.length, 0);
  }
});

test('삭제 요청은 묶음으로 나눈다', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([], 2), []);
});

// 화면 쪽: 서버 기능 호출, 연결 불가일 때만 기존 탈퇴 함수로
function fakeClient({ invokeError = null, rpcError = null } = {}) {
  const log = [];
  return {
    log,
    functions: { async invoke(name) { log.push(`invoke:${name}`); return { data: invokeError ? null : { ok: true }, error: invokeError }; } },
    async rpc(name) { log.push(`rpc:${name}`); return { data: null, error: rpcError }; },
  };
}
const httpError = (status) => Object.assign(new Error('http'), { name: 'FunctionsHttpError', context: { status } });

test('정상: 서버 기능 한 번만 부르고 기존 탈퇴 함수는 부르지 않는다', async () => {
  const c = fakeClient();
  assert.deepEqual(await deleteMyAccount(c), { error: null });
  assert.deepEqual(c.log, ['invoke:delete-account']);
});

test('서버 기능이 없거나(404) 연결이 안 되면 기존 탈퇴 함수로 진행한다', async () => {
  for (const err of [httpError(404), Object.assign(new Error('f'), { name: 'FunctionsFetchError' }), Object.assign(new Error('r'), { name: 'FunctionsRelayError' })]) {
    const c = fakeClient({ invokeError: err });
    assert.deepEqual(await deleteMyAccount(c), { error: null });
    assert.deepEqual(c.log, ['invoke:delete-account', 'rpc:delete_my_account']);
  }
});

test('서버 기능이 탈퇴 실패를 알리면(500·401) 그대로 실패로 돌려준다', async () => {
  for (const status of [500, 401]) {
    const c = fakeClient({ invokeError: httpError(status) });
    const r = await deleteMyAccount(c);
    assert.ok(r.error);
    assert.deepEqual(c.log, ['invoke:delete-account']);
  }
});
