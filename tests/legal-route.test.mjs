// /privacy·/terms 독립 페이지 경로 판별과 Vercel 새로고침 대응 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getLegalTabFromPath } from '../src/components/legal/legalRoute.js';

test('경로로 약관 탭을 고른다', () => {
  assert.equal(getLegalTabFromPath('/privacy'), 'privacy');
  assert.equal(getLegalTabFromPath('/terms/'), 'terms');
  assert.equal(getLegalTabFromPath('/'), null);
  assert.equal(getLegalTabFromPath('/privacy-old'), null);
});

test('vercel.json은 /privacy·/terms 두 경로만 index.html로 돌린다', () => {
  const cfg = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.deepEqual(cfg.rewrites, [
    { source: '/privacy', destination: '/index.html' },
    { source: '/terms', destination: '/index.html' },
  ]);
});
