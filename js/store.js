// One cart for the whole prototype. Every "+" button, "Add to cart", cart list,
// checkout summary, bag badge and order summary reads and writes this store, so
// adding a product anywhere shows up everywhere. State lives in localStorage.
// Load in <head> (before any page script) on every screen.
(function () {
  var A = (document.currentScript && document.currentScript.src || "").replace(/js\/store\.js.*$/, "assets/figma/");

  /* One-time rename (28 Oct 2026): only onboarded stores appear in the prototype. Store ids stay (unilever =
     PricePally, nestle = Feegor, westcoast = Techobra; Reckitt's stock moved to Medplus), so storage keys and links
     keep working, but names and products cached in this browser (orders, carts, seeds, admin records) are rewritten. */
  (function () {
    var FLAG = "venco:migr:stores-20261028";
    try { if (localStorage.getItem(FLAG)) return; } catch (e) { return; }
    var R = [
      ["Vaseline Blueseal Original Petroleum Jelly 50ml", "Rose Belle Serviettes (1ply)"], ["Rexona Women Bright Bouquet Roll On Deodorant 46ml", "Rose Carla Toilet Rolls (2ply)"],
      ["Rexona Men Sport Defence Roll Deodorant on 50ml", "Rose Belle Toilet Rolls (2ply)"], ["Pepsodent Cavity Fighter Toothpaste Twin Pack 130g", "Air Wick Air Freshener"],
      ["Closeup Antibacterial Zinc Toothpaste 130g x 6", "Mama Lemon Dishwashing Liquid (1100ml)"],       ["Rexona Women Shower Fresh Roll On Deodorant 46ml", "Morning Fresh Dishwashing Liquid Original (1000ml)"], ["Pepsodent Triple Protection Complete Toothpaste Twin Pack 130g", "Viva Plus Detergent Powder (850g)"],
      ["Vaseline Blueseal Petroleum Jelly 400ml", "Carex Antibacterial Hand Wash (250ml)"],       ["Samsung Galaxy A17 6.7\" HD 6GB RAM/128GB ROM Android 14 - Black", "Apple MacBook Air 2022 M2 · 8GB RAM · 256GB SSD · 13\" (pre-owned)"],
      ["XIAOMI Redmi 15C 6.9'' 4GBRAM/128GB ROM Android 15 -Midnight Black", "Dell Latitude 5420 Touch · Core i5 · 16GB RAM · 256GB SSD (pre-owned)"],
      ["Poco C85 6.9\" 6GB RAM / 128GB ROM Xiaomi HyperOS - Black", "HP Envy x360 Convertible · Ryzen 5 · 8GB RAM · 256GB SSD"],
      ["Hp EliteBook 840 G6 Intel Core I5-8GB RAM-256GB SSD-Backlit Keyboard 11 Pro+BAG", "Lenovo ThinkPad X1 Yoga G5 · Core i5 · 16GB RAM · 256GB SSD (pre-owned)"],
      ["Asus Vivobook Go 14-Intel N150-8GB Ram-256GB SSD-14 inches-FHD (1920 x 1080)-FreeDOS-Silver-With Perfect Waranty-E1404TA", "HP Pro Fortis 11 G9 x360 · N6000 · 8GB RAM · 256GB SSD · 11.6\" Touch"],
      ["DELL Latitude 7490 Intel Core I5- 16GB RAM/256GB SSD /BACKLIGHT KEYBOARD/WIN 11 PRO+BAG", "Apple MacBook Pro 2020 M1 · 16GB RAM · 256GB SSD · 13\" (pre-owned)"],
      ["Nestle Activ-Go Sachet", "Milo Activ-Go Sachet"], ["Nestle Golden Morn", "Golden Morn"], ["Nestle Maggi", "Maggi"],
      ["Unilever Supermarket", "PricePally"], ["Unilever Store", "PricePally"], ["Unilever Home & Beauty Store", "PricePally Home & Kitchen"], ["Unilever", "PricePally"],
      ["Nestlé Store", "Feegor"], ["Nestle Store", "Feegor"], ["Reckitt Store", "Medplus Pharmacy"], ["Westcoast Technology", "Techobra"]
    ];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i); if (!/^venco[:.]/.test(k)) continue;
        var v = localStorage.getItem(k), n = v;
        if (!v || !/Unilever|Nestl|Reckitt|Westcoast|Vaseline|Rexona|Pepsodent|Closeup|Samsung Galaxy A17|Redmi 15C|Poco C85|EliteBook 840|Vivobook Go|Latitude 7490|reckitt/.test(v)) continue;
        R.forEach(function (r) { n = n.split(JSON.stringify(r[0]).slice(1, -1)).join(JSON.stringify(r[1]).slice(1, -1)); });
        n = n.replace(/"(sid|store|home)":"reckitt"/g, '"$1":"medplus"');
        if (n !== v) localStorage.setItem(k, n);
      }
      localStorage.setItem(FLAG, "1");
    } catch (e) {}
  })();

  // Prices are the product-listing prices (store, search and product pages).
  // crop: the design's image crop (percent offsets inside a box of ratio w/h).
  var CATALOG = {
    // PricePally (store id "unilever"): real pricepally.com items; prices kept from the designs so every demo total adds up
    vas: { name: "Rose Belle Serviettes (1ply)", price: 555, store: "PricePally", img: "../stores/pricepally/rose-belle-serviettes.jpg" },
    rexm: { name: "Rose Belle Toilet Rolls (2ply)", price: 1285, store: "PricePally", img: "../stores/pricepally/rose-belle-toilet-rolls.jpg" },
    rexw: { name: "Rose Carla Toilet Rolls (2ply)", price: 1220, store: "PricePally", img: "../stores/pricepally/rose-carla-toilet-rolls.jpg" },
    peps: { name: "Air Wick Air Freshener", price: 2250, store: "PricePally", img: "../stores/pricepally/air-wick.jpg" },
    impr: { name: "IMPREGNIL 2.5MG *30 TABS(LETROZOLE)", price: 20100, store: "Medplus Pharmacy", img: "7fc7140a3d03ca9848948c1b28a33b02bc4813d3.png", box: [140.769, 129.231], crop: "height:113.39%;left:0%;top:0%;width:104.1%" },
    tegr: { name: "TEGRETOL 2% SYRUP 100ML", price: 14200, store: "Medplus Pharmacy", img: "a53ead8c50632d0bd83c3a9c3ae3972569bec544.png", box: [88.594, 90], crop: "height:162.5%;left:-30.16%;top:-32.81%;width:165.08%" },
    sili: { name: "SILICONE DIOXIDE GEL * 10GM", price: 3250, store: "Medplus Pharmacy", img: "3254dc90b96f4307e1b28607f6ba9ac51dd0bbd2.png", box: [81.923, 103.846], crop: "height:105.56%;left:-9.86%;top:0%;width:133.8%" },
    cwtw: { name: "CWAY On-the-Go Table Water", price: 2350, store: "CWAY Store", img: "4e06ca5155c62218267a0a2634aec52c8a953159.png" },
    cwdi: { name: "Cway Hot Cold & Normal Water Dispenser + free refill-No fridge", price: 190000, store: "CWAY Store", img: "20922f79924700bc3a73090d35493396603ea609.png" },
    cwdw: { name: "CWAY Dispenser Water", price: 1600, store: "CWAY Store", img: "4372ed4be2774bfd0f76ff5742c67321492d96b7.png" }
  };
  // Figma products belong to these stores; the Jumia sample catalogue (js/catalog.js) adds the rest.
  ["vas", "rexm", "rexw", "peps"].forEach(function (id) { CATALOG[id].sid = "unilever"; CATALOG[id].cat = "groceries"; });
  ["impr", "tegr", "sili"].forEach(function (id) { CATALOG[id].sid = "medplus"; CATALOG[id].cat = "pharmacy"; });
  ["cwtw", "cwdi", "cwdw"].forEach(function (id) { CATALOG[id].sid = "cway"; CATALOG[id].cat = "groceries"; });
  var J = A.replace(/figma\/$/, "jumia/"), STORES = window.VENCO_STORES || {};
  Object.keys(window.VENCO_PRODUCTS || {}).forEach(function (id) {
    var p = window.VENCO_PRODUCTS[id];
    CATALOG[id] = { name: p.name, price: p.price, sid: p.store, cat: p.cat, tab: p.tab, src: J + p.jumia,
      store: (STORES[p.store] || {}).short || "" };
  });
  function src(it) { return it.src || A + it.img; }

  /* ---- Merchant portal overrides (merchant/ edits these; the Resident App reads them) ----
     venco:products  — products a merchant added: { id: {name, price, sid, cat, tab, src} }
     venco:inventory — per-product edits:        { id: {price, was, stock, available, name} } */
  /* Stores registered through the merchant portal (venco:m:newstores) are only published once Venco approves them
     (venco:m:verify:<id> status "approved"). Until then residents don't see the store or its products; the portal does. */
  /* Restaurant is not a Venco category (no restaurant orders). It was removed from every list on 10 Oct 2026, but
     stores, onboarding answers and products saved before that still carry it, so strip it from saved data on every
     load (portal and Resident App): drop it from "cats" lists and move a "cat" set to it onto the next category. */
  (function dropRetiredCategories() {
    var RX = /^\s*restaurants?\s*$/i;
    function fix(o) {
      if (!o || typeof o !== "object") return false;
      var ch = false;
      if (Array.isArray(o)) { o.forEach(function (x) { if (fix(x)) ch = true; }); return ch; }
      ["cats", "categories"].forEach(function (k) {
        if (Array.isArray(o[k]) && o[k].some(function (c) { return typeof c === "string" && RX.test(c); })) { o[k] = o[k].filter(function (c) { return !(typeof c === "string" && RX.test(c)); }); ch = true; }
      });
      ["cat", "category", "mainCat"].forEach(function (k) {
        if (typeof o[k] === "string" && RX.test(o[k])) {
          var lower = o[k] === o[k].toLowerCase(), alt = (o.cats || o.categories || [])[0];
          o[k] = alt || (lower ? "other" : "Groceries"); ch = true;
        }
      });
      Object.keys(o).forEach(function (k) { var v = o[k]; if (v && typeof v === "object" && fix(v)) ch = true; });
      return ch;
    }
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i); if (!/^venco:/.test(key)) continue;
        var raw = localStorage.getItem(key); if (!raw || !/restaurant/i.test(raw)) continue;
        var v = JSON.parse(raw); if (fix(v)) localStorage.setItem(key, JSON.stringify(v));
      }
    } catch (e) {}
  })();
  var IN_PORTAL = /\/merchant\//.test(location.pathname);
  function unpublished(sid) { var v = readRaw("venco:m:verify:" + sid, null); return !!(v && (v.status !== "approved" || v.celebrate)); }   // approved stores stay hidden until the merchant publishes and goes live
  (function registerNewStores() {
    var ns = readRaw("venco:m:newstores", {}) || {};
    Object.keys(ns).forEach(function (k) { if (!STORES[k] && (IN_PORTAL || !unpublished(k))) STORES[k] = Object.assign({}, ns[k], { fresh: true }); });
  })();
  function applyMerchant() {
    var extra = readRaw("venco:products", {}), inv = readRaw("venco:inventory", {});
    Object.keys(CATALOG).forEach(function (id) {   // undo the last branch price and hiding first (applyBranchStock sets them again)
      var it = CATALOG[id]; if (!it._br) return;
      it.price = it._br.price; it.was = it._br.was; it.hidden = it._br.hidden; delete it._br; delete it.branchPrice; delete it.branchOff;
    });
    Object.keys(extra).forEach(function (id) {
      var p = extra[id]; if (!p || p.deleted || (!IN_PORTAL && unpublished(p.sid))) { delete CATALOG[id]; return; }
      CATALOG[id] = Object.assign({ store: (STORES[p.sid] || {}).short || "" }, CATALOG[id] || {}, p);
    });
    Object.keys(inv).forEach(function (id) {
      var it = CATALOG[id], o = inv[id]; if (!it || !o) return;
      if (!it._base) it._base = { price: it.price, name: it.name };
      it.price = o.price != null ? +o.price : it._base.price;
      it.name = o.name || it._base.name;
      it.was = o.was || null;
      it.stock = o.stock != null ? +o.stock : null;
      it.lowAt = o.lowAt != null ? +o.lowAt : 5;
      it.hidden = o.available === false || !!o.archived || !!o.blocked;   // hidden by the merchant, or by Venco (Admin → Product review sets o.blocked): not listed
      it.available = !it.hidden && !(o.stock != null && +o.stock <= 0);
      it.sched = !!o.sched;                                         // merchant: "Scheduled delivery only"
      it.leadDays = o.sched ? +o.leadDays || 1 : 0;                  // merchant: days to prepare it (2 hours … 3 days; hours are fractions)
      it.overridden = true;
      if (o.src) it.src = o.src;
      it.gallery = Array.isArray(o.gallery) ? o.gallery.filter(Boolean).slice(0, 5) : (it.gallery || []);   // more photos after the main one
      if (o.tab) { it.tab = o.tab; it.tabSet = true; }                // merchant moved it to another store tab
      if (o.cat) it.cat = o.cat;
    });
  }
  function readRaw(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }

  /* ---------- merchant branches ----------
     A merchant can run several branches (venco:m:biz, set up in the portal). Residents see one store; the order
     goes to the open branch that delivers to their estate (the resident can also pick a branch), and that branch's
     stock and open/closed state apply. Branch stores are registered here so order screens can name them. */
  var HOME_SERVED = ["Parkview Estate", "Lekki Gardens Estate", "Ikoyi Heights"];
  // Branches are live (17 Oct 2026; were a "coming soon" preview before).
  function preview(k) { return k === "branches" || !!readRaw("venco:m:preview:" + k, false); }   // branches released 17 Oct 2026
  // demo business (the portal edits and saves it to venco:m:biz; until then both apps use these defaults)
  var BIZ_DEFAULTS = {
    unilever: { name: "PricePally", home: "unilever", main: "unilever", branches: [
      { id: "unilever", area: "Lekki", address: "12 Admiralty Way, Lekki Phase 1", phone: "0700 555 0101", status: "active", idx: 0, demo: true, manager: "Tobi Martins" },
      { id: "unilever-ikeja", area: "Ikeja", name: "PricePally, Ikeja", address: "45 Allen Avenue, Ikeja", phone: "0700 555 0102", estates: ["Magodo GRA", "Opebi Estate", "Omole Phase 1", "Allen Gardens"], status: "active", idx: 1, demo: true, manager: "Grace Etim" },
      { id: "unilever-vi", area: "Victoria Island", name: "PricePally, Victoria Island", address: "8 Adeola Odeku Street, VI", phone: "0700 555 0103", estates: ["Eko Atlantic", "1004 Estate", "Dolphin Estate", "Oniru Estate"], status: "active", idx: 2, demo: true, manager: "" }
    ] }
  };
  function allBiz() { return preview("branches") ? readRaw("venco:m:biz", null) || BIZ_DEFAULTS : {}; }
  function bizFor(home) { var all = allBiz(); for (var k in all) if (all[k] && all[k].home === home) return all[k]; return null; }
  function myEstate() { var a = readRaw("venco:address", null); return String(a && a.sub || "Parkview Estate, Lagos").replace(/,\s*Lagos$/i, "").trim(); }
  function served(b, z) { var st = readRaw("venco:m:settings:" + b.id, {}) || {}; return st.servedEstates || (b.id === z.home ? HOME_SERVED : (b.estates || []).slice(0, 3)); }
  function branchFor(home) {
    var z = bizFor(home); if (!z) return home;
    var open = z.branches.filter(branchOpen); if (!open.length) return home;
    var pick = readRaw("venco:r:branch:" + home, null), mine = open.filter(function (b) { return b.id === pick; })[0];
    if (mine) return mine.id;
    var est = myEstate().toLowerCase(), near = open.filter(function (b) { return served(b, z).some(function (e) { return String(e).toLowerCase() === est; }); });
    near.sort(function (a, b) { return (b.id === z.main) - (a.id === z.main); });
    if (near.length) return near[0].id;
    var main = open.filter(function (b) { return b.id === z.main; })[0];
    return (main || open[0]).id;
  }
  // "Choose a branch" bottom sheet (store page and checkout). done(id) runs after the resident picks one.
  var BR_CSS = ".br-sheet{position:fixed;inset:0;z-index:90;background:rgba(12,22,20,.45);display:flex;align-items:flex-end;justify-content:center}" +
    ".br-sheet .in{width:100%;max-width:430px;background:#fff;border-radius:24px 24px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px))}" +
    ".br-sheet h3{font:600 17px/1.3 var(--font-sora,'Sora',sans-serif);color:#1a1a1a;margin:0}" +
    ".br-sheet p{font:400 13px/1.45 var(--font-inter,'Inter',sans-serif);color:#5c6360;margin:4px 0 0}" +
    ".br-sheet .opt{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin-top:10px;padding:12px 14px;border-radius:14px;border:1px solid #e6e8e7;background:#fff;font-family:var(--font-inter,'Inter',sans-serif);cursor:pointer}" +
    ".br-sheet .opt[aria-checked=true]{border-color:#11302d;box-shadow:0 0 0 3px rgba(193,241,109,.7)}" +
    ".br-sheet .opt>span:first-child{flex:1;min-width:0}.br-sheet .opt b{display:block;font-weight:600;font-size:14px;color:#1a1a1a}.br-sheet .opt small{display:block;font-size:12px;color:#5c6360;margin-top:2px}" +
    ".br-sheet .rd{flex:none;width:18px;height:18px;border-radius:50%;border:1.5px solid #c9cdcb}.br-sheet .opt[aria-checked=true] .rd{border:5px solid #11302d}" +
    ".br-sheet .done{width:100%;height:48px;margin-top:16px;border:0;border-radius:999px;background:#11302d;color:#c1f16d;font:600 15px var(--font-inter,'Inter',sans-serif);cursor:pointer}";
  function branchSheet(home, done) {
    var list = branchesOf(home); if (list.length < 2) return;
    if (!document.getElementById("br-css")) { var st = document.createElement("style"); st.id = "br-css"; st.textContent = BR_CSS; document.head.appendChild(st); }
    var cur = branchFor(home), pick = cur, e = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var sh = document.createElement("div"); sh.className = "br-sheet"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-label", "Choose a branch");
    sh.innerHTML = '<div class="in"><h3>Choose a branch</h3><p>We picked the one that delivers to your estate. Prices and stock can differ a little between branches.</p>' +
      list.map(function (b) { return '<button type="button" class="opt" role="radio" aria-checked="' + (b.id === cur) + '" data-br="' + e(b.id) + '"><span><b>' + e(b.area) + (b.main ? " · main" : "") + "</b><small>Delivers to " + e(b.estates.slice(0, 3).join(", ")) + '</small></span><span class="rd"></span></button>'; }).join("") +
      '<button type="button" class="done">Done</button></div>';
    document.body.appendChild(sh);
    sh.addEventListener("click", function (ev) {
      var o = ev.target.closest("[data-br]"); if (o) { pick = o.dataset.br; sh.querySelectorAll("[data-br]").forEach(function (x) { x.setAttribute("aria-checked", x === o); }); }
      if (ev.target === sh) sh.remove();
      if (ev.target.closest(".done")) { sh.remove(); if (pick !== cur) { write("venco:r:branch:" + home, pick); applyMerchant(); applyBranchStock(); applyReserved(); applyUnits(); } if (done) done(pick, pick !== cur); }
    });
  }
  function branchesOf(home) { var z = bizFor(home); return z ? z.branches.filter(branchOpen).map(function (b) { return { id: b.id, area: b.area, name: b.name, estates: served(b, z), main: b.id === z.main }; }) : []; }
  (function registerBranches() {
    var all = allBiz();
    Object.keys(all).forEach(function (k) {
      var z = all[k], home = STORES[z.home]; if (!home) return;
      z.branches.forEach(function (b) { if (b.id !== z.home && !STORES[b.id]) STORES[b.id] = Object.assign({}, home, { name: b.name || home.name, area: b.area, branchOnly: true, branchOf: z.home }); });
    });
  })();
  // the branch's stock applies to the store residents see
  // The branch's own price and "not sold here" apply too, but only in the Resident App: the portal shows each branch's
  // price itself (VM.products), so the shared catalogue price stays untouched there.
  function applyBranchStock() {
    var all = allBiz();
    Object.keys(all).forEach(function (k) {
      var z = all[k], dest = branchFor(z.home); if (dest === z.home) return;
      var bi = readRaw("venco:m:binv:" + dest, {}) || {};
      Object.keys(CATALOG).forEach(function (id) {
        var it = CATALOG[id]; if (it.sid !== z.home) return; var o = bi[id]; if (!o) return;
        if (o.stock != null) { it.stock = +o.stock; it.overridden = true; }
        if (o.lowAt != null) it.lowAt = +o.lowAt;
        if (!IN_PORTAL && (o.bprice != null || o.available === false)) {
          it._br = { price: it.price, was: it.was, hidden: it.hidden };
          if (o.bprice != null) { it.price = +o.bprice; it.branchPrice = true; if (it.was && it.was <= it.price) it.was = null; }
          if (o.available === false) { it.hidden = true; it.branchOff = (z.branches.filter(function (b) { return b.id === dest; })[0] || {}).area || "this"; }   // not sold at this branch: not listed for residents it serves
        }
        it.available = !it.hidden && o.available !== false && !(o.stock != null && +o.stock <= 0);
      });
    });
  }
  /* Delivery is confirmed by the rider, never by the store (portal rule, 11 Oct 2026). In the prototype the rider
     "confirms" about 20 minutes after pickup, the same timing as the portal's demo, so a resident-only session still
     sees orders complete. */
  var RIDER_CONFIRM_MIN = 20;
  function riderConfirm() {
    var list = readRaw("venco:orders", []) || [], now = Date.now(), changed = false;
    list.forEach(function (o) {
      if (o.status !== "on_the_way") return;
      var t = (o.history || []).filter(function (h) { return h.status === "on_the_way"; }).map(function (h) { return h.at; }).pop() || o.at;
      if (now - t < RIDER_CONFIRM_MIN * 60000) return;
      o.status = "delivered"; o.deliveredBy = "rider"; o.confirmedBy = o.deliveryCode ? "code" : "rider"; (o.history = o.history || []).push({ status: "delivered", at: now, note: o.deliveryCode ? "Rider confirmed with the resident’s delivery code" : "Rider confirmed delivery" }); changed = true;
    });
    if (changed) try { localStorage.setItem("venco:orders", JSON.stringify(list)); } catch (e) {}
  }
  riderConfirm(); setInterval(riderConfirm, 30000);

  /* Reserved stock (portal rule, 11 Oct 2026): units in orders not yet picked up (awaiting acceptance, preparing,
     ready) are set aside, so residents see On hand − Reserved. On hand itself drops when the rider picks the order up.
     Bulk lines "<id>~b<k>" reserve k-packs of the parent; lines the store marked unavailable reserve nothing. */
  var OPEN_RES = { "new": 1, accepted: 1, packed: 1, rider_assigned: 1 };
  function applyReserved() {
    var res = {};
    (readRaw("venco:orders", []) || []).forEach(function (o) {
      if (!OPEN_RES[o.status] || o.stockOut) return;
      (o.lines || []).forEach(function (l) {
        if (l.unavailable) return;
        var m = /^(.*)~b(\d+)$/.exec(l.id || ""), id = m ? m[1] : l.id, par = CATALOG[id] || {}, b = m ? (par.bulk || [])[+m[2]] : null;
        res[id] = (res[id] || 0) + (+l.qty || 0) * (b && b.n || 1);
      });
    });
    Object.keys(res).forEach(function (id) {
      var it = CATALOG[id]; if (!it || it.stock == null) return;
      it.stock = Math.max(0, it.stock - res[id]);
      if (it.stock <= 0) it.available = false;
    });
  }
  /* Published storefront (merchant portal → Storefront → Publish): the store's own name, short name, logo and banner
     replace the catalogue defaults wherever the Resident App shows the store. Drafts never reach here. */
  function applyStorefront() {
    Object.keys(STORES).forEach(function (sid) {
      var st = STORES[sid], m = readRaw("venco:m:settings:" + sid, null) || {};
      if (!st._base) st._base = { name: st.name, short: st.short, logoBg: st.logoBg };
      st.name = m.name || st._base.name; st.short = m.short || st._base.short;
      st.customLogo = m.logoImg || ""; st.customBanner = m.bannerImg || "";
      st.logoBg = m.logoImg ? (m.logoBg || "#fff") : st._base.logoBg;   // uploaded logo: frame matches its background (portal detects it)
      Object.keys(CATALOG).forEach(function (id) { if (CATALOG[id].sid === sid) CATALOG[id].store = st.short; });
    });
  }
  /* ---------- Selling units, sizes and bulk options ----------
     Merchant fields (venco:inventory): soldPer ("piece", "bottle", … "kg", "litre"), size {n, unit} (what's inside one),
     measure {min, step} for kg / litre, bulk [{unit, n, price}] (up to 2; the older carton {units, price} counts as one),
     group (the sizes of one product are separate products, each with its own photo, price and stock, sharing a group).
     Each bulk option becomes a hidden catalogue entry "<id>~b<k>", so the bag, checkout and orders handle it like any
     product; it's never listed on its own. Stock stays counted in the selling unit. */
  // what one purchase is, grouped for the merchant's picker (UNIT_GROUPS). Measured units (MEASURES) are bought in steps from a minimum
  var UNITS = { piece: ["unit", "units"],   // shown as "Unit" since 11 Dec 2026; the value stays "piece" (Office Sold Per)
    pair: ["pair", "pairs"], set: ["set", "sets"], dozen: ["dozen", "dozen"],
    bottle: ["bottle", "bottles"], can: ["can", "cans"], sachet: ["sachet", "sachets"], pack: ["pack", "packs"], packet: ["packet", "packets"], tube: ["tube", "tubes"],
    jar: ["jar", "jars"], tin: ["tin", "tins"], box: ["box", "boxes"], bag: ["bag", "bags"], roll: ["roll", "rolls"], strip: ["strip", "strips"],
    carton: ["carton", "cartons"], crate: ["crate", "crates"], keg: ["keg", "kegs"], cylinder: ["cylinder", "cylinders"],
    tray: ["tray", "trays"], bunch: ["bunch", "bunches"], bundle: ["bundle", "bundles"], tuber: ["tuber", "tubers"], heap: ["heap", "heaps"], loaf: ["loaf", "loaves"],
    paint: ["paint bucket", "paint buckets"], mudu: ["mudu", "mudu"], derica: ["derica", "derica"],
    portion: ["portion", "portions"], plate: ["plate", "plates"],
    kg: ["kg", "kg"], litre: ["litre", "litres"], metre: ["metre", "metres"], yard: ["yard", "yards"] };
  var UNIT_GROUPS = [["Single items", ["piece", "pair", "set", "dozen"]],
    ["Packaged", ["bottle", "can", "sachet", "pack", "packet", "tube", "jar", "tin", "box", "bag", "roll", "strip", "carton", "crate", "keg", "cylinder"]],
    ["Fresh and market", ["tray", "bunch", "bundle", "tuber", "heap", "loaf", "paint", "mudu", "derica"]],
    ["Food", ["portion", "plate"]],
    ["Weighed or measured", ["kg", "litre", "metre", "yard"]]];
  var MEASURES = { kg: 1, litre: 1, metre: 1, yard: 1 };   // price per kg with a 0.1 kg step covers grams
  var BULK_UNITS = ["pack", "carton", "crate", "bag", "sack", "box", "tray", "bale", "keg", "dozen", "roll"];
  UNITS.sack = ["sack", "sacks"]; UNITS.bale = ["bale", "bales"];
  // custom unit a merchant typed (9 Dec 2026): "c:<one>|<many>", e.g. "c:wrap|wraps"
  function customUnit(u) { var m = /^c:([^|]{1,20})\|([^|]{1,24})$/.exec(String(u || "")); return m ? [m[1], m[2]] : null; }
  function unitWord(u, n) { var w = UNITS[u] || customUnit(u) || [u || "piece", (u || "piece") + "s"]; return n == null || n === 1 ? w[0] : w[1]; }
  function isMeasure(u) { return !!MEASURES[u]; }
  // size = what's inside one: an amount with a unit (500 ml, 70 g, 32 inch, 128 GB) or a label (XL, 42, Large, Red)
  var SIZE_UNITS = [["Volume", ["ml", "cl", "l", "fl oz"]], ["Weight", ["mg", "mcg", "g", "kg", "oz", "lb"]], ["Length", ["mm", "cm", "m", "inch", "ft"]],
    ["Count", ["pcs", "tabs", "caps", "sheets"]], ["Tech", ["GB", "TB", "W", "mAh", "V"]], ["Other", ["label"]]];
  var SIZE_BASE = { ml: 1, cl: 10, l: 1000, "fl oz": 29.574, mg: 0.001, mcg: 0.000001, g: 1, kg: 1000, oz: 28.35, lb: 453.6, mm: 1, cm: 10, m: 1000, inch: 25.4, ft: 304.8,
    pcs: 1, tabs: 1, caps: 1, sheets: 1, gb: 1, tb: 1024, w: 1, mah: 1, v: 1 };
  var LABEL_ORDER = ["xxs", "xs", "s", "small", "m", "medium", "regular", "l", "large", "xl", "xxl", "2xl", "xxxl", "3xl", "4xl", "5xl", "family", "jumbo"];
  function sizeUnitKey(u) { var k = String(u || "").trim(); var low = k.toLowerCase(); var hit = null; SIZE_UNITS.forEach(function (g) { g[1].forEach(function (x) { if (x.toLowerCase() === low) hit = x; }); }); return hit; }
  function sizeLabel(z) {
    if (!z) return ""; if (z.label) return String(z.label);
    if (!z.n) return ""; var u = sizeUnitKey(z.unit) || String(z.unit || ""), n = +z.n;
    if (u === "l") return n + "L";
    if (u === "inch") return n + "\"";
    if (/^(pcs|tabs|caps|sheets|fl oz|ft)$/.test(u)) return n + " " + u;
    return n + u;
  }
  function sizeAmount(z) {
    if (!z) return 0;
    if (z.label) { var l = String(z.label).trim().toLowerCase(), i = LABEL_ORDER.indexOf(l); return i > -1 ? i + 1 : isNaN(parseFloat(l)) ? 0 : parseFloat(l); }
    return z.n ? +z.n * (SIZE_BASE[String(z.unit || "").toLowerCase()] || 1) : 0;
  }
  // "Pack of 12"; for measured goods the amount carries its unit: "Bag of 50 kg"
  function bulkLabel(b) { var w = unitWord(b.unit); return w.charAt(0).toUpperCase() + w.slice(1) + " of " + b.n + (b.of ? " " + unitWord(b.of, b.n) : ""); }
  // demo data: products that are sizes of one another until the merchant says otherwise
  var DEMO_UNITS = {};   // none since 28 Oct 2026 (the old size pair left with the Unilever demo store)
  var SIZE_TAIL = /\s*\(\s*(?:\d+(?:[.,]\d+)?\s*(?:ml|cl|l|ltr|litres?|liters?|g|gm|grams?|kg|kgs|oz|lbs?|inch(?:es)?|in|"|gb|tb|pcs|pieces?|tabs|sachets?|rolls?|ply)|x{0,3}[sml]|xx?l|\d*x?l)\s*\)\s*$/i;
  function stripSize(n) { var s = String(n || "").replace(SIZE_TAIL, ""); return s.trim() ? s : n; }
  function applyUnits() {
    var inv = readRaw("venco:inventory", {}) || {};
    Object.keys(CATALOG).forEach(function (id) { if (CATALOG[id].virtual) delete CATALOG[id]; });
    Object.keys(CATALOG).forEach(function (id) {
      var it = CATALOG[id], o = inv[id] || {}, d = DEMO_UNITS[id] || {};
      it.soldPer = UNITS[o.soldPer] || customUnit(o.soldPer) ? o.soldPer : "piece";
      it.size = o.size !== undefined ? (o.size && (o.size.n || o.size.label) ? o.size : null) : d.size || null;
      it.group = o.group !== undefined ? o.group || null : d.group || null;
      it.colour = o.colour && o.colour.name ? { name: String(o.colour.name), hex: o.colour.hex || "", kind: o.colour.kind || "Colour" } : null;   // kind: Colour, Flavour, Scent…   // 9 Dec 2026: colour options
      // options (11 Dec 2026), Office's variant rows: opts = this product's [{n, v, hex}], optDef = its group's options in order
      it.opts = Array.isArray(o.opts) ? o.opts.filter(function (r) { return r && r.n && r.v; }).slice(0, 5).map(function (r) { return { n: String(r.n), v: String(r.v), hex: r.hex || "" }; }) : null;
      it.optDef = Array.isArray(o.optDef) ? o.optDef.filter(function (x) { return x && x.n && Array.isArray(x.vals); }).slice(0, 5).map(function (x) { return { n: String(x.n), vals: x.vals.map(function (v) { return typeof v === "string" ? { v: v, hex: "" } : { v: String(v.v), hex: v.hex || "", ph: v.ph ? 1 : 0 }; }) }; }) : null;
      it.measure = isMeasure(it.soldPer) ? { min: +(o.measure && o.measure.min) || 1, step: +(o.measure && o.measure.step) || 1 } : null;
      var bulk = Array.isArray(o.bulk) ? o.bulk : (o.sellAs === "carton" || o.sellAs === "both") && o.carton && o.carton.units ? [{ unit: "carton", n: +o.carton.units, price: +o.carton.price }] : [];
      it.bulk = bulk.filter(function (b) { return b && +b.n >= 2 && +b.price > 0; }).slice(0, 2).map(function (b) { return { unit: b.unit, n: +b.n, price: +b.price, of: it.measure ? it.soldPer : null }; });
      it.singleOff = !it.measure && o.sellAs === "carton" && !Array.isArray(o.bulk) && it.bulk.length > 0;   // older "carton only" products
      // Size is one of its choices (11 Dec 2026): "Mama Lemon (1100ml)" reads as "Mama Lemon", the size comes from the chips
      if (it.group && it.optDef && it.optDef.some(function (d) { return /^size$/i.test(d.n) && d.vals.length > 1; })) it.name = stripSize(it.name);
    });
    Object.keys(CATALOG).forEach(function (id) {
      var it = CATALOG[id];
      (it.bulk || []).forEach(function (b, k) {
        var lbl = bulkLabel(b);
        CATALOG[id + "~b" + k] = { virtual: true, parent: id, per: b.n, bulkLabel: lbl, name: it.name + " · " + lbl, price: b.price, sid: it.sid, store: it.store, cat: it.cat, tab: it.tab,
          src: it.src, img: it.img, box: it.box, crop: it.crop, sched: it.sched, hidden: it.hidden, lowAt: 0, soldPer: b.unit,
          stock: it.stock != null ? Math.floor(it.stock / b.n) : null, available: it.available !== false && !it.hidden && !(it.stock != null && it.stock < b.n) };
      });
    });
  }
  // the sizes of a product (itself included), smallest first; [] when it has no size group
  function sizesOf(id) {
    var it = CATALOG[id]; if (!it || it.virtual || !it.group) return [];
    var g = Object.keys(CATALOG).filter(function (k) { var x = CATALOG[k]; return !x.virtual && !x.hidden && x.group === it.group && x.sid === it.sid; });
    var def = groupDef(g);
    if (def) {   // in the order the merchant set the options and their choices
      var rank = function (k) { return def.map(function (d) { var v = lc(valOf(k, d.n)), i = d.vals.map(function (x) { return lc(x.v); }).indexOf(v); return i < 0 ? 999 : i; }); };
      return g.sort(function (a, b) { var ra = rank(a), rb = rank(b); for (var i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i]; return 0; });
    }
    return g.sort(function (a, b) { var ca = CATALOG[a].colour ? CATALOG[a].colour.name : "", cb = CATALOG[b].colour ? CATALOG[b].colour.name : ""; return ca.localeCompare(cb) || sizeAmount(CATALOG[a].size) - sizeAmount(CATALOG[b].size); });
  }
  function lc(v) { return String(v || "").trim().toLowerCase(); }
  function groupDef(ids) { for (var i = 0; i < ids.length; i++) { var d = CATALOG[ids[i]].optDef; if (d && d.length) return d; } return null; }
  // a product's option rows; older products stand in with their colour and size
  function optsOf(id) {
    var it = CATALOG[id]; if (!it) return []; if (it.virtual) return optsOf(it.parent);
    if (it.opts && it.opts.length) return it.opts;
    var out = []; if (it.colour) out.push({ n: it.colour.kind || "Colour", v: it.colour.name, hex: it.colour.hex || "" }); if (it.size) out.push({ n: "Size", v: sizeLabel(it.size) });
    return out;
  }
  function valOf(id, n) { var r = optsOf(id).filter(function (x) { return lc(x.n) === lc(n); })[0]; return r ? r.v : ""; }
  // the options residents choose between: [{n, cur, vals: [{v, hex}]}], only options with two or more choices
  function optionsOf(id) {
    var g = sizesOf(id); if (g.length < 2) return [];
    var def = groupDef(g) || [], names = def.map(function (d) { return d.n; });
    g.forEach(function (k) { optsOf(k).forEach(function (r) { if (names.map(lc).indexOf(lc(r.n)) < 0) names.push(r.n); }); });
    return names.map(function (n) {
      var d = def.filter(function (x) { return lc(x.n) === lc(n); })[0], present = {}, vals = [];
      g.forEach(function (k) { var r = optsOf(k).filter(function (x) { return lc(x.n) === lc(n); })[0]; if (r && !present[lc(r.v)]) present[lc(r.v)] = r; });
      (d ? d.vals : []).forEach(function (v) { var r = present[lc(v.v)]; if (r) { vals.push({ v: r.v, hex: r.hex || v.hex || "", ph: v.ph ? 1 : 0 }); delete present[lc(v.v)]; } });
      Object.keys(present).forEach(function (k) { vals.push({ v: present[k].v, hex: present[k].hex || "" }); });
      return { n: n, cur: valOf(id, n), vals: vals, photos: vals.some(function (v) { return v.ph; }) };   // photos: each choice has its own photos (14 Dec 2026)
    }).filter(function (o) { return o.vals.length > 1; });
  }
  // the colours in a product's group, in order, each with the first option (product id) that has it
  function coloursOf(id) {
    var seen = {}, out = [];
    sizesOf(id).forEach(function (k) { var c = CATALOG[k].colour; if (!c) return; var key = c.name.toLowerCase(); if (!seen[key]) { seen[key] = 1; out.push({ name: c.name, hex: c.hex, kind: c.kind || "Colour", id: k }); } });
    return out;
  }
  // "Navy · L": what tells this option apart from the others in its group ("" when it has no group)
  function variantOf(id) {
    var it = CATALOG[id]; if (!it) return ""; if (it.virtual) return variantOf(it.parent);
    return optionsOf(id).map(function (o) { return o.cur; }).filter(Boolean).join(" · ");
  }
  // the name on a cart, order or packing-slip line: the product name plus its colour and size
  function lineName(id) { var it = CATALOG[id]; if (!it) return ""; var v = variantOf(id); return it.name + (v ? " · " + v : ""); }
  // measured products (kg, litre, metre, yard) are bought in steps from a minimum (3 kg, 4 kg…); everything else in whole units
  function stepOf(id) { var it = CATALOG[id]; return it && it.measure ? it.measure.step : 1; }
  function minOf(id) { var it = CATALOG[id]; return it && it.measure ? it.measure.min : 1; }
  function qtyText(id, q) { var it = CATALOG[id]; if (!it || !it.measure) return String(q); var n = Math.round(q * 100) / 100; return n + " " + unitWord(it.soldPer, n); }
  // the price with its unit where that helps: "/ kg", "/ litre", "/ bottle"; nothing for a plain piece or a bulk option
  function perText(id) { var it = CATALOG[id]; if (!it || it.virtual || !it.soldPer || it.soldPer === "piece") return ""; return "/ " + unitWord(it.soldPer); }
  // a group's prices for its card: null when it has no group or every variant costs the same
  function priceRange(id) {
    var ids = sizesOf(id).filter(function (k) { return CATALOG[k] && CATALOG[k].available !== false; }); if (ids.length < 2) return null;
    var ps = ids.map(function (k) { return CATALOG[k].price; }).filter(function (n) { return n > 0; }), lo = Math.min.apply(null, ps), hi = Math.max.apply(null, ps);
    return ps.length && lo !== hi ? { lo: lo, hi: hi } : null;
  }
  // lists show one card per size group: the smallest size that's visible
  function listed(id) { var it = CATALOG[id]; if (!it || it.virtual) return false; var z = sizesOf(id); return !z.length || z[0] === id; }

  /* Demo branches start with their own stock (venco:m:binv:<branch>) so the portal and the Resident App read the same
     numbers. Same formula the portal used before (merchant.js products(): seeded per product + branch, catalog.js
     VENCO_STOCK out → 0, low → 2–4). Only fills items with no stock on file; never overwrites the merchant's data. */
  function seedRng(seed) { var h = 2166136261; for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
  function seedBranchStock() {
    var all = allBiz(), defs = window.VENCO_STOCK || {};
    Object.keys(all).forEach(function (k) {
      var z = all[k]; if (!z || !z.branches) return;
      z.branches.forEach(function (b) {
        if (!b.demo || b.id === z.home) return;
        var key = "venco:m:binv:" + b.id, bi = readRaw(key, {}) || {}, ch = false;
        Object.keys(CATALOG).forEach(function (id) {
          var it = CATALOG[id]; if (it.sid !== z.home || it.virtual) return;
          var o = bi[id]; if (o && o.stock != null) return;
          var r = seedRng(id + b.id), def = defs[id], st = Math.round(8 + r() * 60);
          if (def === "out") st = 0; else if (def === "low") st = 2 + Math.round(r() * 2);
          bi[id] = Object.assign({}, o || {}, { stock: st }); ch = true;
        });
        if (ch) write(key, bi);
      });
    });
  }
  applyMerchant(); seedBranchStock(); applyBranchStock(); applyReserved(); applyStorefront(); applyUnits();
  /* Default stock status (catalog.js VENCO_STOCK) until the merchant edits the product (RES-010), and Flash Deal
     prices (VENCO_FLASH, RES-005): while a deal is live the discounted price is what the cart charges. */
  (function applyDefaults() {
    var d = window.VENCO_STOCK || {};
    Object.keys(d).forEach(function (id) { var p = CATALOG[id]; if (!p || p.overridden) return; if (d[id] === "out") p.available = false; else if (d[id] === "low") p.low = true; });
    var at = +readRaw("venco:r:flash:at", 0) || 0, now = Date.now();
    if (!at || now - at > 12 * 36e5) return;
    (window.VENCO_FLASH || []).forEach(function (x) {
      var p = CATALOG[x.id], ends = at + x.mins * 6e4; if (!p || ends <= now) return;
      p.dealWas = p.price; p.price = Math.round(p.price * (1 - x.off / 100)); p.dealEnds = ends; p.dealOff = x.off;
    });
  })();

  /* ---------- Item sales (merchant portal → Promotions → Item sales, 3 Nov 2026) ----------
     A merchant puts chosen products on sale for a window: kind "flash" (hours, countdown, optional quantity cap per
     item, feeds the Home Flash Deals rail) or "discount" (dates, sale price with the original struck through).
     Stored with the store's other promotions (venco:m:promos:<main store>) as
       { type: "sale", kind, name, starts, ends, active, items: [{ id, mode: "price"|"percent", value, qty, sold }] }.
     Units sold at a capped price are counted per sale in venco:m:sale-sold:<sale id> ({ itemId: n }) so the
     Resident App never rewrites the merchant's list. While a sale is live the Resident App charges the sale price
     (p.price), keeping the normal price as p.dealWas; the merchant portal and Venco Admin only see it as p.sale.
     Like codes and automatic discounts, sales reach residents only while Promotions is on (the portal preview). */
  var IN_ADMIN = /\/admin\//.test(location.pathname);
  function saleSeed(sid) {
    if (sid !== "unilever") return [];   // PricePally (store id kept from the old demo store)
    var a = readRaw("venco:m:sale-anchor", 0); if (!a) { a = Date.now(); try { localStorage.setItem("venco:m:sale-anchor", String(a)); } catch (e) {} }
    var t = new Date(a); t.setDate(t.getDate() + 1); t.setHours(0, 0, 0, 0);
    return [
      { id: "sale-flash-pantry", type: "sale", kind: "flash", name: "Pantry flash sale", active: true, starts: a - 40 * 6e4, ends: a + 6 * 36e5, seed: true,
        items: [{ id: "j-unilever-2", mode: "price", value: 19999, qty: 20, sold: 7 }, { id: "j-unilever-1", mode: "percent", value: 15, qty: 30, sold: 12 }, { id: "j-unilever-4", mode: "price", value: 2199, qty: 0, sold: 0 }] },
      { id: "sale-home-week", type: "sale", kind: "discount", name: "Home essentials week", active: true, starts: t.getTime(), ends: t.getTime() + 7 * 864e5 - 1, seed: true,
        items: [{ id: "rexm", mode: "percent", value: 10, qty: 0, sold: 0 }, { id: "rexw", mode: "price", value: 1099, qty: 0, sold: 0 }, { id: "j-unilever-3", mode: "price", value: 3499, qty: 0, sold: 0 }] }
    ];
  }
  // every item sale a store has (its saved list, or the demo seed until the portal has stored it)
  function salesOf(sid) {
    var l = readRaw("venco:m:promos:" + sid, null);
    var list = (l || []).filter(function (p) { return p && p.type === "sale"; });
    if (!readRaw("venco:m:sales-seeded:" + sid, false)) list = list.concat(saleSeed(sid).filter(function (x) { return !list.some(function (y) { return y.id === x.id; }); }));
    return list;
  }
  function saleState(p, now) { now = now || Date.now(); return p.ends && p.ends <= now ? "ended" : p.starts && p.starts > now ? "scheduled" : p.active === false ? "paused" : "live"; }
  function saleSold(p, itemId) { var extra = (readRaw("venco:m:sale-sold:" + p.id, {}) || {})[itemId] || 0, it = (p.items || []).filter(function (x) { return x.id === itemId; })[0]; return ((it && +it.sold) || 0) + extra; }
  function salePrice(it, base) { var v = +it.value || 0; return Math.round(it.mode === "percent" ? base * (1 - v / 100) : v); }
  function saleStores() { var ids = {}; Object.keys(CATALOG).forEach(function (id) { var p = CATALOG[id]; if (p && p.sid) ids[p.sid] = 1; }); return Object.keys(ids); }
  function saleSignature() {
    var now = Date.now(), on = true /* Promotions released 3 Nov 2026 */, sig = [];
    if (!on && !IN_PORTAL && !IN_ADMIN) return "";
    saleStores().forEach(function (sid) { salesOf(sid).forEach(function (p) { sig.push(p.id + ":" + saleState(p, now) + ":" + (p.items || []).map(function (it) { return it.qty && saleSold(p, it.id) >= it.qty ? "x" : ""; }).join("")); }); });
    return sig.join("|");
  }
  (function applySales() {
    var now = Date.now(), live = !IN_PORTAL && !IN_ADMIN && true /* Promotions released 3 Nov 2026 */;
    saleStores().forEach(function (sid) {
      salesOf(sid).forEach(function (sale) {
        var st = saleState(sale, now); if (st === "ended") return;
        (sale.items || []).forEach(function (it) {
          var p = CATALOG[it.id]; if (!p || it.id.indexOf("~") > -1) return;
          var base = p.dealWas || p.price, price = salePrice(it, base), sold = saleSold(sale, it.id), out = !!(it.qty && sold >= it.qty);
          if (!(price > 0 && price < base)) return;
          var info = { id: sale.id, kind: sale.kind, name: sale.name, state: st, starts: sale.starts, ends: sale.ends, price: price, base: base, off: Math.round((1 - price / base) * 100), qty: +it.qty || 0, sold: sold, soldOut: out };
          if (!p.sale || st === "live") p.sale = info;   // the portal and Admin see the live one first, else the next scheduled one
          if (!live || st !== "live") return;
          if (out) { p.saleSoldOut = info; return; }
          p.dealWas = base; p.price = price; p.dealOff = info.off; p.saleKind = sale.kind; p.saleId = sale.id; p.saleEnds = sale.ends; p.saleLeft = it.qty ? it.qty - sold : null;
          if (sale.kind === "flash") p.dealEnds = sale.ends; else delete p.dealEnds;
        });
      });
    });
  })();
  // a sale starting, ending or selling out while the page is open: reload once the picture changes (checked each minute)
  (function () {
    var sig = saleSignature();
    setInterval(function () { var n = saleSignature(); if (n !== sig) { sig = n; if (!IN_PORTAL && !IN_ADMIN && !/checkout/.test(location.pathname)) location.reload(); } }, 60000);
  })();
  // a resident order at a capped sale price counts toward that item's quantity
  function countSaleUnits(lines) {
    lines.forEach(function (x) {
      var p = x.item; if (!p || !p.saleId || p.saleLeft == null) return;
      var k = "venco:m:sale-sold:" + p.saleId, m = readRaw(k, {}) || {}; m[x.id] = (m[x.id] || 0) + Math.min(x.qty, p.saleLeft);
      try { localStorage.setItem(k, JSON.stringify(m)); } catch (e) {}
    });
  }

  /* ---------- Estates and coverage tiers (FRD RES-001, RES-002, RES-004, MER-004) ----------
     Every estate on the Venco network, placed on a simple km grid so distances can be worked out.
     A store's coverage is one of three tiers, set at onboarding (venco:m:settings:<sid>.coverage):
       single  — only its home estate, Swift delivery 15–30 min
       multi   — home estate + chosen estates within a fixed 10 km radius, Swift 30–45 min
       city    — every estate on the network, Scheduled 24–48 hr (+ optional Swift to estates within 10 km)
     What a resident sees everywhere (Home, category, search) follows the estate they're delivering to. */
  var ESTATES = [
    { id: "parkview", name: "Parkview Estate", area: "Ikoyi", x: 0, y: 0 },
    { id: "ikoyi-heights", name: "Ikoyi Heights", area: "Ikoyi", x: 1.5, y: 1 },
    { id: "banana-island", name: "Banana Island", area: "Ikoyi", x: 2, y: -1.5 },
    { id: "osborne", name: "Osborne Foreshore", area: "Ikoyi", x: -1, y: 2.5 },
    { id: "lekki-gardens", name: "Lekki Gardens Estate", area: "Lekki", x: 9, y: -2 },
    { id: "chevron", name: "Chevron Estate", area: "Lekki", x: 12, y: -3 },
    { id: "vgc", name: "Victoria Garden City", area: "Ajah", x: 19, y: -4 },
    { id: "gbagada", name: "Gbagada Phase 2", area: "Gbagada", x: -7, y: 7 },
    { id: "opebi", name: "Opebi Estate", area: "Ikeja", x: -5, y: 12 },
    { id: "omole", name: "Omole Phase 1", area: "Ikeja", x: -6, y: 14 },
    { id: "magodo", name: "Magodo GRA", area: "Ikeja", x: -8, y: 17 },
    { id: "allen-gardens", name: "Allen Gardens", area: "Ikeja", x: -5, y: 11.5 },
    // Victoria Island branch (PricePally) estates
    { id: "eko-atlantic", name: "Eko Atlantic", area: "Victoria Island", x: -3, y: -4.5 },
    { id: "1004-estate", name: "1004 Estate", area: "Victoria Island", x: -1, y: -1.5 },
    { id: "dolphin", name: "Dolphin Estate", area: "Ikoyi", x: 0.5, y: 2 },
    { id: "oniru", name: "Oniru Estate", area: "Victoria Island", x: 1.5, y: -2.5 }
  ];
  /* Business areas: stores in town (markets, plazas, high streets, commerce hubs) that deliver to nearby estates.
     Same km grid as ESTATES. An in-town store's coverage "home" is an area name instead of an estate name; residents
     still live in estates, so only estates can be delivered to. */
  var AREAS = [
    { id: "a-lekki-phase-1", name: "Lekki Phase 1 (Admiralty Way)", area: "Lekki", x: 5, y: -1.5 },
    { id: "a-ikate", name: "Lekki (Ikate)", area: "Lekki", x: 10.5, y: -2.5 },
    { id: "a-vi", name: "Victoria Island", area: "Victoria Island", x: -1.5, y: -2 },
    { id: "a-awolowo", name: "Ikoyi (Awolowo Road)", area: "Ikoyi", x: -0.5, y: 1 },
    { id: "a-allen", name: "Ikeja (Allen Avenue)", area: "Ikeja", x: -5.5, y: 11 },
    { id: "a-ikeja-gra", name: "Ikeja GRA", area: "Ikeja", x: -7, y: 12.5 },
    { id: "a-yaba", name: "Yaba", area: "Yaba", x: -4, y: 4.5 },
    { id: "a-surulere", name: "Surulere", area: "Surulere", x: -6.5, y: 2 },
    { id: "a-ajah", name: "Ajah", area: "Ajah", x: 20, y: -3 },
    { id: "a-maryland", name: "Maryland", area: "Maryland", x: -6.5, y: 8.5 },
    { id: "a-gbagada", name: "Gbagada", area: "Gbagada", x: -7.5, y: 6 },
    { id: "a-magodo", name: "Magodo", area: "Magodo", x: -8.5, y: 16 }
  ];
  var RADIUS_KM = 10, HOME_ESTATE = "Parkview Estate", FREE_AT = 10000;
  // Merchant rule (FRD MER-003/004 applied to stores in town): an in-town store delivers beyond a single estate, so it
  // can't go live without a CAC registration (RC or BN). Flip to false if in-town stores may go live on a personal ID.
  var INTOWN_NEEDS_CAC = true;
  var COVERAGE = {
    unilever: { tier: "multi", home: "Lekki Gardens Estate", estates: ["Lekki Gardens Estate", "Chevron Estate", "Parkview Estate", "Banana Island", "Ikoyi Heights"] },
    medplus: { tier: "multi", home: "Lekki Gardens Estate", estates: ["Lekki Gardens Estate", "Chevron Estate", "Parkview Estate", "Ikoyi Heights", "Banana Island"] },
    nestle: { tier: "single", home: "Parkview Estate" },
    cashncarry: { tier: "city", home: "Lekki Phase 1 (Admiralty Way)" },   // in town; booked-ahead (Scheduled) delivery, as in the Figma home (29 Nov 2026)
    cway: { tier: "city", home: "Omole Phase 1" },   // water and dispensers, booked ahead across Lagos (Scheduled)
    westcoast: { tier: "city", home: "Ikeja (Allen Avenue)", swift: true }   // in town
  };
  var TIER = {
    single: { label: "Single Estate", swift: "15–30 min" },
    multi: { label: "Multiple Estates", town: "Nearby estates", swift: "30–45 min" },
    city: { label: "Citywide", sched: "24–48 hr", swift: "30–45 min" }
  };
  function clean(name) { return String(name || "").replace(/,\s*Lagos$/i, "").trim().toLowerCase(); }
  function estateOnly(name) { var n = clean(name); return ESTATES.filter(function (e) { return e.name.toLowerCase() === n || e.id === n; })[0] || null; }
  function areaOf(name) { var n = clean(name); var a = AREAS.filter(function (x) { return x.name.toLowerCase() === n || x.id === n; })[0]; return a ? Object.assign({ kind: "area" }, a) : null; }
  function isArea(name) { return !estateOnly(name) && !!areaOf(name); }
  // an estate by name (unchanged), or else a business area, so a coverage "home" can be either
  function estateOf(name) { return estateOnly(name) || areaOf(name); }
  function distKm(a, b) { var A = estateOf(a), B = estateOf(b); if (!A || !B) return null; return Math.round(Math.hypot(A.x - B.x, A.y - B.y) * 10) / 10; }
  // estates within the fixed radius of a home (estate or area), nearest first: [{ name, area, km }]
  function nearEstates(home, km) {
    km = km == null ? RADIUS_KM : km; if (!estateOf(home)) return [];
    return ESTATES.filter(function (e) { return e.name !== home; }).map(function (e) { return { name: e.name, area: e.area, km: distKm(home, e.name) }; })
      .filter(function (e) { return e.km != null && e.km <= km; }).sort(function (a, b) { return a.km - b.km; });
  }
  // the area closest to a point on the grid (the simulated "Use my location")
  function nearestArea(x, y) { return AREAS.slice().sort(function (a, b) { return Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y); })[0]; }
  // what residents read for a tier: Estate Vendor · Nearby estates · Citywide
  function tierName(t, inTown) { return t === "city" ? TIER.city.label : t === "multi" ? (inTown ? TIER.multi.town : TIER.multi.label) : TIER.single.label; }
  function coverageOf(sid) {
    var st = readRaw("venco:m:settings:" + sid, {}) || {}, c = st.coverage || COVERAGE[sid];
    if (!c) { var est = (st.servedEstates || st.estates || [])[0]; c = { tier: "single", home: est || HOME_ESTATE }; }
    c = Object.assign({ estates: [] }, c);
    c.inTown = isArea(c.home);
    if (c.inTown && c.tier === "single") c.tier = "multi";                  // Single Estate doesn't apply in town
    if (c.tier === "multi") { var set = (c.inTown ? [] : [c.home]).concat(c.estates || []); c.estates = set.filter(function (e, i) { var d = distKm(c.home, e); return set.indexOf(e) === i && estateOnly(e) && d != null && d <= RADIUS_KM; }); }
    if (c.tier === "single") c.estates = [c.home];
    return c;
  }
  function currentEstate() { var a = readRaw("venco:address", null); var n = String(a && a.sub || HOME_ESTATE + ", Lagos").replace(/,\s*Lagos$/i, "").trim(); return estateOnly(n) ? estateOnly(n).name : n; }
  // Venco Admin → Estates & coverage can pause an estate (venco:a:estates meta[name].status "paused"): no store
  // delivers there until it's resumed, so residents get the "No stores deliver to … yet" state.
  function estatePaused(name) { var e = estateOnly(name), m = (readRaw("venco:a:estates", {}) || {}).meta || {}; return !!(e && m[e.name] && m[e.name].status === "paused"); }
  function serves(sid, estate) {
    estate = estate || currentEstate(); if (estatePaused(estate)) return false;
    var c = coverageOf(sid);
    if (c.tier === "city") return !!estateOnly(estate);
    if (c.estates.some(function (e) { return String(e).toLowerCase() === String(estate).toLowerCase(); })) return true;
    return !!branchServing(sid, estate);   // a business: any open branch that delivers there
  }
  // a business home: the open branch (main first) whose delivery estates include this estate, else null
  function branchServing(home, estate) {
    var z = bizFor(home); if (!z) return null; var est = clean(estate);
    var hit = z.branches.filter(branchOpen).filter(function (b) { return served(b, z).some(function (e) { return clean(e) === est; }); });
    hit.sort(function (a, b) { return (b.id === z.main) - (a.id === z.main); });
    return hit[0] || null;
  }
  // the branch an order to this estate would go to (the resident's own pick / nearest for their current estate)
  function destBranch(home, estate) {
    var z = bizFor(home); if (!z) return null;
    if (!estate || clean(estate) === clean(currentEstate())) { var id = branchFor(home); return z.branches.filter(function (b) { return b.id === id; })[0] || null; }
    return branchServing(home, estate);
  }
  // what delivery the store offers to this estate: { swift: "30–45 min" | null, sched: "24–48 hr" | null }
  function speedFor(sid, estate) {
    estate = estate || currentEstate(); var c = coverageOf(sid); if (!serves(sid, estate)) return { swift: null, sched: null };
    var db = destBranch(sid, estate); if (db && db.id !== sid) return { swift: TIER.multi.swift, sched: null };   // another branch delivers: nearby estates, Swift
    if (c.tier === "city") { var d = distKm(c.home, estate); return { swift: c.swift && d != null && d <= RADIUS_KM ? TIER.city.swift : null, sched: TIER.city.sched }; }
    return { swift: TIER[c.tier].swift, sched: null };
  }
  function storeDistance(sid, estate) {
    estate = estate || currentEstate(); var db = destBranch(sid, estate);
    if (db && db.id !== sid) { var d = distKm(branchArea(db), estate); if (d != null) return d; }   // measured from that branch
    return distKm(coverageOf(sid).home, estate);
  }
  function visibleStores(estate) { estate = estate || currentEstate(); return Object.keys(STORES).filter(function (k) { return !STORES[k].branchOnly && serves(k, estate); }); }
  function estates() {
    return ESTATES.map(function (e) {
      var local = Object.keys(STORES).filter(function (k) { return !STORES[k].branchOnly && coverageOf(k).home === e.name; }).length;
      return Object.assign({}, e, { local: local, stores: visibleStores(e.name).length, cityOnly: visibleStores(e.name).every(function (k) { return coverageOf(k).tier === "city"; }) });
    });
  }
  // the resident's home estate (default for location), and switching the delivery estate
  function homeEstate() { return readRaw("venco:r:home", HOME_ESTATE); }
  function setEstate(name, title) { var e = estateOnly(name); if (!e) return; write("venco:address", { title: title || e.name, sub: e.name + ", Lagos" }); document.dispatchEvent(new CustomEvent("estate:change", { detail: e.name })); }

  /* ---------- Stock status and restock alerts (FRD RES-010, RES-011) ---------- */
  function stockOf(id) { var it = CATALOG[id]; if (!it) return "out"; if (it.available === false) return "out"; if (it.stock != null && it.stock <= (it.lowAt || 5)) return "low"; return it.low ? "low" : "in"; }
  var RESTOCK = "venco:r:restock";
  function restockAlert(id, on) { var all = readRaw(RESTOCK, {}) || {}; if (on === undefined) return !!all[id]; if (on) all[id] = Date.now(); else delete all[id]; write(RESTOCK, all); return !!on; }

  /* ---------- Promo codes (FRD RES-016) ---------- */
  var PROMOS = {
    VENCO10: { type: "percent", value: 10, label: "10% off your items" },
    FREEDEL: { type: "freedel", label: "Free delivery" },
    WELCOME20: { type: "percent", value: 20, label: "20% off", expired: true }
  };
  /* Store promotions (merchant portal → Promotions): discount codes a resident enters at checkout, and automatic
     discounts that apply on their own. Read from the store's promotions list (venco:m:promos:<store>); a store that
     hasn't opened the portal yet uses the same starting offers the portal seeds. */
  function storePromos(sid) {
    var l = readRaw("venco:m:promos:" + sid, null);
    if (!l) l = STORES[sid] ? [{ type: "code", name: "WELCOME10", value: 10, kind: "percent", min: 3000, uses: 42, limit: 200, active: true, ends: Date.now() + 20 * 864e5 },
      { type: "discount", name: "Weekend Toiletries", value: 300, kind: "amount", min: 0, uses: 18, limit: 0, active: true, ends: Date.now() + 3 * 864e5 }] : [];
    var now = Date.now();
    return l.filter(function (p) { return p.type !== "ad" && p.active !== false && !(p.ends && p.ends < now) && !(p.starts && p.starts > now) && !(p.limit && p.uses >= p.limit); });
  }
  function storeCode(sid, c) { return storePromos(sid).filter(function (p) { return p.type === "code" && String(p.name).toUpperCase() === c; })[0] || null; }
  function asPromo(p, code) { return { code: code || p.name, type: p.kind === "percent" ? "percent" : "amount", value: +p.value || 0, min: +p.min || 0, store: true, label: p.kind === "percent" ? p.value + "% off" : naira(+p.value) + " off" }; }
  function promo() {
    var p = readRaw("venco:r:promo", null); if (!p) return null;
    if (PROMOS[p.code] && !PROMOS[p.code].expired) return Object.assign({ code: p.code }, PROMOS[p.code]);
    var sc = p.sid && p.sid === cartStore() ? storeCode(p.sid, p.code) : null;
    return sc ? asPromo(sc, p.code) : null;
  }
  // the store's Promotions page shows how often each offer was used
  function countPromoUse(sid, names) {
    var l = readRaw("venco:m:promos:" + sid, null); if (!l) return;
    var hit = false; l.forEach(function (p) { if (p.type !== "ad" && names.indexOf(p.name) > -1) { p.uses = (+p.uses || 0) + 1; hit = true; } });
    if (hit) write("venco:m:promos:" + sid, l);
  }
  function autoDiscount(sid, sub) {
    var best = null;
    storePromos(sid).forEach(function (p) {
      if (p.type !== "discount" || sub < (+p.min || 0)) return;
      var amt = p.kind === "percent" ? Math.round(sub * p.value / 100) : Math.min(+p.value || 0, sub);
      if (!best || amt > best.amount) best = { name: p.name, amount: amt, label: p.kind === "percent" ? p.value + "% off" : naira(+p.value) + " off" };
    });
    return best;
  }
  function applyPromo(code) {
    var c = String(code || "").trim().toUpperCase(); if (!c) return { ok: false, error: "Enter a promo code" };
    var p = PROMOS[c], sid = cartStore();
    if (!p) {
      var sc = sid && storeCode(sid, c);
      if (!sc) {
        var old = sid && (readRaw("venco:m:promos:" + sid, []) || []).filter(function (x) { return x.type === "code" && String(x.name).toUpperCase() === c; })[0];
        return { ok: false, error: old ? (old.limit && old.uses >= old.limit ? "That code has been fully used" : old.ends && old.ends < Date.now() ? "That code has expired" : "That code isn’t active right now") : "That code isn’t valid" + (sid ? " for " + ((STORES[sid] || {}).short || "this store") : "") };
      }
      var t = totals();
      if (sc.min && t.subtotal < sc.min) return { ok: false, error: "Spend " + naira(sc.min) + " or more to use " + c };
      write("venco:r:promo", { code: c, sid: sid }); emit(); return { ok: true, promo: asPromo(sc, c) };
    }
    if (p.expired) return { ok: false, error: "That code has expired" };
    write("venco:r:promo", { code: c }); emit(); return { ok: true, promo: Object.assign({ code: c }, p) };
  }
  function clearPromo() { try { localStorage.removeItem("venco:r:promo"); } catch (e) {} emit(); }

  /* ---------- Venco Wallet (FRD RES-015, RES-020) ---------- */
  var WALLET = "venco:r:wallet";
  function wallet() {
    var w = readRaw(WALLET, null);
    if (!w) { w = { balance: 25000, txns: [{ id: "tx-seed", type: "credit", amount: 25000, label: "Wallet top-up · Debit card", at: Date.now() - 6 * 864e5 }] }; write(WALLET, w); }
    var pend = read(ORDERS, []).filter(function (o) { return /wallet/i.test(o.payment || "") && ["new", "accepted", "packed", "rider_assigned"].indexOf(o.status) > -1; });
    w.pending = pend.reduce(function (s, o) { return s + ((o.totals && o.totals.total) || 0); }, 0);
    return w;
  }
  function walletMove(type, amount, label) {
    var w = wallet(); amount = Math.round(+amount || 0); if (amount <= 0) return false;
    if (type === "debit" && w.balance < amount) return false;
    w.balance += type === "credit" ? amount : -amount;
    w.txns.unshift({ id: "tx-" + Date.now().toString(36), type: type, amount: amount, label: label || "", at: Date.now() });
    delete w.pending; write(WALLET, w); document.dispatchEvent(new CustomEvent("wallet:change", { detail: w })); return true;
  }

  /* ---------- Verified badge (earned, set by Venco; MER-018) ---------- */
  // matches the portal: only Medplus meets every Venco Verified criterion in the demo data (merchant.js verifiedInfo)
  var VERIFIED_DEFAULT = { medplus: true };
  function isVerified(sid) { var v = readRaw("venco:m:verified:" + sid, null); return v ? v.on !== false : !!VERIFIED_DEFAULT[sid]; }

  /* ---------- Resident order stages (FRD RES-019) ----------
     The store's status (New → Packaging → Ready for pickup → Picked up → Delivered) shown to the resident as
     Placed → Accepted → Preparing → Out for delivery → Delivered. */
  var STAGES = ["Placed", "Accepted", "Preparing", "Out for delivery", "Delivered"];
  // Scheduled orders wait up to two days, so they get their own steps: confirmed by the store, then the delivery window opens
  var STAGES_SCHED = ["Placed", "Confirmed", "Delivery day", "Out for delivery", "Delivered"];
  function isSchedOrder(o) { return !!(o && (o.scheduled || (o.slot && o.slot.start))); }
  // Pickup orders (17 Oct 2026): the resident collects at the store with their order code, so there's no rider step
  var STAGES_PICK = ["Placed", "Accepted", "Preparing", "Ready for pickup", "Picked up"];
  function isPickup(o) { return !!o && o.fulfil === "pickup"; }
  function stagesFor(o) { return isPickup(o) ? STAGES_PICK : isSchedOrder(o) ? STAGES_SCHED : STAGES; }
  // The merchant sets the delivery day and time when confirming (o.deliverAt {start, end}); until then the 24–48 hour window applies.
  // open: when delivery day starts for this order (2 h before the set time, else the window's start); due: when it should be delivered by.
  function schedTimes(o) {
    var d = o && o.deliverAt, sl = o && o.slot;
    if (d && d.start) return { open: d.start - 2 * 3600000, due: d.end, set: true, start: d.start, end: d.end };
    return sl && sl.start ? { open: sl.start, due: sl.end, set: false, start: sl.start, end: sl.end } : null;
  }
  // Swift orders (portal rule, 11 Oct 2026): overdue when not delivered within 45 minutes of being placed
  var SWIFT_DUE_MIN = 45;
  function swiftDue(o) { return o && o.at ? o.at + SWIFT_DUE_MIN * 60000 : null; }
  function swiftLate(o) { return !!o && !isPickup(o) && !isSchedOrder(o) && !!o.at && Date.now() > swiftDue(o) && ["new", "accepted", "packed", "rider_assigned", "on_the_way"].indexOf(o.status) > -1; }
  function schedLate(o) { var t = schedTimes(o); return isSchedOrder(o) && t && t.due && Date.now() > t.due && ["new", "accepted", "packed", "rider_assigned", "on_the_way"].indexOf(o.status) > -1; }
  function stage(o) {
    var st = o && o.status || "new";
    if (isPickup(o)) {
      var k = { new: 0, accepted: 2, packed: 3, delivered: 4 }[st];
      var subP = { new: "Waiting for the store to accept", accepted: "The store is getting it ready", packed: "Waiting for you at the counter", delivered: "Picked up", rejected: "Declined by the store", cancelled: "Cancelled" }[st] || "";
      return { index: k == null ? -1 : k, label: k == null ? (st === "rejected" ? "Declined" : "Cancelled") : STAGES_PICK[k], sub: subP, ended: st === "rejected" || st === "cancelled", pickup: true, late: false };
    }
    if (isSchedOrder(o)) {
      var tt = schedTimes(o), open = !tt || Date.now() >= tt.open, j = { new: 0, accepted: open ? 2 : 1, packed: 2, rider_assigned: 2, on_the_way: 3, delivered: 4 }[st];
      var subS = { new: "Waiting for the store", accepted: open ? "Getting it ready" : tt && tt.set ? "Confirmed by the store" : "Confirmed by the store", packed: "Packed · waiting for the rider",
        rider_assigned: "Packed · the rider is on the way to the store", on_the_way: "Your rider has picked up your order", delivered: "Delivered", rejected: "Declined by the store", cancelled: "Cancelled" }[st] || "";
      if (schedLate(o) && st !== "on_the_way") subS = "The store has been told";
      return { index: j == null ? -1 : j, label: j == null ? (st === "rejected" ? "Declined" : "Cancelled") : STAGES_SCHED[j], sub: subS, ended: st === "rejected" || st === "cancelled", sched: true, late: schedLate(o) };
    }
    var i = { new: 0, accepted: 2, packed: 2, rider_assigned: 2, on_the_way: 3, delivered: 4 }[st];
    var late = swiftLate(o);
    var sub = { new: "Waiting for the store to accept", accepted: "The store is packing your order", packed: "Packed · waiting for the rider", rider_assigned: "Packed · the rider is on the way to the store", on_the_way: "Your rider has picked up your order", delivered: "Delivered", rejected: "Declined by the store", cancelled: "Cancelled" }[st] || "";
    if (late && st !== "on_the_way") sub = "The store has been told";
    return { index: i == null ? -1 : i, label: i == null ? (st === "rejected" ? "Declined" : "Cancelled") : STAGES[i], sub: sub, ended: st === "rejected" || st === "cancelled", late: late };
  }
  // Residents can cancel until the store accepts; a scheduled order stays cancellable until it's packed or its window opens
  function canCancel(o) {
    if (!o) return false;
    if (o.status === "new") return true;
    var t = schedTimes(o);
    return isSchedOrder(o) && o.status === "accepted" && !(t && Date.now() >= t.open);
  }
  // Is this store's order (or these bag lines) delivered on schedule for the current estate?
  // { sched, store: the store only offers Scheduled here, items: names of "Scheduled delivery only" items }
  function schedInfo(sid, ids) {
    var sp = speedFor(sid), set = read("venco:m:settings:" + sid, {}) || {}, st = STORES[sid] || {};
    var storeSched = !!(sp.sched && !sp.swift) || set.quick === false || (!!st.scheduled && set.quick !== true);
    var items = (ids || []).filter(function (id) { return CATALOG[id] && CATALOG[id].sid === sid && CATALOG[id].sched; }).map(function (id) { return CATALOG[id].name; });
    return { sched: storeSched || items.length > 0, store: storeSched, items: items, swift: sp.swift };
  }
  // estate gate code: created the moment an order is placed, valid for a few hours (Swift) or the booked slot (Scheduled)
  function gateFor(now, slot) {
    var code = String(100000 + Math.floor(Math.random() * 900000));
    return slot && slot.start ? { code: code, from: slot.start, to: slot.end } : { code: code, from: now, to: now + 4 * 3600e3 };
  }

  var FEES = { delivery: 1800, service: 800, discount: 0 };
  // Venco Admin → Commission & fees (venco:a:commission): the resident service fee and the free-delivery threshold
  (function () { var c = readRaw("venco:a:commission", null) || {}; if (+c.service >= 0 && c.service !== "" && c.service != null) FEES.service = +c.service; if (+c.freeFrom > 0) FREE_AT = +c.freeFrom; })();
  /* Self-delivery fee (merchant Storefront → Delivery, 26 Nov 2026): a store whose own riders deliver
     (venco:m:settings:<sid>.delivery "own") sets feeMode "flat" (deliveryFee), "region" (feeRegions by estate area)
     or "estate" (feeEstates). Missing entries fall back estate → region → flat → the standard fee.
     Orders delivered by a Venco partner keep the standard fee. Measured from the branch that delivers. */
  function deliveryFeeFor(sid, estate) {
    estate = estate || currentEstate(); var db = destBranch(sid, estate), k = db ? db.id : sid;
    var st = readRaw("venco:m:settings:" + k, null) || readRaw("venco:m:settings:" + sid, {}) || {};
    if (st.delivery !== "own") return FEES.delivery;
    var e = estateOnly(estate), ok = function (n) { return typeof n === "number" && n >= 0; };
    var m = st.feeMode, fe = st.feeEstates || {}, fr = st.feeRegions || {};
    // "rules" (2 Dec 2026, fees added one by one) and legacy "estate": the estate's own fee, then its region's, then the standard fee
    if ((m === "estate" || m === "rules") && e && ok(fe[e.name])) return fe[e.name];
    if ((m === "estate" || m === "region" || m === "rules") && e && ok(fr[e.area])) return fr[e.area];
    return ok(st.deliveryFee) ? st.deliveryFee : FEES.delivery;
  }
  // Minimum order for a resident's estate (2 Dec 2026): self-delivery stores can set one per estate or region next to the fee
  function minOrderFor(sid, estate) {
    estate = estate || currentEstate(); var db = destBranch(sid, estate), k = db ? db.id : sid;
    var st = readRaw("venco:m:settings:" + k, null) || readRaw("venco:m:settings:" + sid, {}) || {}, ok = function (n) { return typeof n === "number" && n >= 0; };
    var base = ok(st.minOrder) ? st.minOrder : 0; if (st.delivery !== "own") return base;
    var e = estateOnly(estate), me = st.minEstates || {}, mr = st.minRegions || {};
    if (e && ok(me[e.name])) return me[e.name];
    if (e && ok(mr[e.area])) return mr[e.area];
    return base;
  }
  /* Pickup: a store can let residents collect orders themselves (merchant setting venco:m:settings:<sid> pickup / pickupAddr /
     pickupNote; ready time = the store's Packing time, prepMins). Residents choose Delivery or Pickup per store at checkout
     (venco:r:fulfil {sid: "pickup"}). Pickup has no delivery fee, no rider and no gate pass. */
  var PICKUP_DEFAULT = { unilever: [{ id: "pp-main", name: "Lekki Phase 1", area: "Lekki Phase 1 (Admiralty Way)", addr: "12 Admiralty Way", note: "Collect at the customer service desk", on: true }],   // the portal's demo store (merchant.js writes the same)
    cashncarry: [
    { id: "pp-lekki", name: "Lekki Phase 1", area: "Lekki Phase 1 (Admiralty Way)", addr: "12 Admiralty Way", note: "Collect at the customer service desk", on: true },
    { id: "pp-vi", name: "Victoria Island", area: "Victoria Island", addr: "23 Adeola Odeku Street", note: "Pickup counter by the main entrance", on: true },
    { id: "pp-ikoyi", name: "Ikoyi", area: "Ikoyi (Awolowo Road)", addr: "41 Awolowo Road", note: "Ask at the front desk", on: false },
    // five more so the checkout shows "See all 8 locations · 7 open" and the searchable sheet (Figma 3483:6716 / 3483:7000)
    { id: "pp-yaba", name: "Yaba", area: "Yaba", addr: "280 Herbert Macaulay Way", note: "Pickup counter at the back", on: true },
    { id: "pp-surulere", name: "Surulere", area: "Surulere", addr: "15 Adeniran Ogunsanya Street", note: "Ask at customer service", on: true },
    { id: "pp-ikate", name: "Ikate", area: "Lekki (Ikate)", addr: "7 Elf Bus Stop Road", note: "Collect at the front desk", on: true },
    { id: "pp-ikeja", name: "Ikeja", area: "Ikeja (Allen Avenue)", addr: "54 Allen Avenue", note: "Pickup counter by the exit", on: true },
    { id: "pp-ajah", name: "Ajah", area: "Ajah", addr: "Abraham Adesanya Roundabout", note: "Ask at the front desk", on: true }
  ] };
  var FUL_KEY = "venco:r:fulfil", PT_KEY = "venco:r:pickpt";
  // every pickup location for a store, nearest first: { id, name, area, addr, note, on, km }; null when the store doesn't do pickup
  // a merchant with branches: every open branch that offers pickup (its Storefront switch) is a pickup location;
  // the order then goes to that branch. area: the AREAS / ESTATES name used for the distance.
  function branchArea(b) { var a = AREAS.filter(function (x) { return x.area === b.area || x.name === b.area; })[0] || ESTATES.filter(function (x) { return x.name === b.area; })[0]; return a ? a.name : b.area; }
  // Time to prepare is stored in days; hours are fractions of a day (2 h = 2/24). "2 hours", "1 day", "3 days"
  function leadText(d) {
    var h = Math.max(1, Math.round((+d || 1) * 24));
    if (h < 24 || h % 24) return h === 1 ? "1 hour" : h + " hours";
    var n = h / 24; return n === 1 ? "1 day" : n === 7 ? "1 week" : n === 14 ? "2 weeks" : n + " days";
  }
  // does this branch offer pickup? Its own setting, else the demo default for the business (the portal reads the same rule)
  function branchPickupOn(id, home) { var st = read("venco:m:settings:" + id, {}) || {}; return st.pickup != null ? !!st.pickup : !!PICKUP_DEFAULT[home]; }
  function branchPoints(z, sid) {
    return z.branches.filter(function (b) { return b.status === "active"; }).map(function (b) {
      var st = read("venco:m:settings:" + b.id, {}) || {};
      if (!branchPickupOn(b.id, sid)) return null;
      var paused = st.pauseUntil && new Date(st.pauseUntil).getTime() > Date.now();
      return { id: b.id, branch: true, name: b.area, area: branchArea(b), addr: st.address || b.address || "", note: st.pickupNote != null ? st.pickupNote : "Collect at the customer service desk",
        on: branchOpen(b) && st.open !== false && !paused, readyMins: +st.prepMins || 15 };
    }).filter(Boolean);
  }
  function pickupFor(sid) {
    var z = bizFor(sid);
    if (z) {
      var bp = branchPoints(z, sid).map(function (p) { return Object.assign(p, { km: distKm(p.area, currentEstate()) }); })
        .sort(function (a, b) { return (b.on !== false) - (a.on !== false) || (a.km == null ? 99 : a.km) - (b.km == null ? 99 : b.km); });
      if (!bp.some(function (p) { return p.on !== false; })) return null;
      var wb = (read(PT_KEY, {}) || {})[sid], cb = bp.filter(function (p) { return p.id === wb && p.on !== false; })[0] || bp[0];
      return { points: bp, chosen: cb, readyMins: cb.readyMins, branches: true };
    }
    var set = read("venco:m:settings:" + sid, {}) || {}, d = PICKUP_DEFAULT[sid];
    if (!(set.pickup != null ? !!set.pickup : !!d)) return null;
    var pts = (set.pickupPoints && set.pickupPoints.length ? set.pickupPoints : d || [{ id: "pp-main", name: (STORES[sid] || {}).short || "Store", area: coverageOf(sid).home, addr: "", note: "", on: true }])
      .map(function (p) { return Object.assign({}, p, { km: distKm(p.area, currentEstate()) }); })
      .sort(function (a, b) { return (b.on !== false) - (a.on !== false) || (a.km == null ? 99 : a.km) - (b.km == null ? 99 : b.km); });
    if (!pts.some(function (p) { return p.on !== false; })) return null;
    var want = (read(PT_KEY, {}) || {})[sid], chosen = pts.filter(function (p) { return p.id === want && p.on !== false; })[0] || pts[0];
    return { points: pts, chosen: chosen, readyMins: +set.prepMins || 15 };
  }
  function fulfilOf(sid) { return pickupFor(sid) && (read(FUL_KEY, {}) || {})[sid] === "pickup" ? "pickup" : "delivery"; }
  var DEFAULT_CART = { vas: 1, rexm: 1 }; // the two items the Figma cart shows
  var KEY = "venco:cart", ORDER = "venco:order", ORDERS = "venco:orders";

  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var cart = read(KEY, null);
  if (!cart || typeof cart !== "object") cart = Object.assign({}, DEFAULT_CART);
  Object.keys(cart).forEach(function (id) { if (!CATALOG[id] || !(cart[id] > 0)) delete cart[id]; });

  function norm(s) { return String(s || "").toLowerCase().replace(/<br\s*\/?>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); }
  function findId(text) {
    var t = norm(text);
    if (!t) return null;
    for (var id in CATALOG) { var n = norm(CATALOG[id].name); if (t === n || t.indexOf(n) > -1 || n.indexOf(t) > -1) return id; }
    // names split by a <br> read back without the space ("On-the-GoTable Water")
    var t2 = t.replace(/\s/g, "");
    for (var j in CATALOG) { var n2 = norm(CATALOG[j].name).replace(/\s/g, ""); if (t2 === n2 || t2.indexOf(n2) > -1 || n2.indexOf(t2) > -1) return j; }
    return null;
  }
  /* ---------- Closed for orders ----------
     A store (or every branch that could take the order) is closed when the merchant, in the portal:
       · switched it off          settings.open === false     → no reopening time ("Closed for now")
       · closed it for a holiday  settings.holidays covers today → reopens at the next opening after the closure
       · paused new orders        settings.pauseUntil > now    → back at that time
     closedInfo(sid) says why and when it reopens; residents can browse but not add, and checkout
     only accepts a scheduled slot after the reopening time (if the store offers scheduled delivery). */
  var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], DOWL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function p2(n) { return String(n).padStart(2, "0"); }
  function tm(ms) { var d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + (m ? ":" + p2(m) : "") + (h < 12 ? "am" : "pm"); }
  function daysFrom(ms) { var a = new Date(); a.setHours(0, 0, 0, 0); var b = new Date(ms); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); }
  function whenLong(ms) { var n = daysFrom(ms); return n <= 0 ? "at " + tm(ms) : n === 1 ? "tomorrow at " + tm(ms) : "on " + DOWL[new Date(ms).getDay()] + " at " + tm(ms); }
  function whenShort(ms) { var n = daysFrom(ms); return n <= 0 ? tm(ms) : n === 1 ? "tomorrow " + tm(ms) : DOW[new Date(ms).getDay()] + " " + tm(ms); }
  function dayKey(ms) { var d = new Date(ms); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
  // next opening time from the store's hours ([["Mon","08:00","21:00",true], …], Monday first)
  /* Holiday closures (merchant Storefront → Hours, 21 Oct 2026): settings.holidays = [{ from, to, note }] as YYYY-MM-DD,
     one day or a range. The older single settings.holiday / holidayNote still counts. */
  function closuresOf(st) {
    var l = (st && st.holidays || []).slice();
    if (st && st.holiday && !l.some(function (c) { return c.from <= st.holiday && st.holiday <= (c.to || c.from); })) l.push({ from: st.holiday, to: st.holiday, note: st.holidayNote || "" });
    return l.filter(function (c) { return c && c.from; }).map(function (c) { return { from: c.from, to: c.to && c.to >= c.from ? c.to : c.from, note: c.note || "" }; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; });
  }
  // a branch's settings with the business-wide closures (set once at the main branch: settings.bizHolidays) folded in
  function mainFor(id) { var all = allBiz(); for (var k in all) { var z = all[k]; if (z && (z.home === id || (z.branches || []).some(function (b) { return b.id === id; }))) return z.home; } return id; }
  function settingsWithBiz(id) {
    var st = readRaw("venco:m:settings:" + id, {}) || {}, home = mainFor(id), hs = home === id ? st : (readRaw("venco:m:settings:" + home, {}) || {});
    var biz = (hs.bizHolidays || []).map(function (c) { return { from: c.from, to: c.to, note: c.note, all: true }; });
    return biz.length ? Object.assign({}, st, { holidays: (st.holidays || []).concat(biz) }) : st;
  }
  function closureOn(st, ms) { var k = dayKey(ms); return closuresOf(st).filter(function (c) { return c.from <= k && k <= c.to; })[0] || null; }
  function dayEnd(key) { var p = key.split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 23, 59, 59, 999).getTime(); }
  // next opening time from the store's hours ([["Mon","08:00","21:00",true], …], Monday first), skipping holiday closures
  function nextOpening(st, from) {
    var H = st.hours; if (!H || !H.length) return null;
    for (var i = 0; i < 60; i++) {
      var d = new Date(from); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
      var h = H[(d.getDay() + 6) % 7]; if (!h || h[3] === false || !h[1]) continue;
      if (closureOn(st, d.getTime())) continue;
      var t = String(h[1]).split(":"); d.setHours(+t[0] || 0, +t[1] || 0);
      if (d.getTime() > from) return d.getTime();
    }
    return null;
  }
  // a time that lands on a closure moves to the store's next opening after it (scheduled windows, pickup ready times)
  function afterClosures(sid, t) {
    var st = settingsWithBiz(sid), c = closureOn(st, t);
    return c ? (nextOpening(st, dayEnd(c.to)) || dayEnd(c.to) + 1 + 8 * 3600e3) : t;
  }
  // the next closure starting within `days` (for an early heads-up on the store page)
  function upcomingClosure(sid, days) {
    var st = settingsWithBiz(sid), today = dayKey(Date.now()), lim = dayKey(Date.now() + (days || 14) * 864e5);
    return closuresOf(st).filter(function (c) { return c.from > today && c.from <= lim; })[0] || null;
  }
  // Storefront → Visibility → schedule a pause (21 Oct 2026): settings.pauseNext = { from, until } (local date-times).
  // When `from` arrives it becomes the ordinary pause (pauseUntil), so every screen that knows "paused" just works.
  function pauseDue() {
    var now = Date.now(), keys = [];
    try { for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch (e) { return; }
    keys.forEach(function (k) {
      if (!/^venco:m:settings:/.test(k)) return;
      var st = readRaw(k, null), n = st && st.pauseNext; if (!n || !n.from) return;
      var f = new Date(n.from).getTime(), u = new Date(n.until).getTime(); if (f > now) return;
      if (u > now && st.open !== false) { st.pauseUntil = n.until; st.pausedAt = f; }
      delete st.pauseNext;
      try { localStorage.setItem(k, JSON.stringify(st)); } catch (e) {}
    });
  }
  pauseDue();
  function unitState(id) {
    var st = settingsWithBiz(id), now = Date.now();
    if (st.open === false) return { closed: true, why: "closed", at: null, st: st };
    var hc = closureOn(st, now);
    if (hc) { var e = dayEnd(hc.to); return { closed: true, why: "holiday", note: hc.note, until: hc.to, at: nextOpening(st, e) || e + 1 + 8 * 3600e3, st: st }; }   // no hours on file: 8am the day after
    var pu = st.pauseUntil ? new Date(st.pauseUntil).getTime() : 0;
    if (pu > now) return { closed: true, why: "paused", at: pu, st: st };
    return { closed: false, st: st };
  }
  function closedInfo(sid) {
    if (!sid) return null;
    var z = bizFor(sid), u;
    if (z) {
      var act = z.branches.filter(function (b) { return b.status === "active"; });
      if (act.some(function (b) { return !unitState(b.id).closed; })) return null;
      var ss = act.map(function (b) { return unitState(b.id); }).sort(function (a, b) { return (a.at || Infinity) - (b.at || Infinity); });
      u = ss[0] || { closed: true, why: "closed", at: null, st: readRaw("venco:m:settings:" + sid, {}) || {} };
    } else { u = unitState(sid); if (!u.closed) return null; }
    var st = u.st || {}, name = (STORES[sid] || {}).short || (STORES[sid] || {}).name || "This store";
    u.sid = sid; u.name = name;
    u.sched = !!u.at && st.scheduled !== false;                    // can book a slot for after it reopens
    u.tag = u.at ? "Opens " + whenShort(u.at) : "Closed";
    u.when = u.at ? whenLong(u.at) : "";
    u.title = u.why === "holiday" ? (u.until && u.until !== dayKey(Date.now()) ? "Closed for the holiday" : "Closed today") + (u.note ? " · " + u.note : "") : u.why === "paused" ? "Not taking orders right now" : "Closed for orders";
    u.line = u.why === "holiday" ? "Opens again " + u.when + ". You can still browse and plan your order."
      : u.why === "paused" ? "The store is catching up and will be back " + u.when + ". You can still browse and plan your order."
      : "The store has stopped taking orders for now and hasn’t said when it’ll reopen. You can still browse.";
    return u;
  }
  function branchOpen(b) { return b.status === "active" && !unitState(b.id).closed; }
  function storeClosed(sid) { return !!closedInfo(sid); }
  var NOTIFY = "venco:r:notify-open";
  function notifyOpen(sid, on) { var all = readRaw(NOTIFY, {}) || {}; if (on === undefined) return !!all[sid]; if (on) all[sid] = Date.now(); else delete all[sid]; try { localStorage.setItem(NOTIFY, JSON.stringify(all)); } catch (e) {} return !!on; }
  function naira(n) { return "₦" + Math.round(n).toLocaleString("en-US"); }

  function cartStore() { var ids = Object.keys(cart).filter(function (id) { return cart[id] > 0 && CATALOG[id]; }); return ids.length ? CATALOG[ids[0]].sid : null; }
  // RES-012: a cart holds one store's items. Adding from another store asks: clear and add, or keep the current cart.
  function conflictSheet(id, n, done) {
    var cur = STORES[cartStore()] || {}, nxt = STORES[CATALOG[id].sid] || {};
    var w = document.createElement("div"); w.className = "vs-sheet-wrap"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", "Start a new cart?");
    w.innerHTML = '<div class="vs-scrim" data-x></div><section class="vs-sheet"><i class="vs-handle"></i>' +
      '<h2>Start a new cart?</h2><p>Your cart has items from <b>' + esc(cur.short || cur.name || "another store") + '</b>. You can only order from one store at a time, so adding this item from <b>' + esc(nxt.short || nxt.name || "this store") + '</b> will clear your current cart.</p>' +
      '<button type="button" class="vs-btn dark" data-clear>Clear cart and add</button><button type="button" class="vs-btn ghost" data-x>Keep current cart</button></section>';
    (document.querySelector("main") || document.body).appendChild(w);
    w.addEventListener("click", function (e) {
      if (e.target.closest("[data-clear]")) { cart = {}; cart[id] = n; emit(); w.remove(); toast("New cart · " + CATALOG[id].name.split(" ").slice(0, 3).join(" ")); if (done) done(true); }
      else if (e.target.closest("[data-x]")) { w.remove(); if (done) done(false); }
    });
  }
  function lines() { return Object.keys(cart).filter(function (id) { return cart[id] > 0; }).map(function (id) { return { id: id, qty: cart[id], item: CATALOG[id] }; }); }
  function totals(list) {
    list = list || lines();
    var sub = 0, count = 0;
    list.forEach(function (l) { sub += Math.round(l.qty * l.item.price); count += l.item.measure ? 1 : l.qty; });   // 3 kg of gas is one item
    var has = count > 0, p = promo();
    var sids = []; list.forEach(function (l) { var k = l.item.sid || "unilever"; if (sids.indexOf(k) < 0) sids.push(k); });
    var pickup = sids.length > 0 && sids.every(function (k) { return fulfilOf(k) === "pickup"; });   // nothing to deliver, no delivery fee
    // free delivery once the subtotal reaches ₦10,000 (RES-013), or with a free-delivery code (RES-016)
    var fee = sids.length ? deliveryFeeFor(sids[0]) : FEES.delivery;   // the store's own fee when it delivers itself
    var free = sub >= FREE_AT || !!(p && p.type === "freedel"), delivery = free || pickup ? 0 : fee;
    if (p && p.min && sub < p.min) p = null;   // a store code with a minimum stops applying if the cart drops below it
    var code = has && p ? (p.type === "percent" ? Math.round(sub * p.value / 100) : p.type === "amount" ? Math.min(p.value, sub) : 0) : 0;
    var auto = has ? autoDiscount(cartStore(), sub) : null, disc = Math.min(sub, code + (auto ? auto.amount : 0));
    return { subtotal: sub, count: count, lines: list.length, delivery: delivery, pickup: pickup, deliveryWas: fee, freeDelivery: free,
      freeAt: FREE_AT, toFree: Math.max(0, FREE_AT - sub), service: FEES.service, promo: p, codeDiscount: code, auto: auto,
      discount: disc, total: has ? sub + delivery + FEES.service - disc : 0,
      totalNoDiscount: has ? sub + delivery + FEES.service : 0 };
  }

  function emit() {
    // a cart becomes a "draft" the moment the first item goes into an empty cart (RES-006)
    var n = Object.keys(cart).length;
    if (!n) { try { localStorage.removeItem("venco:cart:at"); } catch (e) {} } else if (!read("venco:cart:at", null)) write("venco:cart:at", Date.now());
    write(KEY, cart);
    document.dispatchEvent(new CustomEvent("cart:change", { detail: totals() }));
    paintBadges();
  }
  /* Marketplace categories (28 Oct 2026, Venco's live list): one source of truth for the Resident App, the Merchant
     Portal and Venco Admin. The eight live ones in the home-grid order, each with its default Venco commission (Admin →
     Commission & fees can change a category's rate or a store's own rate); everything else is "Coming soon". */
  var CATEGORIES = [
    { key: "groceries", name: "Groceries", rate: 0.06, live: true }, { key: "electronics", name: "Electronics", rate: 0.04, live: true },
    { key: "pharmacy", name: "Pharmacy", rate: 0.07, live: true }, { key: "baby", name: "Baby & Kids", rate: 0.09, live: true },
    { key: "drinks", name: "Drinks", rate: 0.07, live: true }, { key: "beauty", name: "Health & Beauty", rate: 0.08, live: true },
    { key: "gadgets", name: "Gadgets", rate: 0.03, live: true }, { key: "home", name: "Home & Living", rate: 0.08, live: true },
    { key: "gas", name: "Gas", rate: null, live: false }, { key: "fashion", name: "Fashion", rate: null, live: false },
    { key: "bakery", name: "Bakery", rate: null, live: false }, { key: "other", name: "Others", rate: null, live: false },
    { key: "services", name: "Services", rate: null, live: false }
  ];
  var CAT_ALIAS = { "health & beauty": "beauty", "health and beauty": "beauty", beauty: "beauty", "baby & kids": "baby", "baby and kids": "baby", "home & living": "home", "home and living": "home", living: "home", others: "other", "other": "other" };
  function catByKey(k) { return CATEGORIES.filter(function (c) { return c.key === k; })[0] || null; }
  function catByName(n) { var l = String(n || "").toLowerCase().trim(); return catByKey(CAT_ALIAS[l] || l) || CATEGORIES.filter(function (c) { return c.name.toLowerCase() === l; })[0] || null; }
  function rateForCat(x) { var c = catByKey(x) || catByName(x); return c && c.rate != null ? c.rate : null; }

  var S = {
    salesOf: salesOf, saleState: saleState, saleSold: saleSold, salePrice: salePrice, saleSeed: saleSeed,
    CATEGORIES: CATEGORIES, catByKey: catByKey, catByName: catByName, rateForCat: rateForCat,
    catalog: CATALOG, stores: STORES, src: src, fees: FEES, naira: naira, findId: findId, storeClosed: storeClosed, closedInfo: closedInfo, closuresOf: closuresOf, closureOn: closureOn, settingsWithBiz: settingsWithBiz, afterClosures: afterClosures, upcomingClosure: upcomingClosure, dayKey: dayKey, notifyOpen: notifyOpen,
    // estates + coverage (RES-001/002/004)
    ESTATES: ESTATES, AREAS: AREAS, TIER: TIER, RADIUS_KM: RADIUS_KM, INTOWN_NEEDS_CAC: INTOWN_NEEDS_CAC, estates: estates, estateOf: estateOf, deliveryFeeFor: deliveryFeeFor, minOrderFor: minOrderFor, estateOnly: estateOnly, areaOf: areaOf, isArea: isArea, nearEstates: nearEstates, nearestArea: nearestArea, tierName: tierName, distKm: distKm, coverageOf: coverageOf, serves: serves, speedFor: speedFor,
    storeDistance: storeDistance, visibleStores: visibleStores, currentEstate: currentEstate, homeEstate: homeEstate, setEstate: setEstate, preview: preview,
    // stock, alerts, promos, wallet, verified, stages
    stockOf: stockOf, restockAlert: restockAlert, PROMOS: PROMOS, promo: promo, applyPromo: applyPromo, clearPromo: clearPromo, FREE_AT: FREE_AT,
    wallet: wallet, walletCredit: function (a, l) { return walletMove("credit", a, l); }, walletDebit: function (a, l) { return walletMove("debit", a, l); },
    BIZ_DEFAULTS: BIZ_DEFAULTS, isVerified: isVerified, STAGES: STAGES, STAGES_SCHED: STAGES_SCHED, STAGES_PICK: STAGES_PICK, isPickup: isPickup, pickupFor: pickupFor, fulfilOf: fulfilOf,
    setPickPoint: function (sid, id) { var m = read(PT_KEY, {}) || {}; m[sid] = id; write(PT_KEY, m); emit(); },
    setFulfil: function (sid, mode) { var m = read(FUL_KEY, {}) || {}; if (mode === "pickup") m[sid] = "pickup"; else delete m[sid]; write(FUL_KEY, m); emit(); },
    stagesFor: stagesFor, stage: stage, canCancel: canCancel, schedInfo: schedInfo, schedTimes: schedTimes, isSchedOrder: isSchedOrder, cartStore: function () { return cartStore(); },
    decorate: function () { shutAll(); },   // re-mark closed stores after a page redraws its lists
    draft: function () { var l = lines(); if (!l.length) return null; return { count: totals().count, lines: l.length, at: read("venco:cart:at", Date.now()), sid: cartStore(), store: (STORES[cartStore()] || {}).short || "" }; },
    // most recent completed order, for zero-tap reorder (RES-007); null when there's no history
    lastOrder: function () { return read(ORDERS, []).filter(function (o) { return o.status === "delivered"; }).sort(function (a, b) { return b.at - a.at; })[0] || null; },
    // replace the cart with an earlier order's items (reorder)
    reorder: function (o) { if (!o || !o.lines) return false; cart = {}; o.lines.forEach(function (x) { if (CATALOG[x.id] && CATALOG[x.id].available !== false) cart[x.id] = x.qty; }); emit(); return Object.keys(cart).length > 0; },
    branchFor: branchFor, branchesOf: branchesOf, branchSheet: branchSheet, branchPickupOn: branchPickupOn, leadText: leadText, chooseBranch: function (home, id) { write("venco:r:branch:" + home, id || null); applyMerchant(); applyBranchStock(); applyReserved(); applyUnits(); },
    get: function (id) { return cart[id] || 0; },
    set: function (id, q) { if (!CATALOG[id]) return; if (q > 0) cart[id] = q; else delete cart[id]; emit(); },
    add: function (id, n, opts) {
      if (!CATALOG[id]) return false;
      var shut = closedInfo(CATALOG[id].sid);
      if (shut) { toast(shut.name + " is closed" + (shut.at ? " · opens " + whenShort(shut.at) : "")); return false; }
      if (CATALOG[id].available === false) { toast((CATALOG[id].hidden ? "No longer available · " : "Out of stock · ") + CATALOG[id].name.split(" ").slice(0, 3).join(" ")); return false; }
      // one store per cart (RES-012): adding from another store asks first
      var other = cartStore(); if (other && other !== CATALOG[id].sid) { conflictSheet(id, n || 1, opts && opts.done); return false; }
      cart[id] = (cart[id] || 0) + (n || 1); emit(); return true;
    },
    remove: function (id) { delete cart[id]; emit(); },
    clear: function () { cart = {}; emit(); },
    reset: function () { cart = Object.assign({}, DEFAULT_CART); emit(); },
    lines: lines, totals: totals,
    // Delivery address picked on delivery-address.html or in the checkout sheet; shown on home and checkout.
    address: function (a) { if (a) write("venco:address", a); return read("venco:address", null) || { title: "Block C, Flat 4", sub: "Parkview Estate, Lagos" }; },
    // Placing an order snapshots the cart for the tracking / order screens, then empties it.
    // Every placed order also joins venco:orders (one order per store), which the merchant portal works from.
    // Venco Admin → Residents can block ordering (venco:a:residents[name].blocked); the demo resident is Samuel Okafor
    orderingPaused: function () { var b = (readRaw("venco:a:residents", {}) || {})["Samuel Okafor"]; return !!(b && b.blocked); },
    placeOrder: function (payment) {
      var l = lines(); if (!l.length) return null;
      // Venco Admin → Residents can block ordering (venco:a:residents[name].blocked)
      if (S.orderingPaused()) { toast("Ordering is paused on your account · contact Venco Support"); return null; }
      // never record a wallet payment the balance can't cover
      if (/wallet/i.test(payment || "Venco Wallet") && wallet().balance < totals().total) { toast("Not enough in your wallet · fund it first"); return null; }
      var now = Date.now(), all = read(ORDERS, []), addr = S.address(), bySid = {};
      var plan = (window.VencoDelivery && window.VencoDelivery.plan()) || read("venco:dplan", {}) || {};
      l.forEach(function (x) { var sid = x.item.sid || "unilever"; (bySid[sid] = bySid[sid] || []).push(x); });
      var first = null;
      Object.keys(bySid).forEach(function (sid) {
        var part = bySid[sid], t = totals(part);
        var maxN = all.reduce(function (m, x) { var n = +(String(x.id || "").replace(/\D/g, "")) || 0; return Math.max(m, n); }, 1100);
        var ord = { id: "VE-" + String(maxN + 1).padStart(5, "0"), sid: branchFor(sid), home: sid, at: now,
          lines: part.map(function (x) { var l = { id: x.id, qty: x.qty, name: lineName(x.id) || x.item.name, price: x.item.price }; var vv = variantOf(x.id); if (vv) l.variant = vv; if (x.item.saleId) { l.was = x.item.dealWas; l.sale = x.item.saleKind === "flash" ? "Flash sale" : "Sale"; } else if (x.item.dealWas > x.item.price) l.was = x.item.dealWas;   /* Flash Deals (VENCO_FLASH) keep their original price too, so savings survive the deal ending */ return l; }),   // price paid (a sale price when one was live)
          totals: t, payment: payment || "Venco Wallet", address: addr,
          customer: { name: "Samuel Okafor", unit: addr.title, estate: String(addr.sub || "").replace(/,\s*Lagos$/i, ""), phone: "0803 555 0142" },
          code: String(1000 + Math.floor(Math.random() * 9000)), status: "new", history: [{ status: "new", at: now }] };
        // delivery code: the resident's own, given to the rider at the door to confirm delivery (never shown to the store)
        if (fulfilOf(sid) !== "pickup") ord.deliveryCode = String(1000 + Math.floor(Math.random() * 9000));
        if (plan[sid] && plan[sid].start) { ord.slot = { start: plan[sid].start, end: plan[sid].end, window: !!plan[sid].window }; ord.scheduled = true; }
        try { var dn = JSON.parse(sessionStorage.getItem("venco:r:ck-note") || "null"); if (dn) ord.note = (dn.picks || []).concat(dn.text ? [dn.text] : []).join(" · "); } catch (e) {}   // delivery instructions from Checkout
        if (fulfilOf(sid) === "pickup") {                                     // collected at the store: no slot, no gate pass
          var pk = pickupFor(sid), c = pk.chosen; if (c.branch) ord.sid = c.id;   /* picked up at a branch: that branch handles it */ ord.fulfil = "pickup"; ord.pickup = { id: c.id, name: c.name, area: c.area, addr: c.addr, note: c.note || "", readyMins: pk.readyMins }; var rf = window.VencoDelivery && window.VencoDelivery.pickReady ? window.VencoDelivery.pickReady()[sid] : null; if (rf) { ord.pickup.readyAt = rf; ord.readyBy = rf; }   // scheduled items / closed store: ready later delete ord.slot; delete ord.scheduled;
        } else ord.gate = gateFor(now, ord.slot);                                   // RES-017: automatic, no resident action
        ord.distanceKm = storeDistance(sid, ord.customer.estate);
        if (t.promo) ord.promo = t.promo.code;
        if (t.auto) ord.autoDiscount = t.auto.name;
        countPromoUse(sid, [t.promo && t.promo.store ? t.promo.code : null, t.auto ? t.auto.name : null]);
        all.unshift(ord); if (!first) first = ord;
      });
      write(ORDERS, all); countSaleUnits(l);
      if (/wallet/i.test(payment || "Venco Wallet")) walletMove("debit", Object.keys(bySid).reduce(function (s, k) { return s + totals(bySid[k]).total; }, 0), "Order " + first.id + " · " + (first.lines[0] ? CATALOG[first.lines[0].id].store : ""));
      try { localStorage.removeItem("venco:r:promo"); } catch (e) {}
      var o = { id: first.id, lines: l.map(function (x) { return { id: x.id, qty: x.qty }; }), payment: payment || "Venco Wallet", at: now };
      write(ORDER, o); try { localStorage.removeItem("venco:dplan"); localStorage.removeItem(FUL_KEY); localStorage.removeItem(PT_KEY); } catch (e) {} cart = {}; emit(); return o;
    },
    orders: function () { return read(ORDERS, []); },
    updateOrder: function (id, patch) {
      var all = read(ORDERS, []), o = all.filter(function (x) { return x.id === id; })[0]; if (!o) return null;
      if (patch.status && patch.status !== o.status) (o.history = o.history || []).push({ status: patch.status, at: Date.now(), note: patch.note || "" });
      Object.assign(o, patch); write(ORDERS, all);
      document.dispatchEvent(new CustomEvent("orders:change", { detail: o })); return o;
    },
    latestOrder: function () { var id = (read(ORDER, {}) || {}).id; return read(ORDERS, []).filter(function (x) { return x.id === id; })[0] || null; },
    swiftDue: swiftDue, swiftLate: swiftLate,
    refresh: function () { applyMerchant(); applyBranchStock(); applyReserved(); applyStorefront(); applyUnits(); },
    // selling units, sizes and bulk options
    UNITS: UNITS, UNIT_GROUPS: UNIT_GROUPS, SIZE_UNITS: SIZE_UNITS, sizeUnitKey: sizeUnitKey, BULK_UNITS: BULK_UNITS, unitWord: unitWord, customUnit: customUnit, isMeasure: isMeasure, sizeLabel: sizeLabel, coloursOf: coloursOf, optionsOf: optionsOf, optsOf: optsOf, valOf: valOf, variantOf: variantOf, lineName: lineName, priceRange: priceRange, sizeAmount: sizeAmount, bulkLabel: bulkLabel, sizesOf: sizesOf, listed: listed, stepOf: stepOf, minOf: minOf, qtyText: qtyText, perText: perText,
    order: function () {
      var o = read(ORDER, null);
      var src = o && o.lines && o.lines.length ? o.lines : Object.keys(DEFAULT_CART).map(function (id) { return { id: id, qty: DEFAULT_CART[id] }; });
      var l = src.filter(function (x) { return CATALOG[x.id]; }).map(function (x) { return { id: x.id, qty: x.qty, item: CATALOG[x.id] }; });
      return { lines: l, totals: totals(l), payment: (o && o.payment) || "Venco Wallet" };
    },
    // A thumbnail that keeps the design's crop, fitted inside a size × size square.
    thumb: function (id, size) {
      var it = CATALOG[id]; size = size || 40;
      if (!it.box) return '<span class="vs-thumb" style="width:' + size + 'px;height:' + size + 'px"><img alt="" src="' + src(it) + '" style="position:static;width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply"></span>';
      var r = it.box[0] / it.box[1], w = r >= 1 ? size : size * r, h = r >= 1 ? size / r : size;
      return '<span class="vs-thumb" style="width:' + w.toFixed(2) + 'px;height:' + h.toFixed(2) + 'px"><img alt="" src="' + src(it) + '" style="' + it.crop + '"></span>';
    },
    toast: toast
  };
  window.VencoStore = S;

  /* ---- Toast (same look as the store screens' toast) ---- */
  var toastEl, toastT;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "vs-toast"; toastEl.setAttribute("role", "status");
      (document.querySelector("main") || document.body).appendChild(toastEl);
    }
    toastEl.textContent = msg; toastEl.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("on"); }, 1800);
  }
  var css = document.createElement("style");
  css.textContent =
    ".vs-toast{position:fixed;left:50%;bottom:calc(120px + env(safe-area-inset-bottom,0px));transform:translate(-50%,8px);z-index:60;" +
    "max-width:calc(min(393px,100vw) - 40px);padding:10px 16px;border-radius:100px;background:#11302d;color:#fff;" +
    "font:500 13px/1.3 Inter,system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;white-space:nowrap}" +
    ".vs-toast.on{opacity:1;transform:translate(-50%,0)}" +
    ".vs-thumb{position:relative;display:block;overflow:hidden;flex:none}.vs-thumb img{position:absolute;max-width:none}" +
    ".vs-pop{animation:vs-pop .35s ease}@keyframes vs-pop{40%{transform:scale(1.18)}}" +
    ".badge[hidden],[data-cart-badge][hidden]{display:none!important}" +
    ".vs-sheet-wrap{position:fixed;inset:0;z-index:80;display:flex;align-items:flex-end;justify-content:center}" +
    ".vs-scrim{position:absolute;inset:0;background:rgba(0,0,0,.55)}" +
    ".vs-sheet{position:relative;width:min(393px,100vw);background:#fff;border-radius:24px 24px 0 0;padding:28px 20px calc(24px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px;font-family:Inter,system-ui,sans-serif}" +
    ".vs-handle{position:absolute;left:50%;top:10px;transform:translateX(-50%);width:40px;height:5px;border-radius:100px;background:#e2e3e5}" +
    ".vs-sheet h2{font:600 19px/26px Sora,system-ui,sans-serif;color:#1a1a1a;letter-spacing:-.38px}" +
    ".vs-sheet p{font:400 14px/21px Inter,system-ui,sans-serif;color:#5c6360;margin-bottom:6px}.vs-sheet p b{color:#1a1a1a;font-weight:600}" +
    ".vs-btn{height:52px;border-radius:12px;font:600 15px/1 Sora,system-ui,sans-serif;cursor:pointer;border:0}" +
    ".vs-btn.dark{background:#11302d;color:#c1f16d}.vs-btn.ghost{background:#eff1f6;color:#11302d}";
  document.head.appendChild(css);

  /* ---- Bag badges: any badge on a link to the cart shows the item count ---- */
  function paintBadges() {
    var n = totals().count;
    // bag buttons that the design drew without a count get the standard badge
    // (back buttons that happen to point at the cart are not bag buttons)
    document.querySelectorAll('a.icon-btn[href$="/cart.html"], a.icon-btn[href="cart.html"], a.icon-btn[href^="cart.html?"]').forEach(function (a) {
      if (a.matches('[data-back], [aria-label="Back"]')) return;
      if (!a.querySelector(".badge")) { var b = document.createElement("span"); b.className = "badge"; a.appendChild(b); }
    });
    document.querySelectorAll('a[href*="cart.html"] .badge, a[href*="saved-cart.html"] .badge, [data-cart-badge]').forEach(function (b) {
      b.textContent = n > 99 ? "99+" : n; b.hidden = n === 0;
    });
    // "Cart, 20 items" labels follow the count too
    document.querySelectorAll('a[href$="cart.html"][aria-label^="Cart,"]').forEach(function (a) {
      a.setAttribute("aria-label", "Cart, " + n + (n === 1 ? " item" : " items"));
    });
  }

  /* ---- Product cards open the product they show (product.html?p=<id>, read by js/product.js) ---- */
  function linkProducts() {
    document.querySelectorAll('a[href="product.html"]').forEach(function (a) {
      var card = a.closest("[data-product], .product, .pcard, .prod") || a;
      var id = (card.dataset && card.dataset.product) || findId(a.getAttribute("aria-label")) ||
        (card !== a || a.querySelector(".pname, .name") ? findId((card.querySelector(".name, .pname, h3, h4") || {}).textContent) : null);
      if (id && id !== "vas") a.setAttribute("href", "product.html?p=" + id);
    });
  }
  document.addEventListener("DOMContentLoaded", linkProducts);

  /* ---- "+" buttons on product cards (store, search, category, home rails) ----
     Captured at the document so the page's own "+" handlers don't also run. */
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".add, [data-add-to-cart]");
    if (!b || b.classList.contains("ghost") || b.classList.contains("cta") || b.closest(".stepper, .pd-cta")) return;
    var card = b.closest("[data-product], .product, .pcard, .prod, article, li, a");
    if (!card) return;
    var id = b.dataset.addToCart || (card.dataset && card.dataset.product) || findId(card.dataset && card.dataset.name) ||
      findId((card.querySelector(".name, .pname, h3, h4, p") || {}).textContent);
    if (!id) return;
    e.preventDefault(); e.stopPropagation();
    if (!S.add(id, 1)) return;
    b.classList.remove("vs-pop"); void b.offsetWidth; b.classList.add("vs-pop");
    toast("Added to cart · " + CATALOG[id].name.split(" ").slice(0, 3).join(" "));
  }, true);

  /* ---- Closed stores, everywhere a resident meets them (see closedInfo) ----
     product cards: dimmed photo, "+" becomes a "Closed" / "Opens 2pm" pill
     store cards and rows: the delivery time reads "Opens …" in red, cards get a tag, closed stores move to the end
     storefront (.store-id): a "Closed for orders" card with "Notify me when it opens"
     bag: closed-store lines are flagged, with Remove / Schedule for later */
  var ICON = {
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
  };
  function cardOf(b) { return b.closest("[data-product], .product, .pcard, .prod, article, li, a"); }
  function idOfAdd(b) {
    var card = cardOf(b); if (!card) return null;
    return b.dataset.addToCart || (card.dataset && card.dataset.product) || findId(card.dataset && card.dataset.name) ||
      findId((card.querySelector(".name, .pname, h3, h4, p") || {}).textContent);
  }
  function shutProducts() {
    document.querySelectorAll(".add, [data-add-to-cart]").forEach(function (b) {
      if (b.classList.contains("ghost") || b.classList.contains("cta") || b.closest(".stepper, .pd-cta")) return;
      var id = b.dataset.vsId || idOfAdd(b); if (!id || !CATALOG[id]) return; b.dataset.vsId = id;
      var info = closedInfo(CATALOG[id].sid), card = cardOf(b);
      b.classList.toggle("vs-shut-add", !!info); if (card) card.classList.toggle("vs-shut", !!info);
      if (info) { b.dataset.vsTag = "Closed"; if (!b.dataset.vsLabel) b.dataset.vsLabel = b.getAttribute("aria-label") || ""; b.setAttribute("aria-label", info.name + " is closed" + (info.at ? " · " + info.tag.toLowerCase() : "")); }
      else if (b.dataset.vsLabel != null) { b.setAttribute("aria-label", b.dataset.vsLabel); delete b.dataset.vsLabel; }
    });
  }
  function sidOfLink(a) { var m = /[?&]s=([^&#]+)/.exec(a.getAttribute("href") || ""); return m ? decodeURIComponent(m[1]) : null; }
  function shutStores() {
    var parents = [];
    document.querySelectorAll('a[href*="store-profile.html?s="]').forEach(function (a) {
      if (!a.matches(".store, .card, .row, .srow, .scard, .st-card") && !a.querySelector(".pic, h3")) return;
      var sid = sidOfLink(a), info = closedInfo(sid);
      a.classList.toggle("vs-shut-store", !!info);
      if (a.dataset.vsI == null) a.dataset.vsI = [].indexOf.call(a.parentNode.children, a);
      if (parents.indexOf(a.parentNode) < 0) parents.push(a.parentNode);
      // delivery time → "Opens 2pm"
      var eta = a.querySelector("[data-vs-eta]") || [].filter.call(a.querySelectorAll(".trim, span"), function (e) { return !e.children.length && /\bmins?\b/i.test(e.textContent); })[0];
      if (eta) { if (eta.dataset.vsEta == null) eta.dataset.vsEta = eta.textContent; eta.textContent = info ? info.tag : eta.dataset.vsEta; eta.classList.toggle("vs-shut-eta", !!info); }
      var pic = a.querySelector(".pic"), tag = a.querySelector(".vs-shut-tag");
      if (info && pic && !tag) { tag = document.createElement("span"); tag.className = "vs-shut-tag"; pic.appendChild(tag); }
      if (tag) { tag.hidden = !info; if (info) tag.innerHTML = "<i></i>Closed"; }
      a.setAttribute("aria-description", info ? info.name + " is closed" + (info.at ? ", " + info.tag.toLowerCase() : "") : "");
    });
    // closed stores after open ones (keeps the design order otherwise)
    parents.forEach(function (par) {
      var kids = [].slice.call(par.children), links = kids.filter(function (k) { return k.dataset && k.dataset.vsI != null; });
      if (links.length < 2) return;
      // only plain lists (cards, or rows with rules between them) — never split a row from a rail that belongs to it
      if (kids.some(function (k) { return links.indexOf(k) < 0 && !k.matches(".rule, img.rule, .o-rule"); })) return;
      var sorted = links.slice().sort(function (x, y) { return (x.classList.contains("vs-shut-store") - y.classList.contains("vs-shut-store")) || (x.dataset.vsI - y.dataset.vsI); });
      if (sorted.every(function (l, i) { return l === links[i]; })) return;
      var i = 0, order = kids.map(function (k) { return links.indexOf(k) > -1 ? sorted[i++] : k; });
      order.forEach(function (k) { par.appendChild(k); });
    });
  }
  function pageSid() { var q = new URLSearchParams(location.search).get("s"); return q && STORES[q] ? q : "unilever"; }
  function shutStorefront() {
    var host = document.querySelector(".store-id"); if (!host) return;
    var sid = pageSid(), info = closedInfo(sid), card = document.querySelector("[data-vs-closed]");
    var soon = !info && upcomingClosure(sid, 14), note = document.querySelector("[data-vs-soon]");
    if (soon) {
      if (!note) { note = document.createElement("p"); note.className = "vs-soon"; note.setAttribute("data-vs-soon", ""); host.appendChild(note); }
      var fd = new Date(soon.from + "T00:00"), td = new Date(soon.to + "T00:00"), f = function (d) { return DOW[d.getDay()] + " " + d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]; };
      note.hidden = false;
      note.innerHTML = ICON.clock + "<span>Closed " + (soon.from === soon.to ? "on " + f(fd) : f(fd) + " to " + f(td)) + (soon.note ? " · " + esc(soon.note) : "") + ". Order before or after.</span>";
    } else if (note) note.hidden = true;
    if (!info) { if (card) card.hidden = true; return; }
    if (!card) { card = document.createElement("section"); card.className = "vs-closed"; card.setAttribute("data-vs-closed", ""); card.setAttribute("role", "status"); host.appendChild(card); }
    var on = notifyOpen(sid);
    card.hidden = false;
    card.innerHTML = '<div class="vs-closed-hd"><span class="vs-closed-ic">' + ICON.clock + '</span><div><p class="vs-closed-t">' + esc(info.title) + '</p>' +
      '<p class="vs-closed-s">' + esc(info.line) + "</p></div></div>" +
      '<button type="button" class="vs-closed-btn' + (on ? " on" : "") + '" data-vs-notify="' + esc(sid) + '" aria-pressed="' + on + '">' +
      (on ? ICON.check + "We’ll notify you when it opens" : ICON.bell + "Notify me when it opens") + "</button>";
  }
  function shutBag() {
    var rows = [].slice.call(document.querySelectorAll("[data-cart-list] [data-item], #items .item[data-id], #scItems .sc-item[data-id]"));
    var closed = {};
    rows.forEach(function (r) {
      var id = r.dataset.item || r.dataset.id, it = CATALOG[id]; if (!it) return;
      var info = closedInfo(it.sid), note = r.querySelector(".vs-shut-note");
      r.classList.toggle("vs-shut-line", !!info);
      if (info) {
        (closed[it.sid] = closed[it.sid] || { info: info, ids: [] }).ids.push(id);
        if (!note) { note = document.createElement("p"); note.className = "vs-shut-note"; var nm = r.querySelector(".ci-name, .name"); (nm || r).insertAdjacentElement(nm ? "afterend" : "beforeend", note); }
        note.textContent = info.at ? "Closed · opens " + whenShort(info.at) : "Store closed";
      } else if (note) note.remove();
    });
    document.querySelectorAll("[data-cart-list], #items, #scItems").forEach(function (list) {
      if (list.closest(".sheet")) return;
      var box = list.parentNode.querySelector(":scope > .vs-bag-shut"), keys = Object.keys(closed);
      if (!keys.length) { if (box) box.remove(); return; }
      if (!box) { box = document.createElement("div"); box.className = "vs-bag-shut"; box.setAttribute("role", "status"); list.parentNode.insertBefore(box, list); }
      var checkout = document.querySelector('.o-cta[href], a[href*="checkout"]');
      box.innerHTML = keys.map(function (k) {
        var c = closed[k], n = c.ids.reduce(function (s, id) { return s + (cart[id] || 0); }, 0);
        return '<div class="vs-bag-row"><span class="vs-closed-ic">' + ICON.clock + '</span><div class="vs-bag-t"><b>' + esc(c.info.name) + " is closed</b>" +
          "<span>" + n + (n === 1 ? " item" : " items") + " can’t be ordered right now" + (c.info.at ? ". It opens " + esc(c.info.when) + "." : ".") + (c.info.sched ? " You can schedule delivery for after it opens." : "") + "</span>" +
          '<div class="vs-bag-acts"><button type="button" data-vs-remove="' + esc(k) + '">Remove ' + (c.ids.length === 1 ? "item" : "items") + "</button>" +
          (c.info.sched && checkout && !/checkout/.test(location.pathname) ? '<a href="' + checkout.getAttribute("href") + '">Schedule for later</a>' : "") + "</div></div></div>";
      }).join("");
    });
  }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // a store the resident asked about has opened again
  function tellReopened() {
    var all = readRaw(NOTIFY, {}) || {};
    Object.keys(all).forEach(function (sid) { if (!closedInfo(sid)) { notifyOpen(sid, false); var n = (STORES[sid] || {}).short || "The store"; setTimeout(function () { toast(n + " is open again · you can order now"); }, 600); } });
  }
  function shutAll() { shutProducts(); shutStores(); shutStorefront(); shutBag(); }
  document.addEventListener("click", function (e) {
    var n = e.target.closest("[data-vs-notify]");
    if (n) { var sid = n.dataset.vsNotify, on = notifyOpen(sid, !notifyOpen(sid)); shutStorefront(); toast(on ? "We’ll let you know when " + ((STORES[sid] || {}).short || "it") + " opens" : "Alert turned off"); return; }
    var r = e.target.closest("[data-vs-remove]");
    if (r) { Object.keys(cart).forEach(function (id) { if (CATALOG[id] && CATALOG[id].sid === r.dataset.vsRemove) delete cart[id]; }); emit(); toast("Removed items from " + ((STORES[r.dataset.vsRemove] || {}).short || "the closed store")); }
  });
  document.addEventListener("DOMContentLoaded", function () { shutAll(); tellReopened(); });
  document.addEventListener("cart:change", function () { setTimeout(shutBag, 0); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { shutAll(); tellReopened(); } });
  window.addEventListener("storage", function (e) { if (/^venco:m:(settings|biz)/.test(e.key || "")) { shutAll(); tellReopened(); document.dispatchEvent(new CustomEvent("closed:change")); } });
  setInterval(function () { pauseDue(); shutAll(); tellReopened(); }, 60000);   // a pause starts and ends on its own
  css.textContent +=
    ".vs-shut :is(.img,.pimg,.photo,.pic > img:not(.logo img)){opacity:.5;filter:grayscale(.4)}" +
    ".vs-shut-add{width:auto!important;left:auto!important;right:8px!important;padding:0 10px;background:#fff!important;border:1px solid #f3c9bb;box-shadow:0 1px 2px rgba(16,24,40,.08);display:flex;align-items:center;justify-content:center;cursor:default}" +
    ".vs-shut-add img{display:none}.vs-shut-add::after{content:attr(data-vs-tag);font:600 11px/1 Inter,system-ui,sans-serif;color:#d6331c;white-space:nowrap}" +
    ".vs-shut-eta{color:#d6331c!important;font-weight:600!important}" +
    ".vs-shut-store .pic > .photo,.vs-shut-store .pic > .brandfill,.vs-shut-store :is(.lg,.slogo){filter:grayscale(.5);opacity:.6}" +
    ".vs-shut-tag{position:absolute;left:8px;top:8px;z-index:3;display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:100px;background:#fff;color:#d6331c;font:600 11px/1 Inter,system-ui,sans-serif;box-shadow:0 1px 3px rgba(16,24,40,.14)}" +
    ".vs-shut-tag i{width:6px;height:6px;border-radius:50%;background:#f0451f}.vs-shut-tag[hidden]{display:none}" +
    ".vs-closed{align-self:stretch;display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:12px;background:#fff5f1;border:1px solid #ffd9cc;text-align:left}.vs-closed[hidden]{display:none}" +
    ".vs-closed-hd{display:flex;gap:12px;align-items:flex-start}" +
    ".vs-soon{align-self:stretch;display:flex;gap:8px;align-items:flex-start;margin:0;padding:10px 12px;border-radius:10px;background:#fff8ec;border:1px solid #f6e0b5;color:#7a4b00;font:500 12.5px/17px var(--font-inter);text-align:left}.vs-soon[hidden]{display:none}.vs-soon svg{width:15px;height:15px;flex:none;margin-top:1px}" +
    ".vs-closed-ic{flex:none;width:36px;height:36px;border-radius:50%;background:#ffe4da;color:#d6331c;display:flex;align-items:center;justify-content:center}.vs-closed-ic svg{width:18px;height:18px}" +
    ".vs-closed-t{font:600 14px/20px Inter,system-ui,sans-serif;color:#1a1a1a}" +
    ".vs-closed-s{margin-top:2px;font:400 13px/18px Inter,system-ui,sans-serif;color:#5f5451}" +
    ".vs-closed-btn{display:flex;align-items:center;justify-content:center;gap:8px;height:44px;border-radius:10px;background:#fff;border:1px solid #f0c4b5;color:#1a1a1a;font:600 14px/1 Inter,system-ui,sans-serif;cursor:pointer}" +
    ".vs-closed-btn svg{width:17px;height:17px;color:#d6331c}.vs-closed-btn.on{background:#11302d;border-color:#11302d;color:#fff}.vs-closed-btn.on svg{color:#c1f16d}" +
    ".vs-shut-line :is(.ci-thumb,.o-thumb){opacity:.5;filter:grayscale(.4)}.vs-shut-line .amt{color:#9a9a9a!important}" +
    ".vs-shut-note{margin-top:4px;font:600 12px/16px Inter,system-ui,sans-serif;color:#d6331c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}" +
    ":is(.ci-info,.item .info,.sc-item .info) > .vs-shut-note{margin-top:-10px}" +
    ".vs-bag-shut{display:flex;flex-direction:column;gap:10px}.o-body > .vs-bag-shut{margin-bottom:20px}" +
    ".vs-bag-row{display:flex;gap:12px;padding:14px;border-radius:12px;background:#fff5f1;border:1px solid #ffd9cc}" +
    ".vs-bag-t{display:flex;flex-direction:column;gap:3px;font:400 13px/18px Inter,system-ui,sans-serif;color:#5f5451}.vs-bag-t b{font-weight:600;font-size:14px;color:#1a1a1a}" +
    ".vs-bag-acts{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}" +
    ".vs-bag-acts :is(button,a){height:34px;padding:0 14px;border-radius:100px;font:600 13px/34px Inter,system-ui,sans-serif;background:#fff;border:1px solid #f0c4b5;color:#1a1a1a;cursor:pointer;text-decoration:none}" +
    ".vs-bag-acts a{background:#11302d;border-color:#11302d;color:#c1f16d}";
  document.addEventListener("DOMContentLoaded", paintBadges);
  // "Delivering to <estate>" follows the chosen address
  function paintAddress() { var e = S.address().sub.split(",")[0]; document.querySelectorAll('a.deliver[href$="delivery-address.html"] b').forEach(function (b) { b.textContent = e; }); }
  document.addEventListener("DOMContentLoaded", paintAddress);
  window.addEventListener("pageshow", paintAddress);
  window.addEventListener("pageshow", function () { cart = read(KEY, cart); paintBadges(); document.dispatchEvent(new CustomEvent("cart:change", { detail: totals() })); });
  window.addEventListener("storage", function (e) {
    if (e.key === "venco:inventory" || e.key === "venco:products" || e.key === "venco:orders" || /^venco:m:binv:/.test(e.key || "")) { applyMerchant(); applyBranchStock(); applyReserved(); applyUnits(); document.dispatchEvent(new CustomEvent("catalog:change")); }
    if (e.key === ORDERS) document.dispatchEvent(new CustomEvent("orders:change")); if (e.key === KEY) { cart = read(KEY, {}); paintBadges(); document.dispatchEvent(new CustomEvent("cart:change", { detail: totals() })); } });
})();
