// Checkout group behaviour: cart state + steppers, totals, selectable options,
// bottom sheets (cart summary / change address / fund wallet), CTA routing.
// Load BEFORE common.js so the #1A1A1A status bar variant is placed first.
(function () {
  var A = document.currentScript.src.replace(/js\/checkout\.js.*$/, "assets/figma/");
  var N = A.replace(/figma\/$/, "new/"); // icons drawn for the prototype (assets/new/)
  var img = function (hash, w, h, cls) {
    return '<img alt=""' + (cls ? ' class="' + cls + '"' : "") + ' src="' + A + hash + '" width="' + w + '" height="' + h + '">';
  };

  /* ---- Status bar, #1A1A1A variant (1:3852 / 1:4237) ---- */
  var inkBar =
    '<div class="sb-time">' + img("af104e3f43eda115bb8ba4beb657435b434cff75.svg", 34.584, 15.72) + '</div>' +
    '<div class="sb-icons">' + img("9bb7371be61daf15b4e0d41f9c46affd00823267.svg", 20.96, 14.672) +
    img("f784df3aff4f7ecc8ae041695c32dccd7b892a42.svg", 16.768, 14.672) +
    img("f5a7226c0ce84e2ecab5274c3dfd561ce60e4690.svg", 26.2, 12.576) + '</div>' +
    img("98116a9e50f567ed6cf60b6eeeec15738e86388c.svg", 6.288, 6.288, "sb-indicator");
  function fillInk(root) {
    root.querySelectorAll(".status-bar[data-ink]:empty").forEach(function (el) { el.setAttribute("aria-hidden", "true"); el.innerHTML = inkBar; });
  }

  /* ---- Shared fragments ---- */
  var RULE = '<div class="rule">' + img("59ba75949a10e5a3f1332f80ce424d9879264ae6.svg", 353, 1) + '</div>';
  var RADIO = '<span class="radio"><span>' + img("760a3432865bf14349d06138d8b8b9ac82b37fb2.svg", 32, 32, "off") +
    img("0812269738677c8a1322e518207403f8143db4f8.svg", 12, 12, "on") + '</span></span>';
  // Cart lines come from the shared store (js/store.js), so anything added elsewhere shows here.
  var VS = window.VencoStore;
  function itemRow(id) {
    var it = VS.catalog[id], r = it.box ? it.box[0] / it.box[1] : 1;
    var thumb = VS.thumb(id, r >= 1 ? 42 : 50).replace('class="vs-thumb"', 'class="vs-thumb ci-pic"');
    return '<div class="ci" data-item="' + id + '">' +
      '<div class="ci-thumb">' + thumb + '</div>' +
      '<div class="ci-info"><p class="ci-name">' + it.name + '</p>' + (VS.variantOf && VS.variantOf(id) ? '<p class="ci-var" style="margin:2px 0 0;font:400 12px/16px var(--font-inter);color:#6e7073">' + VS.variantOf(id) + "</p>" : "") +
      '<p class="ci-price"><span class="trim">' + naira(it.price) + (VS.perText && VS.perText(id) ? " " + VS.perText(id) : "") + '</span>' + (it.dealWas > it.price ? '<s class="ci-was trim">' + naira(it.dealWas) + "</s>" : "") + '<span class="x trim">X</span><span class="trim" data-qty>1</span></p></div>' +
      '<div class="stepper">' +
      '<button type="button" data-dec aria-label="Remove one">' + img("303bdc993fd2892fe0322bb623088bc22c8c7fa1.svg", 14, 14) + '</button>' +
      '<output class="trim" data-qty>1</output>' +
      '<button type="button" data-inc aria-label="Add one">' + img("d6d547973b60851624a2732083932715658e6755.svg", 14, 14) + '</button>' +
      '</div></div>';
  }
  function cartRows() {
    return VS.lines().map(function (l) { return itemRow(l.id); }).join(RULE);
  }
  function opt(ico, title, sub, on, extra) {
    return '<button type="button" class="opt' + (extra || "") + (on ? " is-on" : "") + '" role="radio" aria-checked="' + !!on + '">' +
      '<span class="opt-ico">' + img(ico, 20, 20) + '</span>' +
      '<span class="txt2"><span class="t trim">' + title + '</span><span class="s trim">' + sub + '</span></span>' + RADIO + '</button>';
  }
  var HANDLE = '<i class="sheet-handle"></i>';
  var HOME = '<div class="home-indicator"></div>';
  function head(title) {
    return '<div class="sheet-head"><h2 class="trim">' + title + '</h2>' +
      '<button type="button" class="x-btn" data-close-sheet aria-label="Close">' + img("61dbd4e635afcf909a4d59368b36c3edf7987ab1.svg", 20, 20) + '</button></div>';
  }
  var SHEETS = {
    // 1:3797
    cart: '<section class="sheet sheet--cart" role="dialog" aria-label="Your Cart Summary">' + HANDLE +
      '<div class="sheet-in">' + head("Your Cart Summary") +
      '<div class="sheet-body"><p class="store-line"><span class="trim">PricePally</span><i></i><span class="trim" data-count>2 items</span></p>' +
      '<div class="ci-list" data-cart-list="sheet"></div></div></div>' + HOME + '</section>',
    // 1:3982
    address: '<section class="sheet sheet--addr" role="dialog" aria-label="Change Delivery Address">' + HANDLE +
      '<div class="sheet-in"><div class="hero">' +
      '<div class="tile"><span class="tile-pat">' + img("ce1344f7ee2e50147e22cc1a19ac6ccef0c030a2.svg", 86.53, 102.649) + '</span>' +
      '<span class="tile-disc"><span class="pin">' + img("54eb5378d88bdf441766269a923c3487b9abb524.svg", 20.7429, 25.4571) + '</span></span></div>' +
      '<div class="hero-copy"><h2 class="trim">Change Delivery Address</h2><p class="trim">Switching delivery address may impact your delivery time and fees</p></div></div>' +
      '<div class="opts" role="radiogroup" data-options="address">' +
      opt("e5992f36a6ff96031bd860445e9f634130135d0d.svg", "Block C, Flat 4", "Parkview Estate, Lagos", true, " opt--addr") +
      opt("e5992f36a6ff96031bd860445e9f634130135d0d.svg", "Block D, House 4", "Lekki Gardens Estate, Lagos", false, " opt--addr") +
      opt("e5992f36a6ff96031bd860445e9f634130135d0d.svg", "No. 4, Arapaja Street", "Ikoyi Heights, Lagos", false, " opt--addr") +
      '</div></div>' + HOME + '</section>',
    // 1:4163
    fund: '<section class="sheet sheet--fund" role="dialog" aria-label="Fund Your Wallet">' + HANDLE +
      '<div class="sheet-in">' + head("Fund Your Wallet") +
      '<div class="sheet-body"><div class="fund-blk"><label class="lbl trim" for="fundAmt">Amount to top-up</label>' +
      '<input class="amount" id="fundAmt" inputmode="numeric" autocomplete="off" value="₦5,000" aria-label="Amount to top-up"></div>' +
      '<div class="fund-blk"><p class="lbl trim">Fund with</p><div class="opts" role="radiogroup" data-options="fund">' +
      opt("a63398b120d1bde338f11656d6e866855a863f29.svg", "Debit Card", "Instant", true) +
      opt("771a3278beb582c4dffc3f2b6818c7b7616cc5e6.svg", "Bank Transfer", "Reflects in 1-5 minutes", false).replace('<img alt=""', '<img alt="" class="lm"') +
      '</div></div><p class="fund-err" data-fund-err></p></div></div>' +
      '<button type="button" class="btn btn--dark" data-fund-go><span class="trim">Fund Wallet</span></button>' + HOME + '</section>'
  };

  /* ---- Money ---- */
  function naira(n) { return "₦" + Math.round(n).toLocaleString("en-US"); }

  /* ---- Black Friday savings (Figma 5162:8149 / 5162:8278 / 5162:8462) ----
     What the deals take off: for every line on a live Flash Deal (VENCO_FLASH) or merchant item sale, the normal
     price (item.dealWas) minus the price the cart charges (item.price), times the quantity. Rows show only when > 0. */
  var FLASH_IC = '<span class="deal-save-ic" aria-hidden="true"><span>' + img("3b776a6c93edecdd6ad3b47507a75ee7729adeee.svg", 9.48571, 13.9429) + '</span></span>';
  function cartSaving(list) {
    return Math.round((list || VS.lines()).reduce(function (s, l) {
      var it = l.item || VS.catalog[l.id] || {}, was = +it.dealWas || 0;
      return s + (was > it.price ? (was - it.price) * l.qty : 0);
    }, 0));
  }
  // saving on a placed order: its own line prices against the normal price (the line's was, else the live deal's)
  function orderSaving(o) {
    return Math.round(((o && o.lines) || []).reduce(function (s, l) {
      var it = VS.catalog[l.id] || {}, was = +l.was || +it.dealWas || 0;
      return s + (was > l.price ? (was - l.price) * l.qty : 0);
    }, 0));
  }
  var SAVED_KEY = "venco:r:order-saved";   // written by js/pay.js when an order is placed
  function savedOn(o) {
    var m = {}; try { m = JSON.parse(sessionStorage.getItem(SAVED_KEY) || "{}") || {}; } catch (e) {}
    return o && m[o.id] != null ? +m[o.id] : orderSaving(o);
  }
  function paintSaving() {
    var n = cartSaving();
    document.querySelectorAll("[data-deal-save]").forEach(function (el) {
      el.hidden = !(n > 0); if (!(n > 0)) return;
      if (!el.firstElementChild) el.innerHTML = FLASH_IC + '<span class="deal-save-t"></span>';
      el.querySelector(".deal-save-t").textContent = "You save " + naira(n) + (window.VENCO_BF ? " with Black Friday deals" : " on deals");
    });
  }
  window.VencoSavings = { cart: cartSaving, order: orderSaving, savedOn: savedOn };

  /* ---- Cart state: the shared store ---- */
  function fillLists() {
    document.querySelectorAll("[data-cart-list]").forEach(function (el) {
      var rows = cartRows();
      el.innerHTML = el.dataset.cartList === "sheet" && rows ? RULE + rows : rows;
    });
  }
  function render() {
    var t = VS.totals();
    // rows are rebuilt when the set of lines changes (e.g. an item added on another screen)
    document.querySelectorAll("[data-cart-list]").forEach(function (el) {
      var ids = [].map.call(el.querySelectorAll("[data-item]"), function (r) { return r.dataset.item; }).join();
      if (ids !== VS.lines().map(function (l) { return l.id; }).join()) fillLists();
    });
    document.querySelectorAll("[data-item]").forEach(function (row) {
      var q = VS.get(row.dataset.item);
      row.querySelectorAll("[data-qty]").forEach(function (el) { el.textContent = VS.qtyText ? VS.qtyText(row.dataset.item, q) : q; });
      // Decrease shows a minus while there is more than one, the bin at one (removes the line).
      var dec = row.querySelector("[data-dec]"), di = dec && dec.querySelector("img");
      if (di) {
        var last = q - (VS.stepOf ? VS.stepOf(row.dataset.item) : 1) < (VS.minOf ? VS.minOf(row.dataset.item) : 1);
        di.src = !last ? N + "stepper-minus.svg" : A + "303bdc993fd2892fe0322bb623088bc22c8c7fa1.svg";
        dec.setAttribute("aria-label", !last ? "Remove one" : "Remove item");
      }
    });
    var disc = document.querySelector("[data-sum=discount]") ? t.discount : 0;
    var total = t.count ? t.subtotal + t.delivery + t.service - disc : 0;
    var label = function (n) { return n + (n === 1 ? " item" : " items"); };
    document.querySelectorAll("[data-sum=subtotal]").forEach(function (el) { el.textContent = naira(t.subtotal); });
    document.querySelectorAll("[data-sum=service]").forEach(function (el) { el.textContent = naira(t.service); });   // set in Venco Admin
    document.querySelectorAll("[data-sum=discount]").forEach(function (el) { el.textContent = "– " + naira(disc); });
    document.querySelectorAll("[data-sum=total]").forEach(function (el) { el.textContent = naira(total); });
    document.querySelectorAll("[data-count]").forEach(function (el) { el.textContent = label(t.count); });
    // the store line names the store(s) the cart is actually from
    var stores = VS.lines().map(function (l) { return l.item.store; }).filter(function (s, i, a) { return s && a.indexOf(s) === i; });
    if (stores.length) document.querySelectorAll(".store-line > span:first-child").forEach(function (el) { el.textContent = stores.length > 1 ? stores.length + " stores" : stores[0]; });
    document.querySelectorAll("[data-count-title]").forEach(function (el) { el.textContent = "My Cart (" + label(t.count) + ")"; });
    document.querySelectorAll("[data-cta-amount]").forEach(function (el) { el.textContent = naira(total); });
    document.querySelectorAll("[data-needs-items]").forEach(function (el) { el.toggleAttribute("disabled", t.count === 0); });
    document.querySelectorAll("[data-cart-empty]").forEach(function (el) { el.hidden = t.count > 0; });
    paintSaving();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-inc],[data-dec]");
    if (!b) return;
    var id = b.closest("[data-item]").dataset.item;
    // kg / litre lines move in the merchant's step and drop out below the minimum
    var step = VS.stepOf ? VS.stepOf(id) : 1, min = VS.minOf ? VS.minOf(id) : 1, next = Math.round((VS.get(id) + (b.hasAttribute("data-inc") ? step : -step)) * 1000) / 1000;
    VS.set(id, next < min ? 0 : next);
  });
  document.addEventListener("cart:change", render);

  /* ---- Option groups ---- */
  function choose(btn) {
    var group = btn.closest("[data-options]");
    group.querySelectorAll(".opt").forEach(function (o) { var on = o === btn; o.classList.toggle("is-on", on); o.setAttribute("aria-checked", on); });
    group.dispatchEvent(new CustomEvent("choose", { bubbles: true, detail: { group: group.dataset.options, value: btn.dataset.value || btn.querySelector(".t").textContent, btn: btn } }));
  }
  document.addEventListener("click", function (e) {
    var o = e.target.closest("[data-options] .opt");
    if (o) choose(o);
  });

  /* ---- Sheets ---- */
  var layer;
  function openSheet(name, still) {
    closeSheet();
    layer = document.createElement("div");
    layer.className = "sheet-layer";
    layer.dataset.sheet = name;
    if (still) layer.classList.add("is-still");
    layer.innerHTML = '<div class="sheet-scrim" data-close-sheet></div><div class="status-bar" data-ink></div>' + SHEETS[name];
    fillInk(layer);
    document.querySelector("main").appendChild(layer);
    document.documentElement.classList.add("sheet-open");
    render();
    var cur = VS.address().title, picks = layer.querySelectorAll("[data-options=address] .opt");
    if ([].some.call(picks, function (o) { return o.querySelector(".t").textContent === cur; }))
      picks.forEach(function (o) { var on = o.querySelector(".t").textContent === cur; o.classList.toggle("is-on", on); o.setAttribute("aria-checked", on); });
    var amt = layer.querySelector(".amount");
    if (amt) {
      bindAmount(amt);
      // from the checkout: prefill with what the order still needs (rounded up to ₦100), else ₦5,000.
      // from the Wallet (?from=wallet) there is no order, so no shortfall: the amount starts empty.
      var fromWallet = /[?&]from=wallet/.test(location.search);
      var need = fundNeed != null ? fundNeed : fromWallet ? 0 : Math.max(0, VS.totals().total - VS.wallet().balance);
      amt.value = need > 0 ? naira(Math.ceil(need / 100) * 100) : fromWallet ? "" : naira(5000);
      if (fromWallet) amt.placeholder = "₦0";
    }
  }
  window.VencoCheckoutSheet = { close: function () { closeSheet(); } };
  // top-up from the checkout: the Figma fund sheet, then continue paying by wallet (js/pay.js)
  var fundNeed = null, fundThen = null;
  function openFund(need, then) { fundNeed = need; fundThen = then; openSheet("fund"); }
  function closeSheet() {
    if (layer) layer.remove();
    layer = null;
    document.documentElement.classList.remove("sheet-open");
  }
  document.addEventListener("click", function (e) {
    var o = e.target.closest("[data-open-sheet]");
    if (o) { e.preventDefault(); openSheet(o.dataset.openSheet); return; }
    if (e.target.closest("[data-close-sheet]")) closeSheet();
    // Fund Wallet tops up the wallet only (RES-020); an order is placed afterwards only when the top-up came from Place Order
    if (e.target.closest("[data-fund-go]")) {
      var inp = layer && layer.querySelector(".amount"), err = layer && layer.querySelector("[data-fund-err]");
      var a = inp ? +inp.value.replace(/\D/g, "") || 0 : 0, need = fundNeed || 0, msg = window.VencoPay ? window.VencoPay.amountError(a, need) : "";
      if (msg) { if (err) err.textContent = msg; return; }
      var on = layer.querySelector("[data-options=fund] .opt.is-on"), m = on && /bank/i.test(on.textContent) ? "bank" : "card";
      var then = fundThen; fundNeed = null; fundThen = null; closeSheet();
      window.VencoPay.fund(a, m, function () {
        if (then) { then(); return; }
        if (/[?&]from=wallet/.test(location.search)) { location.href = "wallet.html"; return; }
        if (pay) pay.paint();
      });
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });

  // Picking an address updates the Delivery To card, then the sheet closes.
  document.addEventListener("choose", function (e) {
    if (e.detail.group !== "address") return;
    var t = document.querySelector("[data-addr-title]"), s = document.querySelector("[data-addr-sub]");
    if (t) t.textContent = e.detail.btn.querySelector(".t").textContent;
    if (s) s.textContent = e.detail.btn.querySelector(".s").textContent;
    VS.address({ title: e.detail.btn.querySelector(".t").textContent, sub: e.detail.btn.querySelector(".s").textContent });
    setTimeout(closeSheet, 250);
  });

  /* ---- Amount field: digits only, shown as ₦1,234 ---- */
  function bindAmount(input) {
    input.addEventListener("input", function () {
      var digits = input.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 10);
      input.value = digits ? naira(+digits) : "";
    });
    input.addEventListener("focus", function () { var v = input.value; input.setSelectionRange(v.length, v.length); });
  }

  /* ---- Payment, promo, summary and Place Order live in js/pay.js (VencoPay.checkout) ---- */
  var pay = null;

  /* ---- Back buttons: history when we came from inside the prototype, else the href ---- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-back]");
    if (!b) return;
    if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) { e.preventDefault(); history.back(); }
  });

  /* ---- Ad rail dots (success 2) ---- */
  var rail = document.getElementById("promoRail");
  if (rail) {
    var dots = document.querySelectorAll("#promoDots i");
    rail.addEventListener("scroll", function () {
      var i = Math.round(rail.scrollLeft / (rail.firstElementChild.offsetWidth + 10));
      dots.forEach(function (d, n) { d.classList.toggle("on", n === i); });
    }, { passive: true });
  }

  /* ---- Success screens: order id, the store it went to, and a quiet note that the rider gets the gate code (RES-017, decision 3) ---- */
  var oc = document.querySelector("[data-order-card]");
  if (oc) {
    var qid = new URLSearchParams(location.search).get("id");
    var ord = (qid && VS.orders().filter(function (x) { return x.id === qid; })[0]) || VS.latestOrder();
    if (ord) {
      oc.querySelector("[data-o-id]").textContent = "#" + ord.id;
      // where it's going, and the resident's own copy of the gate code stays out of sight: the rider gets it
      var st = (VS.stores && VS.stores[ord.sid]) || {};
      document.querySelectorAll("[data-o-store]").forEach(function (el) { el.textContent = st.short || st.name || "the store"; });
      var gr = oc.querySelector("[data-o-gate-row]"); if (gr) gr.hidden = !ord.gate || ord.fulfil === "pickup" || !!ord.pickup;
      var gc = oc.querySelector("[data-o-code]"); if (gc && ord.gate && ord.gate.code) gc.textContent = " · " + String(ord.gate.code).replace(/(\d{3})(\d{3})/, "$1 $2");   // Figma 3752:4560 "Estate Access Code · 583 111"
      document.querySelectorAll("[data-o-track]").forEach(function (a) { a.href = "track-confirmed.html?o=" + encodeURIComponent(ord.id); });
      var sv = savedOn(ord);
      document.querySelectorAll("[data-o-saved]").forEach(function (el) {
        el.hidden = !(sv > 0); if (!(sv > 0)) return;
        el.innerHTML = FLASH_IC + '<span class="deal-save-t">You saved ' + naira(sv) + " on this order</span>";
      });
      oc.hidden = false;
    }
  }

  /* ---- Boot ---- */
  var addr = VS.address();
  document.querySelectorAll("[data-addr-title]").forEach(function (el) { el.textContent = addr.title; });
  document.querySelectorAll("[data-addr-sub]").forEach(function (el) { el.textContent = addr.sub; });
  fillInk(document);
  fillLists();
  render();
  if (window.VencoPay && document.querySelector("[data-place]")) pay = window.VencoPay.checkout({ openTopup: openFund });
  var start = document.querySelector("main[data-sheet]");
  if (start) openSheet(start.dataset.sheet, true);
})();
