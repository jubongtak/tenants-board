// 로그인·가입 창: 화면보다 길어도 가입 버튼까지 스크롤되는 배치 유지 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/components/LandingAuthView.jsx', import.meta.url), 'utf8');

test('바깥 래퍼는 스크롤되고 items-center로 가운데 정렬하지 않음', () => {
  const overlay = src.match(/className="(fixed inset-0 [^"]*)"/)[1].split(' ');
  assert.ok(overlay.includes('overflow-y-auto'));
  // 없으면 끝에서 더 밀 때 뒤 화면이 스크롤되고, 그 관성 때문에 첫 탭이 눌리지 않음
  assert.ok(overlay.includes('overscroll-contain'));
  assert.ok(!overlay.includes('items-center'));
  assert.equal(src.match(/className="m-auto w-full max-w-sm /g).length, 2, '로그인·가입 창과 비밀번호 재설정 창');
});
