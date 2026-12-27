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
  var VER = '202612271505';           // גרסת הטוען (לבדיקה בקונסול: DHEditorLoader)
  var LIVE = false;              // true = מוצג לכל הלקוחות (בכל המוצרים)
  // מוצרים שהעורך חי עליהם לכל הלקוחות בלי #dhtest (לפי PicID). שאר המוצרים
  // נשארים בפיילוט ומופיעים רק עם #dhtest. להוסיף מוצר = להוסיף את המזהה כאן.
  var LIVE_PRODUCTS = ['2851248', '3008779'];
  // צירוף תמונה/לוגו בדף המוצר במקום בדף התשלום. false = רק במצב בדיקה (#dhtest)
  var FILE_LIVE = true;       // 26.12.2026, באישור דן
  // הכנת התמונה של הלקוח לחריטה ב-AI בתוך העורך. false = רק במצב בדיקה (#dhtest)
  var AI_LIVE = true;         // 26.12.2026, באישור דן
  // הכנת לוגו / תמונה נגבית פעם אחת בהזמנה, כשורה נפרדת בסל, ולא מוכפלת בכמות.
  // false = רק במצב בדיקה (#dhtest)
  var ONCE_LIVE = true;       // 26.12.2026, באישור דן
  var ONCE_PRODUCT = '3283415', ONCE_PRICE = 50;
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
    '.dh-start-btn:disabled{opacity:.6;cursor:default}' +
    '.dh-file-row>*:not(.dh-file){display:none!important}' +
    '.dh-file{direction:rtl;text-align:right;display:grid;gap:8px;margin:10px 0;font-size:16px;line-height:1.35;color:#1d1a16}' +
    '.dh-file [hidden]{display:none!important}' +
    '.dh-file-add{width:100%;min-height:52px;padding:8px 14px;border:1.5px dashed #a88a4e;border-radius:10px;background:#fffdf7;color:#1d1a16;font:inherit;font-weight:700;cursor:pointer;text-transform:none}' +
    '.dh-file-add:hover{background:#faf3e6}' +
    '.dh-file-h{font-size:17px}.dh-file-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dh-file-add small{display:block;font-size:14px;font-weight:400;color:#5d5548}.dh-file-n{margin:0;font-size:14px;color:#5d5548}.dh-file-once{margin:0;font-size:15px;line-height:1.4;color:#2b2620}.dh-file-list{display:grid;gap:8px}.dh-file-list:empty{display:none}' +
    '.dh-file-ask{padding:10px 12px;border:1px solid #a88a4e;border-radius:10px;background:#fffdf7}.dh-file-ask div{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.dh-file-ask button{min-height:44px;padding:0 14px;border:1px solid #c8a96e;border-radius:9px;background:#fff;color:#1d1a16;font:inherit;font-size:15px;font-weight:700;cursor:pointer;text-transform:none}' +
    '.dh-file-box{display:grid;grid-template-columns:64px minmax(0,1fr);gap:6px 12px;align-items:center;padding:10px;border:1px solid #c8a96e;border-radius:10px;background:#fffdf7}' +
    '.dh-file-pic{width:64px;height:64px;border-radius:8px;border:1px solid #e3d9c4;background:#fff center/contain no-repeat;display:grid;place-items:center;font-weight:700;font-size:15px;color:#8f6f33}' +
    '.dh-file-t{min-width:0;overflow-wrap:anywhere}.dh-file-t b{display:block}.dh-file-t span{font-size:14px;color:#5d5548}' +
    '.dh-file-bar{height:6px;border-radius:9px;background:#eee4d0;overflow:hidden;margin-top:6px}.dh-file-bar i{display:block;height:100%;width:0;background:#8f6f33;transition:width .2s}' +
    '.dh-file-btns{grid-column:1/-1;display:flex;gap:8px}' +
    '.dh-file-btns button,.dh-file-err button{min-height:44px;padding:0 16px;border:1px solid #c8a96e;border-radius:9px;background:#fff;color:#1d1a16;font:inherit;font-size:15px;font-weight:700;cursor:pointer;text-transform:none}' +
    '.dh-file-err{padding:10px 12px;border-radius:10px;background:#fbe9e7;color:#7d1c14;font-size:15px}.dh-file-err div{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}' +
    '.dh-file button:focus-visible{outline:3px solid #1d1a16;outline-offset:2px}';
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
      if (fileUi) setTimeout(function () { fileUi.mode(m); }, 0);
      document.body.classList.toggle('dh-hide-default', m !== 'default');
      chooser.style.display = m === 'choose' ? '' : 'none';
      bar.style.display = m === 'default' ? '' : 'none';
      if (m !== 'choose') note.hidden = true;
    }
    setMode('choose');

    var ctx = {
      bgs: bgs, test: test, ai: AI_LIVE || test, anchor: bar, auto: false,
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

  // ---- the customer's file (photo / logo / PDF), attached right here ----
  // 2all takes the file only on the payment page. Here it goes to our server as
  // soon as it is chosen; the paid option is then selected (the price updates as
  // usual) and the link is written on the order, which makes widget.js drop the
  // second upload at checkout. No link on the order = checkout asks, as before.
  var fileUi = null;

  // ---- a logo is prepared once, so it is paid once ----
  // The shop multiplies every paid option by the quantity. So the paid option
  // stays off, and one line "הכנת לוגו / תמונה לחריטה" per different file joins
  // the cart right after the product itself. The same file on another product of
  // the same cart is not charged again (files are told apart by their content).
  var once = (function () {
    var KEY = 'dh-logo-cart', now = { file: [], editor: [] };
    function basket() { return (/(?:^|;\s*)BasketID=([^;]*)/i.exec(document.cookie) || [])[1] || ''; }
    function rows(html) {
      var d = new DOMParser().parseFromString(String(html || ''), 'text/html');
      return [].map.call(d.querySelectorAll('.FrmCatalogBasket_Row'), function (r) {
        var v = function (n) { var i = r.querySelector('input[name="' + n + '"]'); return i ? i.value : ''; };
        return { id: parseInt(v('PicID'), 10) || 0, n: Number(v('Count')) || 0 };
      });
    }
    function lines(rs) { return rs.reduce(function (a, r) { return a + (String(r.id) === ONCE_PRODUCT ? r.n : 0); }, 0); }
    function paid() { try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && j.b === basket() && Array.isArray(j.s) ? j.s : []; } catch (e) { return []; } }
    function keep(s) { try { localStorage.setItem(KEY, JSON.stringify({ b: basket(), s: s })); } catch (e) { /* private window */ } }
    function added(html) {
      var $ = window.jQuery, rs = rows(html), me = productId();
      if (!rs.some(function (r) { return String(r.id) === me; })) return;          // the shop refused the product
      var sigs = now.file.concat(now.editor).filter(function (s, i, a) { return a.indexOf(s) === i; });
      if (!sigs.length) return;
      var have = lines(rs), known = paid().slice(0, have), fresh = sigs.filter(function (s) { return known.indexOf(s) === -1; });
      var need = fresh.length - (have - known.length);         // lines that are in the cart and belong to no file cover new ones
      if (need <= 0) return keep(known.concat(fresh));
      var send = function (again) {
        $.ajax({ url: 'catalog.asp?page=NewShoping.asp&Action=ADD&IsCatalogAjax=1', type: 'POST', async: false, cache: false, dataType: 'html',
          data: $.param({ PicID: ONCE_PRODUCT, Price: ONCE_PRICE, Special: '', money: ONCE_PRICE, Count: need, PicD: 'הכנת לוגו / תמונה לחריטה', MaxQuantityPerOrder: '', IsShowQuickBuyButton: '', BundleID: '', BundleProductIDs: '', ExtraIDsWithActiveCounter: '', elm_extra_product_Select: '', ExtraPropertyPicN: '' }),
          success: function (h) {
            if (lines(rows(h)) < have + need) return;            // not in: the staff's board marks the order
            keep(known.concat(fresh));
            var box = document.getElementById('Cat_Basket_Iframe'), form = document.querySelector('.clsSB_Product_Form');
            if (box && !(form && form.getAttribute('iscatalogajax') === '0')) { $(box).html(h); if (typeof window.FuncCatalog_Show_Basket_Count === 'function') window.FuncCatalog_Show_Basket_Count(); }
          },
          error: function () { if (!again) send(true); } });
      };
      send(false);
    }
    function on(price) { return (ONCE_LIVE || testMode()) && Number(price) === ONCE_PRICE && !!window.jQuery; }
    var wired = false;
    function wire() {
      if (wired || !window.jQuery) return; wired = true;
      window.jQuery(document).ajaxSuccess(function (e, xhr, o) {
        if (!/Action=ADD/i.test(o.url || '') || /IsWishList=1/i.test(o.url)) return;
        var m = /(?:^|&)PicID=(\d+)/.exec(String(o.data || '')); if (!m || m[1] !== productId() || m[1] === ONCE_PRODUCT) return;
        try { added(xhr.responseText); } catch (err) { /* the staff's board marks the order */ }
      });
    }
    function sig(file) {
      var plain = 'n' + [file.name, file.size, file.lastModified].join('|');
      try { return file.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-256', b); }).then(function (h) { return [].map.call(new Uint8Array(h).slice(0, 10), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }).catch(function () { return plain; }); }
      catch (e) { return Promise.resolve(plain); }
    }
    return { on: on, sig: sig, set: function (who, sigs) { wire(); now[who] = sigs; } };
  }());
  window.DHLogoOnce = once;
  function fire(el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
  function setupFile() {
    if (!(FILE_LIVE || testMode()) || fileUi) return;
    var form = document.querySelector('.cssFrmCatalog_ProductPage.clsSB_Product_Form') || document.getElementById('FrmCatalog');
    var row = null, rows = form ? form.querySelectorAll('.clsCatalogElmExtraRow[isfileattachment="1"]') : [];
    for (var i = 0; i < rows.length; i++) { var s0 = rows[i].querySelector('select.clsSelectChooseProduct'); if (s0 && /צירוף.*(תמונה|לוגו)/.test(s0.getAttribute('property_name') || '')) { row = rows[i]; break; } }
    if (!row) return;
    var sel = row.querySelector('select.clsSelectChooseProduct'), opt = null;
    for (var k = 0; k < sel.options.length; k++) if (sel.options[k].value !== '0') { opt = sel.options[k]; break; }
    var texts = [].slice.call(form.querySelectorAll('.clsTextChooseProduct')), named = function (re) { return texts.filter(function (t) { return re.test(t.getAttribute('property_name') || ''); })[0]; };
    var link = named(/^\s*קישור לעיצוב/), notes = named(/^\s*הערות/);
    if (!opt || !(link || notes)) return;
    // one price for each number of files: "2 קבצים", "3 קבצים" are kept aside (asideMany)
    var tiers = [opt].concat((sel.__dhMany || []).slice().sort(function (a, b) { return parseInt(a.textContent, 10) - parseInt(b.textContent, 10); }));
    var sum = function (n) { return n ? Number(tiers[Math.min(n, tiers.length) - 1].getAttribute('data_price')) || 0 : 0; };
    var plus = function (n) { var d = sum(n) - sum(n - 1); return d > 0 ? '+' + d + ' ₪' : ''; };
    var single = once.on(sum(1));      // paid once for the order, on its own line
    var list = [], atPay = false, mode = '', want = null, sent = '';      // list: { use, name, thumb, token, x (while uploading) }
    var WHAT = { logo: 'לוגו', photo: 'תמונה' };

    var box = document.createElement('div');
    box.className = 'dh-file';
    box.innerHTML = '<b class="dh-file-h">לוגו או תמונה לחריטה</b><div class="dh-file-two"><button type="button" class="dh-file-add" data-add="logo">+ לוגו<small></small></button><button type="button" class="dh-file-add" data-add="photo">+ תמונה<small></small></button></div>' +
      '<p class="dh-file-n">לוגו או סמל אישי, תמונה של אנשים. אפשר גם PDF. המעצב שלנו יכין אותם לחריטה וישלח סקיצה לאישור.</p>' +
      (single ? '<p class="dh-file-once">משלמים ' + ONCE_PRICE + ' ₪ על כל לוגו או תמונה <b>פעם אחת בהזמנה</b>, לכל הכמות. נוסף לסל בשורה נפרדת.</p>' : '') +
      '<div class="dh-file-ask" role="group" aria-live="polite" hidden><b></b><div><button type="button" data-f="askswap"></button><button type="button" data-f="askmore"></button><button type="button" data-f="askno">ביטול</button></div></div>' +
      '<div class="dh-file-list"></div>' +
      '<div class="dh-file-err" role="alert" hidden><span></span><div><button type="button" data-f="again">לנסות שוב</button><button type="button" data-f="pay">אצרף בדף התשלום</button></div></div>' +
      '<input type="file" accept="image/*,application/pdf,.pdf,.svg,.ai" hidden>';
    row.appendChild(box); row.classList.add('dh-file-row');
    var $ = function (q) { return box.querySelector(q); };
    var two = $('.dh-file-two'), cards = $('.dh-file-list'), err = $('.dh-file-err'), ask = $('.dh-file-ask'), inp = $('input');
    var ready = function () { return list.filter(function (f) { return f.token; }); }, busy = function () { return list.some(function (f) { return f.x; }); };

    function choose(n) {
      var t = n ? tiers[Math.min(n, tiers.length) - 1] : null, v = t ? t.value : '0';
      if (sel.value !== v) { if (t && t.parentNode !== sel) sel.appendChild(t); sel.value = v; fire(sel); }
      for (var q = 1; q < tiers.length; q++) if (tiers[q] !== t && tiers[q].parentNode) tiers[q].parentNode.removeChild(tiers[q]);
    }
    // the order's own fields: only what is ours is ever written or cleared
    function write(token) {
      if (link) {
        // without https:// on purpose: Liri took any link here for a design the customer had
        // approved and sent him his own upload as "the design" (27.12)
        var v = token ? 'קובץ של הלקוח · ' + API_BASE.replace(/^https?:\/\//, '') + '/f/' + token : '';
        if (v ? link.value !== v : /קובץ של הלקוח/.test(link.value)) { link.value = v; fire(link); }
        return true;
      }
      var base = notes.value.replace(/\s*\[קובץ [A-Za-z0-9]{20}\]/, ''), n = token ? (base.trim() ? base.trim() + ' ' : '') + '[קובץ ' + token + ']' : base, max = parseInt(notes.getAttribute('maxlength'), 10) || 0;
      if (max && n.length > max) return false;
      if (notes.value !== n) { notes.value = n; fire(notes); }
      return true;
    }
    // the order has room for one link: the first file, which knows the others
    function group() {
      var t = ready().map(function (f) { return f.token; }), key = t.join(); if (key === sent) return; sent = key;
      if (!t.length) return;
      fetch(API_BASE + '/api/files/group', { method: 'POST', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ main: t[0], more: t.slice(1) }) })
        .then(function (r) { if (!r.ok) throw 0; }).catch(function () { if (sent === key) sent = ''; });
    }
    function fail(text, wait) { err.querySelector('span').textContent = text; err.querySelector('div').hidden = !!wait; err.hidden = false; }
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
    function paint() {
      two.hidden = atPay; if (single) $('.dh-file-once').hidden = atPay; $('.dh-file-n').hidden = atPay || list.length > 0;
      [].forEach.call(box.querySelectorAll('[data-add]'), function (b) { b.querySelector('small').textContent = list.length < tiers.length ? plus(list.length + 1) : ''; });
      cards.textContent = '';
      (atPay ? [null] : list).forEach(function (f, i) {
        var c = el('div', 'dh-file-box'), pic = el('div', 'dh-file-pic', !f ? 'קובץ' : f.thumb ? '' : f.x ? '' : 'PDF'), t = el('div', 'dh-file-t'), bt = el('div', 'dh-file-btns');
        t.setAttribute('role', 'status'); if (f && f.thumb) pic.style.backgroundImage = 'url("' + f.thumb + '")';
        t.appendChild(el('b', '', !f ? 'תצרפו את הקובץ בדף התשלום' : f.x ? 'מעלים את ה' + WHAT[f.use] + '…' : '✓ ה' + WHAT[f.use] + (f.use === 'photo' ? ' צורפה' : ' צורף')));
        if (f && f.x) { var bar = el('div', 'dh-file-bar'); f.fill = el('i'); f.fill.style.width = (f.pct || 4) + '%'; bar.appendChild(f.fill); t.appendChild(bar); } else if (f) t.appendChild(el('span', '', f.name));
        [['swap', 'החלפה', f && !f.x], ['del', f && f.x ? 'ביטול' : 'הסרה', true]].forEach(function (q) { if (!q[2]) return; var b = el('button', '', q[1]); b.type = 'button'; b.setAttribute('data-f', q[0]); b.setAttribute('data-i', i); if (f) b.setAttribute('aria-label', q[1] + ', ' + WHAT[f.use]); bt.appendChild(b); });
        c.appendChild(pic); c.appendChild(t); c.appendChild(bt); cards.appendChild(c);
      });
    }
    // puts the choice on the order, or takes it off while the customer is in the editor
    function apply() {
      var r = ready();
      once.set('file', single && mode !== 'editor' && !atPay ? r.map(function (f) { return f.sig || f.token; }) : []);
      if (mode === 'editor') { if (r.length || atPay) choose(0); return; }
      if (atPay) { write(''); return choose(1); }
      choose(single ? 0 : r.length);
      if (!write(r.length ? r[0].token : '')) { list.forEach(drop); list = []; atPay = true; once.set('file', []); choose(1); fail('ההערות ארוכות מדי ואין מקום לקישור לקובץ. קצרו אותן וצרפו שוב, או צרפו בדף התשלום.'); paint(); return; }
      group();
    }
    function drop(f) { if (f.x) { var x = f.x; f.x = null; x.abort(); } if (f.thumb) URL.revokeObjectURL(f.thumb); f.thumb = ''; }

    function loadImg(url) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = url; }); }
    function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
    // photos from the phone: turned upright and to a size the laser needs, no more
    function prepare(f) {
      if (/pdf$/i.test(f.type) || /\.(pdf|ai)$/i.test(f.name)) return Promise.resolve(f);
      if (/svg/i.test(f.type) || /\.svg$/i.test(f.name)) return Promise.resolve(f);
      var draw = function (blob) {
        var url = URL.createObjectURL(blob);
        return loadImg(url).then(function (im) {
          var w = im.naturalWidth, h = im.naturalHeight, r = Math.min(1, 3000 / Math.max(w, h));
          if (r === 1 && blob.size < 3e6 && /^image\/(jpeg|png|webp|gif)$/.test(blob.type)) return blob;
          var c = document.createElement('canvas'); c.width = Math.round(w * r); c.height = Math.round(h * r);
          var g = c.getContext('2d'), clearBg = /png|webp|gif/.test(blob.type); if (!clearBg) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
          g.drawImage(im, 0, 0, c.width, c.height);
          return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error('canvas')); }, clearBg ? 'image/png' : 'image/jpeg', .92); });
        }).then(function (b) { URL.revokeObjectURL(url); return b; }, function (e) { URL.revokeObjectURL(url); throw e; });
      };
      return draw(f).catch(function (e) {
        if (!/hei[cf]/i.test(f.type + ' ' + f.name)) throw e;
        return (window.heic2any ? Promise.resolve() : script('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js')).then(function () { return window.heic2any({ blob: f, toType: 'image/jpeg', quality: .92 }); }).then(function (b) { return draw(Array.isArray(b) ? b[0] : b); });
      });
    }
    function send(file, use, old) {
      var f = { use: use, name: '', thumb: '', token: '', x: new XMLHttpRequest(), pct: 4 }, x = f.x, at = old ? list.indexOf(old) : -1;
      want = { use: use, old: null }; err.hidden = ask.hidden = true; atPay = false;
      if (at >= 0) { drop(old); list[at] = f; } else list.push(f);
      paint(); apply();
      var end = function (text) { if (f.x !== x) return; f.x = null; list.splice(list.indexOf(f), 1); drop(f); paint(); apply(); fail(text); };
      if (single) once.sig(file).then(function (s) { f.sig = s; if (f.token) apply(); });
      prepare(file).then(function (b) {
        if (f.x !== x) return;
        if (!/pdf/i.test(b.type) && !/\.(pdf|ai)$/i.test(file.name)) { f.thumb = URL.createObjectURL(b); paint(); }
        if (b.size > 12 * 1024 * 1024) return end('הקובץ גדול מדי (עד 12 מגה). שלחו קובץ קטן יותר, או צרפו בדף התשלום.');
        var bad = function () { end(x.status === 415 ? 'אי אפשר לפתוח את הקובץ הזה. צרפו תמונה או PDF.' : 'הקובץ לא עלה. בדקו את החיבור ונסו שוב.'); };
        x.open('POST', API_BASE + '/api/files?product=' + encodeURIComponent(productId()) + '&use=' + use + '&name=' + encodeURIComponent(file.name || 'photo'));
        x.setRequestHeader('content-type', 'application/octet-stream'); x.timeout = 120000;
        x.upload.onprogress = function (e) { if (e.lengthComputable) { f.pct = Math.max(4, Math.round(96 * e.loaded / e.total)); if (f.fill) f.fill.style.width = f.pct + '%'; } };
        x.onerror = x.ontimeout = bad;
        x.onload = function () {
          var j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* not ours */ }
          if (x.status !== 200 || !j || !/^[A-Za-z0-9]{20}$/.test(j.token || '')) return bad();
          if (f.x !== x) return;
          f.x = null; f.token = j.token; f.name = file.name && !/^image\.\w+$/i.test(file.name) ? file.name : (j.kind === 'pdf' ? 'קובץ PDF' : ''); paint(); apply();
        };
        x.send(b);
      }).catch(function () { end('אי אפשר לפתוח את הקובץ הזה. צרפו תמונה או PDF.'); });
    }
    function open(use, old) { want = { use: use, old: old || null }; ask.hidden = true; inp.value = ''; inp.click(); }
    // a second one of the same kind, or no room for another: swap or add?
    function add(use) {
      var same = list.filter(function (f) { return f.use === use; }), more = list.length < tiers.length, old = same[same.length - 1] || list[list.length - 1];
      if (more && !same.length) return open(use);
      ask.querySelector('b').textContent = same.length ? 'כבר צירפתם ' + WHAT[use] + '. מה לעשות?' : 'אפשר לצרף ' + (tiers.length > 1 ? 'עד ' + tiers.length + ' קבצים' : 'קובץ אחד') + '. להחליף את ה' + WHAT[old.use] + '?';
      var s = $('[data-f="askswap"]'), m = $('[data-f="askmore"]'); s.textContent = 'להחליף את ה' + WHAT[old.use]; s.onclick = function () { open(use, old); };
      m.hidden = !more; m.textContent = 'להוסיף ' + (use === 'photo' ? 'תמונה נוספת' : 'לוגו נוסף') + (plus(list.length + 1) ? ' · ' + plus(list.length + 1) : ''); m.onclick = function () { open(use); };
      ask.hidden = false;
    }
    inp.onchange = function () { if (inp.files && inp.files[0] && want) send(inp.files[0], want.use, want.old && list.indexOf(want.old) >= 0 ? want.old : null); };
    box.addEventListener('click', function (e) {
      var n = e.target.closest && e.target.closest('[data-add]'); if (n) return add(n.getAttribute('data-add'));
      var b = e.target.closest && e.target.closest('[data-f]'), a = b && b.getAttribute('data-f'), f = b && list[Number(b.getAttribute('data-i'))]; if (!a) return;
      if (a === 'swap') open(f.use, f); else if (a === 'again') open(want ? want.use : 'logo');
      else if (a === 'askno') ask.hidden = true;
      else if (a === 'del') { ask.hidden = err.hidden = true; if (atPay) { atPay = false; choose(0); } else { list.splice(list.indexOf(f), 1); drop(f); } paint(); apply(); }
      else if (a === 'pay') { list.forEach(drop); list = []; err.hidden = true; atPay = true; paint(); apply(); }
    });
    if (sel.value !== '0') atPay = true;      // chosen before we got here
    paint();
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest && e.target.closest('#BtnAddToBasket_Anchor, .CSS_BtnAddToBasket_Anchor');
      if (!a || !form.contains(a)) return;
      if (busy() && mode !== 'editor') { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); fail('רגע, הקובץ עוד עולה…', true); setTimeout(function () { if (!busy()) return; err.hidden = true; }, 3000); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      apply();
    }, true);
    fileUi = { mode: function (m) { mode = m; if (m !== 'editor') apply(); else once.set('file', []); if (m === 'editor') if (ready().length || atPay) { choose(0); if (link && /קובץ של הלקוח/.test(link.value)) write(''); } } };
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

  // "2 קבצים", "3 קבצים": המחיר לכמה קבצים. רק העורך בוחר בהם, כי בדף התשלום
  // מעלים קובץ אחד. לכן הם יוצאים מהרשימה ונשמרים בצד עבור העורך.
  function asideMany() {
    var sels = document.querySelectorAll('select.clsSelectChooseProduct');
    for (var i = 0; i < sels.length; i++) {
      if (!/צירוף.*(תמונה|לוגו)/.test(sels[i].getAttribute('property_name') || '')) continue;
      var out = [].slice.call(sels[i].options).filter(function (o) { return /^\s*[2-9]\s*קבצים/.test(o.textContent || ''); });
      if (!out.length) continue;
      sels[i].__dhMany = out;
      if (out.indexOf(sels[i].selectedOptions[0]) !== -1) sels[i].value = '0';
      out.forEach(function (o) { o.parentNode.removeChild(o); });
    }
  }

  // The staff's calibration board opens this page in a hidden frame (#dh-photos)
  // to get the product's gallery: the shop does not let another site read it.
  // Only public photos, and only to our own server's page.
  function photosMode() { return window.parent !== window && /dh-photos/.test(location.hash || ''); }
  function sendPhotos() {
    var tries = 0, say = function (m) { m.dh = 'photos'; m.id = productId(); window.parent.postMessage(m, API_BASE); };
    (function poll() {
      var $ = window.jQuery, el = document.querySelector('.fotorama'), api = $ && el && $(el).data('fotorama');
      if (!(api && api.data) && ++tries < 50) return setTimeout(poll, 200);
      var L = [], add = function (u, n) { try { u = new URL(u, location.href).href; } catch (e) { return; } if (!L.some(function (x) { return x.url === u; })) L.push({ url: u, name: String(n || '').trim() }); };
      if (api && api.data) for (var i = 0; i < api.data.length; i++) if (!api.data[i].video) add(api.data[i].full || api.data[i].img, api.data[i].alt || api.data[i].caption);
      if (!L.length) { var og = document.querySelector('meta[property="og:image"]'); if (og) add(og.getAttribute('content'), ''); }
      L = L.slice(0, 14); say({ count: L.length });
      L.forEach(function (x, i) {
        fetch(x.url).then(function (q) { if (!q.ok) throw 0; return q.blob(); }).then(function (b) {
          var f = new FileReader(); f.onload = function () { say({ i: i, name: x.name, image: f.result }); }; f.readAsDataURL(b);
        }).catch(function () { say({ i: i, failed: true }); });
      });
    })();
  }

  function go() { if (photosMode()) return sendPhotos(); try { asideMany(); } catch (e) { /* stays in the list */ } setTimeout(reportProduct, 1500); watchPreviewFont(); try { setupFile(); } catch (e) { /* the shop's own option stays */ } findBgs(start); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
}());
