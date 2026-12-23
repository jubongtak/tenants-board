// 건물 · 호실 관리: 권한별 수정·삭제 버튼 노출 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let server;
let Modal;
before(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    logLevel: 'error',
    appType: 'custom',
    plugins: [react()],
    // 테스트용 가짜 값 (외부 접속 없음)
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://dummy.supabase.co'),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('dummy'),
    },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  Modal = (await server.ssrLoadModule('/src/components/modals/PropertyManagerModal.jsx')).default;
});
after(() => server?.close());

const noop = () => {};
const render = (userId, role) =>
  renderToStaticMarkup(
    createElement(Modal, {
      showPropertyManager: true,
      buildings: [{ id: 'b1', user_id: 'owner', name: '예시타워', address: '' }],
      unitsData: [{ id: 'u1', building_id: 'b1', unit_no: '101호', status: 'vacant' }],
      memberships: role ? [{ building_id: 'b1', member_user_id: userId, role }] : [],
      currentUserId: userId,
      onEditBuilding: noop,
      onEditUnit: noop,
      onDeleteBuilding: noop,
      onDeleteUnit: noop,
      onClose: noop,
    })
  );
const flags = (html) => ({
  editBuilding: html.includes('aria-label="예시타워 건물 수정"'),
  editUnit: html.includes('aria-label="101호 수정"'),
  deleteBuilding: html.includes('건물 삭제</span>'),
});

test('소유자: 건물·호실 수정과 삭제 모두 가능', () => {
  assert.deepEqual(flags(render('owner')), { editBuilding: true, editUnit: true, deleteBuilding: true });
});
test('편집 권한 대리인: 호실 수정만 가능', () => {
  assert.deepEqual(flags(render('m1', 'staff')), { editBuilding: false, editUnit: true, deleteBuilding: false });
});
test('조회 전용: 수정·삭제 버튼 모두 숨김', () => {
  assert.deepEqual(flags(render('m1', 'viewer')), { editBuilding: false, editUnit: false, deleteBuilding: false });
});
