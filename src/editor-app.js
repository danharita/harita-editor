/*
 * DHEditor — the customer design editor, embedded in a 2all product page.
 * Loaded on demand by loader.js when the customer taps "רוצה לעצב לבד".
 * Bundled after engine.js and symbols.js (see build.js).
 */
(function () {
  'use strict';
  if (window.DHEditor) return;

  const EE = window.EngraveEngine;
  const SYMBOLS = window.DEMO_SYMBOLS;
  // The symbol library is big, so it is fetched only when it is needed.
  const HERE = ((document.currentScript && document.currentScript.src) || 'https://danharita.github.io/harita-editor/editor.js').replace(/editor\.js.*$/, '');
  let iconsReady = null;
  function ensureIcons() {
    if (!iconsReady) {
      iconsReady = window.DH_SYMBOL_CATEGORIES ? Promise.resolve() : loadScript({ has: () => !!window.DH_SYMBOL_CATEGORIES, src: HERE + 'src/icons.js?v=' + VERSION });
      iconsReady.catch(() => { iconsReady = null; });
    }
    return iconsReady;
  }
  const categories = () => window.DH_SYMBOL_CATEGORIES || [];
  const CSS_TEXT = '/*__CSS__*/';
  const VERSION = '/*__VER__*/';

  // ------------------------------------------------------------------ config

  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const LIBS = [
    { has: () => window.fabric, src: CDN + 'fabric@5.3.0/dist/fabric.min.js', sri: 'sha384-8E2vEX6CrzCvnhTD2fZ1qYM8/814HwUQP5F3fGZ7HQhjPdrBpUFY2F8ixbfIg8Xr' },
    { has: () => window.opentype, src: CDN + 'opentype.js@1.3.4/dist/opentype.min.js', sri: 'sha384-3TaxGqyHrMuRIWY5Z5WHNIzgNRqGIUJE+mk6tm+g1wkm9Ux2kUyOLfy9AsNWXA6u' },
    { has: () => window.bidi_js, src: CDN + 'bidi-js@1.0.3/dist/bidi.min.js', sri: 'sha384-wQtTdqzwTFhzi4xIX4wrLGvJHshKoK61RCcjZ4lwr/sZBggODJHSpl5bHBcUfeV2' },
    { has: () => window.ClipperLib, src: CDN + 'clipper-lib@6.4.2/clipper.js', sri: 'sha384-oV9/r5hoq7qHFHfbghYwt50E2fe8J20vXRW0eIGQl20k40zMEAhSXMCh9ANASVB9' },
  ];

  // The shared server (Render) that stores the design files and hands the
  // customer a link. Overridable with <script data-dh-api="..."> on the loader.
  const API_BASE = (function () {
    try {
      var s = document.querySelector('script[data-dh-api]');
      if (s && s.getAttribute('data-dh-api')) return s.getAttribute('data-dh-api').replace(/\/+$/, '');
    } catch (e) { /* ignore */ }
    return 'https://dan-harita-api.onrender.com';
  }());

  // The ten site fonts plus the Google Fonts selection: see fonts.js.
  const FONTS = window.DH_FONTS;
  const DEFAULT_FONT = 'david';

  // Symbol id -> exact option name in "סמלים לבחירה" on the product page.
  // When a customer adds a symbol, the matching checkbox is ticked on the
  // order form. Options not yet on the site are still mapped, so ticking
  // starts working automatically once Dan adds them with the same name.
  const SYMBOL_OPTION = {
    heart_hollow: 'לב חלול רגיל',
    heart_fancy: 'לב חלול מעוצב',
    heart_full: 'לב',
    crown: 'כתר',
    star_david: 'מגן דוד',
    chef_hat: 'כובע שף',
    saltbae: 'איש המלח',
    knives_crossed: 'סכינים מוצלבות',
    cleaver_knife: 'סכין וגרזן מוצלבים',
  };

  // A library of engraving surfaces, one entry per kind. `area` (position of
  // the engraving zone within the photo, in %) is optional — without it the
  // box is centred and auto-fitted to the image at the surface's mm ratio,
  // and can be hand-tuned per photo later.
  const SURFACES_LIB = {
    board: {
      slot: 'board', label: 'קרש', fileLabel: 'board',
      areaMm: { w: 280, h: 200 },
      engrave: { color: '#3a2211', opacity: 0.82, blend: 'multiply' },
      minLetterMm: 3, defaultTextMm: 16,
      limits: { textBoxes: 4, symbols: 3, linesPerBox: 3, charsPerLine: 100 },
      textFields: ['טקסט לחריטה קרש, שורה 1', 'טקסט לחריטה קרש, שורה 2', 'טקסט לחריטה קרש, שורה 3', 'טקסט לחריטה קרש'],
      danWrap: 'danWrap_2', placeholder: 'board',
    },
    knife: {
      slot: 'knife', label: 'סכין', fileLabel: 'knife',
      areaMm: { w: 100, h: 20 },
      engrave: { color: '#161616', opacity: 0.8, blend: 'multiply' },
      minLetterMm: 2, defaultTextMm: 8,
      limits: { textBoxes: 2, symbols: 2, linesPerBox: 2, charsPerLine: 100 },
      textFields: ['טקסט לחריטה סכין, שורה 1', 'טקסט לחריטה סכין, שורה 2', 'טקסט לחריטה סכין, שורה 3', 'טקסט לחריטה סכין'],
      danWrap: 'danWrap_1', placeholder: 'knife',
    },
    // Pocketknife (אולר) — engraving on the flat of the blade. Two sides; the
    // second is a paid upgrade (see the product config's `gate`). Max 2 lines.
    olar1: {
      slot: 'olar1', label: 'צד ראשון', fileLabel: 'side1',
      areaMm: { w: 45, h: 10 },
      engrave: { color: '#2b2b2b', opacity: 0.82, blend: 'multiply' },
      minLetterMm: 2, defaultTextMm: 6,
      limits: { textBoxes: 2, symbols: 2, linesPerBox: 2, charsPerLine: 100 },
      textFields: ['טקסט לחריטה שורה 1', 'טקסט לחריטה שורה 2', 'טקסט לחריטה'],
      placeholder: 'knife',
    },
    olar2: {
      slot: 'olar2', label: 'צד שני', fileLabel: 'side2',
      areaMm: { w: 45, h: 10 },
      engrave: { color: '#2b2b2b', opacity: 0.82, blend: 'multiply' },
      minLetterMm: 2, defaultTextMm: 6,
      limits: { textBoxes: 2, symbols: 2, linesPerBox: 2, charsPerLine: 100 },
      textFields: ['טקסט לחריטה צד שני - במידה ושודרג', 'טקסט לחריטה צד שני'],
      // Paid upgrade: designing this side ticks the site option automatically.
      gate: { nameIncludes: 'צד השני', yesIncludes: 'כן' },
      placeholder: 'knife',
    },
  };

  // Products, by the base name of their engrave-bg images. An image named
  // engrave-bg-<base>-<n> is surface n (1-based) of that base's list, so the
  // number sets the order and the photos are uploaded in that order. Each
  // entry is a surface-library key, or { lib, area } to pin the engraving
  // box on that product's specific photo (area in % of the image).
  const PRODUCTS = {
    // pilot product 2851248, measured on Dan's photos
    'test': [
      { lib: 'board', area: { xPct: 16.5, yPct: 15.0, wPct: 66.5, hPct: 71.3, shape: 'rect' } },
      { lib: 'knife', area: { xPct: 17.9, yPct: 42.0, wPct: 35.5, hPct: 11.6, shape: 'rect' } },
    ],
    'mock': ['board', 'knife'],   // local test images: auto-fit the box
  };

  // Products keyed by their 2all product id (PicID). Preferred over PRODUCTS
  // (which is keyed by image base name) — needed when two products share an
  // image base like "test". Each entry is a list of surfaces, in order.
  const PRODUCTS_BY_ID = {
    // Re-measured on Dan's updated photos (30.9). Knife (santoku) is a first
    // pass — the blade is busy with branding+dimples; fine-tune in the tool.
    '2851248': [
      { lib: 'board', area: { xPct: 15.0, yPct: 14.0, wPct: 67.0, hPct: 72.0, shape: 'rect' } },
      // Santoku: engraving over the blade face, including the dimples.
      { lib: 'knife', area: { xPct: 9.0, yPct: 33.0, wPct: 40.0, hPct: 24.0, shape: 'rect' } },
    ],
    // Pocketknife: engraving is on the BLADE of each side (the boxes sit on
    // the blade, not the wood handle).
    '3008779': [
      { lib: 'olar1', area: { xPct: 10.0, yPct: 44.0, wPct: 27.0, hPct: 18.0, shape: 'rect' } },
      { lib: 'olar2', area: { xPct: 63.0, yPct: 44.0, wPct: 27.0, hPct: 18.0, shape: 'rect' } },
    ],
  };

  const DESIGN_FIELD_NAMES = ['קישור לעיצוב'];
  const FONT_ROW = 'סוג כתב';
  const SYMBOL_ROW = 'סמלים לבחירה';

  const FORBIDDEN_RE = /[֑-ׇ]|[\u{1F000}-\u{1FAFF}]|[☀-➿]|[️‍]/gu;
  const COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const MIN_TOUCH = COARSE ? 52 : 26;

  let uidN = 0;
  const uid = () => 'o' + Date.now().toString(36) + (uidN++).toString(36);
  const fmt = v => (Math.round(v * 10) / 10).toLocaleString('he-IL', { maximumFractionDigits: 1 });
  const round2 = v => Math.round(v * 100) / 100;
  const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cssEsc = s => (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&');
  // A site option is found by part of its name; "בצד השני" and "בצד שני" mean the same.
  const normOpt = t => String(t || '').replace(/השני/g, 'שני').replace(/\s+/g, ' ').trim();
  // One choice of a site option (an <li> of a picker or an <option>): its name
  // and price. 2all's picture pickers keep the name in an attribute and show
  // only the price ("49₪+"), so the text alone can't be matched.
  function choiceName(x) {
    const a = x.getAttribute && x.getAttribute('textselectedproperty');
    if (a && a.trim()) return a.replace(/\s+/g, ' ').trim();
    const img = x.querySelector && x.querySelector('img[title]');
    if (img && img.title.trim()) return img.title.replace(/\s+/g, ' ').trim();
    return String(x.textContent || '').replace(/\s*-\s*תוספת למחיר:.*$/, '').replace(/\s+/g, ' ').trim();
  }
  function choicePrice(x) {
    const p = parseFloat(x.getAttribute && x.getAttribute('data_price'));
    if (p > 0) return p;
    const m = /₪\s?(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s?₪/.exec(x.textContent || '');
    return m ? +(m[1] || m[2]) : 0;
  }
  const matchChoice = (x, y) => choiceName(x).includes(y) || String(x.textContent || '').includes(y);
  // exact name first, so "כסף" never lands on a longer choice that merely contains it
  const pickChoice = (items, y) => items.find(x => choiceName(x) === y) || items.find(x => matchChoice(x, y));

  // "test-1" -> { base:'test', index:1 }. No trailing number means index 1.
  // A bare number ("engrave-bg-1" -> key "1") and the short "BG"/"BG2" tags
  // (keys "bg"/"bg-2") share one base, so the two naming styles can be mixed.
  function parseKey(key) {
    const m = /^(.*?)-?(\d+)$/.exec(key);
    const r = m ? { base: m[1], index: parseInt(m[2], 10) } : { base: key, index: 1 };
    if (r.base === '') r.base = 'bg';
    return r;
  }

  // A centred box at the surface's mm ratio, ~80% of the image.
  function autoArea(imgW, imgH, areaMm) {
    const rMm = areaMm.w / areaMm.h, rImg = imgW / imgH;
    let wPct = 80, hPct = 80;
    if (rImg > rMm) wPct = hPct * (rMm / rImg); else hPct = wPct * (rImg / rMm);
    return { xPct: (100 - wPct) / 2, yPct: (100 - hPct) / 2, wPct, hPct, shape: 'rect' };
  }


  // ----------------------------------------------------------------- loading

  function loadScript(lib) {
    if (lib.has()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = lib.src;
      if (lib.sri) { s.integrity = lib.sri; s.crossOrigin = 'anonymous'; }
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('load failed: ' + lib.src));
      document.head.appendChild(s);
    });
  }

  let libsReady = null;
  function ensureLibs() {
    if (!libsReady) {
      libsReady = Promise.all(LIBS.map(loadScript)).then(() => {
        EE.init({ opentype: window.opentype, bidiFactory: window.bidi_js, ClipperLib: window.ClipperLib });
      });
      libsReady.catch(() => { libsReady = null; });
    }
    return libsReady;
  }

  const fontJobs = {};
  // Arabic letters join and change shape: a shaping library, loaded only then.
  let shaperJob = null;
  function ensureShaper() {
    if (!shaperJob) {
      shaperJob = import(HERE + 'src/shaper.js?v=' + VERSION).then(m => m.makeShaper(HERE)).then(sh => { EE.setShaper(sh.shape); return sh; });
      shaperJob.catch(() => { shaperJob = null; });
    }
    return shaperJob;
  }
  // Russian and Arabic fonts are shown by what the customer types, so the usual
  // Hebrew and English strip stays as it is for everyone else.
  const scriptOf = t => (/[\u0600-\u06FF\u0750-\u077F]/.test(t || '') ? 'ar' : /[\u0400-\u04FF]/.test(t || '') ? 'ru' : null);
  const fontsFor = sc => FONTS.filter(f => f[sc]).sort((a, b) => a[sc] - b[sc]);
  const inTab = (f, tab) => (tab === 'ru' || tab === 'ar' ? !!f[tab] : f.lang === tab);
  const SCRIPT_FONT = { ru: 'g_montserrat', ar: 'g_cairo' };

  function ensureFont(id) {
    if (!fontJobs[id]) {
      const f = FONTS.find(x => x.id === id);
      fontJobs[id] = (async () => {
        const res = await fetch(f.url);
        if (!res.ok) throw new Error('font ' + f.label + ' ' + res.status);
        const buf = await res.arrayBuffer();
        if (f.ar) (await ensureShaper()).add(id, buf.slice(0));
        EE.loadFont(id, buf.slice(0)); if (f.rtlKern) EE.useRtlKern(id);
        try {
          const face = new FontFace('dh-' + id, buf.slice(0));
          await face.load();
          document.fonts.add(face);
        } catch (e) { /* the chip falls back to the page font */ }
        return id;
      })();
      fontJobs[id].catch(() => { delete fontJobs[id]; });
    }
    return fontJobs[id];
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.decoding = 'async';
      // A photo kept on our own server (not in the shop gallery) is drawn into
      // the saved preview, so it has to be requested with CORS.
      try { if (new URL(url, location.href).origin !== location.origin) im.crossOrigin = 'anonymous'; } catch (e) { /* relative url */ }
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('image ' + url));
      im.src = url;
    });
  }

  // ------------------------------------------------------------ page bridge
  // Everything that touches the 2all product page lives here.

  function makeBridge() {
    const form = document.querySelector('.cssFrmCatalog_ProductPage.clsSB_Product_Form') || document.getElementById('FrmCatalog') || document.body;
    const q = sel => form.querySelector(sel);
    const rowOf = el => (el ? el.closest('.clsCatalogElmExtraRow') : null);
    const textInput = name => q(`input.clsTextChooseProduct[property_name="${cssEsc(name)}"]`);
    const selectRow = name => rowOf(q(`select.clsSelectChooseProduct[property_name="${cssEsc(name)}"]`)) ||
      rowOf(q(`ul.clsUlChooseProduct[property_name="${cssEsc(name)}"]`));
    const fontRow = selectRow(FONT_ROW);
    const symRow = selectRow(SYMBOL_ROW);
    const productId = ((q('input[name="PicID"]') || {}).value || 'unknown').trim();
    const fire = el => {
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const fontLis = () => (fontRow ? [...fontRow.querySelectorAll('li.clsLIChooseProduct')] : []);
    const symBoxes = () => (symRow ? [...symRow.querySelectorAll('input.elm_extra_product_checkList')] : []);
    const symLabel = cb => {
      const l = symRow.querySelector(`label[for="${cssEsc(cb.id)}"]`);
      return l ? l.textContent.replace(/\s+/g, ' ').trim() : '';
    };
    const maxProps = symRow ? parseInt(symRow.getAttribute('maxproperties'), 10) : 0;

    const hidden = [];
    function hide(el) {
      if (!el || hidden.some(h => h.el === el)) return;
      hidden.push({ el, display: el.style.display });
      el.style.display = 'none';
    }

    return {
      form, productId,
      symbolCap: maxProps > 0 ? maxProps : Infinity,
      hasField: name => !!textInput(name),
      fieldsPresent: names => names.filter(n => textInput(n)),
      // Every engraving-text field on the page ("טקסט לחריטה…"), in page order.
      engraveFieldNames: () => [...document.querySelectorAll('input.clsTextChooseProduct[property_name]')]
        .map(i => i.getAttribute('property_name').trim())
        .filter((n, i, a) => n.indexOf('טקסט לחריטה') === 0 && a.indexOf(n) === i),
      isRequired: name => { const i = textInput(name); return !!(i && i.getAttribute('ismust') === '1'); },
      readFields: names => names.map(n => textInput(n)).filter(Boolean).map(i => i.value.trim()).filter(Boolean),

      // Lines go into the fields top to bottom; extra lines join the last
      // field; fields without a line are cleared.
      writeFields(names, lines) {
        const inputs = names.map(textInput).filter(Boolean);
        if (!inputs.length) return;
        const vals = inputs.map((_, i) => lines[i] || '');
        if (lines.length > inputs.length) vals[inputs.length - 1] = lines.slice(inputs.length - 1).join(' / ');
        inputs.forEach((inp, i) => {
          const max = parseInt(inp.getAttribute('maxlength'), 10) || 0;
          const v = max ? vals[i].slice(0, max) : vals[i];
          if (inp.value !== v) { inp.value = v; fire(inp); }
        });
      },

      selectedFontLabel() {
        const li = fontLis().find(x => x.classList.contains('clsSelected'));
        return li ? li.getAttribute('textselectedproperty') : null;
      },
      // Same as the customer tapping the font button.
      selectFont(label) {
        const f = FONTS.find(x => x.label === label) || {}, by = n => n && fontLis().find(x => x.getAttribute('textselectedproperty') === n);
        const li = by(label) || by(f.was);
        if (li && !li.classList.contains('clsSelected')) li.click();
      },

      // A single-choice "paid extra" option (e.g. engraving a second side).
      // 2all renders these as a <ul> picker, a native <select>, or both, so we
      // find whichever is present. Matched by a substring of the property_name
      // (or, as a fallback, the row's visible label), since the exact wording
      // lives on the site. `yesIncludes` identifies the paid choice.
      sideOptionEl(nameIncludes) {
        const want = normOpt(nameIncludes);
        const hit = (el) => el && normOpt(el.getAttribute('property_name')).includes(want);
        const ul = [...form.querySelectorAll('ul.clsUlChooseProduct')].find(hit);
        if (ul) return { kind: 'ul', el: ul };
        const sel = [...form.querySelectorAll('select.clsSelectChooseProduct')].find(hit);
        if (sel) return { kind: 'select', el: sel };
        // Fallback: match by the row's visible label text.
        const row = [...form.querySelectorAll('.clsCatalogElmExtraRow')].find(r => normOpt(r.textContent).includes(want));
        if (row) {
          const u = row.querySelector('ul.clsUlChooseProduct'); if (u) return { kind: 'ul', el: u };
          const s = row.querySelector('select.clsSelectChooseProduct'); if (s) return { kind: 'select', el: s };
        }
        return null;
      },
      sideOptionItems(o) { return o.kind === 'ul' ? [...o.el.querySelectorAll('li.clsLIChooseProduct')] : [...o.el.options]; },
      // The paid choice itself: { name, price } (price 0 when the site shows none).
      sideOptionChoice(nameIncludes, yesIncludes) {
        const o = this.sideOptionEl(nameIncludes); if (!o) return null;
        const it = pickChoice(this.sideOptionItems(o), yesIncludes);
        return it ? { name: choiceName(it), price: choicePrice(it) } : null;
      },
      sideOptionYesText(nameIncludes, yesIncludes) {
        const c = this.sideOptionChoice(nameIncludes, yesIncludes);
        return c ? (c.price ? `${c.name} ₪${c.price}` : c.name) : null;
      },
      // The name of the choice now selected on the site ('' = none / the placeholder).
      sideOptionSelected(nameIncludes) {
        const o = this.sideOptionEl(nameIncludes); if (!o) return '';
        let it = o.kind === 'ul' ? o.el.querySelector('li.clsLIChooseProduct.clsSelected')
          : (o.el.value && o.el.value !== '0' ? o.el.options[o.el.selectedIndex] : null);
        // a radio row: the ticked radio names the choice
        if (!it && o.kind === 'select') {
          const r = rowOf(o.el) && rowOf(o.el).querySelector('input.elm_extra_product_radio:checked');
          if (r) it = [...o.el.options].find(op => op.value === r.value) || null;
        }
        return it ? choiceName(it) : '';
      },
      sideOptionRow(nameIncludes) { const o = this.sideOptionEl(nameIncludes); return o ? rowOf(o.el) : null; },
      // Pick the paid choice (yes=true) or the free one (yes=false), like the
      // customer choosing it. Handles both the <ul> picker and a <select>.
      // `allYes` lists every paid choice the editor manages on this option (one
      // option can feed several tabs, e.g. a silver flask or a coloured one), so
      // "off" never lands on another paid choice: it takes a free one ("לא…").
      setSideOption(nameIncludes, yesIncludes, yes, allYes) {
        const o = this.sideOptionEl(nameIncludes); if (!o) return false;
        const items = this.sideOptionItems(o);
        const ys = allYes && allYes.length ? allYes : [yesIncludes];
        const blank = x => o.kind === 'select' && (!x.value || x.value === '0');
        let t;
        if (yes) t = pickChoice(items, yesIncludes);
        else {
          const free = items.filter(x => !blank(x) && !ys.some(y => matchChoice(x, y)) && choicePrice(x) === 0);
          t = free.find(x => /לא/.test(choiceName(x))) || free[0];
          // "off" with no free choice listed (e.g. the logo upgrade): back to the
          // empty "--- … ---" placeholder.
          if (!t && o.kind === 'select') t = items.find(blank);
        }
        if (!t) return false;
        if (o.kind === 'ul') { if (!t.classList.contains('clsSelected')) t.click(); }
        else if (o.el.value !== t.value) { o.el.value = t.value; fire(o.el); }
        return true;
      },
      // The paid "attach an image / logo" option, if the product has one:
      // { name, yes, price } — yes = the exact text of its priced choice.
      imageOption() {
        const isImg = n => /תמונה|לוגו/.test(n || '');
        const els = [...form.querySelectorAll('select.clsSelectChooseProduct, ul.clsUlChooseProduct')]
          .filter(el => isImg(el.getAttribute('property_name')));
        for (const el of els) {
          const items = el.tagName === 'SELECT' ? [...new Set([...el.options, ...(el.__dhMany || [])])] : [...el.querySelectorAll('li.clsLIChooseProduct')];
          const many = x => +((/^\s*([2-9])\s*קבצים/.exec(x.textContent || '') || [])[1] || 0);     // "2 קבצים …": the price for two
          const paid = items.find(x => /₪\s?\d|\d\s?₪/.test(x.textContent || '') && !many(x));
          if (paid) {
            const yes = (paid.textContent || '').replace(/\s+/g, ' ').trim();
            const price = (yes.match(/₪\s?[\d,]+|[\d,]+\s?₪/) || [''])[0].replace(/\s/g, '');
            // match the choice by its price — the site's text has odd spacing
            return { name: el.getAttribute('property_name'), yes: price || yes, label: yes, price, el, tiers: [paid, ...[2, 3].map(n => items.find(x => many(x) === n && choicePrice(x) > 0))].reduce((a, x, i) => (x && a.length === i ? a.concat({ item: x, sum: choicePrice(x) }) : a), []) };
          }
        }
        return null;
      },
      // the site's choice (and price) for this many pictures
      setPictures(opt, n) {
        const t = opt.tiers[Math.min(n, opt.tiers.length) - 1].item;
        if (opt.el.tagName === 'SELECT') {
          if (opt.el.value !== t.value) { if (t.parentNode !== opt.el) opt.el.appendChild(t); opt.el.value = t.value; fire(opt.el); }
          for (const o of opt.el.__dhMany || []) if (o !== t) o.remove();       // the loader keeps them aside
        } else if (!t.classList.contains('clsSelected')) t.click();
      },

      checkedSymbols: () => symBoxes().filter(cb => cb.checked).map(symLabel),
      // Same as the customer ticking the boxes. Unticks first so the row's
      // maximum is never exceeded on the way.
      setSymbols(labels) {
        const want = new Set(labels);
        const boxes = symBoxes();
        for (const cb of boxes) if (cb.checked && !want.has(symLabel(cb))) cb.click();
        for (const cb of boxes) if (!cb.checked && want.has(symLabel(cb))) cb.click();
      },

      hasDesignField: () => DESIGN_FIELD_NAMES.some(n => textInput(n)),
      // Writes the design note into "קישור לעיצוב". A product without that field
      // gets a short marker at the end of the notes field instead ("הערות…"),
      // so the order still carries the design: "[עיצוב CODE: link]", or just
      // "[עיצוב CODE]" when the field's length limit is tight. The customer's
      // own notes are never cut; clearing removes only our marker.
      setDesignField(text, meta) {
        const inp = DESIGN_FIELD_NAMES.map(textInput).find(Boolean);
        if (inp) {
          const max = parseInt(inp.getAttribute('maxlength'), 10) || 0;
          const v = max ? text.slice(0, max) : text;
          if (inp.value !== v) { inp.value = v; fire(inp); }
          return true;
        }
        const notes = [...form.querySelectorAll('input.clsTextChooseProduct, textarea.clsTextChooseProduct')]
          .find(i => (i.getAttribute('property_name') || '').trim().indexOf('הערות') === 0);
        if (!notes) return false;
        const MARK_RE = /\s*\[עיצוב[^\]]*\]\s*$/;
        const base = notes.value.replace(MARK_RE, '').trim();
        const max = parseInt(notes.getAttribute('maxlength'), 10) || 0;
        let v = base;
        if (text && meta && meta.code) {
          const tag = meta.logo ? 'עיצוב+לוגו' : 'עיצוב';
          const opts = [`[${tag} ${meta.code}: ${meta.view || ''}]`, `[${tag} ${meta.code}]`];
          for (const m of opts) { const c = (base ? base + ' ' : '') + m; if (!max || c.length <= max) { v = c; break; } }
        }
        if (notes.value !== v) { notes.value = v; fire(notes); }
        return true;
      },

      // "[צבע נבחר: כחול]" in the notes field, for a choice that asks the
      // customer to write the colour there. Sits before the design marker; the
      // customer's own notes stay as they are.
      setColorNote(text) { return this.setNoteTag('צבע נבחר', text); },
      // "[גופן: Suez One]" - a Google font has no option in "סוג כתב"
      setFontNote(text) { return this.setNoteTag('גופן', text); },
      setNoteTag(tag, text) {
        const notes = [...form.querySelectorAll('input.clsTextChooseProduct, textarea.clsTextChooseProduct')]
          .find(i => (i.getAttribute('property_name') || '').trim().indexOf('הערות') === 0);
        if (!notes) return false;
        const MARK_RE = /\s*\[עיצוב[^\]]*\]\s*$/, TAG_RE = new RegExp('\\s*\\[' + tag + ':[^\\]]*\\]', 'g');
        const mark = (notes.value.match(MARK_RE) || [''])[0].trim();
        const had = TAG_RE.test(notes.value); TAG_RE.lastIndex = 0;
        if (!text && !had) return true;
        const base = notes.value.replace(MARK_RE, '').replace(TAG_RE, '').trim();
        const max = parseInt(notes.getAttribute('maxlength'), 10) || 0;
        const parts = [base, text ? `[${tag}: ${text}]` : '', mark].filter(Boolean);
        let v = parts.join(' ');
        if (max && v.length > max) v = [base, mark].filter(Boolean).join(' ');
        if (notes.value !== v) { notes.value = v; fire(notes); }
        return true;
      },

      // Hides the fields the editor replaces. The font and symbol rows are
      // hidden only when the editor covers every engraving text field on the page.
      enter(surfaces) {
        const mine = new Set();
        for (const s of surfaces) {
          for (const n of s.textFields) { hide(rowOf(textInput(n))); mine.add(n); }
          if (s.danWrap) hide(document.getElementById(s.danWrap));
        }
        const stray = [...form.querySelectorAll('input.clsTextChooseProduct')].some(i => {
          const n = i.getAttribute('property_name') || '';
          return n.indexOf('טקסט לחריטה') === 0 && !mine.has(n) && rowOf(i) && rowOf(i).style.display !== 'none';
        });
        if (!stray) { hide(fontRow); hide(symRow); }
        // the "attach image/logo" choice is made by the editor's own button
        // (it keeps selecting it in the background); back on "עצבו בשבילי"
        const io = this.imageOption();
        if (io) hide(rowOf(io.el));
        // a paid extra side ("…בצד השני…"): the editor ticks it by itself when
        // that side is designed, so its row goes too (back on "עצבו בשבילי")
        for (const s of surfaces) {
          // an add-on the customer picks on the site (s.pick) keeps its row
          if (!s.gate || !s.gate.nameIncludes || s.pick) continue;
          const o = this.sideOptionEl(s.gate.nameIncludes);
          if (o) hide(rowOf(o.el));
        }
      },
      exit() {
        // by hand only one file can be attached (at checkout)
        const io = this.imageOption();
        if (io && io.el.__dhMany) { if (io.el.__dhMany.includes(io.el.selectedOptions[0])) this.setPictures(io, 1); io.el.__dhMany.forEach(o => o.remove()); }
        while (hidden.length) { const h = hidden.pop(); h.el.style.display = h.display; }
      },

      // Shows the editor's text in the existing preview boxes.
      updateDanWrap(id, lines) {
        const wrap = id && document.getElementById(id);
        const ed = wrap && wrap.querySelector('.dan-editable');
        if (!ed) return;
        ed.innerHTML = lines.map(l => '<div>' + escHtml(l) + '</div>').join('');
        const cnt = wrap.querySelector('[id^="danCount"]');
        if (cnt) cnt.textContent = String(lines.length ? [...lines[lines.length - 1]].length : 0);
      },

      guardCart(shouldBlock, onBlocked) {
        document.addEventListener('click', e => {
          const a = e.target && e.target.closest && e.target.closest('#BtnAddToBasket_Anchor, .CSS_BtnAddToBasket_Anchor');
          if (!a || !form.contains(a) || !shouldBlock()) return;
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          onBlocked();
        }, true);
      },
    };
  }

  // ---------------------------------------------------------- placeholders
  // Drawn stand-ins for a surface whose gallery image isn't uploaded yet
  // (test mode only).

  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function drawBoard() {
    const PX = 3, W = 380 * PX, H = 300 * PX;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#e7e3dc'; g.fillRect(0, 0, W, H);
    const bx = 3 * PX, by = 2 * PX, bw = W - 6 * PX, bh = H - 7 * PX, br = 16 * PX;
    g.save(); roundRect(g, bx, by, bw, bh, br); g.clip();
    const base = g.createLinearGradient(0, 0, W, H);
    base.addColorStop(0, '#bd8a57'); base.addColorStop(0.5, '#a9763f'); base.addColorStop(1, '#b37e49');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const rand = rng(11);
    for (let i = 0; i < 220; i++) {
      const y0 = rand() * H, amp = 3 + rand() * 12, fq = 0.002 + rand() * 0.005, ph = rand() * 6.28;
      g.beginPath();
      for (let x = 0; x <= W; x += 12) { const y = y0 + Math.sin(x * fq + ph) * amp; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
      const dark = rand() < 0.62;
      g.strokeStyle = dark ? `rgba(92,52,20,${0.05 + rand() * 0.15})` : `rgba(236,196,146,${0.04 + rand() * 0.1})`;
      g.lineWidth = 1 + rand() * (dark ? 4 : 2); g.stroke();
    }
    g.restore();
    return c;
  }
  function drawKnife() {
    const PX = 6, W = 190 * PX, H = 80 * PX, m = v => v * PX;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#e4e1db'; g.fillRect(0, 0, W, H);
    const blade = () => { g.beginPath(); g.moveTo(m(152), m(14)); g.lineTo(m(48), m(14)); g.bezierCurveTo(m(26), m(15), m(12), m(40), m(7), m(64)); g.lineTo(m(152), m(67)); g.closePath(); };
    g.save(); blade(); g.clip();
    const st = g.createLinearGradient(0, m(14), 0, m(67));
    st.addColorStop(0, '#9aa1a8'); st.addColorStop(0.12, '#dfe3e6'); st.addColorStop(0.68, '#c8cdd2'); st.addColorStop(0.8, '#f0f2f4'); st.addColorStop(1, '#a7adb3');
    g.fillStyle = st; g.fillRect(0, 0, W, H); g.restore();
    roundRect(g, m(149), m(12), m(9), m(58), m(2)); g.fillStyle = '#9aa0a6'; g.fill();
    roundRect(g, m(157), m(17), m(40), m(47), m(8)); g.fillStyle = '#23170f'; g.fill();
    return c;
  }

  // ------------------------------------------------------------------- DOM

  const ARROW = {
    right: 'M5 12h14M13 6l6 6-6 6', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', left: 'M19 12H5M11 6l-6 6 6 6',
  };
  const NAMES = { right: 'ימינה', up: 'למעלה', down: 'למטה', left: 'שמאלה' };
  const nudgeRow = () => '<div class="dhe-nudge" role="group" aria-label="הזזה"><span class="dhe-nudge-label">הזזה</span>' +
    ['right', 'up', 'down', 'left'].map(d => `<button type="button" data-nudge="${d}" aria-label="הזזה ${NAMES[d]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${ARROW[d]}"/></svg></button>`).join('') +
    '<button type="button" data-nudge="center" class="wide">למרכז</button></div>';
  const SAME_BOX_LIVE = true;             // the new-box rule on the shop's site, for everyone: 27.12.2026, approved by Dan
  const sizeControl = () => '<div class="dhe-size" role="group" aria-label="גודל">' +
    '<button type="button" data-size="down" aria-label="הקטנה">−</button>' +
    '<span class="dhe-size-label" data-el="sizeWord">גודל</span><label class="dhe-size-label dhe-size-mm" data-el="sizeMmBox" title="גובה האות במילימטרים. אפשר להקליד מספר" hidden>אות<input data-el="sizeMm" inputmode="decimal" autocomplete="off" aria-label="גובה האות במילימטרים">מ״מ</label>' +
    '<button type="button" data-size="up" aria-label="הגדלה">+</button></div>';
  // A gentle scrollbar under the font rows, so it's clear there are more fonts
  // to scroll through, and you can drag it to move through them.
  const fontScrollBar = () => '<div class="dhe-fontscroll" data-el="fontScroll" aria-hidden="true"><span class="dhe-fontscroll-thumb" data-el="fontScrollThumb"></span></div>';

  function editorHtml(test, studio) {
    return `
  <div class="dhe-head"${studio ? ' hidden style="display:none"' : ''}>
    <div class="dhe-intro"><strong>מעצבים ישר על המוצר</strong><span>ונחרט בדיוק כמו שעיצבתם, בלי לחכות לסקיצה</span></div>
    ${test ? '<span class="dhe-test">מצב בדיקה</span>' : ''}
    <button class="dhe-btn dhe-forme-btn" data-el="btnForMe" type="button">עצבו בשבילי</button>
    <small class="dhe-forme-note">לא בא לכם להתעסק? לחצו "עצבו בשבילי": כותבים רק את הטקסט, ואנחנו שולחים סקיצה לאישור בווטסאפ.</small>
  </div>
  <div class="dhe-tabs" role="tablist" data-el="tabs" aria-label="פריט"></div>
  <div class="dhe-addons" data-el="addons" hidden><span data-el="addonsTxt"></span><button class="dhe-btn" data-el="addonsGo" type="button">לבחירה</button></div>
  <div class="dhe-stage-wrap" data-el="stageWrap">
    <div class="dhe-stage" data-el="stage">
      <img class="dhe-bg" data-el="bg" alt="">
      <canvas data-el="cv"></canvas>
      <div class="dhe-edit" data-el="editBox" hidden>
        <textarea data-el="editTa" rows="1" dir="auto" spellcheck="false" autocapitalize="off" autocomplete="off"
          aria-label="הטקסט לחריטה" placeholder="כתבו כאן את הטקסט…"></textarea>
        <button type="button" data-el="editDone" aria-label="סיום עריכת הטקסט">✓</button>
      </div>
      <div class="dhe-loading" data-el="loading">טוען את העורך…</div>
    </div>
    <div class="dhe-colors" data-el="colors" role="group" aria-label="צבע" hidden></div>
    <div class="dhe-under">
    <div class="dhe-quick" data-el="quick" hidden>
      ${sizeControl()}
      <span class="dhe-fine" data-el="pinchHint" hidden>אפשר גם לצבוט בשתי אצבעות על התמונה</span>
    </div>
    <div class="dhe-readout"><span data-el="selInfo"></span></div>
    <div class="dhe-act-row">
    <span class="dhe-acts" data-el="actions" hidden>
      <button class="dhe-btn" data-el="btnEditTxt" type="button" aria-label="עריכת הטקסט"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg> עריכה</button>
      <button class="dhe-btn" data-el="btnSwapSym" type="button" aria-label="החלפת סמל">החלפה</button>
      <button class="dhe-btn" data-el="iReplace" type="button" aria-label="החלפת קובץ">החלפה</button>
      <button class="dhe-btn danger" data-el="btnDelete" type="button">מחיקה</button>
      <button class="dhe-btn dhe-nudge-toggle" type="button" aria-expanded="false">הזזה</button>
    </span>
    ${nudgeRow()}${studio ? `<span class="dhe-turn"><label title="זווית במעלות, עם כיוון השעון">זווית °<input data-el="ang" inputmode="decimal" autocomplete="off" aria-label="זווית במעלות"></label><button class="dhe-btn" data-el="unstretch" type="button" title="חזרה לפרופורציה המקורית" hidden>בטל מתיחה</button></span>` : ''}
    <span class="dhe-undo">
    <button class="dhe-btn icon" data-el="btnUndo" type="button" aria-label="ביטול" title="ביטול"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 7l5 5-5 5"/><path d="M20 12H9a5 5 0 0 0 0 10h2"/></svg></button>
    <button class="dhe-btn icon" data-el="btnRedo" type="button" aria-label="חזרה" title="חזרה"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7l-5 5 5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-2"/></svg></button>
    </span>
    </div>
    </div>
  </div>
  <div class="dhe-toolbar">
    <button class="dhe-btn" data-el="btnAddText" type="button">+ טקסט</button>
    <button class="dhe-btn" data-el="btnAddSym" type="button" aria-expanded="false">+ סמל</button>
    <button class="dhe-btn" data-el="btnAddImg" type="button" hidden>+ לוגו / תמונה</button>
    <button class="dhe-btn" data-el="btnAddPhoto" type="button" hidden>+ תמונה של אנשים</button>
    <div class="dhe-pic-ask" data-el="picAsk" role="group" aria-live="polite" hidden><b data-el="askSay"></b><button class="dhe-btn" data-el="askSwap" type="button"></button><button class="dhe-btn" data-el="askMore" type="button"></button><button class="dhe-btn" data-el="askNo" type="button">ביטול</button></div>
    <small class="dhe-pic-note" data-el="picNote" hidden>התמונה מוכנה לחריטה בעזרת שירות AI חיצוני</small>
    <input type="file" data-el="imgFile" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
  </div>
  <section class="dhe-panel" data-el="symPanel" aria-label="בחירת סמל" hidden>
    <div class="dhe-more-tabs dhe-sym-tabs" data-el="symTabs" role="group" aria-label="קטגוריות סמלים"><button type="button" data-close="1">סגירה</button></div>
    <div class="dhe-symbols" data-el="symGrid"></div>
    <a class="dhe-credits" href="${HERE}credits.html" target="_blank" rel="noopener">סמלים וגופנים: קרדיטים ורישיון</a>
  </section>
  <section class="dhe-panel dhe-panel-hint" data-el="panelEmpty"><p class="dhe-hint">הקישו על הטקסט שעל המוצר כדי לכתוב ולערוך אותו. גררו בכל מקום על התמונה כדי להזיז, וצבטו בשתי אצבעות כדי לשנות גודל.</p></section>
  <section class="dhe-panel" data-el="panelText" hidden>
    <h2>טקסט</h2>
    <div class="dhe-fonts" data-el="fontChips" role="group" aria-label="גופן"></div>
    ${fontScrollBar()}
    <button class="dhe-btn dhe-more-btn" data-el="btnMoreFonts" type="button" aria-expanded="false">עוד גופנים</button>
    <div class="dhe-more" data-el="moreFonts" hidden>
      <div class="dhe-more-tabs" data-el="moreTabs" role="group" aria-label="שפת הגופן"><button type="button" data-lang="he">עברית</button><button type="button" data-lang="en">English</button><button type="button" data-lang="ru" aria-label="רוסית">Рус</button><button type="button" data-lang="ar" aria-label="ערבית">عربي</button><button type="button" data-close="1">סגירה</button></div>
      <div class="dhe-more-grid" data-el="moreGrid" role="group" aria-label="עוד גופנים"></div>
    </div>
    ${studio ? `<div class="dhe-align" data-el="alignRow" role="group" aria-label="יישור הטקסט"><span>יישור</span><div class="dhe-seg"><button type="button" data-align="right"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 5h16M10 10h10M4 15h16M10 20h10"/></svg>ימין</button><button type="button" data-align="center"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 5h16M7 10h10M4 15h16M7 20h10"/></svg>אמצע</button><button type="button" data-align="left"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 5h16M4 10h10M4 15h16M4 20h10"/></svg>שמאל</button></div></div>
    <details class="dhe-fold" data-el="foldText"><summary>קשת וריווח</summary><div class="dhe-arc" role="group" aria-label="קשת"><div class="dhe-seg"><button type="button" data-arc="">ישר</button><button type="button" data-arc="top" aria-label="קשת למעלה">קשת ⌒</button><button type="button" data-arc="bottom" aria-label="קשת למטה">קשת ⌣</button></div><span data-el="arcSet" hidden><span class="dhe-seg" role="group" aria-label="מיקום הכיתוב ביחס לקוטר"><button type="button" data-fit="out">בחוץ</button><button type="button" data-fit="in">בפנים</button></span><label>קוטר<input data-el="arcD" inputmode="decimal" autocomplete="off" aria-label="קוטר בסנטימטרים">ס"מ</label><small data-el="arcInfo" hidden></small></span></div>
    <div class="dhe-space"><label title="לחיצה כפולה מחזירה לרווח הרגיל">רווח אותיות<input type="range" data-el="spL" min="-8" max="60" step="1" value="0"></label><label data-el="spLineRow" title="לחיצה כפולה מחזירה לרווח הרגיל">רווח שורות<input type="range" data-el="spH" min="70" max="220" step="5" value="115"></label></div><div class="dhe-gaps" data-el="gapRow" role="group" aria-label="איזה רווח שורות לשנות" hidden></div></details>` : ''}
  </section>
  <section class="dhe-panel" data-el="panelImg" hidden>
    ${studio ? `<div class="dhe-ai" data-el="aiRow"><button class="dhe-btn primary" data-ai="photo" type="button">תמונה לאיור · AI</button><button class="dhe-btn primary" data-ai="logo" type="button">ניקוי לוגו · AI</button><button class="dhe-btn" data-el="aiBack" type="button" hidden>חזרה למקור</button></div>
    <details class="dhe-fold" data-el="foldImg"><summary>מידות ועובי הקווים</summary><div class="dhe-dim"><label>רוחב<input data-el="dimW" inputmode="decimal" autocomplete="off" aria-label="רוחב הקובץ בסנטימטרים"></label><button type="button" class="dhe-lock" data-el="dimLock" aria-pressed="true" title="שמירת הפרופורציה"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.700 1.700"/><path d="M14 11a5 5 0 0 0-7.500-.5l-3 3a5 5 0 0 0 7 7l1.700-1.700"/></svg></button><label>גובה<input data-el="dimH" inputmode="decimal" autocomplete="off" aria-label="גובה הקובץ בסנטימטרים">ס"מ</label><label data-el="fillRow" hidden title="בלי מילוי: רק הקווים, בדיוק כמו בקובץ"><input type="checkbox" data-el="vecFill">מילוי</label></div>
    <div class="dhe-ink" data-el="inkRow"><label>דק<input type="range" min="0" max="100" step="2" value="50" data-el="inkDark" aria-label="עובי הקווים">עבה</label><label><input type="checkbox" data-el="inkInv">היפוך</label></div></details>` : `<h2>הלוגו / התמונה שלכם</h2>
    <p class="dhe-hint" data-el="picSay">המעצב שלנו יכין את הקובץ לחריטה ויאשר אותו איתכם לפני הביצוע. כאן קובעים את הגודל והמיקום.</p>
    <div class="dhe-pic" data-el="picRow" hidden><button class="dhe-btn" data-el="picAgain" type="button"></button><button class="dhe-btn" data-el="picHand" type="button">שהמעצב יכין לי</button></div>`}
  </section>
  <div class="dhe-issues" data-el="issues" hidden aria-live="polite"></div>
  ${studio ? `<div class="dhe-save dhe-studio-save">
    <button class="dhe-btn primary dhe-save-btn" data-dl="dxf" type="button" title="קובץ DXF לחריטה"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 21h16"/></svg><span>הורד עיצוב</span></button>
    <details class="dhe-menu" data-el="saveMenu"><summary class="dhe-btn" aria-label="עוד אפשרויות">⋯</summary><div><button data-dl="jpg" type="button">הורדת תמונה</button><button data-dl="svg" type="button">הורדת SVG</button><button data-el="btnReset" type="button">להתחיל מחדש</button></div></details>
  </div>` : ''}
  <div class="dhe-save"${studio ? ' hidden style="display:none"' : ''}>
    <button class="dhe-btn primary dhe-save-btn" data-el="btnSave" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg><span>אישור סופי של העיצוב</span></button>
    <p class="dhe-save-note" data-el="saveNote">בלחיצה על הכפתור אני מאשר/ת שזהו העיצוב הסופי לחריטה — הטקסט, האיות, הגופן והמיקום נכונים, והוא ייחרט בדיוק כפי שהוא נראה כאן, ללא סקיצה נוספת לאישור.</p>
    <div class="dhe-status" data-el="status" aria-live="polite" hidden></div>
    <button class="dhe-link" data-el="btnForMe2" type="button">מעדיפים שנעצב בשבילכם? לחצו כאן</button>
  </div>
  ${test || studio ? `<details class="dhe-settings">
    <summary>${studio ? 'הגדרות קובץ החריטה' : 'הגדרות בדיקה'}</summary>
    <div class="body">
      <label><input type="radio" name="dhe-origin" data-el="orCenter" value="center" checked> נקודת האפס של ה-DXF במרכז אזור החריטה</label>
      <label><input type="radio" name="dhe-origin" data-el="orCorner" value="corner"> נקודת האפס בפינה השמאלית התחתונה</label>
      <label><input type="checkbox" data-el="guide" checked> קו מתאר של האזור בשכבה נפרדת (GUIDE)</label>
      ${studio ? '' : `<p class="dhe-fine">מצב בדיקה: ככה זה ייראה ללקוחות אחרי שנפתח לכולם. העיצוב נשמר כמו בהזמנה רגילה.</p>
      <button class="dhe-btn" data-el="btnReset" type="button">התחלה מחדש</button>`}
    </div>
  </details>` : ''}
  <div class="dhe-toast" data-el="toast" role="status" aria-live="polite"></div>`;
  }

  // ----------------------------------------------------------------- editor

  function createEditor(ctx) {
    const { SURFACES, bridge, test, root } = ctx;
    const E = {};
    root.querySelectorAll('[data-el]').forEach(n => { E[n.dataset.el] = n; });
    const all = sel => [...root.querySelectorAll(sel)];

    const DRAFT_KEY = 'dh-editor-v1:' + bridge.productId;
    const state = { surfaces: null, current: SURFACES[0].key };
    let canvas = null, k = 1, lastWidth = 0, quiet = 0, editId = null, lastFont = DEFAULT_FONT;
    let savedSnap = null, savedId = null;
    const foMap = new Map();
    const layCache = new Map();
    const guides = { v: false, h: false };
    let badIds = new Set();

    const surf = () => SURFACES.find(s => s.key === state.current);
    // Paid tabs fed by one site option: one group per option.
    const gateKey = s => (s.gate ? normOpt(s.gate.nameIncludes) : null);
    function gateGroups() {
      const m = new Map();
      for (const s of SURFACES) { const k = gateKey(s); if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(s); } }
      return [...m.values()];
    }
    // Alternatives: the same option, another paid choice. Only one can be ordered.
    const rivals = s => (s.gate ? SURFACES.filter(x => x !== s && gateKey(x) === gateKey(s) && x.gate.yesIncludes !== s.gate.yesIncludes) : []);
    const plainLabel = s => String(s.baseLabel || s.label || '').replace(/\s*\(.*\)\s*$/, '').trim();
    // Add-ons (s.pick: a flask for a capo, a knife for a board): the customer
    // picks one in the site's own picker, and only then its tab shows. Tabs in
    // use = the regular ones + the add-on picked on the site.
    function pickedKeys() {
      const out = new Set(SURFACES.filter(s => !s.pick).map(s => s.key));
      for (const group of gateGroups()) {
        if (!group.some(s => s.pick)) continue;
        const picked = bridge.sideOptionSelected(group[0].gate.nameIncludes);
        if (!picked) continue;
        const hit = group.find(s => picked === s.gate.yesIncludes) || group.find(s => picked.includes(s.gate.yesIncludes));
        if (hit) out.add(hit.key);
      }
      if (!out.size) out.add(SURFACES[0].key);
      return out;
    }
    let shown = pickedKeys();
    const live = s => shown.has(s.key);
    const inUse = () => SURFACES.filter(live);
    const cur = () => state.surfaces[state.current];
    const findObj = id => cur().objects.find(o => o.id === id);
    const activeModel = () => { const fo = canvas && canvas.getActiveObject(); return fo ? findObj(fo.dhId) : null; };
    const fontLabel = id => (FONTS.find(f => f.id === id) || {}).label || id;
    const symLabel = id => (SYMBOLS.find(s => s.id === id) || {}).label || id;
    const allObjects = () => inUse().flatMap(s => state.surfaces[s.key].objects);
    const textObjs = s => state.surfaces[s.key].objects.filter(o => o.type === 'text' && o.text.trim())
      .sort((a, b) => a.cy - b.cy || b.cx - a.cx);

    // Studio: o.rot degrees clockwise, o.sx width stretch of a text or a symbol
    // (a picture keeps its stretch in its own aspect), o.ls letter spacing.
    const stretchOf = o => (o.arc ? 1 : o.sx || 1);
    const turned = (x, y, deg) => { const a = (deg || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { x: x * c - y * s, y: x * s + y * c }; };
    const rotOf = o => (o.arc ? 0 : o.rot || 0);
    function layoutFor(o) {
      const key = o.type === 'text' ? `t|${o.text}|${o.font}|${o.sizeMm}|${o.align}|${o.lineSpacing}|${o.gaps ? JSON.stringify(o.gaps) : ''}|${o.ls || 0}|${stretchOf(o)}|${o.arc ? [o.arc.d, o.arc.side, o.arc.fit, o.arc.deg] : ''}` : `s|${o.symbol}|${o.widthMm}|${stretchOf(o)}`;
      let lay = layCache.get(key);
      if (!lay) {
        lay = o.type === 'text'
          ? EE.layoutText({ text: o.text, fontId: o.font, sizeMm: o.sizeMm, align: o.align, lineSpacing: o.lineSpacing, gaps: o.gaps, letterSpacing: o.ls, arc: o.arc })
          : EE.layoutSymbol(SYMBOLS.find(s => s.id === o.symbol), o.widthMm);
        const sx = stretchOf(o);
        if (sx !== 1 && lay.polys.length) { const polys = lay.polys.map(p => p.map(q => [q[0] * sx, q[1]])); lay = Object.assign({}, lay, { polys, ink: EE.bbox(polys) }); }
        if (layCache.size > 400) layCache.clear();
        layCache.set(key, lay);
      }
      return lay;
    }

    // ------------------------------------------------ customer image upload
    // The customer's own logo/photo. Stage 1: no conversion — it is shown in an
    // automatic "engraving look" (dark parts engraved, light parts left bare),
    // placed and sized like a symbol, and the original file is stored with the
    // design for the designer, who prepares it and confirms with the customer.
    const studio = !!ctx.studioName;               // the workshop's own page
    const desk = studio && window.innerWidth >= 1180;   // on a computer: everything open all the time
    const IMG_OPT = bridge.imageOption();          // { name, yes, price } or null
    const ONCE = !studio && IMG_OPT && window.DHLogoOnce && window.DHLogoOnce.on(IMG_OPT.tiers[0].sum) ? window.DHLogoOnce : null;   // a picture is paid once for the order, on its own cart line (loader.js)
    // 27.12: a new text box starts like the one before it. On the shop's site only in
    // test mode until Dan says so.
    const SAME_BOX = studio || SAME_BOX_LIVE || !!ctx.test;
    const aiPic = !studio && !!ctx.ai && !!IMG_OPT;   // the customer's picture is prepared for engraving by itself
    const UPL_KEY = 'dh-editor-upl-';
    const job = ctx.job || null;                   // an order the designer works on: kept on the server, not in this browser
    const jobUpl = new Map(Object.entries((job && job.work && job.work.uploads) || {}));
    const uplSet = (id, v) => { if (job) jobUpl.set(id, v); else localStorage.setItem(UPL_KEY + id, v); };
    const uplGet = id => (job ? jobUpl.get(id) : localStorage.getItem(UPL_KEY + id));
    const UPLOADS = new Map();                     // id -> { id, name, type, blob, disp, w, h, ink:{} }
    let imgOptTouched = false;

    const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
    function fitCanvas(img, max) {
      const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      const sc = Math.min(1, max / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
      const g = c.getContext('2d');
      // transparent parts become white (= not engraved), also in the JPEG copies
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      return c;
    }
    const canvasBlob = (c, type, q) => new Promise(res => c.toBlob(res, type, q));
    const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

    // Engraving look in the surface colour: alpha = darkness (over white).
    function inkCanvas(u, color) {
      if (u.ink[color]) return u.ink[color];
      const src = u.disp, c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      const g = c.getContext('2d');
      g.drawImage(src, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      const hex = color.replace('#', ''), full = hex.length === 3 ? hex.split('').map(x => x + x).join('') : hex.slice(0, 6);
      const R = parseInt(full.slice(0, 2), 16), G = parseInt(full.slice(2, 4), 16), B = parseInt(full.slice(4, 6), 16);
      for (let i = 0; i < p.length; i += 4) {
        const a = p[i + 3] / 255;
        const L = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) * a + 255 * (1 - a);
        p[i] = R; p[i + 1] = G; p[i + 2] = B; p[i + 3] = Math.round(Math.min(255, Math.max(0, (255 - L) * 1.15)));
      }
      g.putImageData(d, 0, 0);
      return (u.ink[color] = c);
    }

    // Studio: the picture is traced, and what shows is exactly what is engraved.
    // A DXF drawing (u.vec) needs no tracing: `f` closed shapes for filling,
    // `l` what stays a line then, `a` every outline as a line. Width 1, centred.
    function traceOf(o, u) {
      if (u.vec) return o.fill ? { polys: u.vec.f, lines: u.vec.l } : { polys: [], lines: u.vec.a };
      if (!u.t) u.t = window.DHTrace.grey(u.disp);
      const inv = o.inv == null ? u.t.darkBg : o.inv, lv = Math.min(248, Math.max(8, u.t.otsu + ((o.dark == null ? 50 : o.dark) - 50) * 2.2 * (inv ? -1 : 1)));
      const key = Math.round(lv) + (inv ? 'i' : '');
      if (!u.tr || u.tr.key !== key) u.tr = { key, polys: window.DHTrace.trace(u.t, lv, inv), ink: {} };
      return u.tr;
    }
    function tracedCanvas(o, u, color) {
      const t = traceOf(o, u);
      if (!t.ink[color]) {
        const W = 1500, c = document.createElement('canvas');
        c.width = W; c.height = Math.max(1, Math.round(W * u.h / u.w));
        const g = c.getContext('2d');
        g.setTransform(W, 0, 0, W, W / 2, c.height / 2); g.fillStyle = color;
        g.fill(new Path2D(EE.polysToPathD(t.polys, 6)), 'evenodd');
        t.ink = { [color]: c };          // only the shade in use is kept
      }
      return t.ink[color];
    }

    const tallOf = (o, u) => o.aspect / (u.h / u.w);   // height stretch of a picture
    const linePath = (lines, d) => lines.map(([p, shut]) => 'M' + p.map(q => q[0].toFixed(d) + ' ' + q[1].toFixed(d)).join('L') + (shut ? 'Z' : '')).join('');
    function drawVec(g, o, u, color, w, px) {        // g is in mm, centred on the drawing; px = one screen pixel in mm
      const t = traceOf(o, u), key = o.fill ? 'pf' : 'pl';
      if (!u[key]) u[key] = [new Path2D(EE.polysToPathD(t.polys, 6)), new Path2D(linePath(t.lines, 6))];
      const put = path => { const p = new Path2D(); p.addPath(path, new DOMMatrix([w, 0, 0, w * tallOf(o, u), 0, 0])); return p; };
      g.save(); g.fillStyle = g.strokeStyle = color; g.setLineDash([]); g.lineJoin = 'round';
      if (t.polys.length) g.fill(put(u[key][0]), 'evenodd');
      if (t.lines.length) { g.lineWidth = 1.4 * px; g.stroke(put(u[key][1])); }
      g.restore();
    }
    function registerVec(id, d, persist) {
      UPLOADS.set(id, { id, name: d.name, type: 'dxf', vec: d.vec, w: d.w, h: d.h, ink: {} });
      if (persist) try { uplSet(id, JSON.stringify(d)); } catch (e) { /* too big: until the page is closed */ }
    }

    async function registerUpload(id, name, type, blob, persist, sig) {
      const url = URL.createObjectURL(blob);
      try {
        const img = await loadImg(url);
        const u = { id, name, type, blob, sig, disp: fitCanvas(img, studio ? 1600 : 900), w: img.naturalWidth, h: img.naturalHeight, ink: {} };
        UPLOADS.set(id, u);
        if (persist) {
          // A smaller copy survives a page reload (the draft); best effort.
          try {
            const small = await canvasBlob(fitCanvas(img, 1600), 'image/jpeg', 0.9);
            uplSet(id, JSON.stringify({ name, type, sig, data: await blobToDataURL(small) }));
          } catch (e) { /* storage full — fine, it just won't survive a reload */ }
        }
        return u;
      } finally { URL.revokeObjectURL(url); }
    }
    async function restoreUpload(id) {
      if (UPLOADS.has(id)) return true;
      try {
        const raw = JSON.parse(uplGet(id) || 'null');
        if (raw && raw.vec) { registerVec(id, raw, false); return true; }
        if (!raw || !raw.data) return false;
        const blob = await (await fetch(raw.data)).blob();
        await registerUpload(id, raw.name, blob.type || 'image/jpeg', blob, false, raw.sig);
        return true;
      } catch (e) { return false; }
    }
    function pruneUploads() {
      if (job) return;
      const keep = new Set(allObjects().filter(o => o.type === 'image').flatMap(o => [o.upl, o.src]));
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.indexOf(UPL_KEY) === 0 && !keep.has(k.slice(UPL_KEY.length))) localStorage.removeItem(k);
        }
      } catch (e) { /* ignore */ }
    }
    const imageObjs = () => allObjects().filter(o => o.type === 'image');

    // ---------------------------------------------------------- canvas

    const CTRL = {
      originX: 'center', originY: 'center', strokeWidth: 0, objectCaching: false,
      lockRotation: true, lockScalingFlip: true, lockSkewingX: true, lockSkewingY: true,
      borderColor: '#c8a96e', cornerColor: '#ffffff', cornerStrokeColor: '#8f6f33', cornerStyle: 'circle',
      transparentCorners: false, cornerSize: 16, touchCornerSize: 40, borderScaleFactor: 2,
    };

    // Studio on a computer: corners resize, the bars on the sides stretch one
    // way only, and the round handle turns (it clicks into place every 15°).
    let handles = null;
    function studioHandles(fo, all) {
      if (!all) { fo.dhPlain = true; return; }      // text on an exact circle: only the corners
      if (!handles) {
        const U = fabric.controlsUtils, P = fabric.Object.prototype.controls;
        const paint = (c, x, y, a, f) => { c.save(); c.translate(x, y); c.rotate(a * Math.PI / 180); c.fillStyle = '#fff'; c.strokeStyle = '#8f6f33'; c.lineWidth = 1.5; f(c); c.restore(); };
        const bar = (w, h) => function (c, x, y, st, o) { paint(c, x, y, o.angle, () => { c.beginPath(); if (c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, 4); else c.rect(-w / 2, -h / 2, w, h); c.fill(); c.stroke(); }); };
        const side = (x, y, tall) => new fabric.Control({ x, y, sizeX: tall ? 14 : 24, sizeY: tall ? 24 : 14, actionHandler: tall ? U.scalingX : U.scalingY, cursorStyleHandler: U.scaleCursorStyleHandler, actionName: 'scale', render: tall ? bar(9, 20) : bar(20, 9) });
        const turn = y => new fabric.Control({ x: 0, y, offsetY: y < 0 ? -30 : 30, sizeX: 28, sizeY: 28, actionHandler: U.rotationWithSnapping, cursorStyle: 'grab', actionName: 'rotate', withConnection: true,
          render: (c, x, yy) => paint(c, x, yy, 0, () => {
            c.beginPath(); c.arc(0, 0, 11, 0, Math.PI * 2); c.fill(); c.stroke();
            c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, 5.2, -0.3, Math.PI * 1.45); c.stroke();
            c.fillStyle = '#8f6f33'; c.beginPath(); c.moveTo(1.6, -8.4); c.lineTo(1.6, -2.2); c.lineTo(-3.2, -5.3); c.closePath(); c.save(); c.scale(-1, 1); c.translate(-1.5, 0); c.fill(); c.restore();
          }) });
        handles = { tl: P.tl, tr: P.tr, bl: P.bl, br: P.br, ml: side(-0.5, 0, true), mr: side(0.5, 0, true), mt: side(0, -0.5, false), mb: side(0, 0.5, false), turnT: turn(-0.5), turnB: turn(0.5) };
      }
      fo.controls = handles;
      fo.lockRotation = false; fo.snapAngle = 15; fo.snapThreshold = 3;
      fo.dhAll = true;
    }
    // which handles have room: the round one goes to the side that is on the page
    function showHandles(fo) {
      if (!fo.dhAll) return;
      const w = fo.width * fo.scaleX * k + 2 * fo.padding, h = fo.height * fo.scaleY * k + 2 * fo.padding, v = canvas.viewportTransform;
      const at = s => { const p = turned(0, s * (h / 2 + 44), fo.angle), x = fo.left * v[0] + v[4] + p.x, y = fo.top * v[3] + v[5] + p.y; return Math.min(x, y, canvas.width / canvas.getRetinaScaling() - x, canvas.height / canvas.getRetinaScaling() - y); };
      const top = at(-1) >= 0 || at(-1) >= at(1);
      fo.setControlsVisibility({ tl: true, tr: true, bl: true, br: true, ml: h >= 40, mr: h >= 40, mt: w >= 50, mb: w >= 50, turnT: top, turnB: !top });
    }
    // half of the room an object takes, turned as it is
    function extent(fo, sx, sy) {
      const a = (fo.angle || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = fo.width * (sx == null ? fo.scaleX : sx) / 2, h = fo.height * (sy == null ? fo.scaleY : sy) / 2;
      return { w: c * w + s * h, h: s * w + c * h };
    }

    function buildFabric(o) {
      const s = surf();
      let fo;
      if (o.type === 'image') {
        // A box in mm whose own render paints the customer's image (engraving
        // look). Its width IS widthMm, so the size/scale logic is the same as
        // for symbols.
        const u = UPLOADS.get(o.upl);
        const ink = u && !u.vec ? (studio ? tracedCanvas(o, u, s.engrave.color) : inkCanvas(u, s.engrave.color)) : null, op = s.engrave.opacity;
        fo = new fabric.Rect(Object.assign({}, CTRL, { width: o.widthMm, height: o.widthMm * o.aspect, fill: 'rgba(0,0,0,0)', left: o.cx, top: o.cy }));
        fo._render = function (ctx) {
          const w = this.width, h = this.height;
          if (u && u.vec) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * op; drawVec(ctx, o, u, s.engrave.color, w, 1 / (k * (this.scaleX || 1))); ctx.globalAlpha = ga; }
          const busy = picRun.has(o.id) || converting.has(o.id);
          if (ink) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * op * (busy ? 0.35 : 1); ctx.drawImage(ink, -w / 2, -h / 2, w, h); ctx.globalAlpha = ga; }
          if (busy) {
            const px = 1 / (k * (this.scaleX || 1)), t = 'מכינים לחריטה…';
            ctx.save(); ctx.scale(px, px); ctx.font = '600 13px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const tw = ctx.measureText(t).width + 18; ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fillRect(-tw / 2, -13, tw, 26); ctx.fillStyle = '#5c4518'; ctx.fillText(t, 0, 1); ctx.restore();
          }
          ctx.lineWidth = 1 / Math.max(k, 0.01); ctx.setLineDash([3 / k, 2 / k]); ctx.strokeStyle = 'rgba(143,111,51,0.55)';
          ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.setLineDash([]);
        };
        fo.dhIc = { x: 0, y: 0 };
        fo.angle = rotOf(o);
        fo.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false, mtr: false });
        if (COARSE) { fo.hasControls = false; fo.borderScaleFactor = 2.5; } else if (studio) studioHandles(fo, true);
        fo.dhId = o.id;
        return fo;
      }
      const lay = layoutFor(o);
      if (lay.polys.length) {
        fo = new fabric.Path(EE.polysToPathD(lay.polys, 3), Object.assign({}, CTRL, {
          fill: s.engrave.color, opacity: s.engrave.opacity, fillRule: 'evenodd',
          left: o.cx + lay.ink.cx, top: o.cy + lay.ink.cy,
        }));
        fo.dhIc = turned(lay.ink.cx, lay.ink.cy, rotOf(o));
        fo.set({ angle: rotOf(o), left: o.cx + fo.dhIc.x, top: o.cy + fo.dhIc.y });
      } else {
        // an empty text box: a big, tappable hint frame ("tap here to add
        // text"). The hint itself is drawn in after:render.
        const A = zoneAt(o.cx, o.cy, s);
        const w = Math.min(A.w * 0.66, A.w - 4), h = Math.min(Math.max(o.sizeMm || 10, A.h * 0.2), A.h - 4);
        fo = new fabric.Rect(Object.assign({}, CTRL, { width: w, height: h, fill: desk ? 'rgba(0,0,0,0)' : 'rgba(200,169,110,0.12)', left: o.cx, top: o.cy }));
        if (desk) { fo.evented = fo.selectable = fo.hasControls = fo.hasBorders = false; }
        fo.dhIc = { x: 0, y: 0 };
        fo.dhEmpty = true;
      }
      fo.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false, mtr: false });
      if (COARSE) { fo.hasControls = false; fo.borderScaleFactor = 2.5; } else if (studio && !fo.dhEmpty) studioHandles(fo, !o.arc);
      fo.dhId = o.id;
      return fo;
    }

    // The engraving zones of a surface, in its mm frame (one zone = the whole area).
    function zonesOf(s) { s = s || surf(); return s.zonesMm || [{ x: 0, y: 0, w: s.areaMm.w, h: s.areaMm.h }]; }
    // The zone a point belongs to: the one it is in, else the nearest.
    function zoneAt(x, y, s) {
      const Z = zonesOf(s);
      let best = Z[0], bd = Infinity;
      for (const z of Z) {
        const dx = Math.max(z.x - x, 0, x - (z.x + z.w)), dy = Math.max(z.y - y, 0, y - (z.y + z.h));
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = z; }
      }
      return best;
    }
    const arcOf = fo => { const o = findObj(fo.dhId); return o && o.arc && !fo.dhEmpty ? o.arc : null; };
    function clampFo(fo) {
      if (arcOf(fo)) { fo.setCoords(); return; }
      const z = zoneAt(fo.left, fo.top);
      const { w: hw, h: hh } = extent(fo);
      fo.left = hw * 2 >= z.w ? z.x + z.w / 2 : Math.min(Math.max(fo.left, z.x + hw), z.x + z.w - hw);
      fo.top = hh * 2 >= z.h ? z.y + z.h / 2 : Math.min(Math.max(fo.top, z.y + hh), z.y + z.h - hh);
      fo.setCoords();
    }
    function applyHitPadding(fo) {
      const wPx = fo.width * fo.scaleX * k, hPx = fo.height * fo.scaleY * k;
      fo.padding = Math.max(COARSE ? 6 : 2, ((fo.dhAll ? 46 : MIN_TOUCH) - Math.min(wPx, hPx)) / 2);
      showHandles(fo);
      fo.setCoords();
    }
    function snapClamp(fo) {
      const z = zoneAt(fo.left, fo.top), snap = 8 / k;
      guides.z = z;
      const ic = arcOf(fo) ? fo.dhIc : { x: 0, y: 0 };          // an arc snaps by the centre of its circle
      guides.v = Math.abs(fo.left - ic.x - (z.x + z.w / 2)) < snap; if (guides.v) fo.left = z.x + z.w / 2 + ic.x;
      guides.h = Math.abs(fo.top - ic.y - (z.y + z.h / 2)) < snap; if (guides.h) fo.top = z.y + z.h / 2 + ic.y;
      clampFo(fo);
    }
    // one side only: as far as the area allows, and not to a sliver
    function limitSide(fo, axis) {
      const z = zoneAt(fo.left, fo.top), X = Math.min(fo.left - z.x, z.x + z.w - fo.left), Y = Math.min(fo.top - z.y, z.y + z.h - fo.top);
      const one = extent(fo, axis === 'x' ? 1 : 0, axis === 'x' ? 0 : 1), rest = extent(fo, axis === 'x' ? 0 : 1, axis === 'x' ? 1 : 0);
      const max = Math.max(1, Math.min(one.w > 1e-6 ? (X - rest.w) / one.w : 1e9, one.h > 1e-6 ? (Y - rest.h) / one.h : 1e9)), len = axis === 'x' ? fo.width : fo.height;
      const sc = Math.min(max, Math.max(Math.min(1, 1.5 / len), 0.1, axis === 'x' ? fo.scaleX : fo.scaleY));
      fo.scaleX = axis === 'x' ? sc : 1; fo.scaleY = axis === 'x' ? 1 : sc;
    }
    function limitScale(fo, sc) {
      const z = zoneAt(fo.left, fo.top), o = findObj(fo.dhId), full = extent(fo, 1, 1);
      const sMax = Math.min(Math.min(fo.left - z.x, z.x + z.w - fo.left) / full.w, Math.min(fo.top - z.y, z.y + z.h - fo.top) / full.h);
      let sMin = 0.05;
      if (o && o.type === 'text') sMin = 2 / o.sizeMm;
      if (o && o.type === 'symbol') sMin = 3 / o.widthMm;
      if (o && o.type === 'image') sMin = Math.min(1, 5 / o.widthMm);
      return Math.max(sMin, arcOf(fo) ? Math.min(6, sc) : Math.min(sMax, sc));
    }
    function commitScale(fo) {
      const o = findObj(fo.dhId);
      if (!o) return;
      const sc = fo.scaleX || 1, sy = fo.scaleY || 1, even = Math.abs(sc - sy) < 1e-6;
      if (!even || Math.abs(sc - 1) > 1e-6) {
        if (o.type === 'image') { o.widthMm = round2(o.widthMm * sc); if (!even) o.aspect *= sy / sc; } else {
          if (Math.abs(sy - 1) > 1e-6) { if (o.type === 'text') { o.sizeMm = round2(o.sizeMm * sy); o.prefSizeMm = o.sizeMm; } else o.widthMm = round2(o.widthMm * sy); }
          if (!even) o.sx = (o.sx || 1) * sc / sy;
        }
        delete o.prefW;
      }
      if (!arcOf(fo)) {
        if (fo.dhAll) setAngle(o, fo.angle);
        putCentre(o, fo.left, fo.top);
      }
      placeObject(o, { select: true });
      guides.v = guides.h = false;
      syncPanel(false);
      afterChange(true);
    }
    function setAngle(o, deg) { deg = Math.round((((deg % 360) + 540) % 360 - 180) * 10) / 10; if (deg === -180) deg = 180; if (deg) o.rot = deg; else delete o.rot; }
    function putCentre(o, x, y) { const ic = buildFabric(o).dhIc; o.cx = x - ic.x; o.cy = y - ic.y; }   // the middle of what is seen stays put
    function commitMove(fo) {
      const o = findObj(fo.dhId);
      if (!o) return;
      o.cx = fo.left - fo.dhIc.x;
      o.cy = fo.top - fo.dhIc.y;
      guides.v = guides.h = false;
      updateReadout();
      afterChange(true);
    }
    function nearestObject(p, maxMm) {
      let best = null, bestD = Infinity;
      for (const fo of foMap.values()) {
        const { w: hw, h: hh } = extent(fo);
        const d = Math.hypot(Math.max(Math.abs(p.x - fo.left) - hw, 0), Math.max(Math.abs(p.y - fo.top) - hh, 0));
        if (d < bestD) { bestD = d; best = fo; }
      }
      return bestD <= maxMm ? best : null;
    }

    function placeObject(o, opts) {
      const options = opts || {};
      const A = zoneAt(o.cx, o.cy);
      const key = o.type === 'text' ? 'sizeMm' : 'widthMm';
      const before = o[key];
      if (o.type === 'text' && o.prefSizeMm && o.sizeMm < o.prefSizeMm) o.sizeMm = o.prefSizeMm;
      if (o.type !== 'text' && o.prefW) { o.widthMm = o.prefW; delete o.prefW; }   // it had to shrink while turned
      let fo = buildFabric(o);
      const ex = extent(fo), full = o[key];
      if (!fo.dhEmpty && !o.arc && (ex.w * 2 > A.w + 0.02 || ex.h * 2 > A.h + 0.02)) {
        o[key] = round2(o[key] * Math.min(A.w / ex.w, A.h / ex.h) / 2 * 0.97);
        if (studio && o.type !== 'text') o.prefW = full;
        fo = buildFabric(o);
      }
      const shrunk = o[key] < before - 0.005;
      clampFo(fo);
      applyHitPadding(fo);
      o.cx = fo.left - fo.dhIc.x;
      o.cy = fo.top - fo.dhIc.y;
      const old = foMap.get(o.id);
      quiet++;
      if (old) {
        const idx = canvas.getObjects().indexOf(old);
        canvas.remove(old);
        canvas.insertAt(fo, Math.max(0, idx));
      } else canvas.add(fo);
      foMap.set(o.id, fo);
      if (options.select) canvas.setActiveObject(fo);
      quiet--;
      canvas.requestRenderAll();
      return { fo, shrunk };
    }

    function renderSurface() {
      if (!shown.has(state.current)) state.current = inUse()[0].key;
      const s = surf();
      endEdit(false);
      quiet++; canvas.discardActiveObject(); canvas.clear(); quiet--;
      foMap.clear();
      E.bg.src = s.img.url;
      E.bg.alt = s.label;
      lastWidth = 0;
      fitStage();
      for (const o of cur().objects) placeObject(o);
      renderTabs();
      renderChoice();
      syncPanel(true);
    }

    // Colour buttons on an add-on whose choice asks for a colour, and a short
    // line offering the add-ons not picked yet (with a button down to the picker).
    function renderChoice() {
      const s = surf();
      const offers = gateGroups().filter(g => g.some(x => x.pick) && !g.some(live));
      E.addons.hidden = !offers.length;
      if (offers.length) {
        const names = offers.flatMap(g => g.map(x => x.label));
        E.addonsTxt.textContent = `אפשר להוסיף ${names.join(' או ')}. בוחרים למטה, והלשונית תופיע כאן.`;
        E.addonsGo.onclick = () => {
          const row = bridge.sideOptionRow(offers[0][0].gate.nameIncludes);
          if (!row) return;
          row.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const was = row.style.outline;
          row.style.outline = '3px solid #c8a96e'; row.style.outlineOffset = '4px';
          setTimeout(() => { row.style.outline = was; }, 2500);
        };
      }
      const cs = s.colors || [];
      E.colors.hidden = !cs.length;
      if (!cs.length) { E.colors.innerHTML = ''; return; }
      const chosen = cur().color || '';
      E.colors.innerHTML = '<span class="lbl">צבע:</span>' + cs.map(c =>
        `<button type="button" class="dhe-color" data-color="${escHtml(c)}" aria-pressed="${c === chosen}"><i style="background:${swatchOf(c)}"></i>${escHtml(c)}</button>`).join('');
    }
    const SWATCH = [[/זהב/, '#c9a23a'], [/כחול/, '#2c5ea8'], [/אדום/, '#b8282e'], [/כסו?ף/, '#b9bec4'], [/שחור/, '#232323'], [/ירוק/, '#2e7d4f'], [/ורוד/, '#e48aa6'], [/סגול/, '#6a4c9c'], [/לבן/, '#f4f4f4'], [/כתום/, '#e07b24']];
    const swatchOf = c => (SWATCH.find(([re]) => re.test(c)) || [0, '#9a958c'])[1];

    // The design moves to the alternative tab, kept in proportion to its area;
    // the tab it came from goes back to an empty text box.
    function moveDesign(from, to) {
      const A = zonesOf(from)[0], B = zonesOf(to)[0];
      const k2 = Math.min(1, B.w / A.w, B.h / A.h);
      const moved = state.surfaces[from.key].objects.map(o => {
        const n = Object.assign({}, o, { id: uid(), cx: B.x + (o.cx - A.x) * (B.w / A.w), cy: B.y + (o.cy - A.y) * (B.h / A.h) });
        if (k2 < 1) {
          if (n.type === 'text') { n.sizeMm = round2(n.sizeMm * k2); n.prefSizeMm = n.sizeMm; } else if (n.widthMm) n.widthMm = round2(n.widthMm * k2);
        }
        return n;
      });
      const font = (textObjs(from)[0] || {}).font || lastFont || DEFAULT_FONT;
      state.surfaces[to.key].objects = moved;
      state.surfaces[from.key].objects = [newText(from, '', font, { cx: A.x + A.w / 2, cy: A.y + A.h / 2 })];
    }

    // The customer picked (or changed, or dropped) an add-on on the site. Its
    // tab appears and opens, and the page goes back up to the editor; switching
    // to another choice takes the design along; "no" hides the tab (its design
    // waits there in case they pick it again).
    function refreshPicks(jump) {
      const next = pickedKeys();
      const added = [...next].filter(k => !shown.has(k)), removed = [...shown].filter(k => !next.has(k));
      if (!added.length && !removed.length) return;
      let to = null;
      for (const k of added) {
        to = SURFACES.find(x => x.key === k);
        const from = rivals(to).find(r => removed.includes(r.key) && surfaceHasContent(r));
        if (from && !surfaceHasContent(to)) moveDesign(from, to);
      }
      shown = next;
      if (to) state.current = to.key;
      renderSurface();
      afterChange(true);
      const open = root.isConnected && !root.hidden && root.style.display !== 'none';
      if (jump && to && open) {
        const r = root.getBoundingClientRect();
        window.scrollTo({ top: Math.max(0, window.scrollY + r.top - 70), behavior: 'smooth' });
        toast(`נוסף ${plainLabel(to)}: מעצבים אותו כאן`);
      }
    }
    let pickT = null;
    const onSiteChoice = e => {
      if (!e.target || !e.target.closest || !e.target.closest('.clsCatalogElmExtraRow') || root.contains(e.target)) return;
      clearTimeout(pickT);
      pickT = setTimeout(() => refreshPicks(true), 80);
    };
    if (SURFACES.some(x => x.pick)) {
      bridge.form.addEventListener('click', onSiteChoice, true);
      bridge.form.addEventListener('change', onSiteChoice, true);
    }

    // The image fills the width, up to ~55% of the screen height.
    function fitStage() {
      const s = surf();
      const avail = E.stageWrap.clientWidth;
      const fit = avail + (desk ? window.innerHeight / 1e5 : 0);
      if (!avail || fit === lastWidth) return;
      lastWidth = fit;
      // on a computer the product gets all the height left above its one line of buttons
      const maxH = desk ? Math.max(260, root.clientHeight - 16 - (avail < 640 ? 96 : 50) - (E.tabs.hidden ? 0 : E.tabs.offsetHeight + 6)) : Math.max(ctx.studioName ? 180 : 220, (window.innerHeight || 700) * (ctx.studioName ? (window.innerWidth >= 900 ? 0.62 : 0.32) : 0.55));
      const W = Math.round(Math.min(avail, maxH * s.img.w / s.img.h));
      const H = Math.round(W * s.img.h / s.img.w);
      E.stage.style.width = W + 'px';
      E.stage.style.height = H + 'px';
      canvas.setDimensions({ width: W, height: H });
      k = (s.area.wPct / 100 * W) / s.areaMm.w;
      canvas.setViewportTransform([k, 0, 0, k, s.area.xPct / 100 * W, s.area.yPct / 100 * H]);
      for (const fo of foMap.values()) applyHitPadding(fo);
      canvas.requestRenderAll();
    }

    function setupCanvas() {
      canvas = new fabric.Canvas(E.cv, {
        selection: false, preserveObjectStacking: true, centeredScaling: true, uniformScaling: true,
        enableRetinaScaling: true, targetFindTolerance: 6,
      });
      canvas.on('selection:created', () => { if (!quiet) syncPanel(true); });
      canvas.on('selection:updated', () => { if (!quiet) syncPanel(true); });
      canvas.on('selection:cleared', () => { if (!quiet) syncPanel(true); });
      canvas.on('object:moving', e => { snapClamp(e.target); updateReadout(); });
      canvas.on('object:scaling', e => {
        const fo = e.target;
        const side = e.transform && { ml: 'x', mr: 'x', mt: 'y', mb: 'y' }[e.transform.corner];
        if (side) { limitSide(fo, side); return; }
        fo.scaleX = fo.scaleY = limitScale(fo, fo.scaleX);
        updateReadout(fo.scaleX);
      });
      canvas.on('object:rotating', e => { if (E.ang) E.ang.value = String(Math.round((((e.target.angle % 360) + 540) % 360 - 180) * 10) / 10); });
      canvas.on('object:modified', e => {
        const fo = e.target;
        if (foMap.get(fo.dhId) !== fo) return;
        const o = findObj(fo.dhId);
        if (!o) return;
        if (Math.abs((fo.scaleX || 1) - 1) > 1e-6 || Math.abs((fo.scaleY || 1) - 1) > 1e-6 || (fo.dhAll && Math.abs(fo.angle - rotOf(o)) > 1e-6)) { commitScale(fo); return; }
        o.cx = fo.left - fo.dhIc.x;
        o.cy = fo.top - fo.dhIc.y;
        applyHitPadding(fo);
        guides.v = guides.h = false;
        syncPanel(false);
        afterChange(true);
      });

      // Touch: a finger near an object picks it; with something selected a
      // drag anywhere on the image moves it; a tap (no drag) on a text opens
      // the writing bar; a tap on empty space deselects.
      // Pointer handling (mouse and touch alike): a press near an object
      // picks it, and a drag anywhere on the image moves the selection — so
      // on the computer you can drag from near the piece too, not only on it.
      let drag = null, tapT = null;
      canvas._shouldClearSelection = () => false;
      canvas.on('mouse:down', opt => {
        drag = null;
        tapT = null;
        if (opt.target) {
          // pressing on the object's own box — Fabric moves/resizes it itself;
          // remember the start so a tap with no movement can open the text
          tapT = { fo: opt.target, ox: opt.target.left, oy: opt.target.top };
          return;
        }
        // pressed off every object's box: do NOT grab a nearby object and drag
        // it. On touch, a tap close to a text still opens it for writing;
        // otherwise the press just clears the selection.
        const near = COARSE ? nearestObject(canvas.getPointer(opt.e), 22 / k) : null;
        if (near) { canvas.setActiveObject(near); tapT = { fo: near, ox: near.left, oy: near.top, near: true }; }
        else canvas.discardActiveObject();
      });
      const tapToEdit = fo => {
        const o = findObj(fo.dhId);
        if (o && o.type === 'text') startEdit(o);
      };
      canvas.on('mouse:up', () => {
        const t = tapT;
        drag = null;
        tapT = null;
        // a tap (no real move) on/near a text opens it for writing (touch)
        if (t && COARSE && Math.hypot(t.fo.left - t.ox, t.fo.top - t.oy) * k < 3) tapToEdit(t.fo);
        if (guides.v || guides.h) guides.v = guides.h = false;
        canvas.requestRenderAll();
      });

      // desktop: double-click a text to edit it
      canvas.on('mouse:dblclick', opt => {
        if (opt.target) tapToEdit(opt.target);
      });

      // Two-finger pinch resizes the selected (or nearest) object.
      const wrap = canvas.wrapperEl;
      let pinch = null, swallow = false;
      const fingerDist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
      const toMm = (cx, cy) => {
        const r = canvas.upperCanvasEl.getBoundingClientRect(), v = canvas.viewportTransform;
        return { x: (cx - r.left - v[4]) / v[0], y: (cy - r.top - v[5]) / v[3] };
      };
      wrap.addEventListener('touchstart', e => {
        if (e.touches.length < 2) return;
        e.preventDefault(); e.stopPropagation();
        swallow = true;
        if (pinch) return;
        // the object between the fingers wins; otherwise the selected one
        const t = e.touches;
        let fo = nearestObject(toMm((t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2), 30 / k) || canvas.getActiveObject();
        if (!fo) return;
        if (fo !== canvas.getActiveObject()) canvas.setActiveObject(fo);
        drag = null;
        tapT = null;
        fo.lockMovementX = fo.lockMovementY = true;
        pinch = { fo, d0: fingerDist(e.touches), s0: fo.scaleX || 1 };
      }, { capture: true, passive: false });
      wrap.addEventListener('touchmove', e => {
        if (!swallow) return;
        e.preventDefault(); e.stopPropagation();
        if (!pinch || e.touches.length < 2) return;
        const fo = pinch.fo;
        fo.scaleX = fo.scaleY = limitScale(fo, pinch.s0 * fingerDist(e.touches) / pinch.d0);
        fo.setCoords();
        updateReadout(fo.scaleX);
        canvas.requestRenderAll();
      }, { capture: true, passive: false });
      const pinchEnd = e => {
        if (!swallow) return;
        if (e.touches.length > 0) { e.stopPropagation(); return; }
        swallow = false;
        if (pinch) {
          const fo = pinch.fo;
          pinch = null;
          fo.lockMovementX = fo.lockMovementY = false;
          commitScale(fo);
        }
      };
      wrap.addEventListener('touchend', pinchEnd, { capture: true });
      wrap.addEventListener('touchcancel', pinchEnd, { capture: true });

      canvas.on('after:render', opt => {
        const c = (opt && opt.ctx) || canvas.contextContainer;
        const r = canvas.getRetinaScaling(), v = canvas.viewportTransform, A = surf().areaMm, px = 1 / k;
        c.save();
        c.setTransform(v[0] * r, 0, 0, v[3] * r, v[4] * r, v[5] * r);
        const outline = () => {
          if (surf().zonesMm) { for (const z of surf().zonesMm) c.strokeRect(z.x, z.y, z.w, z.h); return; }
          if (surf().area.shape === 'ellipse') { c.beginPath(); c.ellipse(A.w / 2, A.h / 2, A.w / 2, A.h / 2, 0, 0, Math.PI * 2); c.stroke(); } else c.strokeRect(0, 0, A.w, A.h);
        };
        c.lineWidth = 2.4 * px; c.strokeStyle = 'rgba(0,0,0,0.35)'; c.setLineDash([]); outline();
        c.lineWidth = 1.3 * px; c.strokeStyle = 'rgba(255,255,255,0.92)'; c.setLineDash([6 * px, 4 * px]); outline();
        c.setLineDash([]);
        c.strokeStyle = '#e8b04a'; c.lineWidth = 1.5 * px;
        const gz = (surf().zonesMm && guides.z) || { x: 0, y: 0, w: A.w, h: A.h };
        if (guides.v) { c.beginPath(); c.moveTo(gz.x + gz.w / 2, gz.y); c.lineTo(gz.x + gz.w / 2, gz.y + gz.h); c.stroke(); }
        if (guides.h) { c.beginPath(); c.moveTo(gz.x, gz.y + gz.h / 2); c.lineTo(gz.x + gz.w, gz.y + gz.h / 2); c.stroke(); }
        const am = activeModel();
        if (am && am.arc) {
          c.strokeStyle = 'rgba(47,111,214,0.75)'; c.lineWidth = px; c.setLineDash([5 * px, 5 * px]);
          c.beginPath(); c.arc(am.cx, am.cy, am.arc.d / 2, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
          c.beginPath(); c.moveTo(am.cx - 6 * px, am.cy); c.lineTo(am.cx + 6 * px, am.cy); c.moveTo(am.cx, am.cy - 6 * px); c.lineTo(am.cx, am.cy + 6 * px); c.stroke();
        }
        for (const id of badIds) {
          const fo = foMap.get(id);
          if (!fo) continue;
          const w = extent(fo).w * 2, h = extent(fo).h * 2;
          c.strokeStyle = '#d93025'; c.lineWidth = 2 * px; c.setLineDash([4 * px, 3 * px]);
          c.strokeRect(fo.left - w / 2 - 3 * px, fo.top - h / 2 - 3 * px, w + 6 * px, h + 6 * px);
        }
        // dashed frame + hint on each empty text box (in the mm space)
        // on a computer the text box is beside the product, so nothing to tap here
        const empties = desk ? [] : cur().objects.filter(o => o.type === 'text' && !o.text.trim());
        if (desk && !cur().objects.some(o => o.type !== 'text' || o.text.trim())) {
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillStyle = 'rgba(107,100,90,0.75)'; c.font = `${Math.min(17 * px, A.w * 0.075)}px system-ui, sans-serif`;
          c.fillText('לחצו "+ טקסט", או גררו לכאן קובץ', A.w / 2, A.h / 2);
        }
        c.setLineDash([5 * px, 4 * px]); c.lineWidth = 1.6 * px; c.strokeStyle = 'rgba(143,111,51,0.85)';
        for (const o of empties) {
          const fo = foMap.get(o.id);
          if (!fo) continue;
          const w = fo.width * fo.scaleX, h = fo.height * fo.scaleY, rr = Math.min(3, h / 3, w / 3);
          c.beginPath();
          if (c.roundRect) c.roundRect(fo.left - w / 2, fo.top - h / 2, w, h, rr); else c.rect(fo.left - w / 2, fo.top - h / 2, w, h);
          c.stroke();
        }
        c.setLineDash([]);
        if (empties.length) {
          const hint = COARSE ? 'לחצו כאן להוספת הטקסט' : 'לחצו כאן פעמיים להוספת הטקסט';
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
          c.fillStyle = 'rgba(93,74,38,0.95)';
          for (const o of empties) {
            const fo = foMap.get(o.id);
            if (!fo) continue;
            const boxW = fo.width * fo.scaleX;
            let fontMm = 15 / v[0], guard = 0;   // ~15 screen px, shrunk to fit
            c.font = `600 ${fontMm}px "Assistant", system-ui, sans-serif`;
            while (c.measureText(hint).width > boxW * 0.9 && fontMm > 3 / v[0] && guard++ < 40) {
              fontMm *= 0.92; c.font = `600 ${fontMm}px "Assistant", system-ui, sans-serif`;
            }
            c.fillText(hint, fo.left, fo.top);
          }
        }
        c.restore();
      });
    }

    // ---------------------------------------------------------- panels

    function renderTabs() {
      E.tabs.hidden = inUse().length < 2;
      E.tabs.innerHTML = '';
      for (const s of inUse()) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(s.key === state.current));
        b.textContent = s.label;
        b.addEventListener('click', () => {
          if (s.key === state.current) return;
          state.current = s.key;
          toggleSymbols(false);
          renderSurface();
          afterChange(false);
          lastWidth = 0; fitStage();
          if (job && job.onTab) job.onTab(SURFACES.indexOf(s));
        });
        E.tabs.appendChild(b);
      }
    }

    E.colors.addEventListener('click', e => {
      const b = e.target.closest('[data-color]'); if (!b) return;
      cur().color = b.dataset.color;
      renderChoice();
      afterChange(true);
    });

    // ---- computer: the text box, the fonts and the symbols are always there.
    // They work on the selected text, or on the last one when none is selected.
    let deskTab = null;
    const deskText = () => { const o = activeModel(); return o && o.type === 'text' ? o : textToReturn() || cur().objects.find(x => x.type === 'text') || null; };
    function selectObj(o) { const fo = foMap.get(o.id); if (fo && canvas.getActiveObject() !== fo) { canvas.setActiveObject(fo); canvas.requestRenderAll(); } }
    // ---- text round a circle, by its exact diameter
    const arcText = () => (desk ? deskText() : activeModel());
    const arcIn = a => (a.fit ? a.fit === 'in' : a.side === 'bottom');
    const cm2 = mm => String(Math.round(mm * 10) / 100);
    function paintArc() {
      if (!studio) return;
      const o = arcText(), a = o && o.type === 'text' && o.arc;
      for (const b of all('[data-arc]')) b.setAttribute('aria-pressed', String((a ? a.side : '') === b.dataset.arc));
      E.arcSet.hidden = E.arcInfo.hidden = !a;
      paintShape(o);
      if (!a) return;
      for (const b of all('[data-fit]')) b.setAttribute('aria-pressed', String((b.dataset.fit === 'in') === arcIn(a)));
      if (document.activeElement !== E.arcD) E.arcD.value = cm2(a.d);
      let lo = Infinity, hi = 0;
      for (const p of layoutFor(o).polys) for (const [x, y] of p) { const q = Math.hypot(x, y); if (q < lo) lo = q; if (q > hi) hi = q; }
      E.arcInfo.title = (arcIn(a) ? 'כל הכיתוב בתוך הקוטר ונוגע בו.' : a.side === 'bottom' ? 'הכיתוב מחוץ לקוטר ונוגע בו.' : 'הכיתוב מחוץ לקוטר, לפי בסיס האותיות.') + ' המספרים: הקוטר הפנימי והחיצוני של הכיתוב בפועל.';
      E.arcInfo.textContent = hi ? `בפועל ${cm2(lo * 2)}–${cm2(hi * 2)}` : '';
    }
    // angle, stretch and spacing of what is selected
    const plainAspect = o => { const u = UPLOADS.get(o.upl); return u ? u.h / u.w : o.aspect; };
    const stretched = o => (o.type === 'image' ? Math.abs(o.aspect / plainAspect(o) - 1) > 0.002 : Math.abs(stretchOf(o) - 1) > 0.002);
    let gapAt = -1, gapOf = null;           // which room the slider changes: -1 = all of them
    function lineSpace(v, back) {
      const o = arcText(); if (!o) return {};
      if (gapAt < 0) return { lineSpacing: v };
      const g = Object.assign({}, o.gaps), d = back ? 0 : Math.round((v - (o.lineSpacing || 1.15)) * 1000) / 1000;
      if (Math.abs(d) < 0.001) delete g[gapAt]; else g[gapAt] = d;
      return { gaps: Object.keys(g).length ? g : undefined };
    }
    function paintShape(t) {
      const o = activeModel();
      if (o && document.activeElement !== E.ang) E.ang.value = String(o.arc ? o.arc.deg || 0 : o.rot || 0);
      E.unstretch.hidden = !o || !stretched(o);
      const text = t && t.type === 'text' ? t : null;
      // one line has nothing to line up with, and on an arc every line is in the middle
      const rows = text && !text.arc && text.text.includes('\n');
      E.alignRow.title = rows ? '' : text && text.arc ? 'בקשת כל השורות באמצע' : 'היישור הוא בין השורות, ולכן צריך לפחות שתי שורות';
      for (const b of E.alignRow.querySelectorAll('button')) { b.disabled = !rows; b.setAttribute('aria-pressed', String(!!rows && (text.align || 'center') === b.dataset.align)); }
      E.editTa.style.textAlign = rows ? text.align || 'center' : 'center';
      E.spL.value = text ? Math.round((text.ls || 0) * 100) : 0;
      E.spLineRow.hidden = !text || !text.text.includes('\n');
      // all the lines together, or the room between two of them
      const gaps = text ? text.text.split('\n').length - 1 : 0;
      if (!text || text.id !== gapOf || gapAt >= gaps) { gapAt = -1; gapOf = text ? text.id : null; }
      E.gapRow.hidden = gaps < 2;
      if (gaps > 1) {
        const want = ['כל השורות', ...Array.from({ length: gaps }, (x, i) => `${i + 1}–${i + 2}`)];
        if (E.gapRow.children.length !== want.length) { E.gapRow.textContent = ''; want.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.gap = i - 1; b.textContent = t; if (i) b.title = `הרווח בין שורה ${i} לשורה ${i + 1}`; b.addEventListener('click', () => { gapAt = i - 1; paintShape(arcText()); }); E.gapRow.append(b); }); }
        for (const b of E.gapRow.children) { const i = +b.dataset.gap; b.setAttribute('aria-pressed', String(i === gapAt)); b.classList.toggle('own', i >= 0 && !!(text.gaps && text.gaps[i])); }
      }
      E.spH.max = gapAt >= 0 ? 500 : 220; E.spH.value = text ? Math.round(((text.lineSpacing || 1.15) + (gapAt >= 0 && text.gaps && text.gaps[gapAt] || 0)) * 100) : 115;
    }
    function turnTo(deg) {
      const o = activeModel(), fo = o && foMap.get(o.id);
      if (!fo) return;
      if (o.arc) { if ((o.arc.deg || 0) !== deg) setArc({ deg }); return; }
      const x = fo.left, y = fo.top;
      setAngle(o, deg); putCentre(o, x, y);
      if (placeObject(o, { select: true }).shrunk) toast('הוקטן כדי להיכנס לאזור בזווית הזאת');
      syncPanel(false); afterChange(true);
    }
    function setSpace(change, done) {
      const o = arcText();
      if (!o || o.type !== 'text') return;
      const fo = foMap.get(o.id), x = fo && fo.left, y = fo && fo.top;
      Object.assign(o, change);
      if (o.text.trim()) { if (fo && !o.arc) putCentre(o, x, y); placeObject(o, { select: true }); }
      if (done) { syncPanel(false); afterChange(true); }
    }
    function setArc(change) {
      const o = arcText();
      if (!o || o.type !== 'text') return;
      const A = surf().areaMm;
      if (change.side === '') { if (!o.arc) return; delete o.arc; o.cx = A.w / 2; o.cy = A.h / 2; } else {
        const first = !o.arc;
        o.arc = Object.assign({ d: round2(Math.min(A.w, A.h) * 0.8), side: 'top', deg: 0 }, o.arc, change);
        delete o.rot; delete o.sx;
        if (first) {                      // the circle's centre on the centre of the area
          o.cx = A.w / 2; o.cy = A.h / 2; o.prefSizeMm = o.sizeMm;
          const lay = layoutFor(o), room = Math.min(A.w, A.h) / 2 - (arcIn(o.arc) ? 0 : lay.letterHeightMm * 1.35);
          if (o.text.trim() && room > 5 && o.arc.d / 2 > room) o.arc.d = round2(room * 2);
        }
      }
      placeObject(o, { select: true });
      syncPanel(false);
      afterChange(true);
    }
    function syncDesk(o) {
      const t = deskText();
      if (!editingId) { E.editTa.value = t ? t.text : ''; if (t) E.editTa.style.fontFamily = `"dh-${t.font}", system-ui, sans-serif`; fitEditBox(); }
      if (!o || o.type !== 'text') { if (t) { if (E.fontChips.children.length) updateFontChips(t); else buildFontChips(t); } }
    }
    function deskFonts(o) {                    // the list follows the language being typed
      if (E.moreFonts.hidden) return;
      const tab = scriptOf(o.text) || (hasHebrew(o.text) || !/[A-Za-z]/.test(o.text) ? 'he' : 'en');
      if (tab !== deskTab) { deskTab = tab; buildMoreFonts(tab); }
    }

    async function pickFont(f, b) {
      if (desk && !(activeModel() || {}).font) { const t = deskText(); if (t) selectObj(t); }
      const m = activeModel();
      if (!m || m.type !== 'text') return;
      if (!EE.hasFont(f.id)) {
        b.classList.add('loading');
        try { await ensureFont(f.id); } catch (e) { toast('לא הצלחתי לטעון את הגופן. נסו שוב.'); return; } finally { b.classList.remove('loading'); }
        if (activeModel() !== m) return;
      }
      m.font = f.id;
      lastFont = f.id;
      if (editingId === m.id) E.editTa.style.fontFamily = `"dh-${f.id}", system-ui, sans-serif`;
      const { shrunk } = placeObject(m, { select: true });
      if (shrunk) toast('הטקסט הוקטן כדי להיכנס לאזור החריטה');
      if (f.google && !E.fontChips.querySelector(`[data-font="${f.id}"]`)) buildFontChips(m);
      syncPanel(false);
      afterChange(true);
    }

    function fontChip(f) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dhe-chip';
      b.dataset.font = f.id;
      b.innerHTML = '<span class="sample"></span><span class="name"></span>';
      b.querySelector('.sample').style.fontFamily = `"dh-${f.id}", system-ui, sans-serif`;
      b.addEventListener('click', () => pickFont(f, b));
      return b;
    }

    // ---- "עוד גופנים": the Google Fonts selection. Each font file loads only
    // when its button scrolls into view (or is picked).
    let moreTab = null, moreSeen = null;
    const hasHebrew = t => /[א-ת]/.test(t || '');
    function toggleMoreFonts(open) {
      if (open === !E.moreFonts.hidden) return;
      E.moreFonts.hidden = !open;
      // while open, everything between the product and the fonts steps aside
      root.classList.toggle('dhe-more-open', open);
      E.btnMoreFonts.setAttribute('aria-expanded', String(open));
      if (moreSeen) { moreSeen.disconnect(); moreSeen = null; }
      if (!open) { syncFontScroll(); return; }
      endEdit();                       // closes the keyboard and uncovers the product
      const o = activeModel();
      buildMoreFonts((o && scriptOf(o.text)) || (o && o.text.trim() && !hasHebrew(o.text) ? 'en' : 'he'));
      showWithProduct(E.moreFonts);
    }
    // The product and the open picker on one screen, once: after this, trying
    // fonts or symbols needs no scrolling.
    function showWithProduct(panel) {
      if (desk) return;
      const top = E.stageWrap.getBoundingClientRect().top;
      if (top < 0 || panel.getBoundingClientRect().bottom > window.innerHeight - 110) window.scrollBy({ top: top - 6, behavior: 'smooth' });
    }
    // Loads a font when its button scrolls into view inside `box`.
    function lazyFonts(box) {
      const load = id => ensureFont(id).then(() => { const o = desk ? deskText() : activeModel(); if (o && o.type === 'text') updateFontChips(o); })
        .catch(() => { const b = box.querySelector(`[data-font="${id}"]`); if (b) b.classList.remove('loading'); });
      if (!('IntersectionObserver' in window)) return { observe: b => load(b.dataset.font), disconnect() {} };
      const io = new IntersectionObserver(es => {
        for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); load(e.target.dataset.font); }
      }, { root: box, rootMargin: '200px' });
      return io;
    }
    function buildMoreFonts(tab) {
      moreTab = tab;
      for (const b of E.moreTabs.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === tab));
      if (moreSeen) moreSeen.disconnect();
      E.moreGrid.innerHTML = '';
      E.moreGrid.scrollTop = 0;
      moreSeen = lazyFonts(E.moreGrid);
      for (const f of tab === 'ru' || tab === 'ar' ? fontsFor(tab) : FONTS) {
        if (!f.google || f.dropped || !inTab(f, tab)) continue;
        if (f.minMm && surf().areaMm.h < f.minMm * 2.5) continue;   // needs large letters
        const b = fontChip(f);
        E.moreGrid.appendChild(b);
        moreSeen.observe(b);
      }
      const o = desk ? deskText() : activeModel();
      if (o && o.type === 'text') updateFontChips(o);
    }

    let stripScript = null, stripSeen = null;
    function buildFontChips(o) {
      E.fontChips.innerHTML = '';
      if (stripSeen) { stripSeen.disconnect(); stripSeen = null; }
      stripScript = scriptOf(o.text);
      const rowHe = document.createElement('div'); rowHe.className = 'dhe-font-row';
      const rowEn = document.createElement('div'); rowEn.className = 'dhe-font-row';
      E.fontChips.append(rowHe, rowEn);   // Hebrew on top, English below
      // Google fonts already used in this design come first in their row
      const used = new Set(allObjects().filter(x => x.type === 'text').map(x => x.font));
      used.add(o.font);
      if (stripScript) {
        // Russian or Arabic text: only fonts that can write it, over both rows
        const list = fontsFor(stripScript).filter(f => !f.minMm || surf().areaMm.h >= f.minMm * 2.5);
        stripSeen = lazyFonts(E.fontChips);
        list.forEach((f, i) => { const b = fontChip(f); (i < Math.ceil(list.length / 2) ? rowHe : rowEn).appendChild(b); stripSeen.observe(b); });
      } else {
        for (const f of FONTS.filter(x => x.google && used.has(x.id) && (x.lang === 'he' || x.lang === 'en')).concat(FONTS.filter(x => !x.google))) {
          (f.en ? rowEn : rowHe).appendChild(fontChip(f));
        }
      }
      updateFontChips(o);
      const on = E.fontChips.querySelector(`[data-font="${o.font}"]`);
      if (on) {
        const sc = E.fontChips, r = on.getBoundingClientRect(), c = sc.getBoundingClientRect();
        if (r.left < c.left || r.right > c.right) sc.scrollLeft += (r.left + r.width / 2) - (c.left + c.width / 2);
      }
      syncFontScroll();
      requestAnimationFrame(syncFontScroll);
    }

    function updateFontChips(o) {
      if (!o || o.type !== 'text') return;
      if (desk) deskFonts(o);
      if (scriptOf(o.text) !== stripScript) { buildFontChips(o); return; }
      const line = (o.text.split('\n').find(l => l.trim()) || '').trim();
      const only = re => [...line.replace(re, ' ').replace(/ +/g, ' ').trim()].slice(0, 12).join('').trim();
      const heSample = only(/[^\u0590-\u05FF ]/g) || 'אבג';
      const enSample = only(/[^A-Za-z ]/g) || 'Abc', heOnly = desk && !hasHebrew(line) && /[A-Za-z]/.test(line) ? enSample : heSample;
      const ruSample = only(/[^\u0400-\u04FF ]/g) || 'Абв', arSample = only(/[^\u0600-\u06FF ]/g) || 'أبجد';
      const sample = (f, sc) => (sc === 'ru' ? ruSample : sc === 'ar' ? arSample : f.en ? enSample : heOnly);
      const clean = EE.cleanText(o.text);
      for (const b of [...E.fontChips.querySelectorAll('.dhe-chip'), ...E.moreGrid.querySelectorAll('.dhe-chip')]) {
        const f = FONTS.find(x => x.id === b.dataset.font);
        const loaded = EE.hasFont(f.id);
        const miss = loaded && EE.checkChars(clean, EE.getFont(f.id)).missing.length > 0;
        b.classList.toggle('warn', miss);
        b.classList.toggle('loading', !loaded);
        b.setAttribute('aria-pressed', String(o.font === f.id));
        // the compact grid has room for about nine letters: whole words first
        const inGrid = E.moreGrid.contains(b);
        const full = sample(f, inGrid ? moreTab : stripScript);
        b.querySelector('.sample').textContent = inGrid && full.length > 9 ? (full.slice(0, 10).replace(/ \S*$/, '').slice(0, 9)) : full;
        b.querySelector('.name').textContent = miss ? f.label + ' · חסרות אותיות' : f.label;
        b.title = miss ? 'בגופן הזה חסרות חלק מהאותיות שכתבתם' : f.label;
      }
    }

    // The written text to go back to on this side: the last one touched.
    let lastTextId = null;
    function textToReturn() {
      const t = cur().objects.filter(x => x.type === 'text' && String(x.text || '').trim());
      return t.find(x => x.id === lastTextId) || t[t.length - 1] || null;
    }
    function syncPanel(reset) {
      const o = activeModel();
      if (editingId && (!o || o.id !== editingId)) endEdit();
      E.quick.hidden = !o;
      E.panelEmpty.hidden = !!o;
      E.panelText.hidden = !(o && o.type === 'text');
      if (studio && o && o.type === 'text' && editId !== o.id && (o.arc || o.gaps)) E.foldText.open = true;
      if (E.panelText.hidden) toggleMoreFonts(false);
      paintImagePanel();
      if (desk) syncDesk(o);
      paintArc();
      // what can be done with the selected object, right under the product
      E.actions.hidden = !o;
      root.classList.toggle('dhe-has-sel', !!o);
      E.btnEditTxt.hidden = !(o && o.type === 'text');
      E.btnSwapSym.hidden = !(o && o.type === 'symbol');
      E.iReplace.hidden = !(o && o.type === 'image');
      E.btnDelete.setAttribute('aria-label', !o ? 'מחיקה' : o.type === 'text' ? 'מחיקת הטקסט' : o.type === 'symbol' ? 'מחיקת הסמל: ' + symLabel(o.symbol) : 'מחיקת הלוגו / התמונה');
      if (o && o.type === 'text') lastTextId = o.id;
      E.btnAddText.textContent = desk ? '+ טקסט' : !textToReturn() ? '+ טקסט' : o && o.type === 'text' ? '+ עוד טקסט' : 'חזרה לטקסט';
      E.panelImg.hidden = !(o && o.type === 'image');
      // Selecting/tapping any object collapses the "בחרו סמל" picker grid,
      // so it doesn't linger over the text panel and confuse the customer.
      // The symbol being tried from the picker keeps it open.
      if (o && o.id !== pickId && o.id !== pickFrom) toggleSymbols(false);
      if (!o) { editId = null; updateReadout(); return; }
      if (o.type === 'text') {
        if (reset || editId !== o.id) buildFontChips(o); else updateFontChips(o);
      }
      editId = o.id;
      updateReadout();
    }

    // The only measurement the customer sees: the engraved letter height.
    function updateReadout(liveScale) {
      const fo = canvas && canvas.getActiveObject();
      const o = fo ? findObj(fo.dhId) : null;
      if (studio) {                       // the workshop only (the shop shows the height beside it): the number sits between − and +, and can be typed
        const t = !!o && o.type === 'text'; E.sizeWord.hidden = t; E.sizeMmBox.hidden = !t; E.selInfo.textContent = '';
        if (t && document.activeElement !== E.sizeMm) E.sizeMm.value = fmt(letterMm(o) * (liveScale || 1));
        return;
      }
      if (o && o.type === 'text' && !fo.dhEmpty) {
        E.selInfo.innerHTML = `גובה אות <strong>${fmt(layoutFor(o).letterHeightMm * (liveScale || 1))} מ״מ</strong>`;
      } else {
        E.selInfo.textContent = '';
      }
    }

    // ---- symbol picker, by category. While it is open the first tap places a
    // symbol and the next taps swap it, so symbols can be tried like fonts.
    let pickId = null, pickFrom = null, symCat = null;
    const iconCache = new Map();
    function symIcon(sym) {
      if (!iconCache.has(sym.id)) {
        const lay = EE.layoutSymbol(sym, 100), b = lay.ink;
        iconCache.set(sym.id, `<svg viewBox="${b.x0.toFixed(1)} ${b.y0.toFixed(1)} ${b.w.toFixed(1)} ${b.h.toFixed(1)}" aria-hidden="true"><path d="${EE.polysToPathD(lay.polys, 1)}" fill="currentColor" fill-rule="evenodd"/></svg>`);
      }
      return iconCache.get(sym.id);
    }
    // the first category shown fits the product
    function firstCategory() {
      const t = document.title;
      if (/קרש|בוצ|סכין|שף|גריל|סינר|תבלין/.test(t)) return 'food';
      if (/יין|ויסקי|בירה|כוס|פלאסק|פותחן|מקינטה|ספל/.test(t)) return 'drink';
      return 'love';
    }
    function buildSymGrid(cat) {
      symCat = cat;
      for (const b of E.symTabs.querySelectorAll('[data-cat]')) b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
      E.symGrid.innerHTML = '';
      for (const id of categories().find(c => c.id === cat).symbols) {
        const sym = SYMBOLS.find(x => x.id === id);
        if (!sym) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dhe-sym';
        btn.dataset.sym = id;
        btn.title = sym.label;
        btn.setAttribute('aria-label', sym.label);
        btn.innerHTML = symIcon(sym);
        // not everyone knows the zodiac signs by sight
        if (cat === 'zodiac') { const n = document.createElement('span'); n.textContent = sym.label.replace('מזל ', ''); btn.appendChild(n); }
        btn.addEventListener('click', () => pickSymbol(sym));
        E.symGrid.appendChild(btn);
      }
      markPicked();
    }
    function markPicked() {
      const o = pickId && findObj(pickId);
      for (const b of E.symGrid.children) b.setAttribute('aria-pressed', String(!!o && o.symbol === b.dataset.sym));
    }
    function toggleSymbols(open, swapObj) {
      if (open === !E.symPanel.hidden) return;
      if (open) {
        toggleMoreFonts(false);
        endEdit();
        const o = activeModel();
        pickId = swapObj ? swapObj.id : null;
        pickFrom = o ? o.id : null;
      } else pickId = pickFrom = null;
      E.symPanel.hidden = !open;
      root.classList.toggle('dhe-sym-open', open);
      E.btnAddSym.setAttribute('aria-expanded', String(open));
      if (!open) return;
      const own = swapObj && categories().find(c => c.symbols.includes(swapObj.symbol));
      showSymbols(own && own.id);
    }
    async function showSymbols(cat) {
      if (!categories().length) {
        E.symGrid.textContent = 'טוען סמלים…';
        try { await ensureIcons(); } catch (e) { E.symGrid.textContent = 'הסמלים לא נטענו. סגרו ונסו שוב.'; return; }
        if (E.symPanel.hidden) return;
      }
      if (!E.symTabs.querySelector('[data-cat]')) {
        E.symTabs.insertAdjacentHTML('afterbegin', categories().map(c => `<button type="button" data-cat="${c.id}">${c.label}</button>`).join(''));
      }
      buildSymGrid(cat || symCat || firstCategory());
      showWithProduct(E.symPanel);
    }
    function pickSymbol(sym) {
      const o = pickId && findObj(pickId);
      if (!o) { addSymbol(sym); return; }
      if (o.symbol === sym.id) return;
      // same place, same visual size (area) as the one it replaces
      const a = layoutFor(o).ink, b = EE.layoutSymbol(sym, 100).ink;
      o.symbol = sym.id;
      o.widthMm = round2(Math.sqrt(a.w * a.h * b.w / b.h));
      placeObject(o, { select: true });
      markPicked();
      syncPanel(false);
      afterChange(true);
    }

    // ---------------------------------------------------------- actions

    function freeSpot() {
      const Z = zonesOf(), objs = desk ? cur().objects.filter(o => o.type !== 'text' || o.text.trim()) : cur().objects;
      for (const dy of [0, 0.25, -0.25, 0.4, -0.4]) {
        for (const A of Z) {
          const y = A.y + A.h / 2 + dy * A.h, x = A.x + A.w / 2;
          const taken = objs.some(o => o.cx >= A.x && o.cx <= A.x + A.w && Math.abs(o.cy - y) < A.h * 0.12);
          if (!taken) return { cx: x, cy: y };
        }
      }
      return { cx: Z[0].x + Z[0].w / 2, cy: Z[0].y + Z[0].h / 2 };
    }

    function newText(s, text, font, spot) {
      return { id: uid(), type: 'text', text, font, sizeMm: s.defaultTextMm, prefSizeMm: s.defaultTextMm, align: 'center', lineSpacing: 1.15, cx: spot.cx, cy: spot.cy };
    }

    // a new box starts like the one that was worked on last: font, size, spacing, angle
    function likeLast(n, keepFont) {
      const L = SAME_BOX ? textObjs(surf()).filter(o => o.id !== n.id && String(o.text || '').trim()) : [], a = activeModel();
      const from = L.find(o => o === a) || L.find(o => o.id === lastTextId) || L[L.length - 1];
      if (!from) return n;
      if (!keepFont) n.font = from.font;
      n.sizeMm = n.prefSizeMm = from.sizeMm; n.align = from.align; n.lineSpacing = from.lineSpacing;
      for (const k of ['ls', 'sx', 'rot']) if (from[k]) n[k] = from[k];
      return n;
    }

    function addText() {
      const s = surf();
      // If an empty text box already exists on this surface, don't add another
      // (that confuses people) — just jump back into editing the empty one.
      const empty = cur().objects.find(o => o.type === 'text' && !String(o.text || '').trim());
      if (empty) { syncPanel(true); startEdit(empty); return; }
      if (cur().objects.filter(o => o.type === 'text').length >= s.limits.textBoxes) { toast(`אפשר עד ${s.limits.textBoxes} תיבות טקסט על ה${s.label}`); return; }
      const o = likeLast(newText(s, '', lastFont, freeSpot()));
      cur().objects.push(o);
      placeObject(o, { select: true });
      syncPanel(true);
      afterChange(true);
      startEdit(o);
    }

    function addSymbol(sym) {
      const s = surf(), spot = freeSpot(), A = zoneAt(spot.cx, spot.cy, s);
      // Symbol limit is per product/surface (so a set gets up to the cap on
      // each item), not across the whole order.
      const symCap = Math.min(s.limits.symbols, bridge.symbolCap);
      if (cur().objects.filter(o => o.type === 'symbol').length >= symCap) { toast(`אפשר עד ${symCap} סמלים על ה${s.label}`); return; }
      const o = { id: uid(), type: 'symbol', symbol: sym.id, widthMm: round2(Math.min(sym.defaultWidthMm, A.h * 0.7)), ...spot };
      cur().objects.push(o);
      if (!E.symPanel.hidden) pickId = o.id;
      placeObject(o, { select: true });
      markPicked();
      syncPanel(true);
      afterChange(true);
    }

    // Customer image: one per order (one paid upgrade). `replaceObj` swaps the
    // file of an image already placed, keeping its spot and width.
    let replaceObj = null, pickKind = 'logo';
    // Studio: a transparent file goes on white, and a white logo made for dark
    // backgrounds turns black, so it is not lost.
    async function plainPicture(file) {
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImg(url), W0 = img.naturalWidth || 1000, H0 = img.naturalHeight || 1000, k0 = Math.min(1, 1600 / Math.max(W0, H0));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W0 * k0)); c.height = Math.max(1, Math.round(H0 * k0));
        const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
        const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
        let clear = 0, ink = 0, lum = 0;
        for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 30) clear++; else if (p[i + 3] > 200) { ink++; lum += p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; } }
        if (clear > p.length / 4 * 0.03 && ink && lum / ink > 190) { for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 0; g.putImageData(d, 0, 0); }
        return await canvasBlob(fitCanvas(c, 1600), 'image/png');
      } finally { URL.revokeObjectURL(url); }
    }

    // ---- photo or logo -> clean artwork for engraving, by AI
    const converting = new Map();              // object id -> when it started
    // Workshop: a file whose kind is known (logo / photo) is prepared by itself.
    async function addAs(f, kind) {
      const had = new Set(imageObjs().map(o => o.upl));
      await addFile(f);
      const o = activeModel();
      if (!f || !kind || !o || o.type !== 'image' || had.has(o.upl)) return;
      o.kind = kind;
      if (!/\.(dxf|pdf|ai)$/i.test(f.name || '') && !/pdf/.test(f.type || '')) convertImage(kind);
    }
    async function convertImage(kind) {
      const o = activeModel();
      if (!o || o.type !== 'image' || !ctx.convert || converting.has(o.id)) return;
      const srcId = o.src || o.upl, src = UPLOADS.get(srcId);
      if (!src) return;
      converting.set(o.id, { t: Date.now(), kind });
      const tick = setInterval(paintImagePanel, 1000);
      paintImagePanel(); canvas.requestRenderAll();
      try {
        const out = await ctx.convert(fitCanvas(src.disp, 1536).toDataURL('image/jpeg', 0.93), kind, src.w, src.h);
        const c = trimPicture(fitCanvas(await loadImg(out), 1600)), u = await registerUpload(uid(), src.name, 'image/png', await canvasBlob(c, 'image/png'), true), x = findObj(o.id);
        if (!x) return;
        const asp = u.h / u.w, w = x.widthMm, h = w * x.aspect;
        x.src = srcId; x.upl = u.id; x.aspect = asp; x.widthMm = round2(Math.min(w, h / asp)); x.dark = 50; x.inv = false;
        placeObject(x, { select: activeModel() === x || !activeModel() });
        syncPanel(true); afterChange(true); pruneUploads();
        toast(kind === 'logo' ? 'הלוגו מוכן. בדקו כל אות מול המקור' : 'האיור מוכן');
      } catch (e) { console.error('[DHEditor] convert', e); toast(e.message || 'ההמרה לא הצליחה. נסו שוב'); } finally { clearInterval(tick); converting.delete(o.id); paintImagePanel(); canvas.requestRenderAll(); }
    }
    // ---- the customer's own picture: prepared in the background while they go
    // on designing. It shows at once; the prepared one takes its place. Slow,
    // refused or not liked: the shop's designer does it, as always.
    const PIC_TRIES = 3, PIC_WAIT = 25000;
    const picMax = aiPic ? IMG_OPT.tiers.length : 1;      // only as many as the site has a price for
    const picTries = new Map();                // uploaded picture -> attempts
    const picRun = new Map();                  // object id -> AbortController
    function picState() { paintPic(); if (canvas) canvas.requestRenderAll(); scheduleSync(); }
    const picPrice = n => { const t = IMG_OPT.tiers, d = t[n - 1] ? t[n - 1].sum - (n > 1 ? t[n - 2].sum : 0) : 0; return d > 0 ? d + ' ₪' : ''; };    // what picture number n adds
    // A logo and a photo go side by side. A second one of the same kind (or no
    // room for another): the customer says whether it replaces or is added.
    function pickPicture(kind) {
      const all = imageObjs(), same = all.filter(o => (o.kind || 'logo') === kind), more = all.length < picMax, act = activeModel();
      const open = to => { E.picAsk.hidden = true; pickKind = kind; replaceObj = to; E.imgFile.value = ''; E.imgFile.click(); };
      if (more && !same.length) return open(null);
      const old = same.includes(act) ? act : same[same.length - 1] || all[all.length - 1], what = k => (k === 'photo' ? 'תמונה' : 'לוגו'), k = old.kind || 'logo';
      E.askSay.textContent = same.length ? `כבר העליתם ${what(k)}. מה לעשות?` : `אפשר ${picMax > 1 ? `עד ${picMax} קבצים` : 'קובץ אחד'} בעיצוב. להחליף את ה${what(k)}?`;
      E.askSwap.textContent = `להחליף את ה${what(k)}`; E.askSwap.onclick = () => open(old);
      E.askMore.hidden = !more; E.askMore.textContent = `להוסיף ${kind === 'photo' ? 'תמונה נוספת' : 'לוגו נוסף'}` + (picPrice(all.length + 1) ? ` · ${picPrice(all.length + 1)}` : ''); E.askMore.onclick = () => open(null);
      E.askNo.onclick = () => { E.picAsk.hidden = true; };
      E.picAsk.hidden = false; E.picAsk.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function stopPicture(id) { const c = picRun.get(id); if (!c) return false; picRun.delete(id); c.abort(); picState(); return true; }
    async function preparePicture(o) {
      const srcId = o.src || o.upl, src = UPLOADS.get(srcId), id = o.id, n = picTries.get(srcId) || 0;
      if (!aiPic || !src || picRun.has(id) || n >= PIC_TRIES) return;
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), PIC_WAIT), mine = () => picRun.get(id) === ctl;
      picTries.set(srcId, n + 1); picRun.set(id, ctl); picState();
      try {
        const r = await fetch(API_BASE + '/api/editor/lineart', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ image: fitCanvas(src.disp, 1536).toDataURL('image/jpeg', 0.92), kind: o.kind === 'logo' ? 'logo' : 'photo', w: src.w, h: src.h }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.png) { if (j.error === 'refused') picTries.set(srcId, PIC_TRIES); throw new Error('lineart ' + r.status + ' ' + (j.error || '')); }
        const c = trimPicture(fitCanvas(await loadImg('data:image/png;base64,' + j.png), 1600));
        const u = await registerUpload(uid(), src.name, 'image/png', await canvasBlob(c, 'image/png'), true), x = findObj(id);
        if (!mine() || !x || (x.src || x.upl) !== srcId) return;       // meanwhile saved, deleted or swapped
        picRun.delete(id);
        swapPicture(x, u, srcId);
        toast(x.kind === 'logo' ? 'הלוגו מוכן לחריטה. בדקו שכל האותיות נכונות' : 'התמונה מוכנה לחריטה', 4500);
      } catch (e) {
        if (!mine()) return;
        console.warn('[DHEditor] picture', e && e.message);
        const x = findObj(id);
        if (x) toast(x.src ? 'הפעם זה לא הצליח. נשארה התמונה הקודמת' : 'את התמונה הזו המעצב שלנו יכין לחריטה. אפשר להמשיך', 5000);
      } finally { clearTimeout(timer); if (mine()) picRun.delete(id); picState(); }
    }
    function swapPicture(x, u, srcId) {         // same place, inside the same frame
      const asp = u.h / u.w, w = x.widthMm, h = w * x.aspect;
      if (srcId) x.src = srcId; else delete x.src;
      x.upl = u.id; x.aspect = asp; x.widthMm = round2(Math.min(w, h / asp));
      const s = SURFACES.find(q => state.surfaces[q.key].objects.includes(x));
      if (s && s.key === state.current) { const on = activeModel(); placeObject(x, { select: !!on && on.id === x.id }); }
      syncPanel(true); afterChange(true); pruneUploads();
    }
    function pictureByHand() {
      const o = activeModel(); if (!o || o.type !== 'image') return;
      stopPicture(o.id);
      const u = o.src && UPLOADS.get(o.src);
      if (u) swapPicture(o, u, null);
      paintPic(); toast('המעצב שלנו יכין את התמונה לחריטה');
    }
    function paintPic() {
      const o = activeModel();
      if (!aiPic || !o || o.type !== 'image') return;
      const run = picRun.has(o.id), left = PIC_TRIES - (picTries.get(o.src || o.upl) || 0), logo = o.kind === 'logo';
      E.picSay.textContent = run ? 'מכינים את התמונה לחריטה, זה לוקח כמה שניות. אפשר להמשיך לעצב בינתיים.'
        : o.src ? (logo ? 'כך הלוגו ייחרט. בדקו שכל האותיות נכונות. המעצב שלנו בודק אותו לפני החריטה.' : 'כך התמונה תיחרט. המעצב שלנו בודק אותה לפני החריטה.')
          : 'המעצב שלנו יכין את התמונה לחריטה ויאשר אותה איתכם לפני הביצוע. כאן קובעים את הגודל והמיקום.';
      E.picAgain.textContent = o.src ? 'ניסיון נוסף' : 'להכין עכשיו';
      E.picAgain.hidden = run || left <= 0; E.picHand.hidden = !run && !o.src;
      E.picRow.hidden = E.picAgain.hidden && E.picHand.hidden;
    }
    function trimPicture(c) {
      const W = c.width, H = c.height, p = c.getContext('2d').getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p[(y * W + x) * 4 + 1] < 170) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < x0) return c;
      const m = Math.round(Math.max(W, H) * 0.008) + 2, a = Math.max(0, x0 - m), b = Math.max(0, y0 - m), w = Math.min(W, x1 + m) - a, h = Math.min(H, y1 + m) - b;
      const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(c, a, b, w, h, 0, 0, w, h);
      return o;
    }
    function paintImagePanel() {
      const o = activeModel();
      if (!studio) return paintPic();
      if (!o || o.type !== 'image') return;
      const run = converting.get(o.id), u = UPLOADS.get(o.upl), vec = !!(u && u.vec);
      E.aiRow.hidden = vec; E.inkRow.hidden = vec; E.fillRow.hidden = !vec; E.vecFill.checked = !!o.fill;
      if (document.activeElement !== E.dimW) E.dimW.value = cm2(o.widthMm);
      if (document.activeElement !== E.dimH) E.dimH.value = cm2(o.widthMm * o.aspect);
      if (vec) return;
      for (const b of all('[data-ai]')) {
        const me = b.dataset.ai;
        b.disabled = !!run;
        b.hidden = !!o.kind && me !== o.kind;                 // loaded as a logo or a photo: only "again" is left
        b.classList.toggle('primary', !o.kind);
        b.textContent = run && run.kind === me ? `ממיר… ${Math.round((Date.now() - run.t) / 1000)} שנ'` : o.kind ? (o.src ? 'להמיר שוב' : 'להמיר עם AI') : me === 'photo' ? 'תמונה לאיור · AI' : 'ניקוי לוגו · AI';
      }
      E.aiBack.hidden = !o.src || !!run;
      E.inkDark.value = o.dark == null ? 50 : o.dark;
      if (u) { traceOf(o, u); E.inkInv.checked = o.inv == null ? u.t.darkBg : o.inv; }
    }

    // ---- a DXF drawing, in its true size
    async function addDxf(file) {
      const target = replaceObj && findObj(replaceObj.id); replaceObj = null;
      if (file.size > 40 * 1024 * 1024) { toast('הקובץ גדול מדי (עד 40MB)'); return; }
      if (!target && imageObjs().length >= 8) { toast('אפשר עד 8 קבצים בעיצוב אחד'); return; }
      let d;
      try { d = window.DHDxf.parse(await file.text()); } catch (e) { if (!e.user) console.error('[DHEditor] dxf', e); toast(e.user ? e.message : 'לא הצלחנו לקרוא את קובץ ה-DXF'); return; }
      const box = L => EE.bbox(L.map(c => c.pts)), n = d.notes, out = [];
      if (n.text) out.push('טקסט (צריך להמיר אותו לקווים בתוכנה שבה נוצר)');
      if (n.hatch) out.push('מילוי HATCH');
      if (n.hidden.length) out.push('שכבות מוסתרות: ' + n.hidden.slice(0, 3).join(', '));
      if (n.other.length) out.push(n.other.slice(0, 3).join(', '));
      const left = out.length ? 'לא נטען מהקובץ: ' + out.join(' · ') : '';
      if (!d.contours.length) { toast(left || 'לא נמצאו קווים בקובץ'); return; }
      const b = box(d.contours), w = Math.max(b.w, b.h * 0.01, 0.01), h = Math.max(b.h, w * 0.001);
      const shut = d.contours.filter(c => c.closed && !c.line), f = EE.union(shut.map(c => c.pts), 'evenodd');
      const norm = p => p.map(q => [+((q[0] - b.cx) / w).toFixed(7), +((q[1] - b.cy) / w).toFixed(7)]), ln = c => [norm(c.pts), c.closed ? 1 : 0];
      const vec = { f: f.map(norm), l: d.contours.filter(c => !c.closed || c.line).map(ln), a: d.contours.map(ln) };
      // filled like a logo, unless that would blacken a frame or a cutting line
      const area = Math.abs(f.reduce((t, p) => t + p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2, 0));
      const fill = f.length > 0 && area < 0.75 * b.w * b.h;
      // on an empty page the page follows the file: our own files bring their
      // size along (GUIDE), and a drawing larger than the page enlarges it
      const g = d.guide.length ? box(d.guide) : null, A0 = surf().areaMm;
      let at = null;
      if (!target && ctx.onSize && !cur().objects.some(o => o.type !== 'text' || o.text.trim())) {
        if (g && d.guide.length === 1 && g.w >= 5 && g.h >= 5) {
          if (ctx.onSize({ w: g.w, h: g.h, shape: d.guide[0].pts.length > 8 ? 'ellipse' : 'rect' })) { const A = surf().areaMm; at = { cx: A.w / 2 + b.cx - g.cx, cy: A.h / 2 + b.cy - g.cy }; }
        } else if (b.w > A0.w + 0.02 || b.h > A0.h + 0.02) ctx.onSize({ w: Math.max(A0.w, Math.ceil(b.w - 0.01)), h: Math.max(A0.h, Math.ceil(b.h - 0.01)) });
      }
      const id = uid(), name = (file.name || 'DXF').replace(/\.dxf$/i, '');
      registerVec(id, { name, vec, w, h }, true);
      let o = target;
      if (o) { delete o.src; delete o.dark; delete o.inv; } else { o = { id: uid(), type: 'image', ...(at || freeSpot()) }; cur().objects.push(o); }
      Object.assign(o, { upl: id, name, aspect: h / w, widthMm: w, fill });
      const { shrunk } = placeObject(o, { select: true });
      syncPanel(true); afterChange(true); pruneUploads();
      const size = `${cm2(b.w)}×${cm2(b.h)} ס"מ`;
      toast((shrunk ? `הקובץ הוקטן כדי להיכנס לאזור. הגודל המקורי ${size}.` : `נטען בגודל המקורי, ${size}.`) + (d.units ? '' : ' בקובץ לא רשומות יחידות, הנחתי מ"מ.') + (left ? ' ' + left : ''), left || !d.units || shrunk ? 7000 : 0);
    }
    const addFile = async file => (file && studio && (/\.dxf$/i.test(file.name || '') || /dxf/i.test(file.type || '')) ? addDxf(file) : file && studio && (/pdf$/i.test(file.type || '') || /\.(pdf|ai)$/i.test(file.name || '')) ? addPdf(file) : addImageFile(file));
    // A PDF becomes a picture. One page goes straight in; of several, one is picked.
    async function addPdf(file) {
      const target = replaceObj; replaceObj = null;
      toast('פותחים את ה-PDF…');
      let doc;
      try {
        const U = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/', lib = await import(U + 'pdf.min.mjs');
        lib.GlobalWorkerOptions.workerSrc = U + 'pdf.worker.min.mjs';
        doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false, cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/', cMapPacked: true, standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/' }).promise;
      } catch (e) { console.error(e); toast(e && e.name === 'PasswordException' ? 'ה-PDF נעול בסיסמה. בקשו מהלקוח קובץ פתוח' : 'ה-PDF לא נפתח. הורידו אותו ושמרו כתמונה'); return; }
      const draw = async (n, edge) => { const pg = await doc.getPage(n), v = pg.getViewport({ scale: 1 }), view = pg.getViewport({ scale: edge / Math.max(v.width, v.height) }), c = document.createElement('canvas'); c.width = Math.ceil(view.width); c.height = Math.ceil(view.height); await pg.render({ canvasContext: c.getContext('2d'), viewport: view, background: 'rgba(255,255,255,1)' }).promise; return c; };
      const n = doc.numPages < 2 ? 1 : await new Promise(done => {
        const d = document.createElement('div'); d.className = 'dhe-pdf'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'בחירת עמוד');
        d.innerHTML = `<div><h2>איזה עמוד להוסיף?</h2><div class="dhe-pdf-pages"></div><button type="button" class="dhe-btn">ביטול</button></div>`;
        const end = v => { document.removeEventListener('keydown', esc, true); d.remove(); done(v); }, esc = e => { if (e.key === 'Escape') { e.stopPropagation(); end(0); } };
        document.addEventListener('keydown', esc, true); d.querySelector('.dhe-btn').onclick = () => end(0); root.appendChild(d);
        (async () => { for (let i = 1; i <= Math.min(doc.numPages, 24) && d.isConnected; i++) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'עמוד ' + i); b.append(await draw(i, 260), document.createTextNode(String(i))); b.onclick = () => end(i); d.querySelector('.dhe-pdf-pages').append(b); if (i === 1) b.focus(); } })().catch(e => console.error(e));
      });
      if (!n) return;
      const blob = await canvasBlob(await draw(n, 2600), 'image/png'); replaceObj = target;
      await addImageFile(new File([blob], (file.name || 'קובץ').replace(/\.\w+$/, '') + '.png', { type: 'image/png' }));
    }

    async function addImageFile(file) {
      if (!file) return;
      if (/\.dwg$/i.test(file.name || '')) { toast('קובץ DWG צריך לשמור כ-DXF לפני הטעינה'); return; }
      if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp|gif)$/i.test(file.name || '')) { toast('אפשר להעלות קובץ תמונה בלבד (JPG או PNG)'); return; }
      if (file.size > 25 * 1024 * 1024) { toast('הקובץ גדול מדי (עד 25MB)'); return; }
      const target = replaceObj, kind = pickKind; replaceObj = null;
      if (!target && imageObjs().length >= (studio ? 8 : picMax)) { toast((picMax > 1 ? `אפשר עד ${picMax} קבצים.` : 'אפשר לוגו / תמונה אחת.') + ' כדי להחליף, בחרו אותה ולחצו "החלפה".'); return; }
      toast('מעלה את הקובץ…');
      let u;
      try {
        // Keep the original when it is a small JPG/PNG; otherwise a high-quality copy.
        let blob = file, type = file.type;
        if (studio) { blob = await plainPicture(file); type = 'image/png'; } else if (!(/^image\/(png|jpeg)$/.test(type) && file.size <= 2.8 * 1024 * 1024)) {
          const url = URL.createObjectURL(file);
          try {
            const img = await loadImg(url);
            const c = fitCanvas(img, 2400);
            blob = await canvasBlob(c, 'image/jpeg', 0.92); type = 'image/jpeg';
          } finally { URL.revokeObjectURL(url); }
        }
        u = await registerUpload(uid(), file.name || 'logo', type, blob, true, ONCE ? await ONCE.sig(file) : undefined);
      } catch (e) { toast('לא הצלחנו לקרוא את הקובץ. נסו קובץ JPG או PNG.'); return; }
      const s = surf(), spot = freeSpot(), A = zoneAt(spot.cx, spot.cy, s), aspect = u.h / u.w;
      let o = target && findObj(target.id);
      if (o) {
        stopPicture(o.id);
        const home = SURFACES.find(q => state.surfaces[q.key].objects.includes(o));
        if (home && home.key !== state.current) { endEdit(); state.current = home.key; renderSurface(); }
        o.upl = u.id; o.aspect = aspect; o.name = u.name; delete o.src; delete o.dark; delete o.inv; delete o.fill;
      } else {
        let widthMm = round2(Math.min(A.w * 0.6, (A.h * 0.7) / aspect));
        // another picture: smaller, where it covers least of what is there
        if (!studio && cur().objects.some(x => x.type === 'image')) {
          widthMm = round2(Math.min(A.w * 0.3, (A.h * 0.5) / aspect));
          const w = widthMm, h = w * aspect, boxes = cur().objects.map(x => foMap.get(x.id)).filter(f => f && !f.dhEmpty).map(f => ({ x: f.left, y: f.top, ...extent(f) }));
          const over = (x, y) => boxes.reduce((t, q) => t + Math.max(0, Math.min(x + w / 2, q.x + q.w) - Math.max(x - w / 2, q.x - q.w)) * Math.max(0, Math.min(y + h / 2, q.y + q.h) - Math.max(y - h / 2, q.y - q.h)), 0);
          let best = null;
          for (const Z of zonesOf()) for (const fx of [0.5, 0.18, 0.82]) for (const fy of [0.5, 0.27, 0.73]) { const x = Z.x + Math.min(Z.w - w / 2, Math.max(w / 2, Z.w * fx)), y = Z.y + Math.min(Z.h - h / 2, Math.max(h / 2, Z.h * fy)), c = over(x, y); if (!best || c < best.c - 0.5) best = { c, x, y }; }
          if (best) { spot.cx = round2(best.x); spot.cy = round2(best.y); }
        }
        o = { id: uid(), type: 'image', upl: u.id, name: u.name, aspect, widthMm, ...spot };
        cur().objects.push(o);
      }
      if (aiPic) o.kind = kind;
      placeObject(o, { select: true });
      syncPanel(true);
      afterChange(true);
      pruneUploads();
      if (aiPic) preparePicture(o);
      const plus = aiPic ? picPrice(imageObjs().length) : (IMG_OPT && IMG_OPT.price) || '';
      toast(target ? 'הקובץ הוחלף' : plus ? `הקובץ נוסף · ${plus} נוספו להזמנה` : 'הקובץ נוסף');
    }

    function deleteActive() {
      const o = activeModel();
      if (!o) return;
      stopPicture(o.id);
      if (editingId === o.id) { editingId = null; E.editBox.hidden = true; }
      const fo = foMap.get(o.id);
      cur().objects = cur().objects.filter(x => x.id !== o.id);
      quiet++; canvas.discardActiveObject(); if (fo) canvas.remove(fo); quiet--;
      foMap.delete(o.id);
      canvas.requestRenderAll();
      syncPanel(true);
      afterChange(true);
    }

    // The gentle scrollbar under the fonts: reflect the font strip's scroll and
    // let the customer drag it. Always visible, so it's clear there are more
    // fonts to scroll through.
    function fontScrollState() {
      const el = E.fontChips;
      // Cap to the NARROWER row so you can't scroll past the last chip into
      // blank space (the Hebrew and English rows differ a little in width).
      let content = el.scrollWidth || 1;
      for (const r of el.querySelectorAll('.dhe-font-row')) if (r.scrollWidth) content = Math.min(content, r.scrollWidth);
      const max = Math.max(0, content - el.clientWidth);
      return { max, frac: max <= 1 ? 0 : Math.min(1, Math.abs(el.scrollLeft) / max), ratio: el.clientWidth / content };
    }
    function syncFontScroll() {
      const t = E.fontScrollThumb; if (!t) return;
      const { frac, ratio } = fontScrollState();
      const w = Math.min(100, Math.max(16, ratio * 100));
      t.style.width = w + '%';
      t.style.insetInlineStart = (frac * (100 - w)) + '%';
    }

    // height of a letter in mm: the same number is the same height in every font
    const letterMm = o => layoutFor(o).letterHeightMm;
    function typeSize() {
      const o = activeModel(), v = parseFloat(E.sizeMm.value.replace(',', '.'));
      if (!o || o.type !== 'text' || !(v > 0) || v > 2000 || E.sizeMm.value === fmt(letterMm(o))) return;
      if (resizeStep(v / letterMm(o))) afterChange(true);
    }
    function resizeStep(f) {
      const o = activeModel();
      if (!o) return false;
      const key = o.type === 'text' ? 'sizeMm' : 'widthMm';
      const next = round2(o[key] * f);
      if (next < (o.type === 'text' ? 2 : 3)) { toast('זה הגודל הקטן ביותר'); return false; }
      const prev = o[key];
      delete o.prefW;
      o[key] = next;
      if (o.type === 'text') o.prefSizeMm = next;
      const { shrunk } = placeObject(o, { select: true });
      if (o.type === 'text') o.prefSizeMm = o.sizeMm;
      if (shrunk && f > 1) toast('זה הגודל הגדול ביותר שנכנס לאזור החריטה');
      syncPanel(false);
      renderIssues(validate());
      canvas.requestRenderAll();
      return Math.abs(o[key] - prev) > 0.005;
    }

    function holdRepeat(btn, step, done) {
      let delay = null, repeat = null, changed = false;
      const stop = () => {
        clearTimeout(delay); clearInterval(repeat); delay = repeat = null;
        if (changed) { changed = false; done(); }
      };
      btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        changed = step() || changed;
        delay = setTimeout(() => { repeat = setInterval(() => { changed = step() || changed; }, 140); }, 400);
      });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, stop);
      btn.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (step()) done();
      });
    }

    // lines added or taken off: the room between two lines stays with those lines
    function keepGaps(o, text) {
      if (!o.gaps) return;
      const A = o.text.split('\n'), B = text.split('\n'), n = A.length, m = B.length, out = {};
      if (n === m) return;
      let p = 0; while (p < Math.min(n, m) && A[p] === B[p]) p++;
      for (const [k, v] of Object.entries(o.gaps)) { const i = +k, j = i < p ? i : i + m - n; if (j >= 0 && j < m - 1 && !(j in out)) out[j] = v; }
      if (Object.keys(out).length) o.gaps = out; else delete o.gaps;
    }

    // text lined up to a side grows away from that side while it is typed
    const lineUp = o => (studio && !o.arc && (o.align === 'right' || o.align === 'left') && o.text.trim() ? layoutFor(o).layoutW * stretchOf(o) : 0);
    function keepSide(o, w0) {
      const w1 = w0 && lineUp(o); if (!w1) return;
      const d = turned((o.align === 'right' ? -1 : 1) * (w1 - w0) / 2, 0, rotOf(o)); o.cx += d.x; o.cy += d.y;
    }

    let typingTimer = null;
    function applyLimits(v) {
      const lim = surf().limits;
      let note = '';
      if (FORBIDDEN_RE.test(v)) { v = v.replace(FORBIDDEN_RE, ''); note = 'ניקוד ואימוג\'י לא נתמכים בחריטה'; }
      FORBIDDEN_RE.lastIndex = 0;
      let lines = v.split('\n');
      if (lines.length > lim.linesPerBox) { lines = lines.slice(0, lim.linesPerBox); note = `אפשר עד ${lim.linesPerBox} שורות בתיבה`; }
      lines = lines.map(l => {
        const chars = [...l];
        if (chars.length > lim.charsPerLine) { note = `אפשר עד ${lim.charsPerLine} תווים בשורה`; return chars.slice(0, lim.charsPerLine).join(''); }
        return l;
      });
      return { v: lines.join('\n'), note };
    }

    // ----------------------------------------------------- inline editing
    // Tapping a text on the product opens a floating writing bar pinned to
    // the top of the image, so the design stays in view and the page does
    // not jump when the keyboard opens. The text updates live as you type.

    let editingId = null;

    function fitEditBox() {
      const t = E.editTa;
      t.style.height = 'auto';
      t.style.height = Math.min(t.scrollHeight + 4, Math.max(88, E.stage.clientHeight * 0.55)) + 'px';
    }

    function startEdit(o) {
      if (!o || o.type !== 'text') return;
      toggleSymbols(false);
      const fo = foMap.get(o.id);
      if (fo && canvas.getActiveObject() !== fo) { canvas.setActiveObject(fo); canvas.requestRenderAll(); }
      editingId = o.id;
      E.editBox.hidden = false;
      E.editTa.value = o.text;
      E.editTa.style.fontFamily = `"dh-${o.font}", system-ui, sans-serif`;
      E.editTa.style.textAlign = o.align === 'left' ? 'left' : o.align === 'right' ? 'right' : 'center';
      fitEditBox();
      if (document.activeElement !== E.editTa) E.editTa.focus({ preventScroll: true });
      if (desk) return;
      const len = E.editTa.value.length;
      try { E.editTa.setSelectionRange(len, len); } catch (e) { /* ok */ }
      const r = E.stage.getBoundingClientRect();
      const vh = window.innerHeight || 700;
      if (r.top < 0 || r.top > vh * 0.4) E.stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function endEdit(commit) {
      if (!editingId) return;
      editingId = null;
      E.editBox.hidden = !desk;
      clearTimeout(typingTimer);
      if (commit !== false) pushHistory();
    }

    // Typing Russian or Arabic in a font that has no such letters: move to one
    // that does, and back to the earlier font when the text is changed back.
    const fontBefore = new Map();
    function fitFontToScript(o) {
      const sc = scriptOf(o.text), f = FONTS.find(x => x.id === o.font) || {};
      let to = null;
      if (sc && !f[sc]) to = SCRIPT_FONT[sc];
      else if (!sc && fontBefore.has(o.id) && o.text.trim()) to = fontBefore.get(o.id);
      if (!to || to === o.font) return;
      if (!EE.hasFont(to)) {
        ensureFont(to).then(() => {
          if (!findObj(o.id) || scriptOf(o.text) !== sc) return;
          fitFontToScript(o); placeObject(o, { select: activeModel() === o }); syncPanel(false); afterChange(true);
        }).catch(() => toast('לא הצלחתי לטעון את הגופן. נסו שוב.'));
        return;
      }
      if (sc) { if (!fontBefore.has(o.id)) fontBefore.set(o.id, o.font); } else fontBefore.delete(o.id);
      o.font = to;
      if (editingId === o.id) E.editTa.style.fontFamily = `"dh-${to}", system-ui, sans-serif`;
    }

    function onEditInput() {
      const o = editingId && findObj(editingId);
      if (!o) { endEdit(false); return; }
      const t = E.editTa;
      const { v, note } = applyLimits(t.value);
      if (v !== t.value) { const pos = Math.min(t.selectionStart, v.length); t.value = v; t.setSelectionRange(pos, pos); }
      if (note) toast(note);
      keepGaps(o, v);
      const w0 = lineUp(o);
      o.text = v;
      fitFontToScript(o);
      keepSide(o, w0);
      const { shrunk } = placeObject(o, { select: true });
      if (shrunk) toast('הטקסט הוקטן כדי להיכנס לאזור החריטה');
      fitEditBox();
      syncPanel(false);
      afterChange(false);
      clearTimeout(typingTimer);
      typingTimer = setTimeout(pushHistory, 700);
    }

    // ------------------------------------------------------- validation

    function validate() {
      const issues = [];
      let total = 0;
      for (const s of inUse()) {
        let texts = 0;
        for (const o of state.surfaces[s.key].objects) {
          if (o.type === 'symbol' || o.type === 'image') { total++; continue; }
          if (!o.text.trim()) continue;
          total++; texts++;
          const lay = layoutFor(o);
          const short = [...o.text.replace(/\n/g, ' ')].slice(0, 18).join('');
          if (o.arc && lay.polys.length) {
            const A = s.areaMm, e = s.area.shape === 'ellipse';
            const out = lay.polys.some(p => p.some(([x, y]) => { const X = x + o.cx, Y = y + o.cy; return e ? ((X - A.w / 2) / (A.w / 2)) ** 2 + ((Y - A.h / 2) / (A.h / 2)) ** 2 > 1.0005 : X < -0.01 || Y < -0.01 || X > A.w + 0.01 || Y > A.h + 0.01; }));
            if (out) issues.push({ id: o.id, surf: s.key, msg: `"${short}" חורג מהאזור. הקטינו את הקוטר או את האותיות.` });
            if (lay.layoutW > Math.PI * (o.arc.d - (arcIn(o.arc) ? lay.letterHeightMm * (o.arc.side === 'bottom' ? 1 : 2) : 0)) * 0.97) issues.push({ id: o.id, surf: s.key, msg: `"${short}" ארוך מדי לקוטר הזה, והאותיות עולות זו על זו.` });
          }
          if (lay.missing.length) issues.push({ id: o.id, surf: s.key, msg: `${s.label}: בגופן "${fontLabel(o.font)}" אין את התווים ${lay.missing.join(' ')}. בחרו גופן אחר או מחקו אותם.` });
          const need = Math.max(s.minLetterMm, (FONTS.find(f => f.id === o.font) || {}).minMm || 0);
          if (lay.letterHeightMm < need) issues.push({ id: o.id, surf: s.key, msg: `${s.label}: "${short}" קטן מדי לחריטה${need > s.minLetterMm ? ' בגופן הזה' : ''}. גובה האות ${fmt(lay.letterHeightMm)} מ״מ, והמינימום הוא ${need} מ״מ.` });
        }
        if (!texts && s.requiresText) issues.push({ surf: s.key, need: true, msg: `${s.label}: חסר טקסט לחריטה.` });
        if (s.colors && !state.surfaces[s.key].color && surfaceHasContent(s)) issues.push({ surf: s.key, need: true, msg: `${plainLabel(s)}: בחרו צבע.` });
        if (s.pick && !surfaceHasContent(s)) issues.push({ surf: s.key, need: true, msg: `${plainLabel(s)}: הוסיפו טקסט לחריטה, או בטלו את הבחירה בו למטה.` });
      }
      if (aiPic && imageObjs().length > picMax) issues.push({ surf: state.current, need: true, msg: `אפשר עד ${picMax === 1 ? 'קובץ אחד' : picMax + ' קבצים'} בעיצוב. מחקו קובץ מיותר.` });
      if (!total) issues.push({ msg: 'הוסיפו טקסט או סמל לפני השמירה.' });
      return issues;
    }

    function renderIssues(issues, showAll) {
      const shown = issues.filter(i => i.id || (showAll && i.need));
      E.issues.innerHTML = shown.map(i => '<div>' + escHtml(i.msg) + '</div>').join('');
      E.issues.hidden = shown.length === 0;
      badIds = new Set(shown.filter(i => i.id && i.surf === state.current).map(i => i.id));
    }

    // ----------------------------------------------------- page syncing

    const linesOf = s => textObjs(s).flatMap(o => o.text.split('\n').map(l => l.trim()).filter(Boolean));

    function surfaceHasContent(s) {
      return state.surfaces[s.key].objects.some(o =>
        (o.type === 'text' && String(o.text || '').trim()) || o.type === 'symbol' || o.type === 'image');
    }

    function syncToPage() {
      // A field that a designed tab writes is never cleared by an empty tab
      // sharing it (a silver flask and a coloured one feed the same field).
      const designed = s => live(s) && surfaceHasContent(s);
      const busy = new Set(SURFACES.filter(designed).flatMap(s => s.textFields));
      for (const s of SURFACES) {
        if (designed(s)) bridge.writeFields(s.textFields, linesOf(s));
        else bridge.writeFields(s.textFields.filter(n => !busy.has(n)), []);
      }
      const first = inUse().map(s => textObjs(s)[0]).find(Boolean);
      if (first) { const f = FONTS.find(x => x.id === first.font) || {}; bridge.selectFont(f.near || f.label || first.font); }
      bridge.setFontNote([...new Set(inUse().flatMap(s => textObjs(s)).filter(o => o.text.trim()).map(o => FONTS.find(f => f.id === o.font)).filter(f => f && f.google).map(f => f.label))].join(', '));
      const syms = [];
      for (const o of allObjects()) {
        const opt = o.type === 'symbol' && SYMBOL_OPTION[o.symbol];
        if (opt && !syms.includes(opt)) syms.push(opt);
      }
      bridge.setSymbols(syms.slice(0, bridge.symbolCap));
      // symbols the site has no checkbox for are named in the notes
      bridge.setNoteTag('סמל', [...new Set(allObjects().filter(o => o.type === 'symbol' && !SYMBOL_OPTION[o.symbol]).map(o => symLabel(o.symbol)))].join(', '));
      // Paid extras: the site option is ticked iff that tab was engraved. Tabs
      // on one option (different paid choices) decide together: the designed
      // one's choice, or the free choice when none is designed.
      for (const group of gateGroups()) {
        if (group.some(s => s.pick)) continue;          // add-ons: the customer's own choice on the site
        const done = group.find(surfaceHasContent);
        const g = (done || group[0]).gate;
        bridge.setSideOption(g.nameIncludes, g.yesIncludes, !!done, group.map(s => s.gate.yesIncludes));
      }
      const colored = SURFACES.find(s => s.colors && designed(s) && state.surfaces[s.key].color);
      if (SURFACES.some(s => s.colors)) bridge.setColorNote(colored ? state.surfaces[colored.key].color : '');
      // Customer image -> the paid "attach image/logo" option. Only touched once
      // the editor placed an image, so a customer who picks that option on the
      // site by hand (to upload at checkout) is left alone.
      const hasImg = imageObjs().length > 0;
      if (IMG_OPT && (hasImg || imgOptTouched)) {
        if (ONCE) { ONCE.set('editor', imageObjs().map(o => o.src || o.upl).map(k => (UPLOADS.get(k) || {}).sig || k)); bridge.setSideOption(IMG_OPT.name, IMG_OPT.yes, false); }
        else if (hasImg) bridge.setPictures(IMG_OPT, imageObjs().length); else bridge.setSideOption(IMG_OPT.name, IMG_OPT.yes, false);
        imgOptTouched = hasImg;
      }
      const ready = aiPic && hasImg && imageObjs().every(o => o.src);
      E.saveNote.textContent = ready
        ? 'בלחיצה על הכפתור אני מאשר/ת שזהו העיצוב הסופי לחריטה — הטקסט, האיות, הגופן, המיקום והתמונה כפי שהם נראים כאן. המעצב שלנו יבדוק את התמונה לפני החריטה.'
        : hasImg
        ? 'בלחיצה על הכפתור אני מאשר/ת את הטקסט, הגופן והמיקום. הלוגו / התמונה שהעליתי יעברו לבדיקת המעצב שלנו, שיכין אותם לחריטה ויאשר איתי לפני הביצוע.'
        : 'בלחיצה על הכפתור אני מאשר/ת שזהו העיצוב הסופי לחריטה — הטקסט, האיות, הגופן והמיקום נכונים, והוא ייחרט בדיוק כפי שהוא נראה כאן, ללא סקיצה נוספת לאישור.';
      if (ONCE && hasImg) E.saveNote.textContent += ` על הכנת כל לוגו או תמונה משלמים ${IMG_OPT.tiers[0].sum} ₪ פעם אחת בהזמנה, לכל הכמות. נוסף לסל בשורה נפרדת.`;
    }
    let syncTimer = null;
    const scheduleSync = () => { clearTimeout(syncTimer); syncTimer = setTimeout(syncToPage, 400); };

    const snapshot = () => JSON.stringify({ surfaces: state.surfaces, current: state.current });
    const designSnap = () => JSON.stringify(inUse().map(s => state.surfaces[s.key].color ? { o: state.surfaces[s.key].objects, c: state.surfaces[s.key].color } : state.surfaces[s.key].objects));
    const isSaved = () => savedSnap !== null && savedSnap === designSnap();

    function updateStatus() {
      E.status.classList.remove('ok', 'dirty');
      E.status.hidden = savedSnap === null;
      if (savedSnap === null) { E.status.textContent = ''; return; }
      if (isSaved()) { E.status.textContent = 'העיצוב נשמר'; E.status.classList.add('ok'); } else { E.status.textContent = 'יש שינויים שלא נשמרו'; E.status.classList.add('dirty'); }
    }

    function afterChange(commit) {
      renderIssues(validate());
      renderTabs();
      updateUndo();
      updateStatus();
      canvas.requestRenderAll();
      scheduleSync();
      if (commit) pushHistory();
    }

    // ---------------------------------------------------------- history

    const hist = { stack: [], idx: -1 };
    function pushHistory() {
      clearTimeout(typingTimer);
      const snap = snapshot();
      if (hist.stack[hist.idx] === snap) return;
      hist.stack = hist.stack.slice(0, hist.idx + 1);
      hist.stack.push(snap);
      if (hist.stack.length > 40) hist.stack.shift();
      hist.idx = hist.stack.length - 1;
      saveDraft();
      updateUndo();
    }
    function restore(snap) {
      endEdit(false);
      const d = JSON.parse(snap);
      state.surfaces = d.surfaces;
      state.current = d.current;
      renderSurface();
      renderIssues(validate());
      updateUndo();
      updateStatus();
      scheduleSync();
      saveDraft();
    }
    function updateUndo() {
      E.btnUndo.disabled = hist.idx <= 0;
      E.btnRedo.disabled = hist.idx >= hist.stack.length - 1;
    }
    // Everything needed to go on with an order's design on any computer.
    function getWork() {
      const uploads = {};
      for (const o of SURFACES.flatMap(s => state.surfaces[s.key].objects)) for (const id of [o.upl, o.src]) if (id) { const v = uplGet(id); if (v) uploads[id] = v; }
      return { v: 1, surfaces: state.surfaces, uploads };
    }
    let jobBase = null;                  // as it was opened: only a change by the designer is work
    function saveDraft() {
      if (job) {
        const now = JSON.stringify(state.surfaces);
        if (jobBase !== null && now !== jobBase) { jobBase = now; job.onWork(getWork()); }
        return;
      }
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ v: 1, surfaces: state.surfaces, current: state.current, savedSnap, savedId })); } catch (e) { /* storage unavailable */ }
    }
    function loadDraft() {
      try {
        const raw = job ? null : localStorage.getItem(DRAFT_KEY);
        if (!raw && !(job && job.work)) return null;
        const d = job ? JSON.parse(JSON.stringify(job.work)) : JSON.parse(raw);
        if (job) for (const s of SURFACES) if (d.surfaces && !d.surfaces[s.key]) d.surfaces[s.key] = { objects: [] };   // a side added later
        for (const s of SURFACES) {
          const objs = d.surfaces && d.surfaces[s.key] && d.surfaces[s.key].objects;
          if (!Array.isArray(objs)) return null;
          for (const o of objs) {
            if (o.type === 'text' && (typeof o.text !== 'string' || !FONTS.some(f => f.id === o.font))) return null;
            if (o.type === 'symbol' && !SYMBOLS.some(x => x.id === o.symbol)) return null;
            if (o.type === 'image' && (typeof o.upl !== 'string' || !(o.widthMm > 0) || !(o.aspect > 0))) return null;
          }
        }
        if (!SURFACES.some(s => s.key === d.current)) d.current = SURFACES[0].key;
        return d;
      } catch (e) { return null; }
    }

    // What the customer already typed in the regular fields becomes the
    // starting text, in the font chosen there. Ticked symbols come along too.
    // A surface with several engraving zones: every zone that has nothing in it
    // starts with its own empty text box ("tap here to add text"), within the
    // surface's text-box limit. Also applied to a saved draft.
    function fillZones() {
      for (const s of SURFACES) {
        if (!s.zonesMm || s.zonesMm.length < 2) continue;
        const objs = state.surfaces[s.key].objects;
        s.zonesMm.forEach(z => {
          if (objs.filter(o => o.type === 'text').length >= s.limits.textBoxes) return;
          const used = objs.some(o => o.cx >= z.x - 0.5 && o.cx <= z.x + z.w + 0.5 && o.cy >= z.y - 0.5 && o.cy <= z.y + z.h + 0.5);
          if (!used) objs.push(newText(s, '', lastFont || DEFAULT_FONT, { cx: z.x + z.w / 2, cy: z.y + z.h / 2 }));
        });
      }
    }

    function initialDesign() {
      const chosen = bridge.selectedFontLabel(), pageFont = FONTS.find(f => f.label === chosen || (f.was && f.was === chosen));
      const font = pageFont ? pageFont.id : DEFAULT_FONT;
      lastFont = font;
      const out = {};
      const checked = bridge.checkedSymbols();
      const owner = new Map();
      for (const group of gateGroups()) {
        const picked = bridge.sideOptionSelected(group[0].gate.nameIncludes);
        owner.set(group, group.find(s => picked && picked.includes(s.gate.yesIncludes)) || group[0]);
      }
      const startsEmpty = s => [...owner].some(([g, o]) => g.includes(s) && o !== s && rivals(s).length);
      for (const s of SURFACES) {
        const A = zonesOf(s)[0];
        let lines = startsEmpty(s) ? [] : bridge.readFields(s.textFields);
        if (lines.length > s.limits.linesPerBox) lines = lines.slice(0, s.limits.linesPerBox - 1).concat(lines.slice(s.limits.linesPerBox - 1).join(' '));
        lines = lines.map(l => [...l].slice(0, s.limits.charsPerLine).join(''));
        const objects = [newText(s, lines.join('\n'), font, { cx: A.x + A.w / 2, cy: A.y + A.h / 2 })];
        out[s.key] = { objects };
      }
      // symbols ticked on the page go on the first surface, above the text
      const s0 = SURFACES[0];
      let n = 0;
      for (const label of checked) {
        const sym = SYMBOLS.find(x => SYMBOL_OPTION[x.id] === label);
        if (!sym || n >= Math.min(s0.limits.symbols, bridge.symbolCap)) continue;
        const Z0 = zonesOf(s0), A = Z0[Z0.length > 1 ? 1 : 0], two = Z0.length > 1;
        out[s0.key].objects.push({ id: uid(), type: 'symbol', symbol: sym.id, widthMm: round2(Math.min(sym.defaultWidthMm, A.h * (two ? 0.7 : 0.3))), cx: A.x + A.w / 2 + (n - (checked.length - 1) / 2) * A.w * (two ? 0.35 : 0.2), cy: A.y + A.h * (two ? 0.5 : 0.2) });
        n++;
      }
      return out;
    }

    // ----------------------------------------------------------- saving

    function makeId() {
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const r = new Uint32Array(8);
      crypto.getRandomValues(r);
      return [...r].map(n => abc[n % abc.length]).join('');
    }

    function previewBlob(s, polys, objs, lines) {
      const img = s.img.el;
      const c = document.createElement('canvas');
      c.width = s.img.w; c.height = s.img.h;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, c.width, c.height);
      const kk = (s.area.wPct / 100 * c.width) / s.areaMm.w;
      g.setTransform(kk, 0, 0, kk, s.area.xPct / 100 * c.width, s.area.yPct / 100 * c.height);
      g.globalCompositeOperation = s.engrave.blend || 'source-over';
      g.globalAlpha = s.engrave.opacity;
      g.fillStyle = s.engrave.color;
      if (polys.length) g.fill(new Path2D(EE.polysToPathD(polys, 3)), 'evenodd');
      if (lines && lines.length) { g.strokeStyle = s.engrave.color; g.lineWidth = Math.max(0.15, 2 / kk); g.lineJoin = 'round'; g.stroke(new Path2D(linePath(lines, 3))); }
      for (const o of (objs || [])) {
        const u = o.type === 'image' && UPLOADS.get(o.upl);
        if (!u) continue;
        const w = o.widthMm, h = o.widthMm * o.aspect;
        g.drawImage(inkCanvas(u, s.engrave.color), o.cx - w / 2, o.cy - h / 2, w, h);
      }
      return new Promise(res => c.toBlob(res, 'image/jpeg', 0.88));
    }

    // An order's sketch for the customer: close on the engraving, drawn large,
    // so the letters stay sharp when he zooms in.
    function zoomBlob(s, polys, lines) {
      const W = s.img.w, H = s.img.h, a = s.area, ax = a.xPct / 100 * W, ay = a.yPct / 100 * H, aw = a.wPct / 100 * W, ah = a.hPct / 100 * H;
      let w = Math.min(W, aw * 1.5), h = Math.min(H, Math.max(ah * 1.5, w * 0.36));
      if (h > w * 1.25) w = Math.min(W, h / 1.25);
      const x = Math.min(W - w, Math.max(0, ax + aw / 2 - w / 2)), y = Math.min(H - h, Math.max(0, ay + ah / 2 - h / 2)), k = 1300 / Math.max(w, h);
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      g.imageSmoothingQuality = 'high'; g.drawImage(s.img.el, x, y, w, h, 0, 0, c.width, c.height);
      const kk = aw / s.areaMm.w * k;
      g.setTransform(kk, 0, 0, kk, (ax - x) * k, (ay - y) * k);
      g.globalCompositeOperation = s.engrave.blend || 'source-over'; g.globalAlpha = s.engrave.opacity; g.fillStyle = g.strokeStyle = s.engrave.color;
      if (polys.length) g.fill(new Path2D(EE.polysToPathD(polys, 3)), 'evenodd');
      if (lines && lines.length) { g.lineWidth = Math.max(0.15, 2 / kk); g.lineJoin = 'round'; g.stroke(new Path2D(linePath(lines, 3))); }
      return new Promise(res => c.toBlob(res, 'image/jpeg', 0.9));
    }

    // Engraving geometry (text + built-in symbols). A customer image has no
    // vectors yet (stage 1) — it is in `objs` for the preview/JSON only.
    function surfacePolys(s) {
      const objs = state.surfaces[s.key].objects.filter(o => o.type !== 'text' || o.text.trim());
      const all = [], lines = [];
      for (const o of objs) {
        const put = (x, y) => { const p = turned(x, y, rotOf(o)); return [p.x + o.cx, p.y + o.cy]; };
        if (o.type !== 'image') { for (const p of layoutFor(o).polys) all.push(p.map(q => put(q[0], q[1]))); continue; }
        const u = studio && UPLOADS.get(o.upl);
        if (!u) continue;
        const t = traceOf(o, u), tall = tallOf(o, u), mm = p => p.map(q => put(q[0] * o.widthMm, q[1] * o.widthMm * tall));
        for (const p of t.polys) all.push(mm(p));
        for (const l of t.lines || []) lines.push([mm(l[0]), l[1]]);
      }
      return { objs, polys: EE.union(all, 'nonzero'), lines };
    }

    async function buildFiles(id) {
      const origin = E.orCorner && E.orCorner.checked ? 'corner' : 'center';
      const guide = E.guide ? E.guide.checked : true;
      const files = [];
      const design = { schema: 1, designId: id, productId: bridge.productId, page: location.href.split('#')[0], createdAt: new Date().toISOString(), editor: VERSION, dxfOrigin: origin, surfaces: [] };
      for (const s of inUse()) {
        const { objs, polys, lines } = surfacePolys(s);
        if (!objs.length) continue;
        const area = { w: s.areaMm.w, h: s.areaMm.h, shape: s.area.shape };
        // where the customer's image goes: a frame on its own LOGO layer
        const marks = objs.filter(o => o.type === 'image' && !studio).map(o => {
          const w = o.widthMm, h = o.widthMm * o.aspect;
          return { x0: o.cx - w / 2, y0: o.cy - h / 2, x1: o.cx + w / 2, y1: o.cy + h / 2 };
        });
        const zones = s.zonesMm || null;
        files.push({ name: `${id}_${s.fileLabel}.dxf`, data: EE.toDXF(polys, area, { origin, guide, marks, zones, lines }) });
        files.push({ name: `${id}_${s.fileLabel}.svg`, data: EE.toSVG(polys, area, { guide, marks, zones, lines }) });
        files.push({ name: `${id}_${s.fileLabel}_preview.jpg`, data: await previewBlob(s, polys, studio ? [] : objs, lines) });
        if (job && !job.free) files.push({ name: `${id}_${s.fileLabel}_zoom.jpg`, data: await zoomBlob(s, polys, lines) });
        const imgFiles = {}, srcFiles = {}, many = !studio && imageObjs().length > 1; let nth = 0;
        const light = async q => (many && q.blob.size > 700 * 1024 ? { type: 'image/jpeg', data: await canvasBlob(fitCanvas(await loadImg(await blobToDataURL(q.blob)), 1800), 'image/jpeg', 0.82) } : { type: q.type, data: q.blob });
        for (const o of objs) {
          const u = o.type === 'image' && UPLOADS.get(o.upl);
          if (!u || u.vec || imgFiles[o.id]) continue;
          const name = `${id}_${s.fileLabel}${nth++ ? '_' + nth : ''}`, f = await light(u), ext = q => (/png/.test(q.type) ? 'png' : 'jpg');
          imgFiles[o.id] = `${name}_logo.${ext(f)}`;
          files.push({ name: imgFiles[o.id], data: f.data });
          const from = !studio && o.src && UPLOADS.get(o.src);       // prepared by itself: the original goes along
          if (from) { const g = await light(from); srcFiles[o.id] = `${name}_source.${ext(g)}`; files.push({ name: srcFiles[o.id], data: g.data }); }
        }
        design.surfaces.push({
          key: s.key, fileLabel: s.fileLabel, areaMm: s.areaMm, zonesMm: s.zonesMm || undefined,
          label: plainLabel(s), color: state.surfaces[s.key].color || undefined,
          objects: objs.map(o => o.type === 'text'
            ? { type: 'text', text: o.text, font: o.font, fontLabel: fontLabel(o.font), sizeMm: o.sizeMm, align: o.align, lineSpacing: o.lineSpacing, gaps: o.gaps, arc: o.arc, rot: o.rot, stretch: o.sx, letterSpacing: o.ls, cxMm: round2(o.cx), cyMm: round2(o.cy) }
            : o.type === 'image'
              ? { type: 'image', file: imgFiles[o.id] || null, source: srcFiles[o.id], kind: o.kind, originalName: o.name || '', widthMm: round2(o.widthMm), heightMm: round2(o.widthMm * o.aspect), cxMm: round2(o.cx), cyMm: round2(o.cy), note: srcFiles[o.id] ? 'הוכן לבד ב-AI, הלקוח ראה ואישר — לבדוק מול המקור לפני החריטה' : 'קובץ של הלקוח — להכנה ידנית ואישור מול הלקוח' }
              : { type: 'symbol', symbol: o.symbol, symbolLabel: symLabel(o.symbol), widthMm: o.widthMm, rot: o.rot, stretch: o.sx, cxMm: round2(o.cx), cyMm: round2(o.cy) }),
        });
      }
      design.customerImage = imageObjs().length > 0;
      files.push({ name: `${id}_design.json`, data: JSON.stringify(design, null, 2) });
      return files;
    }

    // base64 of a string (UTF-8 safe — the design JSON holds Hebrew) or a Blob.
    async function toB64(data) {
      let bytes;
      if (typeof data === 'string') bytes = new TextEncoder().encode(data);
      else bytes = new Uint8Array(await data.arrayBuffer());
      let bin = '';
      const CH = 0x8000;
      for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
      return btoa(bin);
    }

    // The workshop's free page (studio): the file goes straight to the computer
    // or phone, nothing is sent or saved on the server. Small letters are
    // reported but don't stop a download: here the designer decides.
    async function downloadOne(ext, base) {
      endEdit();
      const issues = validate(), has = surfaceHasContent(surf());
      renderIssues(issues, true);
      if (!has) { toast('הוסיפו טקסט או סמל לפני ההורדה'); return; }
      const f = (await buildFiles('studio')).find(x => x.name.endsWith('.' + ext) && !/_logo\./.test(x.name) && x.name.startsWith(`studio_${surf().fileLabel}`));
      const blob = f.data instanceof Blob ? f.data : new Blob([f.data], { type: ext === 'svg' ? 'image/svg+xml' : 'application/dxf' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${base}.${ext}`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      const warn = issues.filter(i => i.id).length;
      toast(warn ? 'הקובץ ירד. שימו לב להערות שמתחת לעיצוב' : 'הקובץ ירד');
    }

    // Studio: another size for the same design. It stays centred, and is made
    // smaller only when it would not fit.
    function resizeArea(spec) {
      endEdit();
      const s = surf(), old = s.areaMm, n = studioSurface(spec);
      let ex = 0, ey = 0;                 // how far the design reaches from the centre
      const was = surfacePolys(s);
      for (const [x, y] of was.polys.concat(was.lines.map(l => l[0])).flat()) { ex = Math.max(ex, Math.abs(x - old.w / 2)); ey = Math.max(ey, Math.abs(y - old.h / 2)); }
      const f = Math.min(ex > n.areaMm.w / 2 + 0.02 ? n.areaMm.w * 0.48 / ex : 1, ey > n.areaMm.h / 2 + 0.02 ? n.areaMm.h * 0.48 / ey : 1);
      for (const o of cur().objects) {
        o.cx = n.areaMm.w / 2 + (o.cx - old.w / 2) * f;
        o.cy = n.areaMm.h / 2 + (o.cy - old.h / 2) * f;
        if (o.type === 'text') { o.sizeMm = round2(o.sizeMm * f); o.prefSizeMm = round2((o.prefSizeMm || o.sizeMm) * f); } else if (f !== 1) { o.widthMm = round2(o.widthMm * f); delete o.prefW; }
        if (o.arc) o.arc = Object.assign({}, o.arc, { d: round2(o.arc.d * f) });
        if (o.type === 'text' && !o.text.trim()) o.sizeMm = o.prefSizeMm = n.defaultTextMm;
      }
      Object.assign(s, n, { key: s.key, slot: s.slot, label: s.label, fileLabel: s.fileLabel, order: s.order });
      renderSurface();
      if (old.w !== n.areaMm.w || old.h !== n.areaMm.h) { hist.stack = []; hist.idx = -1; }
      afterChange(true);
    }

    // Sends the design files to the server, which stores them and returns a
    // short code plus a public preview link. Uses our id as the code.
    async function uploadDesign(id, files) {
      const payload = { code: id, productId: bridge.productId, files: {} };
      for (const f of files) payload.files[f.name] = await toB64(f.data);
      const r = await fetch(API_BASE + '/api/designs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      let j = {};
      try { j = await r.json(); } catch (e) { /* ignore */ }
      if (!r.ok || !j.ok) throw new Error('upload ' + r.status + ' ' + (j.error || ''));
      return j; // { ok, code, view, preview }
    }

    // With a customer image the designer must check it, so the order says so first.
    // The order field holds ~100 characters: the link already carries the code,
    // so the code is written separately only when there is no link.
    const designFieldText = (id, res) => (imageObjs().length ? '⚠ כולל לוגו/תמונה של הלקוח – לבדיקת מעצב' : 'עוצב ע״י הלקוח - אין צורך בסקיצה')
      + ` · ${designMeta(id, res).view}`
      + (test ? ' · בדיקה' : '');
    const designMeta = (id, res) => ({ code: id, view: (res && res.view) || `${API_BASE}/d/${id}`, logo: imageObjs().length > 0 });

    // Remember the saved code in the browser so the site-wide widget can link
    // it to the order number once the customer reaches the payment page. Same
    // origin as the rest of the site, so localStorage is shared.
    const LINK_KEY = 'dh-link-pending';
    function rememberForOrderLink(code) {
      try {
        let arr = JSON.parse(localStorage.getItem(LINK_KEY) || '[]');
        const now = Date.now();
        arr = (Array.isArray(arr) ? arr : []).filter(x => x && x.code !== code && (now - (x.t || 0)) < 24 * 3600e3);
        arr.push({ code, t: now });
        localStorage.setItem(LINK_KEY, JSON.stringify(arr.slice(-20)));
      } catch (e) { /* storage unavailable */ }
    }

    function setSaveLabel(t) { const sp = E.btnSave.querySelector('span'); if (sp) sp.textContent = t; else E.btnSave.textContent = t; }

    let saving = false;
    async function save() {
      if (saving) return;
      endEdit();
      const issues = validate();
      renderIssues(issues, true);
      canvas.requestRenderAll();
      if (issues.length) {
        const other = issues.find(i => i.surf && i.surf !== state.current);
        if (other && !issues.some(i => i.surf === state.current)) { state.current = other.surf; renderSurface(); renderIssues(issues, true); }
        toast(issues.length === 1 ? issues[0].msg : 'יש מה לתקן לפני השמירה');
        if (!E.issues.hidden) E.issues.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      // No designer reviews a self-made design; clicking this button is itself
      // the final approval (the note next to it says so).
      saving = true;
      E.btnSave.disabled = true;
      setSaveLabel('שומר…');
      try {
        // approved while the picture is still being prepared: the designer does it
        for (const id of [...picRun.keys()]) stopPicture(id);
        clearTimeout(syncTimer);
        syncToPage();
        const id = makeId();
        const files = await buildFiles(id);
        window.__dhLastFiles = files;
        // Store on the server (source of truth for engraving). It must succeed, in
        // test mode too, so an order never carries a design we can't produce
        // (26.12: a test order went through with no files behind it).
        const res = await uploadDesign(id, files);
        const finalId = (res && res.code) || id;
        savedSnap = designSnap();
        savedId = finalId;
        bridge.setDesignField(designFieldText(finalId, res), designMeta(finalId, res));
        rememberForOrderLink(finalId);
        saveDraft();
        updateStatus();
        toast('העיצוב נשמר');
      } catch (e) {
        console.error('[DHEditor] save failed', e);
        toast('השמירה לא הצליחה. נסו שוב.');
      } finally {
        saving = false;
        E.btnSave.disabled = false;
        setSaveLabel('אישור סופי של העיצוב');
      }
    }

    // ------------------------------------------------------------ toast

    let toastTimer = null;
    function toast(msg, ms) {
      E.toast.textContent = msg;
      E.toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => E.toast.classList.remove('show'), ms || 3200);
    }

    // ----------------------------------------------------------- wiring

    // An order's design: the files and the work go to the page that opened the editor.
    // quiet: saved by the page itself (moving on to another product of the order)
    let jobSaving = null;
    function saveJob(quiet) { return jobSaving || (jobSaving = saveJobNow(quiet).finally(() => { jobSaving = null; })); }
    async function saveJobNow(quiet) {
      endEdit();
      const issues = validate(), name = E.btnJob.textContent;
      if (!quiet) { renderIssues(issues, true); canvas.requestRenderAll(); }
      if (!allObjects().some(o => o.type !== 'text' || o.text.trim())) { if (!quiet) toast('הוסיפו טקסט או סמל לפני השליחה'); return false; }
      E.btnJob.disabled = true; E.btnJob.textContent = 'שומר…';
      try {
        const files = {};
        for (const f of await buildFiles(job.id)) files[f.name] = await toB64(f.data);
        await job.onSave({ files, quiet: !!quiet, work: getWork(), issues: issues.filter(i => i.id).map(i => i.msg), empty: SURFACES.filter(x => !surfaceHasContent(x)).map(plainLabel) });
        return true;
      } catch (e) { console.error('[DHEditor]', e); if (!quiet) toast((e && e.shown && e.message) || 'השמירה לא הצליחה. נסו שוב.'); throw e; } finally { E.btnJob.disabled = false; E.btnJob.textContent = name; }
    }

    const nudgeStep = () => Math.max(0.5, Math.round(surf().areaMm.w / 140 * 2) / 2);
    function nudge(dir) {
      const fo = canvas.getActiveObject();
      if (!fo) return false;
      const A = surf().areaMm, s = nudgeStep();
      if (dir === 'center') { const z = zoneAt(fo.left, fo.top), ic = arcOf(fo) ? fo.dhIc : { x: 0, y: 0 }; fo.left = z.x + z.w / 2 + ic.x; fo.top = z.y + z.h / 2 + ic.y; }
      else if (dir === 'left') fo.left -= s;
      else if (dir === 'right') fo.left += s;
      else if (dir === 'up') fo.top -= s;
      else if (dir === 'down') fo.top += s;
      clampFo(fo);
      updateReadout();
      canvas.requestRenderAll();
      return true;
    }

    function wire() {
      for (const b of all('[data-nudge]')) holdRepeat(b, () => nudge(b.dataset.nudge), () => { const fo = canvas.getActiveObject(); if (fo) commitMove(fo); });
      E.sizeMm.addEventListener('focus', () => E.sizeMm.select()); E.sizeMm.addEventListener('change', typeSize); E.sizeMm.addEventListener('blur', () => updateReadout());
      E.sizeMm.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); E.sizeMm.blur(); } e.stopPropagation(); });
      for (const b of all('[data-size]')) holdRepeat(b, () => resizeStep(b.dataset.size === 'up' ? 1.1 : 1 / 1.1), () => afterChange(true));
      E.btnMoreFonts.addEventListener('click', () => toggleMoreFonts(E.moreFonts.hidden));
      E.moreTabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (b.dataset.close) toggleMoreFonts(false); else buildMoreFonts(b.dataset.lang); } });
      // gentle font scrollbar: reflect the strip's scroll and drag it to move
      E.fontChips.addEventListener('scroll', () => {
        const st = fontScrollState();
        if (st.max > 0 && Math.abs(E.fontChips.scrollLeft) > st.max + 1) {
          const rtl = getComputedStyle(E.fontChips).direction === 'rtl' ? -1 : 1;
          E.fontChips.scrollLeft = rtl * st.max;
        }
        syncFontScroll();
      }, { passive: true });
      window.addEventListener('resize', syncFontScroll);
      (function () {
        const thumb = E.fontScrollThumb, track = E.fontScroll;
        if (!thumb || !track) return;
        let dragging = false, startX = 0, startFrac = 0;
        thumb.addEventListener('pointerdown', e => {
          dragging = true; startX = e.clientX; startFrac = fontScrollState().frac;
          try { thumb.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
          e.preventDefault();
        });
        thumb.addEventListener('pointermove', e => {
          if (!dragging) return;
          const travel = track.clientWidth - thumb.clientWidth, st = fontScrollState();
          if (travel <= 0 || st.max <= 0) return;
          const rtl = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
          const frac = Math.min(1, Math.max(0, startFrac + rtl * (e.clientX - startX) / travel));
          E.fontChips.scrollLeft = rtl * frac * st.max;
          syncFontScroll();
        });
        for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) thumb.addEventListener(ev, () => { dragging = false; });
      }());
      E.pinchHint.hidden = !COARSE;
      // desktop: drag the font strip sideways with the mouse
      (function () {
        const strip = E.fontChips;
        let down = false, moved = false, sx = 0, sl = 0;
        strip.addEventListener('mousedown', e => { down = true; moved = false; sx = e.pageX; sl = strip.scrollLeft; });
        window.addEventListener('mousemove', e => {
          if (!down) return;
          const dx = e.pageX - sx;
          if (!moved && Math.abs(dx) < 5) return;
          moved = true;
          strip.classList.add('dhe-dragging');
          strip.scrollLeft = sl - dx;
        });
        window.addEventListener('mouseup', () => {
          down = false;
          if (moved) setTimeout(() => strip.classList.remove('dhe-dragging'), 0);
        });
      }());
      // After a symbol or a logo, "text" means going back to what was written,
      // not one more box. A second box is offered only while a text is selected.
      E.btnAddText.addEventListener('click', () => {
        const o = activeModel(), t = textToReturn();
        if (!desk && t && !(o && o.type === 'text')) {
          canvas.setActiveObject(foMap.get(t.id));
          canvas.requestRenderAll();
          syncPanel(true);
        } else addText();
      });
      E.btnAddSym.addEventListener('click', () => {
        // a full surface: say so before the choice, not after it
        const cap = Math.min(surf().limits.symbols, bridge.symbolCap);
        if (E.symPanel.hidden && cur().objects.filter(o => o.type === 'symbol').length >= cap) { toast(`אפשר עד ${cap} סמלים על ה${surf().label}. להחלפה: נגיעה בסמל ואז "החלפה"`); return; }
        toggleSymbols(E.symPanel.hidden);
      });
      E.symTabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (b.dataset.close) toggleSymbols(false); else buildSymGrid(b.dataset.cat); if (b.dataset.close) syncPanel(true); } });
      E.btnSwapSym.addEventListener('click', () => { const o = activeModel(); if (o && o.type === 'symbol') toggleSymbols(true, o); });
      E.btnUndo.addEventListener('click', () => { if (hist.idx > 0) { hist.idx--; restore(hist.stack[hist.idx]); } });
      E.btnRedo.addEventListener('click', () => { if (hist.idx < hist.stack.length - 1) { hist.idx++; restore(hist.stack[hist.idx]); } });
      E.editTa.addEventListener('input', onEditInput);
      E.editTa.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); endEdit(); } });
      E.editDone.addEventListener('click', () => endEdit());
      E.btnEditTxt.addEventListener('click', () => startEdit(activeModel()));
      E.btnDelete.addEventListener('click', deleteActive);
      // customer image (only when the product sells the "attach image/logo" upgrade)
      if (IMG_OPT) {
        E.btnAddImg.hidden = false;
        E.btnAddImg.textContent = '+ לוגו/תמונה' + (IMG_OPT.price ? ` ${IMG_OPT.price}` : '');
        const pick = kind => { if (aiPic) return pickPicture(kind); replaceObj = null; E.imgFile.value = ''; E.imgFile.click(); };
        E.btnAddImg.addEventListener('click', () => pick('logo'));
        E.iReplace.addEventListener('click', () => { replaceObj = activeModel(); pickKind = (replaceObj && replaceObj.kind) || 'logo'; E.imgFile.value = ''; E.imgFile.click(); });
        if (aiPic) {
          root.classList.add('dhe-two-pics');
          const plus = picPrice(1), face = t => `<span>+ ${t}</span>` + (plus ? `<small>+${plus}</small>` : '');
          E.btnAddImg.innerHTML = face('לוגו'); E.btnAddPhoto.innerHTML = face('תמונה');
          E.btnAddImg.setAttribute('aria-label', 'הוספת סמל אישי או לוגו חברה' + (plus ? ', ' + plus : '')); E.btnAddPhoto.setAttribute('aria-label', 'הוספת תמונה של אדם או אנשים' + (plus ? ', ' + plus : ''));
          E.picNote.textContent = 'לוגו או סמל אישי, תמונה של אנשים. מוכן לחריטה בעזרת שירות AI חיצוני.';
          E.btnAddPhoto.hidden = E.picNote.hidden = false;
          E.btnAddPhoto.addEventListener('click', () => pick('photo'));
          E.picAgain.addEventListener('click', () => { const o = activeModel(); if (o) preparePicture(o); });
          E.picHand.addEventListener('click', pictureByHand);
        }
        E.imgFile.addEventListener('change', () => addImageFile(E.imgFile.files && E.imgFile.files[0]));
      }
      if (studio) {
        // like on the site: the button says what it is, and the AI starts by itself.
        // Drawings (DXF, PDF) are clean already and stay as they are.
        let auto = '';
        const pick = (o, kind) => { auto = kind || ''; replaceObj = o; E.imgFile.value = ''; E.imgFile.click(); };
        root.classList.add('dhe-two-pics');
        E.btnAddImg.hidden = E.btnAddPhoto.hidden = false; E.btnAddImg.textContent = '+ לוגו'; E.btnAddPhoto.textContent = '+ תמונה';
        E.btnAddImg.title = 'לוגו או סמל אישי. ה-AI מנקה אותו לבד'; E.btnAddPhoto.title = 'תמונה של אנשים. ה-AI הופך אותה לאיור לבד';
        E.btnAddImg.addEventListener('click', () => pick(null, 'logo'));
        E.btnAddPhoto.addEventListener('click', () => pick(null, 'photo'));
        E.iReplace.addEventListener('click', () => { const o = activeModel(); pick(o, o && o.kind); });
        const plain = document.createElement('button'); plain.type = 'button'; plain.textContent = 'טעינת DXF, PDF או תמונה בלי AI';
        plain.addEventListener('click', () => { E.saveMenu.open = false; pick(null, ''); }); E.saveMenu.querySelector('div').append(plain);
        E.imgFile.setAttribute('accept', 'image/*,.dxf,.pdf,.ai');
        E.vecFill.addEventListener('change', () => { const o = activeModel(); if (!o || o.type !== 'image') return; o.fill = E.vecFill.checked; placeObject(o, { select: true }); afterChange(true); });
        for (const [el, tall] of [[E.dimW, false], [E.dimH, true]]) {
          const go = () => { const v = parseFloat(el.value.replace(',', '.')) * 10, o = activeModel(); if (!(v >= 0.5) || !o || o.type !== 'image') return; const free = E.dimLock.getAttribute('aria-pressed') !== 'true', was = o.widthMm, h = was * o.aspect; if (Math.abs(v - (tall ? h : was)) < 0.05) return; delete o.prefW; if (!free) o.widthMm = tall ? v / o.aspect : v; else if (tall) o.aspect = v / was; else { o.widthMm = v; o.aspect = h / v; } if (placeObject(o, { select: true }).shrunk) toast('זה הגודל הגדול ביותר שנכנס לאזור'); syncPanel(false); afterChange(true); };
          el.addEventListener('change', () => { go(); }); el.addEventListener('blur', paintImagePanel); el.addEventListener('focus', () => el.select());
          el.addEventListener('keydown', e => { if (e.key === 'Enter') el.blur(); });
        }
        E.imgFile.addEventListener('change', async () => {
          await addAs(E.imgFile.files && E.imgFile.files[0], auto);
        });
        for (const b of all('[data-ai]')) b.addEventListener('click', () => convertImage(b.dataset.ai));
        for (const b of all('[data-fit]')) b.addEventListener('click', () => setArc({ fit: b.dataset.fit }));
        for (const b of all('[data-arc]')) b.addEventListener('click', () => setArc({ side: b.dataset.arc }));
        const num = (el, min, max, key, mul) => {
          const go = () => { const v = parseFloat(el.value.replace(',', '.')); if (v >= min && v <= max) { const q = Math.round(v * mul * 1000) / 1000, o = arcText(); if (o && o.arc && o.arc[key] !== q) setArc({ [key]: q }); } };
          el.addEventListener('input', go); el.addEventListener('blur', paintArc); el.addEventListener('focus', () => el.select());
          el.addEventListener('keydown', e => { if (e.key === 'Enter') el.blur(); });
        };
        num(E.arcD, 0.5, 300, 'd', 10);
        const angle = () => { const v = parseFloat(E.ang.value.replace(',', '.')); if (v >= -360 && v <= 360) turnTo(Math.round(v * 100) / 100); };
        E.ang.addEventListener('change', angle); E.ang.addEventListener('focus', () => E.ang.select()); E.ang.addEventListener('blur', () => paintShape(arcText()));
        E.ang.addEventListener('keydown', e => { if (e.key === 'Enter') E.ang.blur(); });
        E.unstretch.addEventListener('click', () => {
          const o = activeModel(), fo = o && foMap.get(o.id); if (!fo) return;
          const x = fo.left, y = fo.top;
          if (o.type === 'image') { const h = o.widthMm * o.aspect; o.aspect = plainAspect(o); o.widthMm = round2(Math.min(o.widthMm, h / o.aspect)); } else delete o.sx;
          delete o.prefW; putCentre(o, x, y); placeObject(o, { select: true }); syncPanel(false); afterChange(true);
        });
        for (const b of E.alignRow.querySelectorAll('button')) b.addEventListener('click', () => {
          const o = arcText(); if (!o || (o.align || 'center') === b.dataset.align) return;
          setSpace({ align: b.dataset.align }, true);
        });
        for (const [el, get, reset] of [[E.spL, v => ({ ls: v / 100 }), 0], [E.spH, (v, back) => lineSpace(v / 100, back), 115]]) {
          el.addEventListener('input', () => setSpace(get(+el.value), false));
          el.addEventListener('change', () => setSpace(get(+el.value), true));
          el.addEventListener('dblclick', () => { el.value = reset; setSpace(get(reset, true), true); });
        }
        E.dimLock.addEventListener('click', () => E.dimLock.setAttribute('aria-pressed', String(E.dimLock.getAttribute('aria-pressed') !== 'true')));
        E.aiBack.addEventListener('click', () => {
          const o = activeModel(), u = o && UPLOADS.get(o.src); if (!u) return;
          const w = o.widthMm, h = w * o.aspect;
          o.upl = o.src; o.aspect = u.h / u.w; o.widthMm = round2(Math.min(w, h / o.aspect)); delete o.src; delete o.dark; delete o.inv;
          placeObject(o, { select: true }); syncPanel(true); afterChange(true);
        });
        let inkT = null;
        const ink = () => { const o = activeModel(); if (!o || o.type !== 'image') return; o.dark = +E.inkDark.value; o.inv = E.inkInv.checked; placeObject(o, { select: true }); afterChange(true); };
        E.inkDark.addEventListener('input', () => { clearTimeout(inkT); inkT = setTimeout(ink, 90); });
        E.inkInv.addEventListener('change', ink);
        // a logo can also be dropped on the page or pasted
        const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') && e.target.type !== 'range' && e.target.type !== 'checkbox';
        const busy = () => root.offsetParent === null;
        document.addEventListener('dragover', e => e.preventDefault());
        document.addEventListener('drop', e => { e.preventDefault(); const f = [...((e.dataTransfer && e.dataTransfer.files) || [])]; if (f.length && !busy()) (async () => { for (const x of f.slice(0, 8)) { replaceObj = null; await addFile(x); } })(); });
        document.addEventListener('paste', e => { const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type)); if (f && !busy()) { e.preventDefault(); replaceObj = null; addImageFile(f); } });
        const ARROWS = { ArrowRight: 'right', ArrowLeft: 'left', ArrowUp: 'up', ArrowDown: 'down' };
        document.addEventListener('keydown', e => {
          if (busy()) return;
          const mod = e.ctrlKey || e.metaKey;
          if (mod && e.code === 'KeyS') { e.preventDefault(); (E.btnJob || root.querySelector('[data-dl="dxf"]')).click(); return; }
          if (typing(e)) return;
          if (mod && e.code === 'KeyZ') { e.preventDefault(); (e.shiftKey ? E.btnRedo : E.btnUndo).click(); } else if (mod && e.code === 'KeyY') { e.preventDefault(); E.btnRedo.click(); } else if (ARROWS[e.key] && canvas.getActiveObject() && !(e.target && e.target.type === 'range')) {
            e.preventDefault(); nudge(ARROWS[e.key]); commitMove(canvas.getActiveObject());
          } else if ((e.key === 'Delete' || e.key === 'Backspace') && activeModel() && !root.contains(e.target)) { e.preventDefault(); deleteActive(); }
        });
      }
      if (desk) {
        E.editTa.addEventListener('focus', () => {
          if (editingId) return;
          const t = deskText();
          if (t) startEdit(t); else addText();
        });
        E.editTa.addEventListener('blur', () => endEdit());
      }
      E.btnSave.addEventListener('click', save);
      if (job && !job.free) {
        const row = root.querySelector('.dhe-studio-save');
        row.querySelector('[data-dl="svg"]').remove();
        const dl = row.querySelector('[data-dl="dxf"]'), name = job.saveLabel || 'שמירת הסקיצה'; dl.className = ''; dl.textContent = 'הורדת קובץ DXF'; E.saveMenu.querySelector('div').prepend(dl);
        E.btnJob = document.createElement('button'); E.btnJob.type = 'button'; E.btnJob.className = 'dhe-btn primary dhe-save-btn'; E.btnJob.textContent = name;
        row.prepend(E.btnJob);
        E.btnJob.addEventListener('click', () => { saveJob(false).catch(() => {}); });
      }
      if (studio) document.addEventListener('click', e => { if (E.saveMenu.open && !E.saveMenu.contains(e.target)) E.saveMenu.open = false; });
      for (const b of all('[data-dl]')) b.addEventListener('click', () => (E.saveMenu && (E.saveMenu.open = false), 0) || downloadOne(b.dataset.dl, (ctx.studioName && ctx.studioName()) || 'harita-design').catch(e => { console.error('[DHEditor]', e); toast('ההורדה לא הצליחה. נסו שוב.'); }));
      E.btnForMe.addEventListener('click', () => ctx.onClose());
      if (E.btnForMe2) E.btnForMe2.addEventListener('click', () => ctx.onClose());
      if (E.btnReset) E.btnReset.addEventListener('click', () => {
        state.surfaces = initialDesign();
        state.current = SURFACES[0].key;
        savedSnap = null;
        endEdit(false);
        renderSurface();
        afterChange(true);
        if (ctx.onNew) { ctx.onNew(); toast('דף חדש. Ctrl+Z מחזיר את העיצוב הקודם'); }
        E.saveMenu && (E.saveMenu.open = false); syncPanel(true);
      });
      root.addEventListener('keydown', e => {
        const tag = (e.target && e.target.tagName) || '';
        if ((e.key === 'Delete' || e.key === 'Backspace') && !/INPUT|TEXTAREA/.test(tag) && activeModel()) { e.preventDefault(); deleteActive(); }
      });
      new ResizeObserver(() => fitStage()).observe(E.stageWrap);
      if (desk) window.addEventListener('resize', fitStage);
    }

    // On a computer the pieces move to their fixed places beside the product.
    function layDesk() {
      root.classList.add('dhe-desk');
      E.editTa.setAttribute('placeholder', 'כותבים כאן…'); E.editTa.rows = 1;
      E.panelText.prepend(E.editBox); E.editBox.hidden = false;
      E.panelText.before(E.panelImg);
      E.stageWrap.prepend(E.tabs);
      E.panelEmpty.innerHTML = '<p class="dhe-hint">לחצו על טקסט, סמל או תמונה בעיצוב כדי לערוך אותם.<br>גוררים כדי להזיז, ומושכים פינה כדי לשנות גודל.</p>';
    }

    async function start() {
      setupCanvas();
      if (desk) layDesk();
      if (studio) E.saveMenu.querySelector('div').append(root.querySelector('.dhe-settings'));
      // the free page: a new page is an everyday step, so it stays in sight
      if (studio && !job) { E.btnReset.className = 'dhe-btn dhe-new'; E.btnReset.textContent = 'דף חדש'; E.saveMenu.before(E.btnReset); }
      const draft = loadDraft();
      if (draft) {
        state.surfaces = draft.surfaces;
        state.current = draft.current;
        savedSnap = draft.savedSnap || null;
        savedId = draft.savedId || null;
      } else {
        state.surfaces = initialDesign();
      }
      fillZones();
      // customer images of a draft come back from the browser's copy; one that
      // can't be restored is dropped (the customer can upload it again)
      for (const s of SURFACES) {
        const objs = state.surfaces[s.key].objects;
        for (const o of objs.filter(x => x.type === 'image')) {
          if (!(await restoreUpload(o.upl))) state.surfaces[s.key].objects = state.surfaces[s.key].objects.filter(x => x !== o);
          else if (o.src && !studio && !(await restoreUpload(o.src))) delete o.src;
        }
      }
      const used = new Set([DEFAULT_FONT, lastFont]);
      for (const o of allObjects()) if (o.type === 'text') used.add(o.font);
      E.loading.textContent = 'טוען גופנים…';
      await Promise.all([...used].map(ensureFont));
      E.bg.src = surf().img.url;
      wire();
      E.loading.hidden = true;
      renderSurface();
      renderTabs();
      if (desk) { lastWidth = 0; fitStage(); }
      renderIssues(validate());
      pushHistory();
      if (job) jobBase = JSON.stringify(state.surfaces);
      updateStatus();
      if (desk) { canvas.discardActiveObject(); syncPanel(true); }
      // the page fields follow the design from the start (a draft may differ
      // from what is in them), and a design saved earlier keeps its code
      syncToPage();
      if (isSaved()) bridge.setDesignField(designFieldText(savedId), designMeta(savedId));
      // the other fonts load in the background
      for (const f of FONTS.filter(x => !x.google)) ensureFont(f.id).then(() => { const o = desk ? deskText() : activeModel(); if (o && o.type === 'text') updateFontChips(o); }).catch(() => {});
    }

    const api = {
      start,
      kit: { EE, SYMBOLS, FONTS, ensureFont },
      addFile(file, kind) { endEdit(false); replaceObj = null; return studio ? addAs(file, kind) : addFile(file); },
      // the customer's words, clicked in the order's details
      async addLine(text, font) {
        const s = surf(), f = FONTS.some(x => x.id === font) ? font : lastFont;
        await ensureFont(f); endEdit(false);
        const e = cur().objects.find(o => o.type === 'text' && !o.text.trim()), o = e || likeLast(newText(s, '', f, { cx: s.areaMm.w / 2, cy: s.areaMm.h / 2 }), true);
        o.text = text; o.font = f; if (!e) cur().objects.push(o);
        placeObject(o, { select: true }); syncPanel(true); afterChange(true);
      },
      // an order: put a ready layout on the surfaces, as if it was made here.
      // list: one array of objects per surface (null leaves that surface alone)
      load(list, mine) {
        endEdit(false);
        list.forEach((objs, i) => {
          const s = SURFACES[i];
          if (!s || !objs) return;
          state.surfaces[s.key].objects = objs.map(o => (o.type === 'text'
            ? Object.assign(newText(s, o.text, FONTS.some(f => f.id === o.font) ? o.font : DEFAULT_FONT, { cx: o.cx, cy: o.cy }), { sizeMm: round2(o.sizeMm), prefSizeMm: round2(o.sizeMm), lineSpacing: Math.round(o.lineSpacing * 1000) / 1000 }, o.arc ? { arc: Object.assign({}, o.arc, { d: round2(o.arc.d) }) } : {})
            : o.type === 'image' ? { id: uid(), type: 'image', upl: o.upl, name: o.name, aspect: o.aspect, widthMm: round2(o.widthMm), cx: o.cx, cy: o.cy, ...(o.src ? { src: o.src, dark: 50, inv: false } : {}) }
            : { id: uid(), type: 'symbol', symbol: o.symbol, widthMm: round2(o.widthMm), cx: o.cx, cy: o.cy })).filter(o => o.type !== 'symbol' || SYMBOLS.some(x => x.id === o.symbol));
          state.surfaces[s.key].objects.forEach((o, k) => { const q = objs[k]; if (q && q.type === o.type) { if (q.rot) o.rot = q.rot; if (q.stretch) o.sx = q.stretch; if (q.letterSpacing) o.ls = q.letterSpacing; if (q.gaps) o.gaps = Object.assign({}, q.gaps); if (q.align) o.align = q.align; } });
        });
        renderSurface();
        if (mine) afterChange(true); else { hist.stack = []; hist.idx = -1; jobBase = null; afterChange(true); jobBase = JSON.stringify(state.surfaces); }
        const pic = cur().objects.find(o => o.type === 'image');
        if (pic && !desk) { selectObj(pic); syncPanel(true); }
      },
      // a picture for load(): { blob, name } -> { upl, aspect, name }
      async upload(blob, name) { const b = studio ? await plainPicture(blob) : blob, u = await registerUpload(uid(), name || 'logo', b.type || 'image/png', b, true); return { upl: u.id, aspect: u.h / u.w, name: u.name }; },
      resizeArea,
      getWork, saveJob,
      // a saved design with several alike: another one of them, on the same surfaces
      async swap(work) {
        endEdit(false); clearTimeout(typingTimer);
        for (const [id, v] of Object.entries((work && work.uploads) || {})) if (!jobUpl.has(id)) jobUpl.set(id, v);
        const next = work ? JSON.parse(JSON.stringify(work.surfaces)) : initialDesign();
        for (const s of SURFACES) {
          const objs = ((next[s.key] || {}).objects || []).slice(), out = [];
          for (const o of objs) { if (o.type === 'text') await ensureFont(o.font); if (o.type === 'image' && !(await restoreUpload(o.upl))) continue; out.push(o); }
          state.surfaces[s.key] = Object.assign({}, next[s.key], { objects: out });
        }
        jobBase = null; hist.stack = []; hist.idx = -1;
        renderSurface(); afterChange(true); jobBase = JSON.stringify(state.surfaces);
        if (desk) { canvas.discardActiveObject(); syncPanel(true); }
      },
      // the engraving file of every side in use, and a small picture of the first one
      async output() {
        const L = SURFACES.filter(surfaceHasContent), files = [], corner = !!(E.orCorner && E.orCorner.checked);
        for (const s of L) { const { polys, lines } = surfacePolys(s); files.push({ label: L.length > 1 || SURFACES.length > 1 ? plainLabel(s) : '', dxf: EE.toDXF(polys, { w: s.areaMm.w, h: s.areaMm.h, shape: s.area.shape }, { origin: corner ? 'corner' : 'center', guide: E.guide ? E.guide.checked : true, marks: [], zones: s.zonesMm || null, lines }) }); }
        let thumb = '';
        if (L.length) { const { polys, lines } = surfacePolys(L[0]), im = await loadImg(await blobToDataURL(await previewBlob(L[0], polys, [], lines))), c = document.createElement('canvas'), a = L[0].area, W = im.naturalWidth, H = im.naturalHeight;
          // close on the engraving, with some of the product round it
          const w = Math.min(W, a.wPct / 100 * W * 1.5), h = Math.min(H, Math.max(a.hPct / 100 * H * 1.5, w * 0.62)), x = Math.max(0, Math.min(W - w, (a.xPct + a.wPct / 2) / 100 * W - w / 2)), y = Math.max(0, Math.min(H - h, (a.yPct + a.hPct / 2) / 100 * H - h / 2)), k = Math.min(1, 420 / Math.max(w, h));
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, x, y, w, h, 0, 0, c.width, c.height); thumb = c.toDataURL('image/jpeg', 0.84); }
        return { files, thumb };
      },
      // an order with several alike: this product takes the design of another one.
      // list: for each surface, null (left alone) or [{ o: object, was: the same
      // object with the other product's text }]. A longer name gets smaller letters.
      async adopt(uploads, list) {
        endEdit(false);
        for (const [id, v] of Object.entries(uploads || {})) if (!jobUpl.has(id)) jobUpl.set(id, v);
        const box = o => { const q = layoutFor(o).polys.flat().map(p => turned(p[0], p[1], rotOf(o))); if (!q.length) return null; const X = q.map(p => p.x), Y = q.map(p => p.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 }; };
        for (let i = 0; i < SURFACES.length; i++) {
          const s = SURFACES[i], out = []; if (!list[i]) continue;
          for (const { o } of list[i]) if (o.type === 'text') await ensureFont(o.font);
          for (const { o, was } of list[i]) {
            const n = Object.assign(JSON.parse(JSON.stringify(o)), { id: uid() });
            if (n.type === 'image') { if (!(await restoreUpload(n.upl))) continue; if (n.src) await restoreUpload(n.src); }
            if (n.type === 'text' && was) {
              n.prefSizeMm = n.sizeMm;
              const a = box(was), b = box(n);
              if (a && b && n.text !== was.text) {
                let k = 1;
                if (n.arc) { const L = layoutFor(n).layoutW, max = Math.max(layoutFor(was).layoutW, n.arc.d * Math.PI / 2); if (L > max) k = max / L; } else {
                  const Z = zoneAt(n.cx, n.cy, s), beside = list[i].some(q => { if (q.o === o) return false; const t = q.was || q.o, z = t.type === 'image' ? { y0: -t.widthMm * t.aspect / 2, y1: t.widthMm * t.aspect / 2 } : box(t); return z && z.y0 + t.cy < a.y1 + was.cy && z.y1 + t.cy > a.y0 + was.cy; });
                  const mid = n.cx + (a.x0 + a.x1) / 2, room = beside ? a.w : Math.max(a.w, 2 * Math.min(mid - Z.x, Z.x + Z.w - mid) * 0.95);
                  k = Math.min(1, room / b.w, Math.max(a.h * 1.35, Math.min(a.h * 1.6, Z.h * 0.95)) / b.h);
                }
                if (k < 0.999) n.sizeMm = n.prefSizeMm = Math.floor(n.sizeMm * k * 100) / 100;
              }
            }
            out.push(n);
          }
          state.surfaces[s.key].objects = out;
        }
        renderSurface(); afterChange(true); if (desk) { canvas.discardActiveObject(); syncPanel(true); }
        return validate().filter(x => x.id).map(x => x.msg);
      },
      // studio: another engraving shade, nothing else changes
      setTone(t) {
        surf().engrave = toneOf(t);
        const on = activeModel();
        for (const o of cur().objects) placeObject(o, { select: o === on });
      },
      isSaved,
      hasContent: () => allObjects().some(o => o.type !== 'text' || o.text.trim()),
      // "עצבו בשבילי": the text, font and symbols stay in the regular fields.
      leave() {
        endEdit(false);
        clearTimeout(syncTimer);
        syncToPage();
        bridge.setDesignField('');
        // "עצבו בשבילי": the image placed here won't reach the order, so drop the
        // paid option we picked (it comes back if they return to the editor)
        if (ONCE) ONCE.set('editor', []);
        if (IMG_OPT && imgOptTouched) { bridge.setSideOption(IMG_OPT.name, IMG_OPT.yes, false); imgOptTouched = false; }
        for (const s of SURFACES) bridge.updateDanWrap(s.danWrap, linesOf(s));
        pushHistory();
      },
      afterShow() {
        lastWidth = 0;
        fitStage();
        syncToPage();
        if (isSaved()) bridge.setDesignField(designFieldText(savedId), designMeta(savedId));
      },
      nagSave() {
        toast('כדי להוסיף לסל, שמרו קודם את העיצוב, או בחרו "עצבו בשבילי"');
        E.btnSave.scrollIntoView({ behavior: 'smooth', block: 'center' });
        E.btnSave.animate && E.btnSave.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 450, iterations: 2 });
      },
      debug: () => ({ state, validate, foMap, canvas, syncToPage, save, surfacePolys, SURFACES, bridge }),
    };
    return api;
  }

  // ------------------------------------------------------------------- open

  let session = null;   // { root, editor, bar, bridge }

  // Fetch a product's engraving config from the server (set by the staff
  // calibration tool). Returns null on any failure so we fall back to the
  // built-in config.
  async function fetchProductConfig(productId) {
    if (!productId || productId === 'unknown') return null;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const r = await fetch(`${API_BASE}/api/products/${encodeURIComponent(productId)}`, { signal: ctrl.signal });
      clearTimeout(t);
      const j = await r.json();
      return (j && j.ok && j.product) ? j.product : null;
    } catch (e) { return null; }
  }

  // A server surface spec -> a surface-library-shaped object.
  // The same area on a photo of the customer's own product. photo.at says where
  // the area sits: cx, cy (centre) and w (width), as parts of the photo.
  function studioOnPhoto(spec) {
    const base = studioSurface({ w: spec.w, h: spec.h, shape: spec.shape }), P = spec.photo, W = P.el.width, H = P.el.height;
    const aw = P.at.w * W, ah = aw * spec.h / spec.w;
    return Object.assign(base, {
      area: { xPct: (P.at.cx * W - aw / 2) / W * 100, yPct: (P.at.cy * H - ah / 2) / H * 100, wPct: aw / W * 100, hPct: ah / H * 100, shape: base.area.shape },
      engrave: toneOf(spec.photo.tone),
      img: { el: P.el, url: P.url, w: W, h: H },
    });
  }

  // Engraving shade on a product photo, 0 (dark burn) to 100 (light).
  function toneOf(t) {
    t = Math.min(100, Math.max(0, +t || 0)) / 100;
    const A = [43, 33, 22], B = [244, 244, 242];
    return { color: '#' + A.map((a, i) => Math.round(a + (B[i] - a) * t).toString(16).padStart(2, '0')).join(''), opacity: 0.86 + 0.06 * t, blend: t ? 'source-over' : 'multiply' };
  }

  // An order's surfaces: the product's own photo and measured area, or a plain
  // area / the designer's photo when the product has none.
  async function jobSurfaces(job) {
    const out = [];
    for (let i = 0; i < job.surfaces.length; i++) {
      const q = job.surfaces[i];
      let d;
      if (q.imgUrl) {
        const lib = srvSurfaceToLib({ label: q.label, fileLabel: q.fileLabel, areaMm: q.areaMm, engrave: q.engrave }, i), im = await loadImage(q.imgUrl);
        d = Object.assign({}, lib, { area: q.area, img: { el: im, url: q.imgUrl, w: im.naturalWidth, h: im.naturalHeight }, zonesMm: null, requiresText: false });
        d.area = d.area || autoArea(d.img.w, d.img.h, d.areaMm);
        if (q.zones && q.zones.length) applyZones(d, q.zones, d.img.w, d.img.h);
        if (out.some(x => x.fileLabel === d.fileLabel)) d.fileLabel += i;
      } else {
        d = studioSurface({ w: q.areaMm.w, h: q.areaMm.h, shape: q.shape || (q.area && q.area.shape) || 'rect', photo: q.photo && q.photo.el ? q.photo : null });
        d.fileLabel = 'side' + (i + 1);
      }
      out.push(Object.assign(d, { key: 'srv' + i, slot: 'srv' + i, order: i, label: q.label || 'צד ' + (i + 1), limits: { textBoxes: 20, symbols: 20, linesPerBox: 12, charsPerLine: 200 } }));
    }
    return out;
  }

  // The studio's surface: a plain white area of the given size, no product.
  function studioSurface(spec) {
    if (spec.photo) return studioOnPhoto(spec);
    const w = spec.w, h = spec.h, m = 0.03 * Math.max(w, h), p = 1400 / (Math.max(w, h) + 2 * m);
    const c = document.createElement('canvas');
    c.width = Math.round((w + 2 * m) * p); c.height = Math.round((h + 2 * m) * p);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#cfc6b3'; g.lineWidth = 2; g.beginPath();
    if (spec.shape === 'ellipse') g.ellipse(c.width / 2, c.height / 2, w * p / 2, h * p / 2, 0, 0, Math.PI * 2); else g.rect(m * p, m * p, w * p, h * p);
    g.stroke();
    return {
      key: 'studio', slot: 'studio', label: 'עיצוב', fileLabel: 'design', order: 0,
      areaMm: { w, h }, zonesMm: null, textFields: [], requiresText: false,
      area: { xPct: m * p / c.width * 100, yPct: m * p / c.height * 100, wPct: w * p / c.width * 100, hPct: h * p / c.height * 100, shape: spec.shape === 'ellipse' ? 'ellipse' : 'rect' },
      engrave: { color: '#1d1a16', opacity: 1, blend: 'source-over' },
      minLetterMm: 2, defaultTextMm: Math.max(3, round2(Math.min(h * 0.5, w * 0.14))),
      limits: { textBoxes: 20, symbols: 20, linesPerBox: 12, charsPerLine: 200 },
      img: { el: c, url: c.toDataURL('image/png'), w: c.width, h: c.height },
    };
  }

  function srvSurfaceToLib(s, i) {
    const mm = s.areaMm || { w: 100, h: 30 };
    const lib = {
      slot: 'srv' + i,
      label: s.label || ('משטח ' + (i + 1)),
      fileLabel: (s.fileLabel || ('srf' + i)).replace(/[^A-Za-z0-9_-]/g, '') || ('srf' + i),
      areaMm: { w: +mm.w || 100, h: +mm.h || 30 },
      engrave: s.engrave || { color: '#2b2b2b', opacity: 0.82, blend: 'multiply' },
      minLetterMm: 2,
      defaultTextMm: Math.max(4, Math.round((+mm.h || 20) * 0.55)),
      limits: Object.assign({ textBoxes: 2, symbols: 2, linesPerBox: 2, charsPerLine: 100 }, s.limits || {}),
      textFields: Array.isArray(s.textFields) ? s.textFields : [],
      placeholder: 'knife',
    };
    if (s.gate && s.gate.nameIncludes) lib.gate = { nameIncludes: s.gate.nameIncludes, yesIncludes: s.gate.yesIncludes || 'כן', pick: !!s.gate.pick };
    return lib;
  }

  // Several engraving zones on one photo. The main zone (area + areaMm) sets
  // the photo's scale; each extra zone (in % of the photo) is converted to mm
  // with that scale. The surface's working frame becomes the box around all the
  // zones, so the editor, the preview and the DXF keep one coordinate system and
  // the zones keep their real distance from each other.
  function applyZones(d, extra, W, H) {
    const p = (d.area.wPct / 100 * W) / d.areaMm.w;                 // photo px per mm
    const ox = d.area.xPct / 100 * W, oy = d.area.yPct / 100 * H;
    const z = [{ x: 0, y: 0, w: d.areaMm.w, h: d.areaMm.h }].concat(extra
      .filter(a => a && a.wPct > 0 && a.hPct > 0)
      .map(a => ({ x: (a.xPct / 100 * W - ox) / p, y: (a.yPct / 100 * H - oy) / p, w: a.wPct / 100 * W / p, h: a.hPct / 100 * H / p })));
    if (z.length < 2) return;
    const minX = Math.min(...z.map(q => q.x)), minY = Math.min(...z.map(q => q.y));
    const maxX = Math.max(...z.map(q => q.x + q.w)), maxY = Math.max(...z.map(q => q.y + q.h));
    const r3 = v => Math.round(v * 1000) / 1000;
    d.zonesMm = z.map(q => ({ x: r3(q.x - minX), y: r3(q.y - minY), w: r3(q.w), h: r3(q.h) }));
    d.areaMm = { w: r3(maxX - minX), h: r3(maxY - minY) };
    d.area = { xPct: (ox + minX * p) / W * 100, yPct: (oy + minY * p) / H * 100, wPct: (maxX - minX) * p / W * 100, hPct: (maxY - minY) * p / H * 100, shape: 'rect' };
  }

  async function resolveSurfaces(ctx, bridge) {
    // Group the images by base name and pick the product on the page (the
    // base with the most images — normally the only one). Within it, order
    // by the trailing number, so engrave-bg-<base>-1 is the first surface.
    const parsed = (ctx.bgs || []).map((b, i) => Object.assign(parseKey(b.key), { url: b.url, key: b.key, pos: i }));
    const byBase = {};
    for (const p of parsed) (byBase[p.base] = byBase[p.base] || []).push(p);
    const base = Object.keys(byBase).sort((a, b) => byBase[b].length - byBase[a].length)[0];
    const byIndex = (a, b) => (a.index - b.index) || (a.pos - b.pos);
    let imgs = base ? byBase[base].slice().sort(byIndex) : [];
    // Config priority: the server (calibration tool, keyed by product id) wins,
    // then the built-in id map, then the image-base map. So a product can be
    // (re)calibrated without a code change.
    let entries = null;
    const srv = await fetchProductConfig(bridge.productId);
    if (srv && srv.surfaces && srv.surfaces.length) {
      // Calibrated by product id: the page's background images are this
      // product's surfaces whatever they are named — take them all, by number.
      imgs = parsed.slice().sort(byIndex);
      entries = srv.surfaces.map((s, i) => ({ lib: srvSurfaceToLib(s, i), area: s.area, zones: Array.isArray(s.zones) ? s.zones : null }));
    } else {
      let libKeys = PRODUCTS_BY_ID[bridge.productId] || PRODUCTS[base] || (SURFACES_LIB[base] ? [base] : null);
      if (!libKeys) { console.warn('[DHEditor] no product config for "' + base + '", assuming board+knife'); libKeys = ['board', 'knife']; }
      entries = libKeys.map(e => (typeof e === 'string' ? { lib: e } : e));
    }

    const libOf = e => (typeof e.lib === 'string' ? SURFACES_LIB[e.lib] : e.lib);
    const out = [];
    const usedSlots = new Set();
    const finish = (entry, imgObj, ord) => {
      const lib = libOf(entry);
      const d = Object.assign({}, lib, entry.area ? { area: entry.area } : {}, { key: lib.slot, order: ord, img: imgObj });
      d.area = d.area || autoArea(imgObj.w, imgObj.h, d.areaMm);
      d.zonesMm = null;
      if (entry.zones && entry.zones.length) applyZones(d, entry.zones, imgObj.w, imgObj.h);
      // Paid-upgrade surface: show the price (read live from the site) on its tab.
      if (d.gate) {
        const ch = bridge.sideOptionChoice(d.gate.nameIncludes, d.gate.yesIncludes);
        d.baseLabel = lib.label;
        if (ch && ch.price) d.label = `${lib.label} (₪${ch.price})`;
        // "זהב / כחול / אדום / כסוף (עם חורים) - נא לציין בהערות צבע נבחר":
        // the customer picks the colour on this tab, and it goes into the notes
        if (ch && /צבע/.test(ch.name) && ch.name.includes('/')) {
          const cs = ch.name.split(/\s+-\s+/)[0].split('/').map(c => c.trim()).filter(Boolean);
          if (cs.length > 1) d.colors = cs;
        }
      }
      const rImg = (d.area.wPct * imgObj.w) / (d.area.hPct * imgObj.h), rMm = d.areaMm.w / d.areaMm.h;
      if (!d.zonesMm && Math.abs(rImg / rMm - 1) > 0.02) console.warn(`[DHEditor] ${lib.slot}: area ratio ${rImg.toFixed(3)} vs ${rMm.toFixed(3)} mm — the box may not sit on the engraving zone`);
      out.push(d);
      usedSlots.add(lib.slot);
    };
    for (let i = 0; i < imgs.length; i++) {
      const entry = entries[i] || entries[entries.length - 1];
      const lib = libOf(entry);
      if (!lib || usedSlots.has(lib.slot)) continue;
      const im = await loadImage(imgs[i].url);
      finish(entry, { el: im, url: imgs[i].url, w: im.naturalWidth, h: im.naturalHeight }, i);
    }
    // test mode: a surface from the product's list with no image yet gets a
    // drawn stand-in, so both tabs show even from a single placeholder image
    if (ctx.test) {
      entries.forEach((entry, i) => {
        const lib = libOf(entry);
        if (!lib || usedSlots.has(lib.slot) || !lib.placeholder || !lib.textFields.some(bridge.hasField)) return;
        const c = lib.placeholder === 'knife' ? drawKnife() : drawBoard();
        finish(entry, { el: c, url: c.toDataURL('image/jpeg', 0.9), w: c.width, h: c.height }, i);
      });
    }
    for (const s of out) s.textFields = bridge.fieldsPresent(s.textFields || []);
    for (const s of out) {
      if (!s.gate) continue;
      const k = normOpt(s.gate.nameIncludes);
      s.pick = !!s.gate.pick || out.some(x => x !== s && x.gate && normOpt(x.gate.nameIncludes) === k && x.gate.yesIncludes !== s.gate.yesIncludes);
    }
    autoMapFields(out, bridge);
    for (const s of out) s.requiresText = s.textFields.some(bridge.isRequired);
    return out.sort((a, b) => a.order - b.order);
  }

  // A surface whose config lists no site fields (e.g. the calibration tool's
  // optional box was left empty) gets them from the page by name:
  //   1) fields whose name contains the surface label ("קרש" -> "טקסט לחריטה קרש, שורה 1..3")
  //   2) otherwise the remaining engraving fields — "צד שני" ones for a paid
  //      second side, the rest (not upgrade-only) for the first plain surface.
  // Lines are ordered by "שורה N"; a field without a line number goes last.
  const SIDE2_RE = /צד\s*ה?שני/;
  function autoMapFields(surfaces, bridge) {
    const all = bridge.engraveFieldNames();
    if (!all.length) return;
    const claimed = new Set();
    surfaces.forEach(s => s.textFields.forEach(n => claimed.add(n)));
    const free = () => all.filter(n => !claimed.has(n));
    const lineNo = n => { const m = /שורה\s*(\d+)/.exec(n); return m ? +m[1] : 99; };
    const take = (s, names) => {
      s.textFields = names.slice().sort((a, b) => lineNo(a) - lineNo(b));
      s.textFields.forEach(n => claimed.add(n));
      if (s.textFields.length) console.info(`[DHEditor] ${s.label}: fields auto-mapped ->`, s.textFields);
    };
    const baseLabel = s => String(s.baseLabel || s.label || '').replace(/\s*\(.*\)\s*$/, '').trim();
    const empty = () => surfaces.filter(s => !s.textFields.length);
    // 0) paid tabs on one site option share the fields named after it, e.g.
    //    "מפרט כסף" / "מפרט צבעוני" on "מבצע מפרט מתכת…" -> "טקסט לחריטה על מפרט"
    const STOP = /^(טקסט|לחריטה|חריטה|תוספת|בתוספת|מבצע|במחיר|מוזל|עם|על|בצד|צד|שני|השני|של|אישית)$/;
    const groups = new Map();
    for (const s of surfaces) if (s.gate && !s.textFields.length) { const k = normOpt(s.gate.nameIncludes); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
    for (const group of groups.values()) {
      const words = [...new Set(group.flatMap(s => (baseLabel(s) + ' ' + s.gate.nameIncludes).split(/[\s\-–/,()]+/)).filter(w => w.length >= 3 && !STOP.test(w)))];
      const hit = free().filter(n => words.some(w => n.includes(w)));
      if (hit.length) group.forEach(s => take(s, hit));
    }
    // 1) by label
    for (const s of empty()) {
      const lbl = baseLabel(s);
      if (lbl.length < 2) continue;
      const hit = free().filter(n => n.includes(lbl));
      if (hit.length) take(s, hit);
    }
    // 2) leftovers by role
    for (const s of empty()) {
      const side2 = !!s.gate || SIDE2_RE.test(baseLabel(s));
      const hit = free().filter(n => side2 ? SIDE2_RE.test(n) : (!SIDE2_RE.test(n) && !/שודרג/.test(n)));
      if (hit.length) take(s, hit);
    }
  }

  function injectCss() {
    if (document.getElementById('dhe-style')) return;
    const st = document.createElement('style');
    st.id = 'dhe-style';
    st.textContent = CSS_TEXT;
    document.head.appendChild(st);
  }

  function close() {
    if (!session) return;
    session.editor && session.editor.leave();
    session.bridge.exit();
    session.root.hidden = true;
    session.root.style.display = 'none';
    session.open = false;
    if (session.ctx && session.ctx.onExit) session.ctx.onExit();
    else if (session.ctx && session.ctx.bar) {
      session.ctx.bar.style.display = '';
      session.ctx.bar.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function open(ctx) {
    injectCss();
    if (session) {
      session.ctx = ctx;
      session.root.hidden = false;
      session.root.style.display = '';
      if (session.surfaces) session.bridge.enter(session.surfaces);
      session.open = true;
      if (session.editor) session.editor.afterShow();
      session.root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const bridge = makeBridge();
    if (ctx.job) ctx.studio = true;
    if (ctx.studio) bridge.productId = 'studio';
    const root = document.createElement('div');
    root.className = 'dhe';
    root.setAttribute('dir', 'rtl');
    root.setAttribute('data-dh-editor', VERSION);
    if (ctx.studio) root.classList.add('dhe-studio');
    root.innerHTML = editorHtml(!!ctx.test, !!ctx.studio);
    const anchor = ctx.anchor || ctx.bar;
    anchor.parentNode.insertBefore(root, anchor.nextSibling);
    session = { root, ctx, bridge, editor: null, open: true };
    bridge.guardCart(() => session.open && session.editor && !session.editor.isSaved(), () => session.editor.nagSave());
    root.querySelector('[data-el="btnForMe"]').addEventListener('click', () => { if (!session.editor) close(); });
    root.querySelector('[data-el="btnForMe2"]').addEventListener('click', () => { if (!session.editor) close(); });
    root.addEventListener('click', (e) => {
      if (!e.target.closest || !e.target.closest('.dhe-nudge-toggle')) return;
      const on = root.classList.toggle('dhe-nudge-on');
      root.querySelectorAll('.dhe-nudge-toggle').forEach(b => b.setAttribute('aria-expanded', String(on)));
    });
    if (!ctx.auto) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const loading = root.querySelector('[data-el="loading"]');
    try {
      await ensureLibs();
      const SURFACES = ctx.job ? await jobSurfaces(ctx.job) : ctx.studio ? [studioSurface(ctx.studio)] : await resolveSurfaces(ctx, bridge);
      if (!SURFACES.length) throw new Error('no surfaces');
      session.surfaces = SURFACES;
      bridge.enter(SURFACES);
      // a saved draft with a library symbol needs the library before it opens
      try {
        if (ctx.job || /"symbol":"[a-z]_/.test(localStorage.getItem('dh-editor-v1:' + bridge.productId) || '')) await ensureIcons();
      } catch (e) { /* the draft is then ignored */ }
      const editor = createEditor({ SURFACES, bridge, test: !!ctx.test, ai: !!ctx.ai, root, onClose: close, studioName: ctx.studioName, convert: ctx.convert, onNew: ctx.onNew, onSize: ctx.onSize, job: ctx.job });
      session.editor = editor;
      await editor.start();
      window.__dhe = editor.debug;
      if (ctx.onReady) ctx.onReady(editor);
    } catch (e) {
      console.error('[DHEditor]', e);
      loading.textContent = 'העורך לא נטען. רעננו את הדף, או לחצו "עצבו בשבילי" ונעצב עבורכם.';
    }
  }

  window.DHEditor = { open, close, version: VERSION };
}());
