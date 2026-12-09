// Soxta Firestore (REST) — sinovlar uchun. Haqiqiy so'rov yuborilmaydi.
import { decode, decodeFields, encodeFields } from "./fsvalues.mjs";
export const docs = new Map();
let tick = 0;
const ROOT = 'projects/ms-test/databases/(default)/documents';
const now = () => new Date(Date.now() + (tick++)).toISOString();

function cmp(a, b) {
  if (a instanceof Date) a = a.getTime();
  if (b instanceof Date) b = b.getTime();
  if (a == null && b == null) return 0;
  if (a == null) return -1; if (b == null) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}
function getField(obj, path) { return path.replace(/`/g, '').split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
function evalFilter(f, data, name) {
  if (f.compositeFilter) return f.compositeFilter.filters.every(x => evalFilter(x, data, name));
  const ff = f.fieldFilter;
  const v = ff.field.fieldPath === '__name__' ? name : getField(data, ff.field.fieldPath);
  const val = decode(ff.value);
  switch (ff.op) {
    case 'EQUAL': return v !== undefined && cmp(v, val) === 0 && (v === null) === (val === null);
    case 'NOT_EQUAL': return v !== undefined && cmp(v, val) !== 0;
    case 'LESS_THAN': return v != null && cmp(v, val) < 0;
    case 'LESS_THAN_OR_EQUAL': return v != null && cmp(v, val) <= 0;
    case 'GREATER_THAN': return v != null && cmp(v, val) > 0;
    case 'GREATER_THAN_OR_EQUAL': return v != null && cmp(v, val) >= 0;
    case 'IN': return val.some(x => cmp(v, x) === 0);
    case 'ARRAY_CONTAINS': return Array.isArray(v) && v.some(x => cmp(x, val) === 0);
  }
  throw new Error('op ' + ff.op);
}

function runQuery(sq) {
  const col = sq.from[0].collectionId;
  let rows = [...docs.entries()].filter(([p]) => p.split('/').length === 2 && p.startsWith(col + '/')).map(([p, d]) => ({ p, d, data: decodeFields(d.fields) }));
  if (sq.where) rows = rows.filter(r => evalFilter(sq.where, r.data, `${ROOT}/${r.p}`));
  for (const o of sq.orderBy || []) {
    if (o.field.fieldPath !== '__name__') rows = rows.filter(r => getField(r.data, o.field.fieldPath) !== undefined);
  }
  if (sq.orderBy) rows.sort((a, b) => {
    for (const o of sq.orderBy) {
      const f = o.field.fieldPath;
      const c = f === '__name__' ? cmp(a.p, b.p) : cmp(getField(a.data, f), getField(b.data, f));
      if (c) return o.direction === 'DESCENDING' ? -c : c;
    }
    return 0;
  });
  if (sq.startAt) {
    const ref = sq.startAt.values[0].referenceValue.split('/documents/')[1];
    rows = rows.filter(r => r.p > ref);
  }
  if (sq.offset) rows = rows.slice(sq.offset);
  if (sq.limit) rows = rows.slice(0, sq.limit);
  return rows;
}

function docJson(p, d) { return { name: `${ROOT}/${p}`, fields: d.fields, updateTime: d.updateTime }; }

function firestore(url, opts) {
  const u = new URL(url);
  const path = decodeURIComponent(u.pathname).split('/documents')[1] || '';
  const method = opts?.method || 'GET';
  const body = opts?.body ? JSON.parse(opts.body) : null;
  const ok = data => new Response(JSON.stringify(data), { status: 200 });
  if (path === ':runQuery') return ok(runQuery(body.structuredQuery).map(r => ({ document: docJson(r.p, r.d) })).concat([{ readTime: now() }]));
  if (path === ':runAggregationQuery') return ok([{ result: { aggregateFields: { n: { integerValue: String(runQuery(body.structuredAggregationQuery.structuredQuery).length) } } } }]);
  if (path === ':batchGet') return ok(body.documents.map(n => { const p = n.split('/documents/')[1]; const d = docs.get(p); return d ? { found: docJson(p, d) } : { missing: n }; }));
  if (path === ':commit') {
    for (const w of body.writes) {
      const p = w.update.name.split('/documents/')[1];
      const d = docs.get(p) || { fields: {} };
      const fields = { ...d.fields };
      for (const f of w.updateMask?.fieldPaths || []) { if (w.update.fields[f]) fields[f] = w.update.fields[f]; else delete fields[f]; }
      for (const t of w.updateTransforms || []) {
        const cur = Number(decode(fields[t.fieldPath]) || 0);
        const n = cur + Number(decode(t.increment));
        fields[t.fieldPath] = Number.isInteger(n) ? { integerValue: String(n) } : { doubleValue: n };
      }
      docs.set(p, { fields, updateTime: now() });
    }
    return ok({ writeResults: [] });
  }
  const p = path.replace(/^\//, '');
  if (method === 'GET') { const d = docs.get(p); return d ? ok(docJson(p, d)) : new Response('{}', { status: 404 }); }
  if (method === 'DELETE') { docs.delete(p); return ok({}); }
  if (method === 'POST') { // create in collection
    const id = 'id' + Math.random().toString(36).slice(2, 12);
    const np = `${p}/${id}`;
    docs.set(np, { fields: body.fields || {}, updateTime: now() });
    return ok(docJson(np, docs.get(np)));
  }
  if (method === 'PATCH') {
    const mask = u.searchParams.getAll('updateMask.fieldPaths');
    const pre = u.searchParams.get('currentDocument.updateTime');
    const ex = docs.get(p);
    if (pre && (!ex || ex.updateTime !== pre)) return new Response(JSON.stringify({ error: { message: 'precondition', status: 'FAILED_PRECONDITION' } }), { status: 400 });
    let fields;
    if (mask.length) {
      fields = { ...(ex?.fields || {}) };
      for (const f of mask) { const k = f.replace(/`/g, ''); if (body.fields[k]) fields[k] = body.fields[k]; else delete fields[k]; }
    } else fields = body.fields || {};
    docs.set(p, { fields, updateTime: now() });
    return ok(docJson(p, docs.get(p)));
  }
  throw new Error('fs ' + method + ' ' + path);
}


export { firestore };
export function seed(path, obj){ docs.set(path, { fields: encodeFields(obj), updateTime: now() }); }
export function read(path){ const d = docs.get(path); return d ? decodeFields(d.fields) : null; }
export function list(prefix){ return [...docs.keys()].filter(k => k.startsWith(prefix + "/") && k.split("/").length === 2); }
