/*
 * EngraveEngine — turns text and symbols into engraving outlines (mm),
 * and writes DXF (R12) and SVG. The same outlines drive the on-screen
 * preview, so what the customer sees is exactly what gets engraved.
 *
 * Coordinates: millimetres, Y pointing down, origin = top-left of the
 * engraving area. The DXF writer flips Y and moves the origin.
 *
 * Dependencies (passed to init): opentype.js, bidi-js factory, clipper-lib.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EngraveEngine = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  let opentype = null, bidi = null, ClipperLib = null;
  const fonts = {};
  const TOL = 0.02;       // max deviation when flattening curves (mm)
  const SCALE = 10000;    // Clipper works in integers: 1 unit = 0.0001 mm

  // Niqqud / cantillation, emoji, variation selectors and joiners are not engraved.
  const FORBIDDEN_RE = /[֑-ׇ]|[\u{1F000}-\u{1FAFF}]|[☀-➿]|[️‍]/u;
  // Invisible direction marks that come in with copy/paste — removed silently.
  const BIDI_CTRL_RE = /[‎‏‪-‮⁦-⁩]/g;
  const RTL_RE = /[֐-׿יִ-ﭏ؀-ۿ]/;
  const LTR_RE = /[A-Za-zÀ-ɏͰ-ϿЀ-ԯ]/;
  // Arabic letters change shape by their neighbours, so they go through a real
  // shaper (HarfBuzz), given with setShaper. Without one they count as missing.
  const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFC]/;
  let shaper = null;   // (fontId, text) -> [{ gid, dx, dy, ax }] in visual order, font units
  function setShaper(fn) { shaper = fn; }

  function init(deps) {
    opentype = deps.opentype;
    bidi = deps.bidiFactory();
    ClipperLib = deps.ClipperLib;
  }

  // Some fonts ship a GDEF table opentype.js can't read ("ClassDef format
  // must be 1 or 2"). GDEF only holds glyph classes for GPOS/GSUB, so on a
  // parse error the table is renamed in the font directory and parsing is
  // retried without it.
  function hideTable(buf, tag) {
    const copy = buf.slice(0);
    const v = new DataView(copy);
    const n = v.getUint16(4);
    for (let i = 0; i < n; i++) {
      const at = 12 + i * 16;
      const t = String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
      if (t === tag) { for (let j = 0; j < 4; j++) v.setUint8(at + j, 'xxxx'.charCodeAt(j)); return copy; }
    }
    return null;
  }

  function loadFont(id, arrayBuffer) {
    try {
      fonts[id] = opentype.parse(arrayBuffer);
    } catch (e) {
      const patched = hideTable(arrayBuffer, 'GDEF');
      if (!patched) throw e;
      fonts[id] = opentype.parse(patched);
    }
    return fonts[id];
  }

  // Hebrew pairs are used only in fonts made for it, so older designs in the
  // other fonts keep their exact spacing.
  const rtlKern = new Set();
  function useRtlKern(id) { rtlKern.add(id); }

  function hasFont(id) { return !!fonts[id]; }

  function getFont(id) {
    const f = fonts[id];
    if (!f) throw new Error('Font not loaded: ' + id);
    return f;
  }

  // ---------------------------------------------------------------- text checks

  function checkChars(text, font) {
    const missing = new Set(), forbidden = new Set();
    for (const ch of text) {
      if (ch === '\n') continue;
      if (FORBIDDEN_RE.test(ch)) { forbidden.add(ch); continue; }
      if (ch === ' ') continue;
      if (font.charToGlyphIndex(ch) === 0 || (!shaper && ARABIC_RE.test(ch))) missing.add(ch);
    }
    return { missing: [...missing], forbidden: [...forbidden] };
  }

  function cleanText(text) {
    return String(text || '')
      .normalize('NFC')
      .replace(/\r/g, '')
      .replace(BIDI_CTRL_RE, '');
  }

  function stripForbidden(text) {
    return [...text].filter(ch => !FORBIDDEN_RE.test(ch)).join('');
  }

  // First strong character decides the line direction (same rule as
  // CSS `unicode-bidi: plaintext`, which the text box uses). Lines with no
  // letters at all (only digits) fall back to right-to-left.
  function baseDir(line) {
    for (const ch of line) {
      if (RTL_RE.test(ch)) return 'rtl';
      if (LTR_RE.test(ch)) return 'ltr';
    }
    return 'rtl';
  }

  // Returns the line as visual runs (left to right on screen), each run
  // tagged with its direction. Mirrored characters such as ( ) are swapped.
  function visualRuns(line) {
    const dir = baseDir(line);
    const emb = bidi.getEmbeddingLevels(line, dir);
    const levels = emb.levels;
    const chars = line.split('');
    bidi.getMirroredCharactersMap(line, levels).forEach((c, i) => { chars[i] = c; });
    const order = chars.map((_, i) => i);
    bidi.getReorderSegments(line, emb).forEach(([s, e]) => {
      const part = order.slice(s, e + 1).reverse();
      order.splice(s, e - s + 1, ...part);
    });
    const runs = [];
    for (const idx of order) {
      const rtl = (levels[idx] & 1) === 1;
      const last = runs[runs.length - 1];
      if (last && last.rtl === rtl) { last.text += chars[idx]; last.raw += line[idx]; }
      else runs.push({ rtl, text: chars[idx], raw: line[idx] });
    }
    return runs;
  }

  // ------------------------------------------------------------- curve flattening

  // Wang's formula: number of equal parameter steps that keeps a Bezier
  // within `tol` of its chords.
  function wangSteps(pts, deg, tol) {
    let m = 0;
    for (let i = 0; i + 2 < pts.length; i++) {
      const ddx = pts[i + 2][0] - 2 * pts[i + 1][0] + pts[i][0];
      const ddy = pts[i + 2][1] - 2 * pts[i + 1][1] + pts[i][1];
      m = Math.max(m, Math.hypot(ddx, ddy));
    }
    return Math.max(1, Math.min(256, Math.ceil(Math.sqrt(deg * (deg - 1) * m / (8 * tol)))));
  }

  function flattenCommands(cmds, tol) {
    const polys = [];
    let cur = null, sx = 0, sy = 0, px = 0, py = 0;
    const close = () => { if (cur && cur.length > 2) polys.push(cur); cur = null; };
    for (const c of cmds) {
      switch (c.type) {
        case 'M':
          close();
          cur = [[c.x, c.y]]; sx = px = c.x; sy = py = c.y;
          break;
        case 'L':
          if (!cur) cur = [[px, py]];
          cur.push([c.x, c.y]); px = c.x; py = c.y;
          break;
        case 'Q': {
          if (!cur) cur = [[px, py]];
          const n = wangSteps([[px, py], [c.x1, c.y1], [c.x, c.y]], 2, tol);
          for (let i = 1; i <= n; i++) {
            const t = i / n, u = 1 - t;
            cur.push([u * u * px + 2 * u * t * c.x1 + t * t * c.x,
                      u * u * py + 2 * u * t * c.y1 + t * t * c.y]);
          }
          px = c.x; py = c.y;
          break;
        }
        case 'C': {
          if (!cur) cur = [[px, py]];
          const n = wangSteps([[px, py], [c.x1, c.y1], [c.x2, c.y2], [c.x, c.y]], 3, tol);
          for (let i = 1; i <= n; i++) {
            const t = i / n, u = 1 - t;
            cur.push([u * u * u * px + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x,
                      u * u * u * py + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y]);
          }
          px = c.x; py = c.y;
          break;
        }
        case 'Z':
          close(); px = sx; py = sy;
          break;
      }
    }
    close();
    // drop a repeated closing point
    for (const p of polys) {
      const a = p[0], b = p[p.length - 1];
      if (Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9) p.pop();
    }
    return polys;
  }

  // ------------------------------------------------------------------ geometry

  function toClipper(polys) {
    return polys.map(p => p.map(([x, y]) => ({ X: Math.round(x * SCALE), Y: Math.round(y * SCALE) })));
  }

  function fromClipper(paths) {
    return paths.map(p => p.map(pt => [pt.X / SCALE, pt.Y / SCALE]));
  }

  // Merges overlapping shapes into clean outlines (outer contours + holes,
  // no overlaps), so the laser's fill never leaves gaps where shapes cross.
  function union(polys, fillRule) {
    if (!polys.length) return [];
    const c = new ClipperLib.Clipper();
    c.AddPaths(toClipper(polys), ClipperLib.PolyType.ptSubject, true);
    const sol = new ClipperLib.Paths();
    const ft = fillRule === 'evenodd' ? ClipperLib.PolyFillType.pftEvenOdd : ClipperLib.PolyFillType.pftNonZero;
    c.Execute(ClipperLib.ClipType.ctUnion, sol, ft, ft);
    const cleaned = ClipperLib.Clipper.CleanPolygons(sol, 0.001 * SCALE);
    return fromClipper(cleaned).filter(p => p.length > 2);
  }

  function translate(polys, dx, dy) {
    return polys.map(p => p.map(([x, y]) => [x + dx, y + dy]));
  }

  function scalePolys(polys, s) {
    return polys.map(p => p.map(([x, y]) => [x * s, y * s]));
  }

  function bbox(polys) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of polys) for (const [x, y] of p) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x0 === Infinity) return null;
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }

  function polysToPathD(polys, digits) {
    const d = digits == null ? 3 : digits;
    return polys.map(p => 'M' + p.map(([x, y]) => x.toFixed(d) + ' ' + y.toFixed(d)).join('L') + 'Z').join('');
  }

  // ---------------------------------------------------------------------- text

  function letterHeight(font, sizeMm) {
    for (const ch of ['ה', 'H', 'ם', 'E', 'ا']) {
      const gi = font.charToGlyphIndex(ch);
      if (gi) {
        const b = font.glyphs.get(gi).getBoundingBox();
        if (b && b.y2 > b.y1) return (b.y2 - Math.max(0, b.y1)) / font.unitsPerEm * sizeMm;
      }
    }
    return 0.7 * sizeMm;
  }

  const arcInside = a => (a.fit ? a.fit === 'in' : a.side === 'bottom');

  /**
   * Lays out a text box. Returns outlines centred on (0,0) — the layout
   * centre, which stays put while the customer types.
   * opts: { text, fontId, sizeMm, align: 'right'|'center'|'left', lineSpacing,
   *   letterSpacing: extra gap after each letter, as a part of the letter size
   *   (not in Arabic, whose letters are joined) }
   */
  function layoutText(opts) {
    const font = getFont(opts.fontId);
    const size = opts.sizeMm;
    const ls = opts.lineSpacing || 1.15;
    const align = opts.align || 'center';
    const raw = cleanText(opts.text);
    const chk = checkChars(raw, font);
    const text = stripForbidden(raw);
    const lines = text.split('\n');
    const lh = size * ls;
    // opts.gaps: { i: extra } - more (or less) room between line i and the one under it,
    // in letter sizes, on top of the even spacing
    const G = opts.gaps || {}, yOf = []; { let e = 0; lines.forEach((l, i) => { yOf.push(i * lh + e * size); e += Number(G[i]) || 0; }); }
    const gap = size * (opts.letterSpacing || 0);
    const asc = font.ascender / font.unitsPerEm * size;
    const desc = font.descender / font.unitsPerEm * size; // negative

    const laid = lines.map(line => {
      let x = 0, gaps = 0;
      const parts = [];
      if (line.length) {
        for (const r of visualRuns(line)) {
          if (r.rtl && shaper && ARABIC_RE.test(r.raw)) {
            // back to the order it was typed in; the shaper returns it as drawn
            const k = size / font.unitsPerEm;
            for (const g of shaper(opts.fontId, r.raw.split('').reverse().join(''))) {
              parts.push({ path: font.glyphs.get(g.gid).getPath(x + g.dx * k, -g.dy * k, size), m: x + g.ax * k / 2 });
              x += g.ax * k;
            }
            continue;
          }
          if (r.rtl && rtlKern.has(opts.fontId)) {
            // our own Hebrew font brings its spacing pairs, stored (right, left)
            // as in every Hebrew font; r.text is already in drawing order
            const k = size / font.unitsPerEm, gl = [...r.text].map(c => font.charToGlyph(c));
            gl.forEach((g, i) => {
              parts.push({ path: g.getPath(x, 0, size), m: x + g.advanceWidth * k / 2 });
              x += (g.advanceWidth + (gl[i + 1] ? font.getKerningValue(gl[i + 1], g) : 0)) * k + gap; gaps++;
            });
            continue;
          }
          if (opts.arc || gap) {
            let n = 0;
            const each = q => { const a = []; n = 0; font.forEachGlyph(r.text, x, 0, size, q, (g, gx, gy, gs) => { const at = gx + n * gap; a.push({ path: g.getPath(at, gy, gs), m: at + (g.advanceWidth || 0) / font.unitsPerEm * gs / 2 }); if (g.advanceWidth) n++; }); return a; };
            let q = { kerning: !r.rtl, features: { liga: !r.rtl, rlig: !r.rtl } }, a;
            try { a = each(q); } catch (e) { q = { kerning: false, features: { liga: false, rlig: false } }; a = each(q); }
            parts.push(...a);
            x += font.getAdvanceWidth(r.text, size, q) + n * gap; gaps += n;
            continue;
          }
          let o = { kerning: !r.rtl, features: { liga: !r.rtl, rlig: !r.rtl } }, path;
          // some fonts hold ligature tables opentype.js can't read and throws on:
          // the same letters are drawn without joining them
          try { path = font.getPath(r.text, x, 0, size, o); } catch (e) {
            o = { kerning: false, features: { liga: false, rlig: false } };
            path = font.getPath(r.text, x, 0, size, o);
          }
          parts.push({ path });
          x += font.getAdvanceWidth(r.text, size, o);
        }
      }
      return { parts, width: gaps ? x - gap : x };
    });

    const maxW = laid.reduce((m, l) => Math.max(m, l.width), 0);
    const top = -asc;
    const bottom = yOf[lines.length - 1] - desc;
    const yShift = -(top + bottom) / 2;

    let polys = [];
    // Text round a circle. opts.arc: { d, side, fit, deg } - d is the diameter
    // of the circle in mm; side 'top' reads along the upper half with the
    // letters pointing out, 'bottom' along the lower half, upright; deg turns
    // it all clockwise. (0, 0) is the centre of the circle.
    // fit 'in': all of the text is inside the circle and touches it.
    // fit 'out': outside it; at the top the letters stand on the circle by
    // their base line, at the bottom their highest point touches it.
    // Left out: 'out' at the top, 'in' at the bottom. Each letter is turned
    // whole, never bent; the spacing is true at half the letter height.
    if (opts.arc) {
      const up = opts.arc.side !== 'bottom', inside = arcInside(opts.arc), half = letterHeight(font, size) / 2;
      const t0 = (opts.arc.deg || 0) * Math.PI / 180, want = opts.arc.d / 2, n = laid.length;
      const flat = laid.map(l => l.parts.map(p => ({ m: p.m, polys: flattenCommands(p.path.commands, TOL) })));
      const draw = base => {
        const out = [];
        laid.forEach((l, i) => {
          const R = Math.max(0.5, base + (up ? yOf[n - 1] - yOf[i] : yOf[i])), Rs = Math.max(0.5, up ? R + half : R - half);
          for (const part of flat[i]) {
            const a = (part.m - l.width / 2) / Rs, th = (up ? a : -a) + t0, c = Math.cos(th), sn = Math.sin(th), y0 = up ? -R : R;
            for (const poly of part.polys) out.push(poly.map(([x, y]) => { const X = x - part.m, Y = y + y0; return [X * c - Y * sn, X * sn + Y * c]; }));
          }
        });
        return out;
      };
      let base = want;
      polys = draw(base);
      if (inside || !up) {              // move until the ink itself touches the circle
        for (let k = 0; k < 8; k++) {
          let edge = inside ? 0 : Infinity;
          for (const p of polys) for (const [x, y] of p) { const q = Math.hypot(x, y); edge = inside ? Math.max(edge, q) : Math.min(edge, q); }
          if (!edge || !isFinite(edge) || Math.abs(want - edge) < 0.0005) break;
          base += want - edge; polys = draw(base);
        }
      }
    } else laid.forEach((l, i) => {
      const dx = align === 'center' ? -l.width / 2 : align === 'right' ? maxW / 2 - l.width : -maxW / 2;
      const dy = yOf[i] + yShift;
      for (const part of l.parts) {
        const fl = flattenCommands(part.path.commands, TOL);
        for (const poly of fl) polys.push(poly.map(([x, y]) => [x + dx, y + dy]));
      }
    });
    polys = union(polys, 'nonzero');

    return {
      polys,
      ink: bbox(polys),
      layoutW: maxW,
      layoutH: bottom - top,
      lines: lines.length,
      missing: chk.missing,
      forbidden: chk.forbidden,
      letterHeightMm: letterHeight(font, size),
    };
  }

  // ------------------------------------------------------------------- symbols

  // Parses an SVG path `d` string into absolute M/L/C/Q/Z commands.
  // Supports M L H V C S Q T A Z, absolute and relative.
  function parsePathD(d) {
    const tokens = String(d).match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
    const out = [];
    let i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, lcx = null, lcy = null, lqx = null, lqy = null;
    const num = () => parseFloat(tokens[i++]);
    const isCmd = t => /^[A-Za-z]$/.test(t);
    while (i < tokens.length) {
      if (isCmd(tokens[i])) cmd = tokens[i++];
      else if (cmd === null) throw new Error('Bad path data');
      const rel = cmd === cmd.toLowerCase();
      const C = cmd.toUpperCase();
      if (C !== 'C' && C !== 'S') { lcx = lcy = null; }
      if (C !== 'Q' && C !== 'T') { lqx = lqy = null; }
      switch (C) {
        case 'M': {
          let nx = num(), ny = num();
          if (rel) { nx += x; ny += y; }
          x = sx = nx; y = sy = ny;
          out.push({ type: 'M', x, y });
          cmd = rel ? 'l' : 'L';
          break;
        }
        case 'L': {
          let nx = num(), ny = num();
          if (rel) { nx += x; ny += y; }
          x = nx; y = ny; out.push({ type: 'L', x, y });
          break;
        }
        case 'H': { let nx = num(); if (rel) nx += x; x = nx; out.push({ type: 'L', x, y }); break; }
        case 'V': { let ny = num(); if (rel) ny += y; y = ny; out.push({ type: 'L', x, y }); break; }
        case 'C': {
          let x1 = num(), y1 = num(), x2 = num(), y2 = num(), nx = num(), ny = num();
          if (rel) { x1 += x; y1 += y; x2 += x; y2 += y; nx += x; ny += y; }
          out.push({ type: 'C', x1, y1, x2, y2, x: nx, y: ny });
          lcx = x2; lcy = y2; x = nx; y = ny;
          break;
        }
        case 'S': {
          let x2 = num(), y2 = num(), nx = num(), ny = num();
          if (rel) { x2 += x; y2 += y; nx += x; ny += y; }
          const x1 = lcx === null ? x : 2 * x - lcx, y1 = lcy === null ? y : 2 * y - lcy;
          out.push({ type: 'C', x1, y1, x2, y2, x: nx, y: ny });
          lcx = x2; lcy = y2; x = nx; y = ny;
          break;
        }
        case 'Q': {
          let x1 = num(), y1 = num(), nx = num(), ny = num();
          if (rel) { x1 += x; y1 += y; nx += x; ny += y; }
          out.push({ type: 'Q', x1, y1, x: nx, y: ny });
          lqx = x1; lqy = y1; x = nx; y = ny;
          break;
        }
        case 'T': {
          let nx = num(), ny = num();
          if (rel) { nx += x; ny += y; }
          const x1 = lqx === null ? x : 2 * x - lqx, y1 = lqy === null ? y : 2 * y - lqy;
          out.push({ type: 'Q', x1, y1, x: nx, y: ny });
          lqx = x1; lqy = y1; x = nx; y = ny;
          break;
        }
        case 'A': {
          const rx = num(), ry = num(), rot = num(), large = num(), sweep = num();
          let nx = num(), ny = num();
          if (rel) { nx += x; ny += y; }
          for (const c of arcToCubics(x, y, rx, ry, rot, large, sweep, nx, ny)) out.push(c);
          x = nx; y = ny;
          break;
        }
        case 'Z':
          out.push({ type: 'Z' }); x = sx; y = sy;
          break;
        default:
          throw new Error('Unsupported path command ' + cmd);
      }
    }
    return out;
  }

  // SVG elliptical arc -> cubic Beziers (SVG spec, appendix F.6).
  function arcToCubics(x1, y1, rx, ry, phiDeg, fa, fs, x2, y2) {
    if (rx === 0 || ry === 0) return [{ type: 'L', x: x2, y: y2 }];
    rx = Math.abs(rx); ry = Math.abs(ry);
    const phi = phiDeg * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
    let lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    let co = Math.sqrt(Math.max(0, num / den));
    if (fa === fs) co = -co;
    const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
    const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => {
      const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      return a;
    };
    const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI;
    if (fs && dt < 0) dt += 2 * Math.PI;
    const segs = Math.ceil(Math.abs(dt) / (Math.PI / 2));
    const out = [];
    const step = dt / segs, k = 4 / 3 * Math.tan(step / 4);
    let t = t1;
    const pt = (tt) => [cx + rx * Math.cos(tt) * cos - ry * Math.sin(tt) * sin,
                        cy + rx * Math.cos(tt) * sin + ry * Math.sin(tt) * cos];
    const der = (tt) => [-rx * Math.sin(tt) * cos - ry * Math.cos(tt) * sin,
                         -rx * Math.sin(tt) * sin + ry * Math.cos(tt) * cos];
    for (let i = 0; i < segs; i++) {
      const ta = t, tb = t + step;
      const pa = pt(ta), pb = pt(tb), da = der(ta), db = der(tb);
      out.push({ type: 'C',
        x1: pa[0] + k * da[0], y1: pa[1] + k * da[1],
        x2: pb[0] - k * db[0], y2: pb[1] - k * db[1],
        x: pb[0], y: pb[1] });
      t = tb;
    }
    // land exactly on the end point
    const last = out[out.length - 1]; last.x = x2; last.y = y2;
    return out;
  }

  /**
   * Symbol outlines, scaled to widthMm and centred on (0,0).
   * sym: { d: string | string[], fillRule?: 'nonzero'|'evenodd' }
   */
  function layoutSymbol(sym, widthMm) {
    const ds = Array.isArray(sym.d) ? sym.d : [sym.d];
    let polys = [];
    // each sub-path is merged on its own first, so its own fill rule applies
    for (const d of ds) {
      const fl = flattenCommands(parsePathD(d), 0.05);
      polys.push(...union(fl, sym.fillRule || 'nonzero'));
    }
    polys = union(polys, 'nonzero');
    const b = bbox(polys);
    if (!b || b.w === 0) return { polys: [], ink: null };
    // flatten again at the final scale for accurate curves
    const s = widthMm / b.w;
    let fine = [];
    for (const d of ds) {
      const cmds = parsePathD(d).map(c => {
        const o = { type: c.type };
        for (const k of ['x', 'y', 'x1', 'y1', 'x2', 'y2']) if (k in c) o[k] = (c[k] - (k[0] === 'x' ? b.cx : b.cy)) * s;
        return o;
      });
      fine.push(...union(flattenCommands(cmds, TOL), sym.fillRule || 'nonzero'));
    }
    fine = union(fine, 'nonzero');
    return { polys: fine, ink: bbox(fine) };
  }

  // ----------------------------------------------------------------- writers

  function areaOutline(area) {
    if (area.shape === 'ellipse') {
      const n = 180, pts = [];
      for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * i / n;
        pts.push([area.w / 2 + area.w / 2 * Math.cos(a), area.h / 2 + area.h / 2 * Math.sin(a)]);
      }
      return pts;
    }
    return [[0, 0], [area.w, 0], [area.w, area.h], [0, area.h]];
  }

  /**
   * DXF R12, millimetres. Each outline is a closed POLYLINE on layer ENGRAVE.
   * opt.origin: 'center' (0,0 = centre of the area) or 'corner'
   * (0,0 = bottom-left corner of the area). opt.guide adds the area outline
   * on layer GUIDE (hide it before engraving). opt.marks: [{x0,y0,x1,y1}] in
   * area mm — frames on layer LOGO marking where a customer image goes (the
   * designer places the prepared logo there; not for engraving).
   * opt.zones: [{x,y,w,h}] in area mm — when a surface has several engraving
   * zones, the guide outlines each zone instead of the whole area.
   */
  function toDXF(polys, area, opt) {
    const o = opt || {};
    const center = o.origin !== 'corner';
    const tx = x => center ? x - area.w / 2 : x;
    const ty = y => center ? area.h / 2 - y : area.h - y;
    const L = [];
    const w = (code, val) => { L.push(String(code)); L.push(String(val)); };
    const f = v => (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4);

    const marks = (o.marks || []).map(m => [[m.x0, m.y0], [m.x1, m.y0], [m.x1, m.y1], [m.x0, m.y1]]);
    // several engraving zones on one surface: the guide outlines each zone
    const guides = (o.zones && o.zones.length > 1)
      ? o.zones.map(z => [[z.x, z.y], [z.x + z.w, z.y], [z.x + z.w, z.y + z.h], [z.x, z.y + z.h]])
      : [areaOutline(area)];
    // opt.lines: [[points, closed]] - drawn as they are, on layer LINES
    const lines = o.lines || [];
    const all = polys.slice().concat(marks, lines.map(l => l[0]));
    if (o.guide) for (const g of guides) all.push(g);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of all) for (const [x, y] of p) {
      const X = tx(x), Y = ty(y);
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
    }
    if (x0 === Infinity) { x0 = y0 = x1 = y1 = 0; }

    w(0, 'SECTION'); w(2, 'HEADER');
    w(9, '$ACADVER'); w(1, 'AC1009');
    w(9, '$INSUNITS'); w(70, 4);
    w(9, '$MEASUREMENT'); w(70, 1);
    w(9, '$EXTMIN'); w(10, f(x0)); w(20, f(y0)); w(30, f(0));
    w(9, '$EXTMAX'); w(10, f(x1)); w(20, f(y1)); w(30, f(0));
    w(0, 'ENDSEC');

    w(0, 'SECTION'); w(2, 'TABLES');
    w(0, 'TABLE'); w(2, 'LTYPE'); w(70, 1);
    w(0, 'LTYPE'); w(2, 'CONTINUOUS'); w(70, 0); w(3, 'Solid line'); w(72, 65); w(73, 0); w(40, f(0));
    w(0, 'ENDTAB');
    w(0, 'TABLE'); w(2, 'LAYER'); w(70, 1 + (o.guide ? 1 : 0) + (marks.length ? 1 : 0) + (lines.length ? 1 : 0));
    w(0, 'LAYER'); w(2, 'ENGRAVE'); w(70, 0); w(62, 7); w(6, 'CONTINUOUS');
    if (o.guide) { w(0, 'LAYER'); w(2, 'GUIDE'); w(70, 0); w(62, 1); w(6, 'CONTINUOUS'); }
    if (marks.length) { w(0, 'LAYER'); w(2, 'LOGO'); w(70, 0); w(62, 5); w(6, 'CONTINUOUS'); }
    if (lines.length) { w(0, 'LAYER'); w(2, 'LINES'); w(70, 0); w(62, 3); w(6, 'CONTINUOUS'); }
    w(0, 'ENDTAB');
    w(0, 'ENDSEC');

    const poly = (pts, layer, color, open) => {
      w(0, 'POLYLINE'); w(8, layer); w(62, color); w(66, 1);
      w(10, f(0)); w(20, f(0)); w(30, f(0)); w(70, open ? 0 : 1);
      for (const [x, y] of pts) {
        w(0, 'VERTEX'); w(8, layer); w(10, f(tx(x))); w(20, f(ty(y))); w(30, f(0));
      }
      w(0, 'SEQEND'); w(8, layer);
    };

    w(0, 'SECTION'); w(2, 'ENTITIES');
    for (const p of polys) poly(p, 'ENGRAVE', 7);
    for (const l of lines) poly(l[0], 'LINES', 3, !l[1]);
    if (o.guide) for (const g of guides) poly(g, 'GUIDE', 1);
    for (const m of marks) poly(m, 'LOGO', 5);
    w(0, 'ENDSEC');
    w(0, 'EOF');
    return L.join('\r\n') + '\r\n';
  }

  /** SVG in millimetres. Origin is always the top-left of the area. */
  function toSVG(polys, area, opt) {
    const o = opt || {};
    const d = polysToPathD(polys, 4);
    let guide = '';
    if (o.guide && o.zones && o.zones.length > 1) {
      guide = `\n  <g id="GUIDE" fill="none" stroke="#ff0000" stroke-width="0.1">${o.zones.map(z => `<rect x="${(+z.x).toFixed(3)}" y="${(+z.y).toFixed(3)}" width="${(+z.w).toFixed(3)}" height="${(+z.h).toFixed(3)}"/>`).join('')}</g>`;
    } else if (o.guide) {
      guide = area.shape === 'ellipse'
        ? `<ellipse cx="${area.w / 2}" cy="${area.h / 2}" rx="${area.w / 2}" ry="${area.h / 2}"/>`
        : `<rect x="0" y="0" width="${area.w}" height="${area.h}"/>`;
      guide = `\n  <g id="GUIDE" fill="none" stroke="#ff0000" stroke-width="0.1">${guide}</g>`;
    }
    if ((o.marks || []).length) {
      guide += `\n  <g id="LOGO" fill="none" stroke="#0050ff" stroke-width="0.2" stroke-dasharray="1 0.6">${o.marks.map(m => `<rect x="${(+m.x0).toFixed(3)}" y="${(+m.y0).toFixed(3)}" width="${(m.x1 - m.x0).toFixed(3)}" height="${(m.y1 - m.y0).toFixed(3)}"/>`).join('')}</g>`;
    }
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${area.w}mm" height="${area.h}mm" viewBox="0 0 ${area.w} ${area.h}">
  <g id="ENGRAVE"><path d="${d}" fill="#000000" fill-rule="evenodd"/></g>${(o.lines || []).length ? `\n  <g id="LINES"><path d="${o.lines.map(l => 'M' + l[0].map(q => q[0].toFixed(4) + ' ' + q[1].toFixed(4)).join('L') + (l[1] ? 'Z' : '')).join('')}" fill="none" stroke="#00a000" stroke-width="0.1"/></g>` : ''}${guide}
</svg>
`;
  }

  return {
    init, loadFont, hasFont, getFont, layoutText, layoutSymbol, union, translate, scalePolys,
    useRtlKern, bbox, polysToPathD, toDXF, toSVG, parsePathD, flattenCommands, visualRuns, checkChars,
    cleanText, baseDir, setShaper,
  };
}));
