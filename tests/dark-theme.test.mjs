import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// 새 색 클래스를 쓰고 gen:dark 를 빠뜨리면 다크 모드에서 글자가 배경에 묻힘 (공실 새 계약 창 호실 번호 사례)
test('다크모드 색 규칙이 화면에서 쓰는 색 클래스와 맞음', () => {
  const script = fileURLToPath(new URL('../scripts/gen-dark-theme.mjs', import.meta.url));
  const { status, stderr } = spawnSync(process.execPath, [script, '--check'], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
});
