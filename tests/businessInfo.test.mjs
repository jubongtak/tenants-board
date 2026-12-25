// 랜딩 하단 사업자 정보: 값이 있는 항목만 순서대로 표시 (실행: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSINESS_INFO, BUSINESS_INFO_FIELDS, getBusinessInfoRows } from '../src/data/businessInfo.js';

test('통신판매업 신고번호 칸이 있고 값은 비어 있다 (추정 금지)', () => {
  assert.equal(BUSINESS_INFO.mailOrderNo, '');
  assert.ok(BUSINESS_INFO_FIELDS.some((f) => f.key === 'mailOrderNo' && f.label === '통신판매업 신고번호'));
});

test('빈 항목(주소·신고번호)은 빼고 상호→대표자→사업자등록번호→문의 순서로 돌려준다', () => {
  const rows = getBusinessInfoRows();
  assert.deepEqual(rows.map((r) => r.key), ['companyName', 'representative', 'businessRegNo', 'email']);
  assert.ok(rows.every((r) => r.value.trim() !== ''));
  assert.equal(rows.find((r) => r.key === 'email').isEmail, true);
});
