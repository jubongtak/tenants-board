// 조회 전용 건물: '전체' 보기에서도 수정 대상에서 빼고, 0건 저장을 완료로 안내하지 않음 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getEditableBuildings, getSaveFailure, NOTHING_SAVED_MESSAGE } from '../src/utils/editPermission.js';

const buildings = [
  { id: 'own', user_id: 'me' },
  { id: 'staff', user_id: 'other' },
  { id: 'viewer', user_id: 'other' },
];
const memberships = [
  { building_id: 'staff', member_user_id: 'me', role: 'staff' },
  { building_id: 'viewer', member_user_id: 'me', role: 'viewer' },
  // 다른 사람의 권한은 내 권한이 아님
  { building_id: 'viewer', member_user_id: 'someone', role: 'staff' },
];

test('내 건물·업무 대행 건물만 수정 가능, 조회 전용은 제외', () => {
  assert.deepEqual(getEditableBuildings(buildings, memberships, 'me').map((b) => b.id), ['own', 'staff']);
  assert.deepEqual(getEditableBuildings(buildings, memberships, null), []);
});

test('오류 없이 0건 저장은 실패로 안내, 체험 모드(count 없음)는 성공', () => {
  assert.equal(getSaveFailure({ error: null, count: 0 }, '실패'), NOTHING_SAVED_MESSAGE);
  assert.equal(getSaveFailure({ error: { message: 'x' }, count: null }, '실패'), '실패');
  assert.equal(getSaveFailure({ error: null, count: 1 }, '실패'), '');
  assert.equal(getSaveFailure({ error: null }, '실패'), '');
});

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('호실 저장 코드: 모든 수정·삭제가 저장 건수를 확인', () => {
  for (const file of ['../src/hooks/useBillingAndDashboard.js', '../src/hooks/useUnitDetailModal.js']) {
    const writes = read(file).split(/(?=\.(?:update|delete)\()/).slice(1).filter((s) => /^[^;]*?\.eq\(/.test(s));
    assert.ok(writes.length >= 6, file);
    for (const w of writes) assert.match(w.slice(0, w.indexOf('.eq(')), /count: 'exact'/, `${file}: ${w.slice(0, 80)}`);
  }
});

test('화면 연결: 호실 목록·카드·창은 호실별 권한, 일괄 처리는 수정 가능한 호실만', () => {
  const app = read('../src/App.jsx');
  assert.equal(app.match(/canEditData=\{canEditUnit\(item\)\}/g)?.length, 3);
  assert.match(app, /canEditData=\{canEditUnit\(selectedInvoiceItem\)\}/);
  assert.match(app, /canEditData=\{canEditUnit\(detailModal\.detailUnit\)\}/);
  assert.match(app, /buildings=\{editableBuildings\}/);
  const hook = read('../src/hooks/useBillingAndDashboard.js');
  assert.equal(hook.match(/canEditUnit\(u\) &&/g)?.length, 2);
});
