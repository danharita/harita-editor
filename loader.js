/* דן חריטה: עורך העיצוב. טוען קטן לתבנית "תוכן שמאל לדף מוצר".
 * 1. מסתיר מהגלריה תמונות רקע לעורך (שם שמתחיל ב-engrave-bg- או תג קצר BG/BG1/BG 2),
 *    ומסתיר תמיד את השדה הפנימי "קישור לעיצוב".
 * 2. כשיש תמונה כזאת, מסתיר את התצוגה הרגילה ומציג שני כפתורים:
 *    "רוצה לעצב לבד" (פותח את העורך) ו"עצבו בשבילי" (מחזיר את התצוגה של היום).
 *    בזמן הפיילוט זה קורה רק במצב בדיקה: פותחים את דף המוצר עם #dhtest
 *    בסוף הכתובת (ו-#dhtest-off מבטל).
 * 3. קוד העורך עצמו נטען רק בלחיצה על "רוצה לעצב לבד".
 * 4. מוצר בלי תמונת רקע בגלריה: אם הוא כויל מחלקים בלוח הצוות, התמונות
 *    נמשכות מהשרת שלנו (ראו startHosted) ואין צורך להעלות אותן לאתר.
 */
(function () {
  'use strict';
  var BASE = 'https://danharita.github.io/harita-editor/';
  var API_BASE = 'https://dan-harita-api.onrender.com';  // שרת הקונפיג/עיצובים
  var VER = '202612251331';           // גרסת הטוען (לבדיקה בקונסול: DHEditorLoader)
  var LIVE = false;              // true = מוצג לכל הלקוחות (בכל המוצרים)
  // מוצרים שהעורך חי עליהם לכל הלקוחות בלי #dhtest (לפי PicID). שאר המוצרים
  // נשארים בפיילוט ומופיעים רק עם #dhtest. להוסיף מוצר = להוסיף את המזהה כאן.
  var LIVE_PRODUCTS = ['2851248', '3008779'];
  var PREFIX = 'engrave-bg-';
  var TEST_KEY = 'dh-editor-test';
  var DESIGN_FIELD = 'קישור לעיצוב';

  // An image is an editor background if its name starts with engrave-bg-, OR is
  // a short "BG" tag: BG, BG1, BG 2, BG-3, bg_4 ... (case-insensitive). Returns
  // the surface key (so "BG"->"bg", "BG 2"->"bg-2") or null if it isn't one.
  function bgKey(name) {
    name = String(name || '').trim();
    if (!name) return null;
    if (name.indexOf(PREFIX) === 0) return name.slice(PREFIX.length).trim();
    var m = /^bg\s*[-_ ]?\s*(\d+)?$/i.exec(name);
    if (m) return m[1] ? 'bg-' + m[1] : 'bg';
    return null;
  }

  function productId() {
    var el = document.getElementById('PicID') || document.querySelector('input[name="PicID"]');
    return el ? String(el.value || '').trim() : '';
  }
  function productLive() {
    return LIVE || LIVE_PRODUCTS.indexOf(productId()) !== -1;
  }

  function testMode() {
    var h = location.hash || '';
    try {
      if (/dhtest-off/.test(h)) localStorage.removeItem(TEST_KEY);
      else if (/dhtest/.test(h)) localStorage.setItem(TEST_KEY, '1');
      return localStorage.getItem(TEST_KEY) === '1';
    } catch (e) { return /dhtest(?!-off)/.test(h); }
  }

  var css = document.createElement('style');
  css.textContent =
    '.fotorama__nav__frame:has(img[alt^="' + PREFIX + '"]),' +
    '.fotorama__nav__frame:has(img[alt="BG" i]),' +
    '.fotorama__nav__frame:has(img[alt^="BG " i]),' +
    '.fotorama__nav__frame:has(img[alt^="BG-" i]),' +
    '.fotorama__nav__frame:has(img[alt^="BG_" i]){display:none!important}' +
    '.clsCatalogElmExtraRow:has(input.clsTextChooseProduct[property_name="' + DESIGN_FIELD + '"]){display:none!important}' +
    'body.dh-hide-default .clsCatalogElmExtraRow:has(input.clsTextChooseProduct[property_name^="טקסט לחריטה"]),' +
    'body.dh-hide-default .clsCatalogElmExtraRow:has(.clsSelectChooseProduct[property_name="סוג כתב"]),' +
    'body.dh-hide-default .clsCatalogElmExtraRow:has(.clsSelectChooseProduct[property_name="סמלים לבחירה"]),' +
    'body.dh-hide-default .dan-wrap{display:none!important}' +
    '.dh-choose{direction:rtl;display:grid;gap:12px;margin:14px 0;padding:16px;border:1px solid #c8a96e;border-radius:12px;background:#fffdf7;box-sizing:border-box;width:100%;text-align:right}' +
    '.dh-choose-title{font-size:17px;font-weight:700;color:#1d1a16;margin:0;line-height:1.3}' +
    '.dh-choose-sub{font-size:13.5px;font-weight:600;color:#8f6f33;margin:0;line-height:1.3}' +
    '.dh-choose-btn:hover{border-color:#8f6f33}' +
    '.dh-choose-btn:active{background:#faf3e6}' +
    '.dh-choose-btns{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}' +
    '.dh-choose-btn{min-height:64px;padding:12px 14px;border-radius:10px;border:1px solid #c8a96e;background:#fff;color:#1d1a16;font:inherit;font-size:16px;font-weight:700;cursor:pointer;display:grid;gap:3px;line-height:1.3;text-align:center;text-transform:none}' +
    '.dh-choose-btn small{font-weight:400;font-size:13px;color:#6b645a;line-height:1.35}' +
    '.dh-choose-btn.primary{background:#8f6f33;border-color:#8f6f33;color:#fff}' +
    '.dh-choose-btn.primary small{color:rgba(255,255,255,.85)}' +
    '.dh-choose-btn:disabled{opacity:.6;cursor:default}' +
    '.dh-choose-note{font-size:14px;font-weight:700;color:#b3261e;margin:0}' +
    '.dh-start{direction:rtl;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:14px 0;padding:12px 16px;' +
    'border:1px solid #c8a96e;border-radius:12px;background:#fffdf7;box-sizing:border-box;width:100%}' +
    '.dh-start-text{flex:1 1 200px;display:grid;gap:2px;font-size:14px;line-height:1.35;color:#5d4a26}' +
    '.dh-start-text strong{font-size:16px;color:#1d1a16}' +
    '.dh-start-btn{min-height:44px;padding:0 18px;border:0;border-radius:10px;background:#8f6f33;color:#fff;font:inherit;' +
    'font-size:16px;font-weight:700;cursor:pointer;line-height:1.2;text-transform:none}' +
    '.dh-start-btn:disabled{opacity:.6;cursor:default}';
  document.head.appendChild(css);

  // Reads the gallery (Fotorama) once it is ready and takes the engrave-bg
  // images out of it. Falls back to plain <img> tags.
  function findBgs(done) {
    var tries = 0;
    (function poll() {
      var $ = window.jQuery;
      var el = document.querySelector('.fotorama');
      var api = $ && el && $(el).data('fotorama');
      if (api && api.data) {
        var out = [];
        for (var i = api.data.length - 1; i >= 0; i--) {
          var d = api.data[i];
          var name = String(d.alt || d.caption || d.title || '').trim();
          var k = bgKey(name);
          if (k === null) continue;
          out.unshift({ key: k, url: new URL(d.full || d.img, location.href).href });
          try { if (api.data.length > 1) api.splice(i, 1); } catch (e) { /* the CSS rule still hides the thumbnail */ }
        }
        return done(out);
      }
      if (++tries < 60) return setTimeout(poll, 250);
      var seen = {}, res = [];
      var imgs = document.querySelectorAll('.fotorama img[alt], .fotorama img[title], img[alt], img[title]');
      for (var j = 0; j < imgs.length; j++) {
        var n = (imgs[j].getAttribute('alt') || imgs[j].getAttribute('title') || '').trim();
        var key = bgKey(n);
        if (key === null) continue;
        if (!seen[key]) { seen[key] = 1; res.push({ key: key, url: new URL(imgs[j].getAttribute('src'), location.href).href }); }
      }
      done(res);
    })();
  }

  // Where the chooser goes: the existing preview box if visible, else the
  // first engraving text field, else the font row.
  function findAnchor() {
    var form = document.querySelector('.cssFrmCatalog_ProductPage.clsSB_Product_Form') || document.getElementById('FrmCatalog');
    if (!form) return null;
    var wraps = form.querySelectorAll('.dan-wrap');
    for (var i = 0; i < wraps.length; i++) if (wraps[i].style.display !== 'none' && wraps[i].offsetParent !== null) return wraps[i];
    var inputs = form.querySelectorAll('input.clsTextChooseProduct');
    for (var j = 0; j < inputs.length; j++) {
      if ((inputs[j].getAttribute('property_name') || '').indexOf('טקסט לחריטה') === 0) return inputs[j].closest('.clsCatalogElmExtraRow');
    }
    var sel = form.querySelector('select.clsSelectChooseProduct[property_name="סוג כתב"]');
    return sel ? sel.closest('.clsCatalogElmExtraRow') : null;
  }

  // Decide whether to show the editor. Built-in live list or test mode show
  // immediately; otherwise a product that has a saved calibration config on
  // the server is treated as live too (so calibrating in the tool is enough).
  function start(bgs) {
    if (!bgs.length) { startHosted(); return; }
    var test = testMode();
    if (productLive() || test) { build(bgs, test); return; }
    var id = productId();
    if (!id) return;
    try {
      fetch(API_BASE + '/api/products/' + encodeURIComponent(id))
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.ok) build(bgs, false); })
        .catch(function () {});
    } catch (e) { /* ignore */ }
  }

  // ---- photos kept on our server ----
  // A product calibrated from parts on the staff board needs no background
  // image in the shop gallery: the server lists such products ("hosted") and
  // gives each surface's photo address with the product's config. The list is
  // kept for a minute per tab, so browsing several products costs one request.
  var HOSTED_KEY = 'dh-editor-hosted';
  function hostedIds(fresh, done) {
    if (!fresh) {
      try {
        var c = JSON.parse(sessionStorage.getItem(HOSTED_KEY) || 'null');
        if (c && c.ids && Date.now() - c.t < 60e3) return done(c.ids);
      } catch (e) { /* no cache */ }
    }
    try {
      fetch(API_BASE + '/api/products')
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var ids = [];
          var list = (j && j.products) || [];
          for (var i = 0; i < list.length; i++) if (list[i].hosted) ids.push(String(list[i].productId));
          try { sessionStorage.setItem(HOSTED_KEY, JSON.stringify({ t: Date.now(), ids: ids })); } catch (e) { /* private mode */ }
          done(ids);
        })
        .catch(function () { done([]); });
    } catch (e) { done([]); }
  }
  function startHosted() {
    var id = productId();
    if (!id) return;
    var test = testMode();
    hostedIds(test, function (ids) {
      if (ids.indexOf(id) === -1) return;
      fetch(API_BASE + '/api/products/' + encodeURIComponent(id))
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var sf = (j && j.ok && j.product && j.product.surfaces) || [];
          if (!sf.length) return;
          var bgs = [];
          for (var i = 0; i < sf.length; i++) {
            if (!sf[i].imgUrl) return;                      // every surface needs its photo
            bgs.push({ key: 'bg-' + (i + 1), url: sf[i].imgUrl });
          }
          build(bgs, test);
        })
        .catch(function () {});
    });
  }

  function build(bgs, test) {
    var anchor = findAnchor();
    if (!anchor || document.querySelector('.dh-choose')) return;
    var mode = '';

    var chooser = document.createElement('div');
    chooser.className = 'dh-choose';
    chooser.innerHTML = '<p class="dh-choose-title">איך תרצו לעצב את החריטה?</p>' +
      '<p class="dh-choose-sub">יש לבחור אחת מהאפשרויות כדי להמשיך:</p>' +
      '<div class="dh-choose-btns">' +
      '<button type="button" class="dh-choose-btn" data-dh="self">עיצוב לבד' +
      '<small>רואים את החריטה על המוצר ומסדרים הכול, ישר מהנייד</small></button>' +
      '<button type="button" class="dh-choose-btn" data-dh="us">עצבו בשבילי' +
      '<small>כותבים את הטקסט, ואנחנו נכין סקיצה לאישור</small></button>' +
      '</div><p class="dh-choose-note" hidden>כדי להמשיך, בחרו קודם איך לעצב את החריטה</p>';
    anchor.parentNode.insertBefore(chooser, anchor);
    var note = chooser.querySelector('.dh-choose-note');

    var bar = document.createElement('div');
    bar.className = 'dh-start';
    bar.innerHTML = '<div class="dh-start-text"><strong>רוצה לעצב לבד?</strong>' +
      '<span>רואים את החריטה על המוצר ומסדרים הכול בעצמכם.</span></div>' +
      '<button type="button" class="dh-start-btn">רוצה לעצב לבד</button>';
    chooser.parentNode.insertBefore(bar, chooser.nextSibling);

    function setMode(m) {
      mode = m;
      document.body.classList.toggle('dh-hide-default', m !== 'default');
      chooser.style.display = m === 'choose' ? '' : 'none';
      bar.style.display = m === 'default' ? '' : 'none';
      if (m !== 'choose') note.hidden = true;
    }
    setMode('choose');

    var ctx = {
      bgs: bgs, test: test, anchor: bar, auto: false,
      onExit: function () {
        setMode('default');
        bar.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    };

    function openEditor(btn, labelEl, auto) {
      ctx.auto = !!auto;
      if (window.DHEditor) { setMode('editor'); return window.DHEditor.open(ctx); }
      btn.disabled = true;
      var old = labelEl ? labelEl.textContent : '';
      if (labelEl) labelEl.textContent = 'טוען את העורך…';
      var s = document.createElement('script');
      s.src = BASE + 'editor.js?v=' + VER;
      s.onload = function () {
        btn.disabled = false;
        if (labelEl) labelEl.textContent = old;
        if (auto && mode !== 'choose') return;      // chose "עצבו בשבילי" while it loaded
        setMode('editor');
        window.DHEditor.open(ctx);
        if (auto) { try { document.dispatchEvent(new CustomEvent('dh:editor-shown')); } catch (e) { /* old browser */ } }
      };
      s.onerror = function () {
        btn.disabled = false;
        if (labelEl) labelEl.textContent = 'העורך לא נטען. בדקו את החיבור ונסו שוב, או בחרו "עצבו בשבילי".';
        s.remove();
      };
      document.head.appendChild(s);
    }

    var btnSelf = chooser.querySelector('[data-dh="self"]');
    btnSelf.addEventListener('click', function () { openEditor(btnSelf, btnSelf.querySelector('small')); });
    chooser.querySelector('[data-dh="us"]').addEventListener('click', function () { setMode('default'); });
    var startBtn = bar.querySelector('.dh-start-btn');
    startBtn.addEventListener('click', function () { openEditor(startBtn, bar.querySelector('.dh-start-text span')); });

    // 23.12 (Dan): self-design is the default. The editor opens by itself in
    // place, without moving the page; "עצבו בשבילי" is one tap away inside it
    // (top and bottom). Until it is up, the two choices show as before.
    openEditor(btnSelf, btnSelf.querySelector('small'), true);

    // Before a choice is made, add-to-cart asks the customer to choose.
    document.addEventListener('click', function (e) {
      if (mode !== 'choose') return;
      var a = e.target && e.target.closest && e.target.closest('#BtnAddToBasket_Anchor, .CSS_BtnAddToBasket_Anchor');
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      note.hidden = false;
      chooser.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, true);
  }

  // The design server can't read the site from abroad (the site blocks it), so
  // each product page tells it what it is: name, price, category, photo. A
  // product added today shows on the calibration board once its page is opened.
  // Once per product per browser session; nothing about the visitor is sent.
  // How many engraving text fields the product page has (2all text options
  // with "טקסט" in their name, not the notes or the design-link field). The
  // calibration board leaves out products with none, like work examples.
  function engraveFields() {
    var n = 0, f = document.querySelectorAll('input.clsTextChooseProduct');
    for (var i = 0; i < f.length; i++) {
      var name = f[i].getAttribute('Property_Name') || '';
      if (/טקסט/.test(name) && !/קישור לעיצוב|הערות/.test(name)) n++;
    }
    return n;
  }

  function reportProduct() {
    var id = productId();
    if (!/^\d{4,9}$/.test(id)) return;
    try { if (sessionStorage.getItem('dh-seen-' + id)) return; sessionStorage.setItem('dh-seen-' + id, '1'); } catch (e) { /* private mode */ }
    var q = function (sel) { return document.querySelector(sel); };
    var txt = function (el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    var num = function (v) { var m = String(v || '').replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
    var meta = function (sel) { var el = q(sel); return el ? el.getAttribute('content') : ''; };
    var crumbs = [];
    var lis = document.querySelectorAll('ol.SB_breadcrumb li');
    for (var i = 0; i < lis.length; i++) { var t = txt(lis[i]); if (t && !/^[\/>»›\-–\s]+$/.test(t)) crumbs.push(t); }
    var canon = q('link[rel=canonical]');
    var price = num(meta('[itemprop=price]')) || num(txt(q('.CssCatProductAdjusted_PriceSpecial'))) || num(txt(q('.CssCatProductAdjusted_Price')));
    var regular = num(txt(q('.CssCatProductAdjusted_Price')));
    // the short description, as the chat used to read it from the page
    var desc = '';
    var dEl = q('[itemprop=description]');
    if (dEl) {
      var c = dEl.cloneNode(true), blocks = c.querySelectorAll('br,p,div,li,h2,h3,h4');
      for (var j = 0; j < blocks.length; j++) blocks[j].appendChild(document.createTextNode(' '));
      desc = txt(c);
    }
    if (!desc) desc = meta('meta[property="og:description"]') || '';
    desc = String(desc).replace(/\s+/g, ' ').trim();
    if (desc.length > 240) desc = desc.slice(0, 240).replace(/\s\S*$/, '') + '…';
    var data = {
      id: id,
      name: txt(q('#FrmCatalog h1')) || txt(q('h1')),
      price: price,
      oldPrice: regular && price && regular > price ? regular : null,
      desc: desc,
      crumbs: crumbs,
      img: meta('meta[property="og:image"]') || null,
      url: meta('meta[property="og:url"]') || (canon && canon.href) || location.href.split('#')[0],
      canBuy: !!q('#BtnAddToBasket_Anchor'),
      inStock: !/OutOfStock|SoldOut/i.test(meta('[itemprop=availability]') || ''),
      textFields: engraveFields()
    };
    try {
      fetch(API_BASE + '/api/seen', { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify(data) });
    } catch (e) { /* old browser: skip */ }
  }

  window.DHEditorLoader = VER;
  // התצוגה הרגילה (dan-editable) בתבנית מכירה רק את שמות הגופנים הישנים.
  // כאן נוספים השמות של 25.12.2026, כדי שגם בה הגופן יתחלף בלחיצה.
  var NEW_FONT_NAMES = { 'דפוס קלאסי': 'David', 'תנכי': 'Stam', 'גברת לוין': 'Gyad', 'English 5': 'SegoeRegular' };
  function previewFont() {
    var lis = document.querySelectorAll('li.clsLIChooseProduct.clsSelected');
    for (var i = 0; i < lis.length; i++) {
      var fam = NEW_FONT_NAMES[String(lis[i].getAttribute('textselectedproperty') || '').trim()];
      if (!fam) continue;
      var eds = document.querySelectorAll('.dan-editable');
      for (var j = 0; j < eds.length; j++) eds[j].style.fontFamily = fam;
      return;
    }
  }
  function watchPreviewFont() {
    previewFont();
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('li.clsLIChooseProduct')) setTimeout(previewFont, 130);
    }, true);
  }

  function go() { setTimeout(reportProduct, 1500); watchPreviewFont(); findBgs(start); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
}());
