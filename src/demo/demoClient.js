// 체험(데모) 모드 전용 인메모리 데이터 클라이언트
// - 앱이 사용하는 Supabase 쿼리 빌더의 일부(from/select/insert/update/upsert/delete/eq/order/single/maybeSingle,
//   storage.upload/getPublicUrl/createSignedUrls/remove, rpc)만 흉내 내며, 네트워크 요청은 절대 보내지 않습니다.
// - 모든 변경은 브라우저 메모리에만 반영되고 새로고침·나가기 시 사라집니다.
import { createDemoTables, DEMO_SAMPLE_PHOTO_FILES } from './demoSampleData';

const UNSUPPORTED_MESSAGE = '체험 모드에서는 지원되지 않는 기능입니다.';

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function makeId(table) {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `demo-${table}-${rand}`;
}

// units 조회 시 Supabase 중첩 select(buildings, leases → tenants, rent_invoices_payments)를 재현
function joinUnits(tables, rows) {
  return rows.map((unit) => ({
    ...unit,
    buildings: tables.buildings.find((b) => b.id === unit.building_id) || null,
    leases: tables.leases
      .filter((l) => l.unit_id === unit.id)
      .map((lease) => ({
        ...lease,
        tenants: tables.tenants.find((t) => t.id === lease.tenant_id) || null,
        lease_fee_items: (tables.lease_fee_items || []).filter((f) => f.lease_id === lease.id),
        rent_invoices_payments: tables.rent_invoices_payments
          .filter((p) => p.lease_id === lease.id)
          .map((p) => ({
            ...p,
            payment_fee_items: (tables.payment_fee_items || []).filter((f) => f.payment_id === p.id),
          })),
      })),
  }));
}

// 실제 DB의 외래키 연쇄 삭제를 단순 재현
function cascadeDelete(tables, table, removedRows) {
  const ids = new Set(removedRows.map((r) => r.id));
  if (ids.size === 0) return;
  const removeWhere = (t, pred) => {
    const removed = (tables[t] || []).filter(pred);
    tables[t] = (tables[t] || []).filter((r) => !pred(r));
    cascadeDelete(tables, t, removed);
  };
  if (table === 'buildings') {
    removeWhere('units', (u) => ids.has(u.building_id));
    removeWhere('building_members', (m) => ids.has(m.building_id));
  } else if (table === 'units') {
    removeWhere('leases', (l) => ids.has(l.unit_id));
    removeWhere('unit_inspections', (i) => ids.has(i.unit_id));
    removeWhere('broker_listings', (b) => ids.has(b.unit_id));
  } else if (table === 'leases') {
    removeWhere('rent_invoices_payments', (p) => ids.has(p.lease_id));
    removeWhere('lease_fee_items', (f) => ids.has(f.lease_id));
  } else if (table === 'rent_invoices_payments') {
    removeWhere('payment_fee_items', (f) => ids.has(f.payment_id));
  }
}

class DemoQuery {
  constructor(tables, table) {
    this.tables = tables;
    this.table = table;
    this.action = 'select';
    this.payload = null;
    this.filters = [];
    this.orderBy = null;
    this.returnRows = false;
    this.singleMode = null; // 'single' | 'maybeSingle'
  }

  select() {
    if (this.action !== 'select') this.returnRows = true;
    return this;
  }

  insert(payload) {
    this.action = 'insert';
    this.payload = payload;
    return this;
  }

  upsert(payload) {
    this.action = 'upsert';
    this.payload = payload;
    return this;
  }

  update(payload) {
    this.action = 'update';
    this.payload = payload;
    return this;
  }

  delete() {
    this.action = 'delete';
    return this;
  }

  eq(column, value) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  order(column, { ascending = true } = {}) {
    this.orderBy = { column, ascending };
    return this;
  }

