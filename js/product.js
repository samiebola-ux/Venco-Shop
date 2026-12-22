// Product details — shared behaviour for every product state screen.
// State lives on <main class="pd">: data-oos, data-added; the chosen size is
// the .size.on chip. Each file ships its own Figma state; this script only
// reacts to taps from there.
(function () {
  var main = document.querySelector("main.pd");
  if (!main) return;
  var A = "../assets/figma/";
  var MINUS_OFF = A + "b4714335f7170bc7f743d64ca11c9f68289e4ba1.svg";
  var MINUS_ON = A + "2e7096aca6cccc995e7193f43e81407120c8690c.svg";
  var $ = function (s, r) { return (r || main).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  // Which product: ?p=<catalog id> (product cards link here with it), else the Figma product.
  var VS = window.VencoStore, pid = new URLSearchParams(location.search).get("p");
  var PRODUCT = VS && pid && VS.catalog[pid] ? pid : "vas";
  var UNIT = VS ? VS.catalog[PRODUCT].price : 555;
  var SHORT = VS ? VS.catalog[PRODUCT].name.split(" ").slice(0, 2).join(" ") : "Rose Belle";
  if (PRODUCT !== "vas") (function (it) {
    document.title = it.name + " — Venco Shop";
    $$(".pd-title").forEach(function (el) { el.textContent = it.name; });
    $$(".pd-price").forEach(function (el) { el.textContent = "₦" + UNIT.toLocaleString("en-NG"); });
    $$(".pd-seller b").forEach(function (el) { el.textContent = it.store; });
    $$(".pd-desc").forEach(function (el) { el.textContent = it.name + ", sold by " + it.store + " on Venco."; });
    $$(".pd-photo").forEach(function (ph) {
      var img = ph.querySelector("img"), W = 202.829, H = 189;
      img.src = VS.src(it); img.alt = it.name;
      if (it.box) {
        var k = Math.min(W / it.box[0], H / it.box[1]);
        ph.style.width = (it.box[0] * k).toFixed(2) + "px"; ph.style.height = (it.box[1] * k).toFixed(2) + "px";
        img.setAttribute("style", it.crop);
      } else img.setAttribute("style", "left:0;top:0;width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply");
      // more than one photo (the merchant's gallery, or a colour's own photos): swipe through them, one dot each
      var pics = [VS.src(it)].concat(it.gallery || []).filter(Boolean);
      if (pics.length > 1) {
        ph.classList.add("pd-gal"); ph.removeAttribute("style");
        ph.innerHTML = '<div class="pd-track">' + pics.map(function (u, i) { return '<div class="pd-slide"><img alt="' + (it.name + " photo " + (i + 1)).replace(/"/g, "&quot;") + '" src="' + u + '"></div>'; }).join("") + "</div>";
        var dots = ph.parentNode.querySelector(".pd-dots"), tr = ph.firstChild;
        if (dots) dots.innerHTML = pics.map(function (u, i) { return "<i" + (i ? "" : ' class="on"') + "></i>"; }).join("");
        tr.addEventListener("scroll", function () { var k = Math.round(tr.scrollLeft / tr.clientWidth); if (dots) [].forEach.call(dots.children, function (d, j) { d.classList.toggle("on", j === k); }); }, { passive: true });
      }
    });
    (function () { var st = document.createElement("style"); st.textContent = ".pd-photo.pd-gal{left:0;top:0;transform:none;width:100%;height:100%;overflow:hidden}.pd-track{display:flex;width:100%;height:100%;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}.pd-track::-webkit-scrollbar{display:none}.pd-slide{flex:0 0 100%;display:grid;place-items:center;scroll-snap-align:center}.pd-slide img{position:static;width:202.829px;height:189px;object-fit:contain;mix-blend-mode:multiply}"; document.head.appendChild(st); })();
  })(VS.catalog[PRODUCT]);
  // Delivery strip: the promise for this estate. Scheduled when the store only delivers on schedule here,
  // or the merchant marked this item "Scheduled delivery only"; otherwise the store's Swift time.
  if (VS) (function (it) {
    var info = VS.schedInfo(it.sid, [PRODUCT]);
    var txt = info.sched ? "Scheduled delivery · arrives in 24–48 hrs" : info.swift ? "Delivery within " + String(info.swift).replace(/–/g, "-").replace(/\s*mins?$/, "mins") : null;   // Figma 1:3021
    if (!txt) return;
    $$(".pd-strip .trim").forEach(function (el) { el.textContent = txt; });
  })(VS.catalog[PRODUCT]);

  /* Sizes, bulk options and kg / litre (merchant: Size group, Bulk 1/2, Sold per).
     Each size is its own product: tapping another size opens it (its own photo, price and stock).
     Bulk options ("Pack of 12") are cart entries "<id>~b<k>"; BUY is the one that Add to cart uses. */
  var IT = VS ? VS.catalog[PRODUCT] : null, SIZES = VS ? VS.sizesOf(PRODUCT) : [], MEAS = IT && IT.measure, BUY = PRODUCT;
  // Options (11 Dec 2026): a group can vary by up to three options (Size, Colour, Cut, Flavour…). Every option but the
  // last gets its own row of chips (the current choice on); the last one fills the Size section, where nothing is
  // chosen until the resident picks. A chip opens the product with that choice and the same other choices, if there is one.
  // sections the page hides (no sizes to choose) must really disappear: .acc-sec's display:flex beat [hidden] before
  (function () { var h = document.createElement("style"); h.textContent = ".acc-sec[hidden],img.rule[hidden]{display:none!important}"; document.head.appendChild(h); })();
  var OPTS = VS && VS.optionsOf ? VS.optionsOf(PRODUCT) : [], GROUP = SIZES.slice(), LAST = null;
  var lcs = function (v) { return String(v || "").trim().toLowerCase(); };
  var isCol = function (n) { return /^colou?r$/.test(lcs(n)); };
  function matchFor(i, v) {   // the product with choice v for option i and as many of the current other choices as possible
    var best = null, bs = -1;
    GROUP.forEach(function (id) {
      if (lcs(VS.valOf(id, OPTS[i].n)) !== lcs(v)) return;
      var sc = 0; OPTS.forEach(function (o, j) { if (j !== i && lcs(VS.valOf(id, o.n)) === lcs(o.cur)) sc++; });
      if (sc > bs) { bs = sc; best = id; }
    });
    return { id: best, exact: bs === OPTS.length - 1 };
  }
  function chipFor(i, v, last, picked) {
    var m = matchFor(i, v.v), on = lcs(v.v) === lcs(OPTS[i].cur) && (!last || picked), x = m.id ? VS.catalog[m.id] : null;
    var out = !x || x.available === false || (last && !m.exact), dot = isCol(OPTS[i].n), pic = !!(OPTS[i].photos && v.ph && x);   // only a choice with photos of its own; the others keep their colour dot   // the choice's own photo as its swatch (14 Dec 2026)
    var alt = !last && !on && !m.exact && !out;   // only comes with other choices: still tappable, shown fainter
    return '<button class="size' + (last ? "" : " col") + (pic ? " ph" : "") + (on ? " on" : "") + (alt ? " alt" : "") + '" type="button" aria-pressed="' + on + '" data-size-id="' + (m.id || "") + '"' + (out ? ' data-out="1"' : "") + (last && !m.exact ? " disabled" : "") +
      ' aria-label="' + v.v + (last && !m.exact ? ", not available with your other choices" : alt ? ", comes with other choices" : out ? ", sold out" : "") + '">' + (pic ? '<i class="cimg"><img alt="" src="' + VS.src(x) + '"></i>' : dot ? '<i class="cdot" style="background:' + (v.hex || "#e9ebe9") + '"></i>' : "") + '<span class="trim">' + v.v + "</span></button>";
  }
  if (OPTS.length) {
    LAST = OPTS.length - 1;
    var cs = document.createElement("style");
    cs.textContent = ".sizes .size{display:inline-flex;align-items:center;gap:8px}.sizes .cdot{width:16px;height:16px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.14)}.sizes .size.on .cdot{box-shadow:0 0 0 2px #fff,0 0 0 3.5px #11302d}.sizes .size[data-out]{opacity:.45;text-decoration:line-through}.sizes .size[disabled]{cursor:default}.sizes .size.alt{opacity:.55;border-style:dashed}.sizes.cols:has(.ph),.sizes:has(.ph){flex-wrap:wrap;overflow:visible}.sizes .size.ph{padding:4px 16px 4px 4px;gap:8px}.sizes .cimg{width:28px;height:28px;border-radius:50%;flex:none;overflow:hidden;background:#fff;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}.sizes .cimg img{width:100%;height:100%;object-fit:cover;display:block}.sizes .size.ph.on .cimg{box-shadow:0 0 0 2px #fff}";
    document.head.appendChild(cs);
    (function () {
      var sz = $(".acc-sec[data-sec=size]"); if (!sz) return;
      OPTS.slice(0, LAST).forEach(function (o, i) {
        sz.insertAdjacentHTML("beforebegin", '<section class="acc-sec open" data-sec="opt' + i + '"><button class="acc-hd" type="button" aria-expanded="true"><span class="trim">' + o.n + ": " + o.cur + '</span><span class="chev" aria-hidden="true"><span><img alt="" src="../assets/figma/490c4efa96d25d902d2024e92d49bf5d44cc26b2.svg" width="7.5" height="13.5"></span></span></button><div class="acc-body sizes cols">' + o.vals.map(function (v) { return chipFor(i, v, false); }).join("") + '</div></section><img class="rule" alt="" src="../assets/figma/59ba75949a10e5a3f1332f80ce424d9879264ae6.svg" width="353" height="1">');
      });
      var t = sz.querySelector(".acc-hd .trim"); if (t) t.textContent = OPTS[LAST].n;
    })();
  }
  (function () {
    var sec = $(".acc-sec[data-sec=size]"); if (!sec || !VS) return;
    var hd = sec.querySelector(".acc-hd"), body = sec.querySelector(".sizes");
    // nothing is chosen until the resident picks a size (Figma 1:3020 / 31:7831 "Select an Option");
    // ?sel=1 (picked another size), a file that ships a chosen size, or the item already in the cart keep it chosen
    var picked = new URLSearchParams(location.search).get("sel") === "1" || !!body.querySelector(".size.on") || !!main.dataset.added || (VS && VS.get(PRODUCT) > 0);
    var wasOpen = sec.classList.contains("open");
    if (LAST !== null) {
      body.innerHTML = OPTS[LAST].vals.map(function (v) { return chipFor(LAST, v, true, picked); }).join("");
      if (picked || wasOpen) { sec.classList.add("open"); hd.setAttribute("aria-expanded", "true"); }
    } else {
      // one size only: nothing to choose (the size is in the name)
      sec.hidden = true; var r = sec.previousElementSibling; if (r && r.classList.contains("rule")) r.hidden = true;
      main.dataset.nosize = "1";
    }
    // bulk options: Single · Pack of 12 · Crate of 24
    var bk = IT.bulk || [];
    if (bk.length) {
      // measured goods (rice by the kg) keep "By the kg" first, then their bags / kegs
      var opts = (IT.singleOff ? [] : [[PRODUCT, MEAS ? "By the " + VS.unitWord(IT.soldPer) : "Single", IT.price, "", MEAS ? " / " + VS.unitWord(IT.soldPer) : ""]]).concat(bk.map(function (b, k) {
        var key = PRODUCT + "~b" + k, save = IT.price * b.n - b.price;
        return [key, VS.bulkLabel(b), b.price, save > 0 ? "Save ₦" + save.toLocaleString("en-NG") : ""];
      }));
      BUY = opts[0][0];
      sec.insertAdjacentHTML("afterend", '<img class="rule" alt="" src="../assets/figma/59ba75949a10e5a3f1332f80ce424d9879264ae6.svg" width="353" height="1">' +
        '<section class="acc-sec open" data-sec="buy"><button class="acc-hd" type="button" aria-expanded="true"><span class="trim">Buy as</span><span class="chev" aria-hidden="true"><span><img alt="" src="../assets/figma/490c4efa96d25d902d2024e92d49bf5d44cc26b2.svg" width="7.5" height="13.5"></span></span></button>' +
        '<div class="acc-body buyas">' + opts.map(function (o, i) {
          var off = VS.catalog[o[0]] && VS.catalog[o[0]].available === false;
          return '<button class="bopt' + (i === 0 ? " on" : "") + '" type="button" aria-pressed="' + (i === 0) + '" data-buy="' + o[0] + '"' + (off ? " disabled" : "") + '><b>' + o[1] + "</b><span>₦" + o[2].toLocaleString("en-NG") + (o[4] || "") + (o[3] ? " · <em>" + o[3] + "</em>" : "") + (off ? " · not enough stock" : "") + "</span></button>";
        }).join("") + "</div></section>");
    }
    var css = document.createElement("style");
    css.textContent = ".buyas{flex-wrap:wrap;gap:8px}.bopt{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:9px 14px;border:1px solid #d7d9de;border-radius:14px;background:#fff;font:400 12px/16px var(--font-inter);color:#5c6360;text-align:left;cursor:pointer}" +
      ".bopt b{font:500 13px/16px var(--font-inter);color:#010101}.bopt em{font-style:normal;color:#3b7a0a;font-weight:500}.bopt.on{border-color:transparent;background:var(--lime)}.bopt.on em{color:#11302d}.bopt:disabled{opacity:.45;cursor:default}" +
      ".pd-per{font:500 13px/24px var(--font-inter);color:#757575;margin-left:4px;letter-spacing:0}" +
      ".pd-was{font:500 14px/24px var(--font-inter);color:#9a9a9a;margin-left:8px;letter-spacing:0}" +
      ".pd-sale{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:-8px 0 16px;font:500 12px/16px var(--font-inter);color:#5c5c5c}" +
      ".pd-sale b{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:8px;background:#11302d;color:var(--lime);font:600 11.5px/1 var(--font-inter)}" +
      ".pd-sale.flash b{background:#e4821c;color:#fff}.pd-sale.out b{background:#f2f2f0;color:#5c5c5c}" +
      ".pd-sale [data-sale-left]{font-variant-numeric:tabular-nums;font-weight:600;color:#1a1a1a}";
    document.head.appendChild(css);
  })();
  function unitPrice() { return VS ? VS.catalog[BUY].price : UNIT; }
  function paintPrice() {
    if (!VS) return;
    var per = BUY === PRODUCT ? VS.perText(PRODUCT) : "";
    var it = VS.catalog[BUY], sale = it && it.saleId && it.dealWas > it.price;
    $$(".pd-price").forEach(function (el) {
      el.innerHTML = "₦" + unitPrice().toLocaleString("en-NG") + (per ? '<span class="pd-per">' + per + "</span>" : "") + (sale ? '<s class="pd-was">₦' + it.dealWas.toLocaleString("en-NG") + "</s>" : "");
      // merchant item sale (Promotions → Item sales): a tag under the price, with a live countdown for flash sales
      var row = el.closest(".pd-buy") || el, tag = row.parentNode.querySelector(".pd-sale"); if (tag) tag.remove();
      if (sale) row.insertAdjacentHTML("afterend", '<p class="pd-sale' + (it.saleKind === "flash" ? " flash" : "") + '"><b>' + (it.saleKind === "flash" ? "Flash sale" : "Sale") + " · -" + it.dealOff + "%</b>" +
        (it.saleKind === "flash" ? '<span>Ends in <span data-sale-left>' + saleLeft(it.saleEnds - Date.now()) + "</span></span>" : it.saleEnds ? "<span>Until " + new Date(it.saleEnds).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + "</span>" : "") +
        (it.saleLeft != null ? "<span>" + it.saleLeft + " left at this price</span>" : "") + "</p>");
      else if (it && it.saleSoldOut) row.insertAdjacentHTML("afterend", '<p class="pd-sale out"><b>Sold out at the sale price</b><span>Back to the normal price</span></p>');
    });
  }
  function saleLeft(ms) { var t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), x = t % 60; return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0"); }
  setInterval(function () { var it = VS && VS.catalog[BUY]; if (!it || it.saleKind !== "flash") return; $$("[data-sale-left]").forEach(function (el) { el.textContent = saleLeft(it.saleEnds - Date.now()); }); }, 1000);
  paintPrice();

  // Stock status (FRD RES-010 / RES-011) from the catalogue (merchant inventory): low → red, bold "Only N left" /
  // "Almost gone"; out → greyscale photo, disabled add, and a "Notify me" toggle that persists (VencoStore.restockAlert).
  // ?p=<id> always follows the data; the bare Figma files keep their own state unless the data says out of stock.
  var FIXED_OOS = !!main.dataset.oos;
  function stockState() {
    if (!VS) return;
    var it = VS.catalog[PRODUCT], st = VS.stockOf(PRODUCT), out = st === "out" || (!pid && FIXED_OOS);   // the bare Figma OOS files stay out of stock
    if (pid && st !== "out") out = false;
    if (out) main.dataset.oos = "1"; else delete main.dataset.oos;
    var wrap = $(".pd-titlewrap"), tag = $(".pd-oos, .pd-low", wrap);
    if (tag) tag.remove();
    if (out) wrap.insertAdjacentHTML("beforeend", '<span class="pd-oos trim">Out of stock</span>');
    else if (st === "low" && pid) wrap.insertAdjacentHTML("beforeend", '<span class="pd-low trim" role="status">' + (it.stock != null && it.stock > 0 ? "Only " + it.stock + " left" : "Almost gone") + "</span>");
    // the notify CTA is a real toggle on every product screen
    var row = $('.pd-cta [data-mode="notify"]');
    if (row) {
      var on = VS.restockAlert(PRODUCT);
      row.innerHTML = '<button class="cta notify' + (on ? " on" : "") + '" type="button" aria-pressed="' + on + '" data-restock>' +
        (on ? '<span class="trim">Alert on · we’ll tell you when it’s back</span>' : '<img alt="" src="' + A + '177b6979fa8a5b0a7e688f14a9638ff4bae7fae4.svg" width="18.8065" height="20.2541"><span class="trim">Notify Me</span>') + "</button>";
    }
  }
  stockState();
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-restock]") || !VS) return;
    if (VS.restockAlert(PRODUCT)) { VS.restockAlert(PRODUCT, false); VS.toast("Alert turned off"); stockState(); render(); return; }
    VS.restockAlert(PRODUCT, true);
    location.href = "product-notify.html" + (PRODUCT !== "vas" ? "?p=" + encodeURIComponent(PRODUCT) : "");
  });
  document.addEventListener("catalog:change", function () { stockState(); render(); });
  document.addEventListener("restock:change", function () { stockState(); render(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { stockState(); render(); } });

  var qtyOut = $(".stepper output"), minus = $(".stepper .minus"), plus = $(".stepper .plus");
  // the stepper follows what's being bought: kg steps by the kg, whole units for a bag or a pack
  var M0 = MEAS && BUY === PRODUCT;
  var qty = M0 ? MEAS.min : (parseInt(qtyOut.textContent, 10) || 1), STEP = M0 ? MEAS.step : 1, MIN = M0 ? MEAS.min : 1;
  var naira = function (n) { return "₦" + n.toLocaleString("en-NG"); };
  var size = function () { return $(".size.on") || (main.dataset.nosize ? main : null); };

  function render() {
    qtyOut.textContent = VS ? VS.qtyText(BUY, qty) : qty;
    minus.querySelector("img").src = qty > MIN ? MINUS_ON : MINUS_OFF;
    minus.disabled = qty <= MIN;
    var shut = VS && VS.closedInfo(VS.catalog[PRODUCT].sid);
    var mode = shut && !main.dataset.added ? "shut" : main.dataset.oos ? "notify" : main.dataset.added ? "added" : size() ? "ready" : "select";
    if (shut) paintShut(shut);
    $$(".pd-cta [data-mode]").forEach(function (row) { row.hidden = row.dataset.mode !== mode; });
    $$(".total").forEach(function (el) { el.textContent = naira(Math.round(unitPrice() * qty)); });
    var badge = $(".pd-badge"), n = window.VencoStore ? VencoStore.totals().count : 0;
    if (badge) { badge.hidden = !n; badge.textContent = n > 99 ? "99+" : n; }
  }

  // Store closed for orders (js/store.js closedInfo): the add buttons give way to when it opens + an alert
  function paintShut(info) {
    var row = $('.pd-cta [data-mode="shut"]');
    if (!row) {
      row = document.createElement("div"); row.className = "cta-row pd-shut"; row.dataset.mode = "shut";
      $(".pd-cta").insertBefore(row, $(".pd-cta .home-indicator"));
    }
    var on = VS.notifyOpen(info.sid);
    row.innerHTML = '<p class="pd-shut-t"><i></i><span><b>' + info.name + " is closed</b>" + (info.at ? " · opens " + info.when.replace(/^at /, "") : " · not taking orders for now") + "</span></p>" +
      '<button class="cta notify' + (on ? " on" : "") + '" type="button" data-vs-notify="' + info.sid + '" aria-pressed="' + on + '"><span class="trim">' + (on ? "We’ll notify you when it opens" : "Notify me when it opens") + "</span></button>";
  }
  document.addEventListener("closed:change", function () { render(); });
  document.addEventListener("click", function (e) { if (e.target.closest("[data-vs-notify]")) setTimeout(render, 0); });

  // Back: previous screen, else the storefront
  $$("[data-back]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (history.length > 1 && document.referrer) { e.preventDefault(); history.back(); }
    });
  });

  // Share (same behaviour as the storefront's share button)
  $$('.pd-nav button[aria-label="Share"]').forEach(function (b) {
    b.addEventListener("click", function () {
      var name = $(".pd-title").textContent, say = function (m) { if (VS) VS.toast(m); };
      if (navigator.share) navigator.share({ title: name, text: "Shop " + name + " on Venco", url: location.href }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { say("Product link copied"); }, function () { say("Share: " + location.href); });
      else say("Share: " + location.href);
    });
  });

  // Product description: four lines, then "… read more" in blue (Figma 1:3245); tapping it shows the rest
  function clampDesc() {
    $$(".pd-desc").forEach(function (el) {
      if (el.dataset.full == null) el.dataset.full = el.textContent.trim();
      if (el.dataset.open === "1" || !el.offsetParent) return;
      var full = el.dataset.full, lh = parseFloat(getComputedStyle(el).lineHeight) || 20, max = lh * 4 + 2;
      el.classList.remove("trim"); el.textContent = full;
      if (el.scrollHeight <= max) return;
      var words = full.split(/\s+/), lo = 1, hi = words.length, fit = 1;
      function put(n) { el.innerHTML = ""; el.appendChild(document.createTextNode(words.slice(0, n).join(" ").replace(/[,.;:]$/, "") + "… ")); var b = document.createElement("button"); b.type = "button"; b.className = "pd-more"; b.textContent = "read more"; el.appendChild(b); }
      while (lo <= hi) { var mid = (lo + hi) >> 1; put(mid); if (el.scrollHeight <= max) { fit = mid; lo = mid + 1; } else hi = mid - 1; }
      put(fit);
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".pd-more"); if (!b) return;
    var el = b.closest(".pd-desc"); el.dataset.open = "1"; el.textContent = el.dataset.full;
  });
  clampDesc(); if (document.fonts) document.fonts.ready.then(clampDesc);

  // Accordions
  $$(".acc-hd").forEach(function (h) {
    h.addEventListener("click", function () {
      var sec = h.parentElement, open = !sec.classList.contains("open");
      sec.classList.toggle("open", open);
      h.setAttribute("aria-expanded", open);
      if (open) clampDesc();
    });
  });

  // Size chips (single choice)
  $$(".size").forEach(function (chip) {
    chip.addEventListener("click", function () {
      if (chip.disabled || !chip.dataset.sizeId) return;
      if (chip.classList.contains("col") && chip.dataset.sizeId === PRODUCT) return;
      if (chip.classList.contains("col")) { location.replace(location.pathname + "?p=" + encodeURIComponent(chip.dataset.sizeId) + "&sel=1"); return; }
      $$(".size:not(.col)").forEach(function (c) { c.classList.toggle("on", c === chip); c.setAttribute("aria-pressed", c === chip); });
      // another size is its own product: open it (its photo, price and stock)
      if (chip.dataset.sizeId && chip.dataset.sizeId !== PRODUCT) { location.replace(location.pathname + "?p=" + encodeURIComponent(chip.dataset.sizeId) + "&sel=1"); return; }
      render();
    });
  });

  // Buy as: Single / Pack of 12 / Crate of 24 (the quantity counts packs when a pack is chosen)
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-buy]"); if (!b || b.disabled) return;
    $$("[data-buy]").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    BUY = b.dataset.buy; delete main.dataset.added;
    var bym = MEAS && BUY === PRODUCT; STEP = bym ? MEAS.step : 1; MIN = bym ? MEAS.min : 1;
    qty = (VS && VS.get(BUY)) || MIN; if (VS && VS.get(BUY)) main.dataset.added = "1";
    paintPrice(); render();
  });

  // Quantity
  // Once added, the stepper edits the cart line so "Proceed to Order" matches the cart.
  var inCart = function () { return main.dataset.added && VS && VS.get(BUY); };
  if (inCart()) qty = VS.get(BUY);
  var nudge = function (d) { return Math.round((qty + d) * 1000) / 1000; };   // kg / litre steps like 0.5 stay exact
  minus.addEventListener("click", function () { if (qty > MIN) { qty = Math.max(MIN, nudge(-STEP)); if (inCart()) VS.set(BUY, qty); render(); } });
  plus.addEventListener("click", function () { qty = nudge(STEP); if (inCart()) VS.set(BUY, qty); render(); });

  // CTAs
  var sel = $(".cta.select");
  if (sel) sel.addEventListener("click", function () {
    var s = $(".acc-sec[data-sec=size]");
    s.classList.add("open");
    s.querySelector(".acc-hd").setAttribute("aria-expanded", "true");
    s.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  var add = $(".cta.add");
  // Adding puts the chosen quantity into the shared cart (js/store.js).
  // VencoStore.add returns false when it didn't add (other store's cart → "Start a new cart?" sheet, closed, out of stock);
  // only a real add (or "Clear cart and add" in that sheet) marks the product as added.
  function added(toast) { if (toast && VS) VS.toast("Added to cart · " + (MEAS ? VS.qtyText(BUY, qty) : qty + " × " + (BUY !== PRODUCT ? VS.catalog[BUY].bulkLabel + " · " : "")) + " " + SHORT); main.dataset.added = "1"; if (VS) qty = VS.get(BUY) || qty; render(); }
  if (add) add.addEventListener("click", function () {
    if (!VS) return added(false);
    if (VS.add(BUY, qty, { done: function (ok) { if (ok) added(false); } })) added(true);
  });
  $$(".pd-cta a[href*='checkout']").forEach(function (buy) {
    buy.addEventListener("click", function (e) {
      if (!VS || main.dataset.added) return;
      var href = buy.href;
      if (!VS.add(BUY, qty, { done: function (ok) { if (ok) location.href = href; } })) e.preventDefault();
    });
  });
  document.addEventListener("cart:change", function () { if (inCart()) qty = VS.get(BUY); render(); });

  // Helpful toggles (cards and sheet)
  $$(".helpful").forEach(function (b) {
    b.addEventListener("click", function (e) { e.stopPropagation(); b.classList.toggle("on"); b.setAttribute("aria-pressed", b.classList.contains("on")); });
  });

  // Ratings & reviews sheet
  var wrap = document.querySelector(".sheet-wrap");
  if (wrap) {
    var openSheet = function () { wrap.hidden = false; document.body.style.overflow = "hidden"; };
    var closeSheet = function () { wrap.hidden = true; document.body.style.overflow = ""; };
    $$("[data-open-sheet]").forEach(function (el) { el.addEventListener("click", openSheet); });
    $$("[data-close-sheet]", wrap).forEach(function (el) { el.addEventListener("click", closeSheet); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !wrap.hidden) closeSheet(); });
    $$(".filter", wrap).forEach(function (f) {
      f.addEventListener("click", function () {
        $$(".filter", wrap).forEach(function (x) { x.classList.toggle("on", x === f); });
      });
    });
    // Sort: Newest ⇄ Oldest reverses the review list (rules stay between items)
    var sort = $(".sort", wrap), rl = $(".rlist", wrap);
    if (sort && rl) sort.addEventListener("click", function () {
      var lbl = sort.querySelector(".trim"), items = $$(".ritem", rl), rules = $$(".rule", rl);
      lbl.textContent = lbl.textContent === "Newest" ? "Oldest" : "Newest";
      items.reverse().forEach(function (it, i) { rl.appendChild(it); if (rules[i]) rl.appendChild(rules[i]); });
    });
    if (!wrap.hidden) document.body.style.overflow = "hidden";
  }

  render();
})();
