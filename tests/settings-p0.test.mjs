// 설정 · 도움말 P0: 제보 주소, CSV 범위 안내("끝난 계약·연락처·메모 제외, 공실 표시")의 근거 (실행: npm test)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { FEEDBACK_URL } from '../src/data/feedback.js';

let server;
let csv;
before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  csv = await server.ssrLoadModule('/src/utils/csvExport.js');
});
after(() => server?.close());

test('제보 주소: 확정된 구글 폼 고정 주소, 파라미터 없음', () => {
  const url = new URL(FEEDBACK_URL);
  assert.equal(url.origin, 'https://docs.google.com');
  assert.match(url.pathname, /^\/forms\/d\/e\/[\w-]+\/viewform$/);
  assert.doesNotMatch(FEEDBACK_URL, /[?#]/);
});

test('제보 버튼: 주소가 있으면 표시, 주소를 그대로 새 탭으로 열기', () => {
  const source = readFileSync(new URL('../src/components/HeaderBar.jsx', import.meta.url), 'utf8');
  const link = source.match(/\{FEEDBACK_URL && \(\s*<a\b[^>]*>/)?.[0] ?? '';
  assert.match(link, /href=\{FEEDBACK_URL\}/);
  assert.match(link, /target="_blank"/);
  assert.match(link, /rel="noopener noreferrer"/);
});

test('CSV: 끝난 계약·연락처·메모는 담기지 않고, 지금 공실이면 지난달도 공실', () => {
  const paid = { year_month: '2026-11', is_paid: true, paid_date: '2026-11-25', paid_amount: 777777, total_amount: 777777, supply_amount: 777777 };
  const ended = { id: 'old', status: 'ended', tenants: { company_name: '끝난상사' }, rent_invoices_payments: [paid] };
  const active = {
    id: 'now', status: 'active', start_date: '2026-10-01', end_date: '2027-09-30', payment_day: 25,
    monthly_rent: 500000, maintenance_fee: 0, deposit: 0, vat_mode: 'exempt', invoice_timing: 'after_payment',
    tenant_phone: '010-0000-0000', special_terms: '특약메모', rent_invoices_payments: [],
  };
  const base = { building_id: 'b', buildings: { name: '건물' }, memo: '호실메모' };
  const rows = csv.buildPaymentCsvRows({
    units: [
      { ...base, unit_no: '101', status: 'vacant', leases: [ended], activeLease: null },
      { ...base, unit_no: '102', status: 'leased', leases: [ended, active], activeLease: active, tenant: { company_name: '현재상사' } },
    ],
    yearMonths: ['2026-11'],
    todayStr: '2026-12-30',
  });
  const text = csv.toCsv(rows);
  assert.equal(rows.length, 3);
  assert.equal(rows[1][10], '공실');
  assert.match(text, /현재상사/);
  assert.doesNotMatch(text, /끝난상사|777777|010-0000-0000|특약메모|호실메모/);
});
