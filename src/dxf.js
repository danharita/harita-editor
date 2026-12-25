/* Reads a DXF drawing into outlines in millimetres, y down.
 * DHDxf.parse(text) -> { contours: [{ pts, closed, line }], guide, units, notes }
 *   closed  a closed shape; `line` marks shapes kept as lines (layer LINES)
 *   guide   the page outline of a file made in this editor (layer GUIDE)
 *   notes   what was in the file and is not in the result
 * Lines, arcs and curves that meet end to end are joined into one outline. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, UNITS = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000, 8: 25.4e-6, 9: 0.0254, 10: 914.4, 13: 0.001, 14: 100 };
  const err = m => Object.assign(new Error(m), { user: true });

  function pairs(text) {
    if (/^AutoCAD Binary DXF/.test(text)) throw err('זה קובץ DXF בינארי. שמרו אותו מחדש כ-DXF רגיל (ASCII).');
    if (/^AC10\d\d/.test(text)) throw err('זה קובץ DWG. שמרו אותו כ-DXF ונסו שוב.');
    const L = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/), out = [];
    for (let i = 0; i + 1 < L.length; i += 2) {
      const c = parseInt(L[i], 10);
      if (!isFinite(c)) { if (!L[i].trim() && i + 2 >= L.length) break; throw err('הקובץ אינו DXF תקין.'); }
      out.push([c, c < 10 ? L[i + 1].trim() : L[i + 1].trim()]);
    }
    if (!out.some(p => p[0] === 0 && p[1] === 'SECTION')) throw err('הקובץ אינו DXF תקין.');
    return out;
  }

  // entity: { type, g: [[code, value]...], kids }
  function entities(P, i, end) {
    const out = [];
    while (i < P.length && !(P[i][0] === 0 && end.includes(P[i][1]))) {
      if (P[i][0] !== 0) { i++; continue; }
      const e = { type: P[i][1], g: [] }; i++;
      while (i < P.length && P[i][0] !== 0) e.g.push(P[i++]);
      if (e.type === 'POLYLINE' || (e.type === 'INSERT' && +val(e, 66, 0) === 1)) {
        e.kids = [];
        while (i < P.length && P[i][1] !== 'SEQEND' && (P[i][1] === 'VERTEX' || P[i][1] === 'ATTRIB')) {
          const v = { type: P[i][1], g: [] }; i++;
          while (i < P.length && P[i][0] !== 0) v.g.push(P[i++]);
          e.kids.push(v);
        }
        if (i < P.length && P[i][1] === 'SEQEND') { i++; while (i < P.length && P[i][0] !== 0) i++; }
      }
      out.push(e);
    }
    return { out, i };
  }
  function val(e, code, def) { for (const p of e.g) if (p[0] === code) return p[1]; return def; }
  const num = (e, code, def) => { const v = parseFloat(val(e, code, def)); return isFinite(v) ? v : (def || 0); };
  const all = (e, code) => e.g.filter(p => p[0] === code).map(p => parseFloat(p[1]) || 0);

  // --- curves -> points; tol is the largest gap from the true curve
  function arc(cx, cy, r, a0, a1, tol) {
    const step = r > tol ? 2 * Math.acos(1 - Math.min(1, tol / r)) : 1, n = 4 * Math.ceil(Math.max(2, Math.min(4000, Math.ceil(Math.abs(a1 - a0) / Math.min(step, 0.35)))) / 4), out = [];
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return out;
  }
  function bulged(vs, closed, tol) {
    const out = [];
    for (let i = 0; i < vs.length; i++) {
      const p = vs[i], q = vs[(i + 1) % vs.length], b = p[2] || 0;
      out.push([p[0], p[1]]);
      if (!b || (i === vs.length - 1 && !closed)) continue;
      const dx = q[0] - p[0], dy = q[1] - p[1], c = Math.hypot(dx, dy);
      if (c < 1e-12) continue;
      const th = 4 * Math.atan(b), r = c / (2 * Math.sin(th / 2)), h = r * Math.cos(th / 2);
      const x = (p[0] + q[0]) / 2 - dy / c * h, y = (p[1] + q[1]) / 2 + dx / c * h, a = Math.atan2(p[1] - y, p[0] - x);
      out.push(...arc(x, y, Math.abs(r), a, a + th, tol).slice(1, -1));
    }
    return out;
  }
  function sample(f, t0, t1, tol) {       // halves until it is flat enough
    const out = [f(t0)];
    const go = (a, A, b, B, d) => {
      const m = (a + b) / 2, M = f(m), q = f(a + (b - a) * 0.27), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy);
      const off = p => (l < 1e-12 ? Math.hypot(p[0] - A[0], p[1] - A[1]) : Math.abs((p[0] - A[0]) * dy - (p[1] - A[1]) * dx) / l);
      if (d < 2 || (d < 14 && Math.max(off(M), off(q)) > tol)) { go(a, A, m, M, d + 1); go(m, M, b, B, d + 1); } else out.push(B);
    };
    go(t0, out[0], t1, f(t1), 0);
    return out;
  }
  function spline(e, tol) {
    const p = num(e, 71, 3), U = all(e, 40), X = all(e, 10), Y = all(e, 20), W = all(e, 41), n = X.length;
    if (n > p && U.length >= n + p + 1) {
      const f = t => {
        let k = p; while (k < n - 1 && t >= U[k + 1]) k++;
        const d = []; for (let j = 0; j <= p; j++) { const i = j + k - p, w = W.length === n ? W[i] : 1; d.push([X[i] * w, Y[i] * w, w]); }
        for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) { const i = j + k - p, s = U[i + p - r + 1] - U[i], a = s ? (t - U[i]) / s : 0; for (let q = 0; q < 3; q++) d[j][q] = (1 - a) * d[j - 1][q] + a * d[j][q]; }
        return [d[p][0] / d[p][2], d[p][1] / d[p][2]];
      };
      const K = [...new Set(U.slice(p, n + 1))].sort((a, b) => a - b), out = [f(K[0])];
      for (let i = 0; i + 1 < K.length; i++) {
        const lim = K[i + 1] - (K[i + 1] - K[i]) * 1e-12;
        const seg = sample(t => f(Math.min(t, i + 2 === K.length ? K[i + 1] : lim)), K[i], K[i + 1], tol); for (let j = 1; j < seg.length; j++) out.push(seg[j]);
      }
      return out;
    }
    const FX = all(e, 11), FY = all(e, 21), F = FX.map((x, i) => [x, FY[i]]);
    if (F.length < 3) return F;
    const out = [F[0]];                   // only points the curve goes through
    for (let i = 0; i + 1 < F.length; i++) {
      const a = F[Math.max(0, i - 1)], b = F[i], c = F[i + 1], d = F[Math.min(F.length - 1, i + 2)];
      out.push(...sample(t => [0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)), 0, 1, tol).slice(1));
    }
    return out;
  }

  const near = (a, b, t) => Math.abs(a[0] - b[0]) <= t && Math.abs(a[1] - b[1]) <= t;

  // loose pieces that meet end to end become one outline
  function join(parts, tol) {
    const grid = new Map(), used = new Uint8Array(parts.length), cell = v => Math.floor(v / (tol * 4));
    const add = (p, i, end) => { const k = cell(p[0]) + ',' + cell(p[1]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([i, end, p]); };
    parts.forEach((c, i) => { add(c[0], i, 0); add(c[c.length - 1], i, 1); });
    const find = p => {
      let best = null, bd = tol;
      const X = cell(p[0]), Y = cell(p[1]);
      for (let x = X - 1; x <= X + 1; x++) for (let y = Y - 1; y <= Y + 1; y++) for (const h of grid.get(x + ',' + y) || []) if (!used[h[0]]) { const d = Math.hypot(h[2][0] - p[0], h[2][1] - p[1]); if (d <= bd) { bd = d; best = h; } }
      return best;
    };
    const out = [];
    for (let i = 0; i < parts.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      let c = parts[i].slice(), shut = false;
      for (let side = 0; side < 2 && !shut; side++) {
        for (;;) {
          if (c.length > 2 && near(c[0], c[c.length - 1], tol)) { shut = true; break; }
          const h = find(c[c.length - 1]);
          if (!h) break;
          used[h[0]] = 1;
          const q = parts[h[0]]; const r = h[1] ? q.slice().reverse() : q;
          for (let j = 1; j < r.length; j++) c.push(r[j]);
        }
        if (!shut) c.reverse();
      }
      if (shut) c.pop();
      out.push({ pts: c, closed: shut && c.length > 2 });
    }
    return out;
  }

  function parse(text) {
    const P = pairs(text), head = {}, layers = {}, blocks = {};
    let ents = [];
    for (let i = 0; i < P.length; i++) {
      if (!(P[i][0] === 0 && P[i][1] === 'SECTION')) continue;
      const name = P[i + 1] && P[i + 1][1]; i += 2;
      if (name === 'HEADER') {
        for (; i < P.length && P[i][0] !== 0; i++) if (P[i][0] === 9 && P[i + 1]) head[P[i][1]] = P[i + 1][1];
      } else if (name === 'TABLES') {
        const r = entities(P, i, ['ENDSEC']); i = r.i;
        for (const e of r.out) if (e.type === 'LAYER') layers[val(e, 2, '')] = { off: num(e, 62, 7) < 0 || (num(e, 70, 0) & 1) === 1 };
      } else if (name === 'BLOCKS') {
        while (i < P.length && !(P[i][0] === 0 && P[i][1] === 'ENDSEC')) {
          if (P[i][0] === 0 && P[i][1] === 'BLOCK') {
            const b = { g: [] }; i++;
            while (i < P.length && P[i][0] !== 0) b.g.push(P[i++]);
            const r = entities(P, i, ['ENDBLK', 'ENDSEC']); i = r.i;
            blocks[val(b, 2, '')] = { x: num(b, 10, 0), y: num(b, 20, 0), ents: r.out };
          } else i++;
        }
      } else if (name === 'ENTITIES') { const r = entities(P, i, ['ENDSEC']); i = r.i; ents = r.out; }
    }
    const unit = UNITS[parseInt(head.$INSUNITS, 10)] || 1, notes = { text: 0, hatch: 0, hidden: new Set(), other: new Set() };
    const guide = [], shapes = [], loose = { 0: [], 1: [] };
    const I = [1, 0, 0, 1, 0, 0], mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
    let count = 0;

    function walk(list, m, layer0, depth) {
      for (const e of list) {
        if (num(e, 67, 0) === 1) continue;                       // paper space: the drawing sheet
        let layer = val(e, 8, '0'); if (layer === '0' && layer0) layer = layer0;
        const up = layer.toUpperCase();
        if (up === 'DEFPOINTS' || up === 'LOGO') continue;
        if (layers[layer] && layers[layer].off) { notes.hidden.add(layer); continue; }
        if (num(e, 60, 0) === 1) continue;
        if (++count > 200000) throw err('הקובץ גדול מדי (יותר מ-200,000 אלמנטים).');
        const M = num(e, 230, 1) < 0 && e.type !== 'LINE' && e.type !== 'ELLIPSE' && e.type !== 'SPLINE' ? mul(m, [-1, 0, 0, 1, 0, 0]) : m;   // drawn from behind
        const sc = unit * Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || unit, tol = 0.003 / sc;
        let pts = null, closed = false;
        if (e.type === 'LINE') pts = [[num(e, 10), num(e, 20)], [num(e, 11), num(e, 21)]];
        else if (e.type === 'CIRCLE') { pts = arc(num(e, 10), num(e, 20), num(e, 40), 0, TAU, tol).slice(0, -1); closed = true; } else if (e.type === 'ARC') {
          const a = num(e, 50) * Math.PI / 180; let b = num(e, 51) * Math.PI / 180; while (b <= a + 1e-12) b += TAU;
          pts = arc(num(e, 10), num(e, 20), num(e, 40), a, b, tol);
        } else if (e.type === 'ELLIPSE') {
          const x = num(e, 10), y = num(e, 20), ax = num(e, 11), ay = num(e, 21), q = num(e, 40, 1) * (num(e, 230, 1) < 0 ? -1 : 1), a = num(e, 41, 0); let b = num(e, 42, TAU); while (b <= a + 1e-12) b += TAU;
          const n = Math.max(12, arc(0, 0, Math.hypot(ax, ay), a, b, tol).length); pts = [];
          for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n, c = Math.cos(t), s = Math.sin(t); pts.push([x + ax * c - ay * q * s, y + ay * c + ax * q * s]); }
          if (b - a > TAU - 1e-6) { pts.pop(); closed = true; }
        } else if (e.type === 'SPLINE') pts = spline(e, tol);
        else if (e.type === 'LWPOLYLINE') {
          const v = []; for (const [c, s] of e.g) { const n = parseFloat(s) || 0; if (c === 10) v.push([n, 0, 0]); else if (v.length && c === 20) v[v.length - 1][1] = n; else if (v.length && c === 42) v[v.length - 1][2] = n; }
          closed = (num(e, 70, 0) & 1) === 1; pts = bulged(v, closed, tol);
        } else if (e.type === 'POLYLINE') {
          const f = num(e, 70, 0); if (f & 80) { notes.other.add('MESH'); continue; }
          closed = (f & 1) === 1;
          pts = bulged(e.kids.filter(v => !(num(v, 70, 0) & 16)).map(v => [num(v, 10), num(v, 20), num(v, 42)]), closed, tol);
        } else if (e.type === 'SOLID' || e.type === 'TRACE' || e.type === '3DFACE') {
          const q = i => [num(e, 10 + i), num(e, 20 + i)], four = val(e, 13, null) != null; closed = true;
          pts = e.type === '3DFACE' ? [q(0), q(1), q(2), q(3)] : four ? [q(0), q(1), q(3), q(2)] : [q(0), q(1), q(2)];
        } else if (e.type === 'INSERT') {
          const b = blocks[val(e, 2, '')]; if (!b || depth > 12) continue;
          const a = num(e, 50, 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), sx = num(e, 41, 1) || 1, sy = num(e, 42, 1) || 1, nc = Math.max(1, num(e, 70, 1)), nr = Math.max(1, num(e, 71, 1));
          for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) {
            const ox = i * num(e, 44, 0), oy = j * num(e, 45, 0);
            walk(b.ents, mul(M, mul([c, s, -s, c, num(e, 10) + ox * c - oy * s, num(e, 20) + ox * s + oy * c], [sx, 0, 0, sy, -b.x * sx, -b.y * sy])), layer, depth + 1);
          }
          continue;
        } else if (/^(TEXT|MTEXT|ATTRIB)$/.test(e.type)) { notes.text++; continue; } else if (e.type === 'HATCH') { notes.hatch++; continue; } else if (e.type === 'POINT' || e.type === 'VIEWPORT' || e.type === 'ATTDEF') continue;
        else { notes.other.add(e.type); continue; }
        pts = pts.map(([x, y]) => [(M[0] * x + M[2] * y + M[4]) * unit, -(M[1] * x + M[3] * y + M[5]) * unit]);
        if (pts.some(p => !isFinite(p[0]) || !isFinite(p[1]))) continue;
        pts = pts.filter((p, i) => !i || !near(p, pts[i - 1], 1e-7));
        if (closed && pts.length > 1 && near(pts[0], pts[pts.length - 1], 1e-7)) pts.pop();
        if (pts.length < 2) continue;
        if (up === 'GUIDE') { guide.push({ pts, closed }); continue; }
        const line = up === 'LINES';
        if (closed && pts.length > 2) shapes.push({ pts, closed: true, line }); else loose[line ? 1 : 0].push(pts);
      }
    }
    walk(ents, I, '', 0);
    for (const l of [0, 1]) for (const c of join(loose[l], 0.02)) shapes.push(Object.assign(c, { line: !!l }));
    return { contours: shapes, guide, units: UNITS[parseInt(head.$INSUNITS, 10)] ? unit : 0, notes: { text: notes.text, hatch: notes.hatch, hidden: [...notes.hidden], other: [...notes.other] } };
  }
  const api = { parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.DHDxf = api;
}());
