// 로그인 만료 안내: 직접 로그아웃과 구분 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { isUnexpectedSignOut, signOutOnPurpose } from '../src/utils/signOut.js';

test('만료로 풀리면 안내하고, 직접 로그아웃하면 안내하지 않는다', async () => {
  const seen = [];
  const client = (after) => ({
    auth: {
      signOut: async () => {
        seen.push(isUnexpectedSignOut('SIGNED_OUT'));
        return after();
      },
    },
  });
  assert.equal(isUnexpectedSignOut('SIGNED_OUT'), true);
  assert.equal(isUnexpectedSignOut('TOKEN_REFRESHED'), false);
  assert.deepEqual(await signOutOnPurpose(client(() => ({ error: null }))), { error: null });
  await assert.rejects(signOutOnPurpose(client(() => { throw new Error('x'); })));
  assert.deepEqual(seen, [false, false]);
  assert.equal(isUnexpectedSignOut('SIGNED_OUT'), true, '로그아웃이 끝나거나 실패한 뒤의 만료는 다시 안내');
});

test('화면 코드는 supabase.auth.signOut을 직접 부르지 않는다', () => {
  const root = new URL('../src/', import.meta.url);
  for (const file of readdirSync(root, { recursive: true }).filter((f) => /\.jsx?$/.test(f))) {
    assert.doesNotMatch(readFileSync(new URL(file, root), 'utf8'), /supabase\.auth\.signOut/, file);
  }
});

test('약관 동의 화면의 오류 안내는 보이는 곳으로 옮기고, 연결 안내 문구에 괄호를 쓰지 않는다', () => {
  const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  assert.match(read('components/PolicyConsentGate.jsx'), /errorRef\.current\?\.scrollIntoView/);
  assert.doesNotMatch(read('utils/leaseHelpers.js').match(/AUTH_NETWORK_ERROR_MESSAGE =\s*'(.*)'/)[1], /[()·]/);
});