  single() {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle() {
    this.singleMode = 'maybeSingle';
    return this;
  }

  // 실제 클라이언트와 호출을 맞추기 위한 자리 (체험 모드는 통신이 없어 재시도도 없음)
  retry() {
    return this;
  }

  matches(row) {
    return this.filters.every((fn) => fn(row));
  }

  run() {
    const { tables, table } = this;
    if (!tables[table]) tables[table] = [];
    const nowIso = new Date().toISOString();
    let rows = [];

    if (this.action === 'select') {
      rows = tables[table].filter((r) => this.matches(r));
      if (table === 'units') rows = joinUnits(tables, rows);
    } else if (this.action === 'insert' || this.action === 'upsert') {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload];
      for (const item of list) {
        if (table === 'units') {
          const dup = tables.units.some(
            (u) => u.building_id === item.building_id && u.unit_no === item.unit_no
          );
          if (dup) return { data: null, error: { message: 'duplicate unit_no' } };
        }
        // 실제 DB의 UNIQUE (lease_id, year_month)와 같게: 같은 계약·같은 달 청구 행 중복 생성 거부
        if (table === 'rent_invoices_payments' && this.action === 'insert') {
          const dup = tables.rent_invoices_payments.some(
            (r) => r.lease_id === item.lease_id && r.year_month === item.year_month
          );
          if (dup) return { data: null, error: { code: '23505', message: 'duplicate key value' } };
        }
        const existingIdx =
          this.action === 'upsert' && item.id != null
            ? tables[table].findIndex((r) => r.id === item.id)
            : -1;
        if (existingIdx >= 0) {
          tables[table][existingIdx] = { ...tables[table][existingIdx], ...clone(item) };
          rows.push(tables[table][existingIdx]);
        } else {
          const row = { id: makeId(table), created_at: nowIso, updated_at: nowIso, ...clone(item) };
          tables[table].push(row);
          rows.push(row);
        }
      }
    } else if (this.action === 'update') {
      tables[table] = tables[table].map((r) => {
        if (!this.matches(r)) return r;
        const next = { ...r, ...clone(this.payload) };
        rows.push(next);
        return next;
      });
    } else if (this.action === 'delete') {
      rows = tables[table].filter((r) => this.matches(r));
      tables[table] = tables[table].filter((r) => !this.matches(r));
      cascadeDelete(tables, table, rows);
    }

    if (this.orderBy) {
      const { column, ascending } = this.orderBy;
      rows = [...rows].sort((a, b) => {
        const av = a[column] ?? '';
        const bv = b[column] ?? '';
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * (ascending ? 1 : -1);
      });
    }

    const shouldReturn = this.action === 'select' || this.returnRows;
    if (!shouldReturn) return { data: null, error: null };

    if (this.singleMode) {
      if (rows.length === 0) {
        return this.singleMode === 'single'
          ? { data: null, error: { message: 'no rows' } }
          : { data: null, error: null };
      }
      return { data: clone(rows[0]), error: null };
    }
    return { data: clone(rows), error: null };
  }

  then(resolve, reject) {
    try {
      return Promise.resolve(this.run()).then(resolve, reject);
    } catch (err) {
      return Promise.reject(err).then(resolve, reject);
    }
  }
}

export function createDemoClient(baseDate = new Date()) {
  const tables = createDemoTables(baseDate);
  // 업로드한 사진은 브라우저 메모리 임시 주소(blob:), 기본 예시 사진은 같은 사이트의 로컬 그림 파일 주소
  const objectUrls = new Map(Object.entries(DEMO_SAMPLE_PHOTO_FILES));
  const objectSizes = new Map();
  const revokeIfBlob = (url) => {
    if (String(url).startsWith('blob:')) URL.revokeObjectURL(url);
  };

  return {
    from(table) {
      return new DemoQuery(tables, table);
    },
    rpc() {
      return Promise.resolve({ data: null, error: { message: UNSUPPORTED_MESSAGE } });
    },
    storage: {
      from() {
        return {
          async upload(path, file) {
            // 사진은 업로드하지 않고 브라우저 메모리의 임시 주소로만 미리보기
            objectUrls.set(path, URL.createObjectURL(file));
            objectSizes.set(path, Number(file?.size) || 0);
            return { data: { path }, error: null };
          },
          getPublicUrl(path) {
            return { data: { publicUrl: objectUrls.get(path) || '' } };
          },
          // 실제 모드의 1시간 서명 URL 대신 메모리 임시 주소를 그대로 반환
          async createSignedUrls(paths) {
            return {
              data: (paths || []).map((path) => {
                const signedUrl = objectUrls.get(path) || null;
                return { path, signedUrl, error: signedUrl ? null : 'Object not found' };
              }),
              error: null,
            };
          },
          // 폴더 안 파일 목록 (PDF 용량 표시용). 업로드한 파일만 크기를 알 수 있음
          async list(folder) {
            const prefix = folder ? `${folder}/` : '';
            const data = [...objectSizes.entries()]
              .filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
              .map(([path, size]) => ({ name: path.slice(prefix.length), metadata: { size } }));
            return { data, error: null };
          },
          async remove(paths) {
            const removed = [];
            (paths || []).forEach((path) => {
              const url = objectUrls.get(path);
              if (url) {
                revokeIfBlob(url);
                objectUrls.delete(path);
                objectSizes.delete(path);
                removed.push({ name: path });
              }
            });
            return { data: removed, error: null };
          },
        };
      },
    },
    dispose() {
      objectUrls.forEach((url) => revokeIfBlob(url));
      objectUrls.clear();
    },
  };
}
