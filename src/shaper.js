// Arabic shaping with HarfBuzz (vendor/harfbuzz, MIT). Loaded only when a
// design holds Arabic: it is about 200 KB on the wire.
//   const sh = await makeShaper(baseUrl); sh.add(fontId, arrayBuffer);
//   EngraveEngine.setShaper(sh.shape);
export async function makeShaper(base) {
  const hb = await import(base + 'vendor/harfbuzz/index.js');
  const fonts = {}, cache = new Map();
  return {
    has: id => !!fonts[id],
    add(id, buf) { fonts[id] = new hb.Font(new hb.Face(new hb.Blob(buf))); },
    shape(id, text) {
      const key = id + '\n' + text;
      if (cache.has(key)) return cache.get(key);
      const font = fonts[id];
      if (!font) return [];
      const b = new hb.Buffer();
      b.addText(text);
      b.guessSegmentProperties();
      hb.shape(font, b);
      const pos = b.getGlyphPositions();
      const out = b.getGlyphInfos().map((g, i) => ({ gid: g.codepoint, dx: pos[i].xOffset, dy: pos[i].yOffset, ax: pos[i].xAdvance }));
      if (cache.size > 300) cache.clear();
      cache.set(key, out);
      return out;
    },
  };
}
