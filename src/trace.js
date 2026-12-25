/*
 * Tracing a picture into engraving outlines, for the workshop's design page.
 * Marching squares on the grey levels, so the edges come out smoother than the
 * pixels. Dark parts become closed outlines: outer one way, holes the other.
 */
(function () {
  'use strict';
  // canvas -> { g: grey levels (0 dark), W, H, otsu, darkBg }
  function grey(c) {
    const W = c.width, H = c.height, p = c.getContext('2d').getImageData(0, 0, W, H).data, g = new Float32Array(W * H), hist = new Float64Array(256);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) { const v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; g[j] = v; hist[v | 0]++; }
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let wb = 0, sb = 0, best = -1, lo = 127, hi = 127;
    for (let i = 0; i < 255; i++) {
      wb += hist[i]; if (!wb) continue; const wf = g.length - wb; if (!wf) break;
      sb += i * hist[i]; const d = sb / wb - (sum - sb) / wf, v = wb * wf * d * d;
      if (v > best * (1 + 1e-9)) { best = v; lo = hi = i; } else if (v >= best * (1 - 1e-9)) hi = i;
    }
    let e = 0, n = 0;                      // what the picture's rim looks like
    for (let x = 0; x < W; x++) { e += g[x] + g[(H - 1) * W + x]; n += 2; }
    for (let y = 0; y < H; y++) { e += g[y * W] + g[y * W + W - 1]; n += 2; }
    return { g, W, H, otsu: (lo + hi) / 2 + 0.5, darkBg: e / n < 90 };
  }
  function simplify(P, eps) {              // Douglas-Peucker on a closed outline
    const n = P.length; if (n < 8) return P;
    let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = (P[i][0] - P[0][0]) ** 2 + (P[i][1] - P[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
    const Q = P.concat([P[0]]), keep = new Uint8Array(n + 1), st = [[0, far], [far, n]]; keep[0] = keep[far] = keep[n] = 1;
    while (st.length) {
      const [a, b] = st.pop(), ax = Q[a][0], ay = Q[a][1], dx = Q[b][0] - ax, dy = Q[b][1] - ay, L = Math.hypot(dx, dy) || 1e-9;
      let m = -1, md = eps; for (let i = a + 1; i < b; i++) { const d = Math.abs((Q[i][0] - ax) * dy - (Q[i][1] - ay) * dx) / L; if (d > md) { md = d; m = i; } }
      if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); }
    }
    const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(P[i]); return o;
  }
  // outlines in units of the picture's width, centred on (0, 0)
  function trace(t, level, invert) {
    const W = t.W + 2, H = t.H + 2, f = new Float32Array(W * H).fill(255);        // a white rim closes every outline
    for (let y = 0; y < t.H; y++) for (let x = 0; x < t.W; x++) { const v = t.g[y * t.W + x]; f[(y + 1) * W + x + 1] = invert ? 255 - v : v; }
    const L = Math.min(250, Math.max(5, invert ? 255 - level : level)) + 0.013, N = W * H, next = new Int32Array(2 * N).fill(-1);
    // an edge's number: horizontal = its left point, vertical = N + its top point
    const link = (a, b) => { next[a] = b; };
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x, a = f[i], b = f[i + 1], c = f[i + W + 1], d = f[i + W], k = (a < L ? 8 : 0) | (b < L ? 4 : 0) | (c < L ? 2 : 0) | (d < L ? 1 : 0);
      if (!k || k === 15) continue;
      const T = i, R = N + i + 1, B = i + W, F = N + i;                            // top, right, bottom, left
      switch (k) {                                                                 // ink on the right hand of the walk
        case 1: link(B, F); break; case 2: link(R, B); break; case 3: link(R, F); break; case 4: link(T, R); break;
        case 6: link(T, B); break; case 7: link(T, F); break; case 8: link(F, T); break; case 9: link(B, T); break;
        case 11: link(R, T); break; case 12: link(F, R); break; case 13: link(B, R); break; case 14: link(F, B); break;
        case 5: if ((a + b + c + d) / 4 < L) { link(T, F); link(B, R); } else { link(T, R); link(B, F); } break;
        case 10: if ((a + b + c + d) / 4 < L) { link(R, T); link(F, B); } else { link(F, T); link(R, B); } break;
      }
    }
    const pt = e => { if (e < N) { const u = f[e], v = f[e + 1]; return [e % W + (L - u) / (v - u), (e / W) | 0]; } e -= N; const u = f[e], v = f[e + W]; return [e % W, ((e / W) | 0) + (L - u) / (v - u)]; };
    const out = [], S = 1 / t.W, ox = W / 2 - 0.5, oy = H / 2 - 0.5;
    for (let s = 0; s < 2 * N; s++) {
      if (next[s] < 0) continue;
      let P = [], e = s; while (next[e] >= 0) { P.push(pt(e)); const q = next[e]; next[e] = -1; e = q; }
      if (P.length < 6) continue;
      let A = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) A += P[j][0] * P[i][1] - P[i][0] * P[j][1];
      if (Math.abs(A) / 2 < 7) continue;                                           // specks
      for (let r = 0; r < 2; r++) P = P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
      P = simplify(P, 0.22);
      if (P.length > 2) out.push(P.map(p => [(p[0] - ox) * S, (p[1] - oy) * S]));
    }
    return out;
  }
  const api = { grey, trace };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.DHTrace = api;
}());
