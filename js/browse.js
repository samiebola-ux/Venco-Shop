// Shared helpers for the screens built from the sample catalogue: home.html, stores-near-you.html,
// scheduled-stores.html, category.html, store-profile.html, store-category.html and the search screens.
// Reads VENCO_STORES / VencoStore.catalog; renders store-2's product card, home.html's store-rail card,
// the list screens' big card and row. Everything a resident sees follows the estate they deliver to
// (VencoStore.serves, FRD RES-002). Load after js/store.js.
(function () {
  var A = document.currentScript.src.replace(/js\/browse\.js.*$/, "assets/figma/");
  var S = window.VencoStore, STORES = window.VENCO_STORES || S.stores || {}, C = S.catalog;
  var PLUS = A + "3cfa42a065a8424b5482857a6555a3fa0e1533fc.svg";
  var PATTERN = A + "9a44bec13e2178bbad7bd5cb016507c29d17bfdf.svg";

  // category names from Venco's shared list (js/store.js CATEGORIES): the eight live ones plus the coming-soon ones
  var CATS = { groceries: "Groceries", electronics: "Electronics", pharmacy: "Pharmacy", gas: "Gas", fashion: "Fashion", beauty: "Health & Beauty" };
  ((window.VencoStore && VencoStore.CATEGORIES) || []).forEach(function (c) { CATS[c.key] = c.name; });
  // Venco Admin → Categories can rename a category (venco:a:categories); keys the app doesn't know are ignored
  try { ((JSON.parse(localStorage.getItem("venco:a:categories")) || {}).list || []).forEach(function (c) { if (CATS[c.key] && c.name) CATS[c.key] = c.name; }); } catch (e) {}

  // Figma products: store tab + the card image slot. PricePally's (store id "unilever") are square pricepally.com photos;
  // the others scale the search-results crop boxes up to the 170 × 175 card.
  var FIG = {
    peps: { tab: "Home Essentials", w: 132, h: 132, dy: 0, was: 2500 },
    rexw: { tab: "Home Essentials", w: 132, h: 132, dy: 0 },
    rexm: { tab: "Home Essentials", w: 132, h: 132, dy: 0 },
    vas:  { tab: "Home Essentials", w: 132, h: 132, dy: 0 },
    impr: { tab: "Medicines", k: 1.1, dy: -4 },
    tegr: { tab: "Medicines", k: 1.1 },
    sili: { tab: "Medicines", k: 1.1, dy: -1 },
    cwtw: { tab: "Water", w: 53.08, h: 120.75, dy: 0 },
    cwdi: { tab: "Dispensers", w: 143.3, h: 143.3, dy: 0 },
    cwdw: { tab: "Water", w: 79.83, h: 124.73, dy: 0 }
  };
  var FIG_ORDER = ["peps", "rexw", "rexm", "vas", "impr", "tegr", "sili", "cwtw", "cwdi", "cwdw"];

  /* ---- Default stock status (catalog.js VENCO_STOCK) until the merchant edits the product (RES-010) ---- */
  function applyStock() {
    var d = window.VENCO_STOCK || {};
    Object.keys(d).forEach(function (id) {
      var p = C[id]; if (!p || p.overridden) return;
      if (d[id] === "out") p.available = false; else if (d[id] === "low") p.low = true;
    });
  }
  applyStock();

  // Logo slots: 70px disc on the store profile (store-2 1:2715), 40px tile on rail cards (home 1:1257) and
  // 48px tile on list / search rows (1:2111 rows) — sizes/offsets from the design's own placements of each logo.
  var LOGO = {
    unilever:   { d70: [44, 52.5, 0, 0], d40: [26, 31, 0, 0], d48: [30, 36, 0, 0] },   // PricePally mark (36 × 43)
    medplus:    { d70: [61.25, 61.25, 0, 0], d40: [35, 35, 0, 0], d48: [40, 40, 0, 0] },
    nestle:     { d70: [54, 40, 0, 0], d40: [30, 22, 0, 0], d48: [34, 25, 0, 0] },   // Feegor mark (38 × 28)
    cashncarry: { d70: [91, 91, -1.75, 5.25], d40: [52, 52, -1, 3], d48: [60, 60, -1.2, 3.6] },
    cway:       { d70: [81.67, 81.67, 0, 0], d40: [46.67, 46.67, 0, 0], d48: [56, 56, 0, 0] },
    westcoast:  { d70: [54, 54, 0, 0], d40: [32, 32, 0, 0], d48: [38, 38, 0, 0] }   // Techobra: square logo inside a tile in its own yellow
  };
  // Rail-card banner photo placements from home.html (243 × 150 pic) and the list cards (353 × 172, 1:2113)
  var RAILPIC = {
    medplus: "width:267px;height:178px;transform:translate(calc(-50% + 1px), calc(-50% + 1px))",
    cashncarry: "width:267px;height:178px;transform:translate(-50%, calc(-50% + 8px))",
    westcoast: "width:100%;height:100%;object-fit:cover;transform:translate(-50%,-50%)",
    cway: "width:100%;height:100%;object-fit:cover;transform:translate(-50%,-50%)"
  };
  var LISTPIC = {
    medplus: "width:381px;height:254px;transform:translate(calc(-50% + 1px), calc(-50% + 1px))",
    cashncarry: "width:365px;height:244px;transform:translate(calc(-50% + 1px), calc(-50% + 1px))",
    westcoast: "width:100%;height:100%;object-fit:cover;transform:translate(-50%,-50%)",
    cway: "width:100%;height:100%;object-fit:cover;transform:translate(-50%,-50%)"
  };
  // Category icon in list rows (1:2111 rows: grocery basket, pill, plug)
  var CATIC = {
    Groceries: '<span class="ci" style="width:10.015px"><img alt="" src="' + A + 'd9a24c0599d2e14ede7b75b4ad44e7b1ac9153b0.svg" style="left:-.38px;top:-.381px;width:10.7766px;height:10.7614px"></span>',
    Pharmacy: '<span class="ci" style="width:10px"><img alt="" src="' + A + '16db1ff9453f988ac46f12ff6b61f2842d5e0a6c.svg" style="left:-.376px;top:-.376px;width:10.7511px;height:10.7511px"></span>',
    Electronics: '<span class="ci" style="width:7px"><img alt="" src="' + A + '86c71a9e7076e3a0a717de4df84157edbbf1e6f3.svg" style="left:-.375px;top:-.375px;width:7.75px;height:10.75px"></span>'
  };
  var VERIFIED = A + "2b9a0911ab6f17276fab2195221649ea02456f4d.svg";

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-"); }
  // A tab the merchant chose (portal) wins over the Figma design's tab
  function tabOf(id) { return (C[id].tabSet && C[id].tab) || (FIG[id] && FIG[id].tab) || C[id].tab || ""; }

  // Every product id, Figma ones first, then the Jumia listings in catalogue order.
  function ids(filter) {
    var all = FIG_ORDER.filter(function (id) { return C[id]; }).concat(Object.keys(C).filter(function (id) { return !FIG[id]; }));
    // bulk options never list on their own, and a size group lists once (its smallest size)
    return all.filter(function (id) { return !C[id].hidden && (S.listed ? S.listed(id) : !C[id].virtual) && (!filter || filter(C[id], id)); });
  }

  /* ---------- Estate visibility (RES-001 / RES-002 / RES-004) ---------- */
  function estate() { return S.currentEstate(); }
  function estateInfo(name) { name = name || estate(); return S.estates().filter(function (e) { return e.name === name; })[0] || null; }
  // stores this resident can order from right now (current estate), in catalogue order
  function visible(sid) { return !!STORES[sid] && !STORES[sid].branchOnly && S.serves(sid); }
  function visibleStores(filter) { return Object.keys(STORES).filter(function (k) { return visible(k) && (!filter || filter(STORES[k], k)); }); }
  function speed(sid) { return S.speedFor(sid); }
  // the delivery promise shown on a card: Swift window, else the Scheduled window
  function promise(sid, kind) { var s = speed(sid); return kind === "sched" ? s.sched : kind === "swift" ? s.swift : (s.swift || s.sched || ""); }
  function km(sid) { var d = S.storeDistance(sid); return d == null ? "" : (d < 1 ? "<1" : (Math.round(d * 10) / 10)) + " km"; }
  function tierLabel(sid) { var c = S.coverageOf(sid); return c.tier === "city" ? "Citywide" : c.tier === "multi" ? "Nearby estates" : "Estate Vendor"; }

  var ICONS = {
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>'
  };

  // Banner for an estate served only by Citywide stores (RES-002 edge case)
  function cityNote(name) {
    var e = estateInfo(name); if (!e || !e.cityOnly || !e.stores) return "";
    return '<div class="vb-note" role="note" data-city-note><span class="vb-note-ic">' + ICONS.globe + '</span><p><b>Only network-wide stores deliver to ' + esc(e.name) + '</b>' +
      '<span>There are no local stores here yet, so you’ll see Citywide stores that deliver across Lagos.</span></p></div>';
  }
  // Nothing delivers here at all (RES-001 edge case): point back to the home estate
  function emptyEstate(name) {
    var e = estateInfo(name); if (!e || e.stores) return "";
    var home = S.homeEstate();
    return '<div class="vb-empty" role="status" data-empty-estate><span class="vb-empty-ic">' + ICONS.pin + '</span>' +
      '<h3>No stores deliver to ' + esc(e.name) + ' yet</h3><p>We’re still bringing stores to this estate. Switch back to ' + esc(home) + ' to keep shopping.</p>' +
      '<button type="button" class="vb-empty-btn" data-go-home>Deliver to ' + esc(home) + '</button></div>';
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-go-home]")) return;
    var home = S.homeEstate(), a = S.address();
    S.setEstate(home, home === "Parkview Estate" ? "Block C, Flat 4" : (a.sub.indexOf(home) === 0 ? a.title : home));
  });

  function logoImg(sid, size) {
    var st = STORES[sid], L = LOGO[sid] || { d70: [60, 60, 0, 0], d40: [34, 34, 0, 0], d48: [40, 40, 0, 0] };
    var d = size === 70 ? L.d70 : size === 48 ? (L.d48 || L.d40) : size === "list" ? (L.list || L.d40) : L.d40;
    if (st.customLogo) { var z = size === 70 ? 50 : size === 48 ? 35 : 29;   /* 72% of the circle: the whole logo fits, corners never cropped */ return '<img alt="' + esc(st.short) + '" src="' + st.customLogo + '" style="width:' + z + 'px;height:' + z + 'px;object-fit:contain;border-radius:5px;transform:translate(-50%, -50%)">'; }   // the store's own published logo
    return '<img alt="' + esc(st.short) + '" src="' + A + st.logo + '" style="width:' + d[0] + 'px;height:' + d[1] + 'px;' +
      (L.round ? "border-radius:100px;" : "") + 'transform:translate(calc(-50% + ' + d[2] + 'px), calc(-50% + ' + d[3] + 'px))">';
  }
  function patternHTML(n) {
    var t = ""; for (var i = 0; i < n; i++) t += '<img alt="" src="' + PATTERN + '" width="134.007" height="158.969">';
    return '<div class="bpattern"><div>' + t + '</div></div>';
  }

  /* ---------- Stock: ALMOST GONE badge, out of stock + Notify me (RES-010 / RES-011) ---------- */
  function notifyBtn(id, cls) {
    var on = S.restockAlert(id);
    return '<button class="vb-notify' + (cls ? " " + cls : "") + (on ? " on" : "") + '" type="button" data-notify="' + esc(id) + '" aria-pressed="' + on + '" aria-label="' +
      (on ? "Restock alert on for " : "Notify me when back in stock: ") + esc(C[id].name) + '">' + (on ? ICONS.check + "Notifying" : ICONS.bell + "Notify me") + "</button>";
  }
  function paintNotify(id) {
    document.querySelectorAll('[data-notify="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]').forEach(function (b) {
      var on = S.restockAlert(b.dataset.notify);
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on));
      b.innerHTML = on ? ICONS.check + "Notifying" : ICONS.bell + "Notify me";
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-notify]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var id = b.dataset.notify, on = S.restockAlert(id, !S.restockAlert(id));
    paintNotify(id);
    S.toast(on ? "We’ll let you know when it’s back" : "Restock alert off");
  }, true);
  window.addEventListener("storage", function (e) { if (e.key === "venco:r:restock") document.querySelectorAll("[data-notify]").forEach(function (b) { paintNotify(b.dataset.notify); }); });

  // Product card — store-2.html 1:2801 card, plus an optional store line (category view).
  function card(id, opts) {
    opts = opts || {};
    var p = C[id], f = FIG[id], nm = esc(p.name), img;
    if (f) {
      var w = f.w, h = f.h, dy = f.dy || 0;
      if (f.k && p.box) { w = +(p.box[0] * f.k).toFixed(3); h = +(p.box[1] * f.k).toFixed(3); }
      var crop = p.crop || "left:0;top:0;width:100%;height:100%;object-fit:cover";
      img = '<span class="img" style="width:' + w + 'px;height:' + h + 'px;top:calc(50% + ' + dy + 'px)"><img alt="" src="' + S.src(p) + '" style="' + crop + '"></span>';
    } else {
      img = '<span class="img jm"><img alt="" loading="lazy" src="' + S.src(p) + '"></span>';
    }
    // Stock follows VencoStore.stockOf (merchant's live stock once they've edited the product)
    var stock = S.stockOf(id), oos = stock === "out", low = stock === "low";
    var was = p.overridden ? (p.was && p.was > p.price ? p.was : null) : (f && f.was) || null;
    if (p.saleId && p.dealWas > p.price) was = p.dealWas;   // a merchant item sale (store.js applySales) is live
    var rng = S.priceRange ? S.priceRange(id) : null; if (rng) was = null;   // variants at different prices: "From ₦…", no single crossed-out price
    var flag = oos ? '<span class="flag oos trim">Out of stock</span>'
      : p.saleId ? '<span class="flag off trim">' + (p.saleKind === "flash" ? "Flash " : "") + "-" + p.dealOff + '%</span>'
      : p.saleSoldOut && !low ? '<span class="flag low trim">Sale sold out</span>'
      : low ? '<span class="flag low trim">' + (p.stock > 0 ? p.stock + " Units left" : "Almost gone") + '</span>'   // Figma 31:7764: orange "8 Units left" tag
      : was ? '<span class="flag off trim">' + Math.round((1 - p.price / was) * 100) + '% Off</span>' : "";
    var stk = "";   // low stock now reads on the card's tag (Figma 31:7764)
    var add = oos ? notifyBtn(id)
      : '<button class="add" type="button" style="left:129px" aria-label="Add ' + nm + ' to bag"><img alt="" src="' + PLUS + '" width="18.6667" height="18.6667"></button>';
    var st = STORES[p.sid] || {};
    return '<article class="product' + (oos ? " vb-out" : "") + '" data-product="' + id + '" data-tab="' + slug(tabOf(id)) + '" data-name="' + esc(p.name.toLowerCase()) + '" data-price="' + p.price + '" data-stock="' + stock + '">' +
      '<a class="cover" href="' + (oos ? "product-out-of-stock.html?p=" : "product.html?p=") + encodeURIComponent(id) + '" aria-label="' + nm + '"></a>' +
      '<div class="shot">' + img + add + flag + '</div>' +
      '<div class="info"><p class="name">' + nm + '</p>' +
      '<div class="prices"><span class="price trim">' + (rng ? "From " + S.naira(rng.lo) : S.naira(p.price)) + '</span>' + (was ? '<span class="was trim">' + S.naira(was) + '</span>' : "") + stk + '</div>' +
      (opts.store ? '<a class="pstore trim" href="store-profile.html?s=' + p.sid + '">' + esc(st.name || p.store) + '</a>' : "") +
      '</div></article>';
  }

  // Store-rail card — home.html "Stores Near You" card (1:1257 rail). opts.time overrides the delivery promise.
  /* Cover photo for any store (29 Nov 2026, Samuel: never a blank cover): the store's own published banner, else its
     catalogue photo, else a photo that fits its category (covers from the Figma storefronts). */
  var COVER_BY_CAT = { electronics: "../stores/techobra/cover.jpg", gadgets: "../stores/techobra/cover.jpg", pharmacy: "94fa6792120ba49e93207718c859bdd466e7aedb.png",
    health: "94fa6792120ba49e93207718c859bdd466e7aedb.png", beauty: "94fa6792120ba49e93207718c859bdd466e7aedb.png", water: "../stores/cway/cover.jpg" };
  var FIT = "width:100%;height:100%;object-fit:cover;transform:translate(-50%,-50%)";
  function coverSrc(sid) {
    var st = STORES[sid] || {};
    if (st.customBanner) return { src: st.customBanner, own: true };
    if (st.banner) return { src: A + st.banner };
    var c = String(st.cat || "").toLowerCase(), k = Object.keys(COVER_BY_CAT).filter(function (x) { return c.indexOf(x) > -1; })[0];
    return { src: A + (k ? COVER_BY_CAT[k] : "../stores/pricepally/cover.jpg"), fallback: true };
  }
  function coverImg(sid, place) { var c = coverSrc(sid); return '<img class="photo" alt="" src="' + esc(c.src) + '" style="' + (!c.own && !c.fallback && place[sid] || FIT) + '">'; }
  var STAR = A + "4f0a977c554dd9239da801180d1f0acdf7507ad2.svg", CLOCK = A + "e165c7ac699afa8547724328980389ea04e4cc24.svg";
  function railCard(sid, opts) {
    opts = opts || {};
    var st = STORES[sid], time = opts.time || promise(sid) || st.time, swift = /min/.test(time);
    var pic = coverImg(sid, RAILPIC);
    return '<a class="store" href="store-profile.html?s=' + sid + '" data-sid="' + sid + '"><div class="pic">' + pic +
      '<span class="logo"' + (st.logoBg && st.logoBg !== "#fff" ? ' style="background:' + st.logoBg + '"' : "") + '>' + logoImg(sid, 40) + '</span></div>' +
      '<h3' + (st.name.length > 21 ? ' class="sm"' : "") + '>' + esc(st.name) + '</h3>' +
      '<div class="meta"><span class="rate"><span class="star"><img alt="" src="' + STAR + '"></span><span class="trim">' + (+st.rating || 0).toFixed(1) + '</span></span>' +
      '<i class="sep"></i><span class="time"><img alt="" src="' + CLOCK + '" width="10" height="10"><span class="trim"' + (swift ? ' data-vs-eta="' + esc(time) + '"' : "") + '>' + esc(time) + '</span></span>' +
      (opts.km !== false && km(sid) ? '<i class="sep"></i><span class="trim">' + km(sid) + '</span>' : "") + '</div></a>';
  }

  // Big list card — stores-near-you.html / scheduled-stores.html (1:2113)
  function listCard(sid, opts) {
    opts = opts || {};
    var st = STORES[sid], time = opts.time || promise(sid) || st.time, swift = /min/.test(time);
    var pic = coverImg(sid, LISTPIC);
    return '<a class="card" href="store-profile.html?s=' + sid + '" data-sid="' + sid + '"><div class="pic">' + pic +
      '<span class="logo"' + (st.logoBg && st.logoBg !== "#fff" ? ' style="background:' + st.logoBg + '"' : "") + '>' + logoImg(sid, "list") + '</span></div>' +
      '<div class="info"><h3' + (st.name.length > 21 ? ' class="sm"' : "") + '>' + esc(st.name) + '</h3>' +
      '<div class="cmeta"><span class="rate' + (opts.dk ? " dk" : "") + '"><span class="star"><img alt="" src="' + STAR + '"></span><span class="trim">' + (+st.rating || 0).toFixed(1) + '</span></span>' +
      '<i class="sep"></i><span class="time"><img alt="" src="' + CLOCK + '" width="10" height="10"><span class="trim"' + (swift ? ' data-vs-eta="' + esc(time) + '"' : "") + '>' + esc(time) + '</span></span>' +
      (km(sid) ? '<i class="sep"></i><span class="trim">' + km(sid) + '</span>' : "") + '</div></div></a>';
  }

  // List row — stores-near-you.html rows (1:2111): logo tile, name, time · category · rating
  var CLK = A + "2416faf619862e9fa0a1efb23750d81ab59c4470.svg", CHEV = A + "f65e9151dbc674b53ce23efc090aa85b22b10334.svg";
  function listRow(sid, opts) {
    opts = opts || {};
    var st = STORES[sid], time = opts.time || promise(sid) || st.time, swift = /min/.test(time), L = LOGO[sid] || {};
    return '<a class="row" href="store-profile.html?s=' + sid + '" data-sid="' + sid + '"><span class="lg' + (L.b1 ? " b1" : "") + '"' + (st.logoBg && st.logoBg !== "#fff" ? ' style="background:' + st.logoBg + '"' : "") + '>' + logoImg(sid, 48) + '</span>' +
      '<span class="rtxt"><h3>' + esc(st.name) + '</h3><span class="rmeta">' +
      '<span><img class="clk" alt="" src="' + CLK + '" width="10" height="10"><span class="trim"' + (swift ? ' data-vs-eta="' + esc(time) + '"' : "") + '>' + esc(time) + '</span></span><i class="sep"></i>' +
      '<span>' + (CATIC[st.cat] || "") + '<span class="trim">' + esc(st.cat) + '</span></span><i class="sep"></i>' +
      '<span class="r"><span class="star"><img alt="" src="' + STAR + '"></span><span class="trim">' + (+st.rating || 0).toFixed(1) + '</span></span>' +
      '</span></span><span class="chev"><img alt="" src="' + CHEV + '" width="7.5" height="13.5"></span></a>';
  }

  /* ---------- Flash Deals (RES-005): time-boxed, evaluated on a live timer by the page ---------- */
  var FLASH_AT = "venco:r:flash:at";
  function deals() {
    var list = window.VENCO_FLASH || [], now = Date.now(), at = 0;
    try { at = +localStorage.getItem(FLASH_AT) || 0; } catch (e) {}
    if (!at || now - at > 12 * 36e5) { at = now; try { localStorage.setItem(FLASH_AT, String(at)); } catch (e) {} }
    return list.map(function (d) {
      var p = C[d.id]; if (!p) return null;
      var base = p.dealWas || p.price;   // store.js already applies live deal prices to the catalog
      return { id: d.id, off: d.off, ends: at + d.mins * 6e4, was: base, price: Math.round(base * (1 - d.off / 100)), sid: p.sid };
    }).filter(function (d) { return d && !(C[d.id] && C[d.id].saleId) && visible(d.sid) && S.stockOf(d.id) !== "out"; })
      // merchants' own flash sales (Promotions → Item sales), already priced by store.js
      .concat(Object.keys(C).filter(function (id) { var p = C[id]; return p.saleKind === "flash" && p.saleEnds > now; }).map(function (id) { var p = C[id];
        return { id: id, off: p.dealOff, ends: p.saleEnds, was: p.dealWas, price: p.price, sid: p.sid, left: p.saleLeft };
      }).filter(function (d) { return visible(d.sid) && S.stockOf(d.id) !== "out"; }));
  }

  // Closed-store decoration (js/store.js) runs on load and on a synthetic pageshow; re-run it after a re-render.
  function redecorate() {
    if (S.decorate) return S.decorate();
    var ev; try { ev = new PageTransitionEvent("pageshow", { persisted: true }); } catch (e) { ev = document.createEvent("Event"); ev.initEvent("pageshow", false, false); try { Object.defineProperty(ev, "persisted", { value: true }); } catch (x) {} }
    window.dispatchEvent(ev);
  }

  // Estate switched in another tab: tell this page too
  window.addEventListener("storage", function (e) { if (e.key === "venco:address") document.dispatchEvent(new CustomEvent("estate:change", { detail: estate() })); });

  // A merchant edit in another tab (price, stock, hide, new product) redraws the grid, keeping the scroll position.
  document.addEventListener("catalog:change", function () {
    try { sessionStorage.setItem("vs:scroll", String(window.scrollY)); } catch (e) {}
    location.reload();
  });
  window.addEventListener("load", function () {
    try { var y = sessionStorage.getItem("vs:scroll"); if (y) { sessionStorage.removeItem("vs:scroll"); window.scrollTo(0, +y); } } catch (e) {}
  });

  // Back buttons: previous page, else the href fallback.
  function wireBack() {
    document.querySelectorAll("[data-back]").forEach(function (a) {
      a.addEventListener("click", function (e) { if (history.length > 1 && document.referrer) { e.preventDefault(); history.back(); } });
    });
  }


  // ---- Empty store list (stores-near-you.html / scheduled-stores.html): category art, speed badge, a way out ----
  var EMPTY_ART = {
    all: ["#edf3ee", '<path d="M9 19.5 12 10h24l3 9.5" fill="#cfe7d4"/><path d="M9 19.5h30v2.2a4.2 4.2 0 0 1-7.5 2.6 4.2 4.2 0 0 1-7.5 0 4.2 4.2 0 0 1-7.5 0 4.2 4.2 0 0 1-7.5-2.6z" fill="#2f8a5b"/><rect x="11.5" y="25" width="25" height="13.5" rx="1.5" fill="#fff" stroke="#2f8a5b" stroke-width="2.2"/><rect x="15" y="28.5" width="7" height="10" rx="1" fill="#c1f16d"/><rect x="25.5" y="28.5" width="7.5" height="5.5" rx="1" fill="#cfe7d4"/>'],
    groceries: ["#fcf0dc", '<path d="M14 12.5c0-3 2.5-5 5.5-5h0" stroke="#3f8f3a" stroke-width="2.4" stroke-linecap="round"/><path d="M24.5 13.5 27 6.5" stroke="#3f8f3a" stroke-width="2.6" stroke-linecap="round"/><path d="M21 8.5c2.5-2 5.5-1.5 7 .5-2.5 1.8-5.3 1.6-7-.5z" fill="#5fb349"/><circle cx="18" cy="17" r="5" fill="#e4572e"/><path d="M29 11.5l5 9-4 1.5z" fill="#f08a24"/><path d="M10 19.5h28l-2.4 16.6a3 3 0 0 1-3 2.6H15.4a3 3 0 0 1-3-2.6z" fill="#e9a23b"/><path d="M10 19.5h28" stroke="#b8741c" stroke-width="2.6" stroke-linecap="round"/><path d="M16.5 25v8" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>'],
    pharmacy: ["#e1f6e8", '<path d="M18 13v-2.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V13" stroke="#1f7a4a" stroke-width="2.6"/><rect x="8.5" y="13" width="31" height="24" rx="5" fill="#3aa66a"/><path d="M24 19v12M18 25h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M12.5 17.5v4" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>'],
    electronics: ["#e0edfa", '<rect x="8" y="12" width="24" height="17" rx="2.5" fill="#2f7fc1"/><rect x="10.5" y="14.5" width="19" height="12" rx="1" fill="#9cc8ee"/><path d="M15 33h10" stroke="#1d5a8f" stroke-width="2.6" stroke-linecap="round"/><path d="M20 29v4" stroke="#1d5a8f" stroke-width="2.6"/><rect x="28" y="19" width="12" height="20" rx="2.5" fill="#1d5a8f"/><rect x="30" y="21.5" width="8" height="13" rx="1" fill="#cfe3f6"/><path d="M13.5 18.5l4-2" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>'],
    fashion: ["#efe7fb", '<path d="M18 9.5 8.5 14.5l3.5 8 4-1.7V38.5h16V20.8l4 1.7 3.5-8L30 9.5a6 6 0 0 1-12 0z" fill="#7b5bd6"/><path d="M18 9.5a6 6 0 0 0 12 0" stroke="#4f3aa3" stroke-width="2.4" stroke-linecap="round"/><path d="M20.5 25.5v7" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>']
  };
  var SPEED_IC = {
    swift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/></svg>',
    sched: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>'
  };
  // o: { speed: "swift"|"sched"|"any", tab, estate, other: {n, href} | null }
  function emptyStores(o) {
    /* Category-aware empty state (18 Nov 2026): the category's own home-grid artwork, its real name in the copy,
       a speed badge, and the next best step (the other speed's stores, or every category). Coming-soon
       categories (Fashion, Gas…) say so and lead with "Notify me". */
    var cat = o.tab !== "all" && S.catByKey ? S.catByKey(o.tab) : null, name = cat ? cat.name : "", soon = !!(cat && !cat.live);
    var key = "venco:notify-stores", list = []; try { list = JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) {}
    var nid = (o.estate || "") + "|" + o.speed + "|" + o.tab, on = list.indexOf(nid) > -1, est = esc(o.estate || "your estate");
    var mode = o.speed === "swift" ? "Swift" : o.speed === "sched" ? "Scheduled" : "";
    // short copy (18 Nov 2026): the speed chip and badge already say Swift/Scheduled, so the title names the category only
    var title = soon ? name + " is coming soon" : name ? "No " + name + " stores yet" : mode ? "No " + mode + " stores yet" : "No stores yet";
    var body = soon ? "We’ll tell you when the first store opens."
      : "None deliver to " + est + (o.speed === "swift" ? " in under an hour." : o.speed === "sched" ? " in 24–48 hours." : " yet.");
    var notify = function (primary) { return '<button type="button" class="' + (primary ? "vb-es-btn" : "vb-es-ghost") + (on ? " on" : "") + '" data-es-notify="' + esc(nid) + '" aria-pressed="' + on + '">' + (on ? ICONS.check + "We’ll let you know" : ICONS.bell + "Notify me") + "</button>"; };
    var browse = function (primary) { return '<button type="button" class="' + (primary ? "vb-es-btn" : "vb-es-ghost") + '" data-es-all>Browse all categories</button>'; };
    var btns = "";
    if (soon) btns = notify(true) + browse(false);
    else if (o.other && o.other.n) btns = '<a class="vb-es-btn" href="' + o.other.href + '">' + SPEED_IC[o.other.speed] + "See " + o.other.n + " " + (o.other.speed === "swift" ? "Swift" : "Scheduled") + " store" + (o.other.n > 1 ? "s" : "") + "</a>" + notify(false);
    else if (o.tab !== "all") btns = browse(true) + notify(false);
    else btns = notify(true);
    var CA = window.VencoCatArt, art = cat && CA && CA.disc ? CA.disc(o.tab) : '<span class="vb-es-store"><svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">' + EMPTY_ART.all[1] + "</svg></span>";
    var badge = soon ? '<span class="vb-es-badge soon">Soon</span>' : SPEED_IC[o.speed] ? '<span class="vb-es-badge">' + SPEED_IC[o.speed] + "</span>" : "";
    return '<div class="vb-es" role="status"><div class="vb-es-art">' + art + badge + "</div>" +
      "<h3>" + esc(title) + "</h3><p>" + body + "</p>" + '<div class="vb-es-acts">' + btns + "</div></div>";
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-es-notify]"); if (!b) return;
    var key = "venco:notify-stores", list = [], id = b.getAttribute("data-es-notify");
    try { list = JSON.parse(localStorage.getItem(key) || "[]"); } catch (x) {}
    var i = list.indexOf(id), on = i < 0; if (on) list.push(id); else list.splice(i, 1);
    try { localStorage.setItem(key, JSON.stringify(list)); } catch (x) {}
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    b.innerHTML = on ? ICONS.check + "We’ll let you know" : ICONS.bell + "Notify me";
  });

  /* ---------- Shared look for the pieces above (tokens from base.css) ---------- */
  var css = document.createElement("style");
  css.textContent = [
    // estate notes (city-only banner, empty estate)
    ".vb-note{display:flex;gap:12px;align-items:flex-start;padding:14px;border-radius:12px;background:#edf9d9;border:1px solid #d9efb3;text-align:left}",
    ".vb-note-ic{flex:none;width:32px;height:32px;border-radius:50%;background:#fff;color:#11302d;display:grid;place-items:center}.vb-note-ic svg{width:18px;height:18px}",
    ".vb-note p{display:flex;flex-direction:column;gap:3px;font:400 12.5px/18px var(--font-inter);color:#4a5a57}.vb-note b{font:600 13.5px/19px var(--font-inter);color:var(--ink)}",
    ".vb-empty{display:flex;flex-direction:column;align-items:center;gap:12px;padding:28px 20px;border-radius:12px;background:#f7f8f7;text-align:center}",
    ".vb-empty-ic{width:52px;height:52px;border-radius:16px;background:var(--lime);color:#11302d;display:grid;place-items:center}.vb-empty-ic svg{width:26px;height:26px}",
    ".vb-empty h3{font:600 16px/24px var(--font-sora);letter-spacing:-.32px;color:var(--ink)}.vb-empty p{font:400 13px/19px var(--font-inter);color:#757575;max-width:290px}",
    ".vb-empty-btn{margin-top:4px;height:46px;padding:0 20px;border-radius:100px;background:#11302d;color:#c1f16d;font:600 14px/1 var(--font-inter);cursor:pointer}",
    // empty store list
    ".vb-es{display:flex;flex-direction:column;align-items:center;text-align:center;padding:32px 20px 24px;border-radius:12px;background:#f7f8f7}",
    ".vb-es-art{position:relative;width:96px;height:96px;margin-bottom:20px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 1px 2px rgba(16,24,40,.06)}",
    ".vb-es-art .ca-disc{width:76px;height:76px}.vb-es-art .ca-soon{display:none}",
    ".vb-es-store{width:76px;height:76px;border-radius:50%;background:#edf3ee;display:grid;place-items:center}",
    ".vb-es-badge{position:absolute;right:-2px;bottom:2px;width:32px;height:32px;border-radius:50%;background:#11302d;color:#c1f16d;display:grid;place-items:center;box-shadow:0 0 0 3px #f7f8f7}.vb-es-badge svg{width:16px;height:16px}",
    ".vb-es-badge.soon{width:auto;height:22px;padding:0 8px;border-radius:100px;background:#e9ecea;color:#4a5a57;font:600 10.5px/22px var(--font-inter);letter-spacing:.02em;right:-8px;bottom:4px}",
    ".vb-es h3{max-width:290px;text-wrap:balance;font:600 17px/24px var(--font-sora);letter-spacing:-.34px;color:var(--ink)}",
    ".vb-es p{margin-top:8px;max-width:290px;text-wrap:balance;font:400 13.5px/20px var(--font-inter);color:#6c6c6c}",
    ".vb-es-acts{margin-top:22px;width:100%;max-width:300px;display:flex;flex-direction:column;gap:10px}",
    ".vb-es-btn{height:48px;border-radius:12px;background:#11302d;color:#fff;display:flex;align-items:center;justify-content:center;gap:8px;font:600 14px/1 var(--font-inter);cursor:pointer;border:0;text-decoration:none}.vb-es-btn svg{width:17px;height:17px;color:#c1f16d}",
    ".vb-es-btn.on{background:#e8f4d6;color:#11302d}.vb-es-btn.on svg{color:#11302d}",
    ".vb-es-ghost{height:46px;border-radius:12px;background:#fff;border:1px solid #dfe3e1;color:var(--ink);display:flex;align-items:center;justify-content:center;gap:7px;font:600 13.5px/1 var(--font-inter);cursor:pointer}.vb-es-ghost svg{width:16px;height:16px}",
    ".vb-es-ghost.on{background:#f1f8e6;border-color:#d4ebb0;color:#11302d}",
    // brand-colour pic for stores without a banner photo (rail + list cards)
    ".store .brandfill,.card .brandfill{position:absolute;inset:0;overflow:clip}",
    ".store .bpattern,.card .bpattern{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:268px;height:318px}",
    ".store .bpattern>div,.card .bpattern>div{display:grid;grid-template-columns:repeat(2,134.007px);grid-auto-rows:158.969px;mix-blend-mode:overlay;opacity:.5}",
    ".card .bpattern{width:402px}.card .bpattern>div{grid-template-columns:repeat(3,134.007px)}",
    ".store .bpattern img,.card .bpattern img{width:134.007px;height:158.969px}",
    // stock on product cards
    ".product .flag.gone{left:-.5px;background:#e33516;font-weight:700;letter-spacing:.4px;font-size:11px}",
    ".product .stk{margin-left:auto;font:700 11.5px/normal var(--font-inter);letter-spacing:-.1px;color:#d6331c}",
    ".vb-out .img,.vb-out .pimg,.vb-out .dimg{filter:grayscale(1);opacity:.5}",
    ".vb-out .price,.vb-out .pprice{color:#9a9fa8}",
    ".vb-notify{position:absolute;z-index:2;right:8px;top:134px;height:32px;padding:0 10px 0 8px;display:inline-flex;align-items:center;gap:5px;border-radius:100px;background:#fff;border:1px solid #d9dbe0;box-shadow:0 1px 2px rgba(16,24,40,.08);font:600 11.5px/1 var(--font-inter);color:#11302d;white-space:nowrap;cursor:pointer}",
    ".vb-notify svg{width:14px;height:14px;flex:none}.vb-notify.on{background:#11302d;border-color:#11302d;color:#fff}.vb-notify.on svg{color:#c1f16d}",
    ".vb-notify.sm{top:auto;bottom:6px;right:6px;height:28px;font-size:11px;padding:0 9px 0 7px}"
  ].join("");
  document.head.appendChild(css);

  window.VencoBrowse = { A: A, CATS: CATS, stores: STORES, coverSrc: coverSrc, ids: ids, tabOf: tabOf, slug: slug, esc: esc,
    card: card, railCard: railCard, listCard: listCard, listRow: listRow, logoImg: logoImg, patternHTML: patternHTML, wireBack: wireBack,
    estate: estate, estateInfo: estateInfo, visible: visible, visibleStores: visibleStores, speed: speed, promise: promise, km: km, tierLabel: tierLabel,
    cityNote: cityNote, emptyEstate: emptyEstate, notifyBtn: notifyBtn, emptyStores: emptyStores, deals: deals, redecorate: redecorate, ICONS: ICONS, VERIFIED: VERIFIED, CATIC: CATIC, LOGO: LOGO };
})();
