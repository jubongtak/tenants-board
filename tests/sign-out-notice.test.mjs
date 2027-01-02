// 로그인 만료 안내: 직접 로그아웃과 구분 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// 창마다 모듈은 따로, 저장소는 함께 쓰는 상황을 흉내 냄
const store = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  },
};
const here = await import('../src/utils/signOut.js?here');
const other = await import('../src/utils/signOut.js?other');

// here 창에서 로그아웃하는 동안 두 창이 보는 안내
async function noticesDuring(reason, after = () => ({ error: null })) {
  const seen = {};
  const client = {
    auth: {
      signOut: async () => {
        seen.here = here.getSignOutNotice('SIGNED_OUT');
        seen.other = other.getSignOutNotice('SIGNED_OUT');
        return after();
      },
    },
  };
  await here.signOutOnPurpose(client, reason).catch(() => {});
  return seen;
}

test('만료로 풀리면 안내하고, 로그아웃한 창에는 안내하지 않는다', async () => {
  assert.match(here.getSignOutNotice('SIGNED_OUT').title, /만료/);
  assert.equal(here.getSignOutNotice('TOKEN_REFRESHED'), null);
  const seen = await noticesDuring('', () => { throw new Error('x'); });
  assert.equal(seen.here, null);
  assert.match(seen.other.title, /만료/, '다른 창에서 직접 로그아웃');
  assert.doesNotMatch(seen.other.message, /자료/, '다른 기기에서 탈퇴했을 수 있어 자료가 남아 있다고 말하지 않음');
  assert.match(here.getSignOutNotice('SIGNED_OUT').title, /만료/, '로그아웃이 실패한 뒤의 만료는 다시 안내');
});

test('탈퇴·30분 자동 로그아웃은 다른 창에도 사실에 맞게 안내한다', async () => {
  const deleted = await noticesDuring('deleted');
  assert.equal(deleted.here, null);
  assert.match(deleted.other.message, /회원탈퇴/);
  assert.doesNotMatch(deleted.other.message, /자료는 그대로/);
  assert.match((await noticesDuring('idle')).other.message, /30분/);
});

test('다시 로그인하거나 직접 로그아웃하면 지난 이유를 쓰지 않는다', async () => {
  await noticesDuring('deleted');
  here.clearSignOutReason();
  assert.match(other.getSignOutNotice('SIGNED_OUT').title, /만료/);
  await noticesDuring('idle');
  assert.match((await noticesDuring('')).other.title, /만료/);
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  assert.match(app, /signOutOnPurpose\(supabase, 'idle'\)/);
  assert.match(app, /signOutOnPurpose\(supabase, 'deleted'\)/);
  assert.match(app, /return;\s+\}\s+clearSignOutReason\(\);/);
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
