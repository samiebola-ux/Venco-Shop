/* Storefront extras for store-profile.html / store-category.html (Figma section 4098:6529, 27 Oct 2026).
   VencoStorefront.init({ sid, name, chips }) wires:
   - the compact header that slides in once the store header and chips scroll away (3417:2364 / 3641:4241);
   - the in-card quantity stepper for products already in the cart (3578:6534 bin at 1, 3578:6563 minus above 1);
   - the floating "View Cart (n)" button (3578:6517);
   - offer-carousel dots (3470:4487).
   Cart state is the shared cart (js/store.js), so the bag badge, cart page and merchant portal stay in step. */
(function () {
  var S = window.VencoStore, A = "../assets/figma/";
  var BACK = A + "525e3424a426808787a53e0db1cdf33d3bf6b4d9.svg", SHARE = A + "c1c58974fd16bcb2ba42495a104b1dd86b492b15.svg", BAG = A + "df0dabb747a36923439370c3f262e07398647114.svg";
  var BIN = A + "7b07cdf87136aaa2950587edd2521fb88f655253.svg", MINUS = A + "73677913d458be4b66f6100aaf59655a6fba31e5.svg", PLUS = A + "c822b75fc438e9e5fa60c6f4e844b686c815d8a4.svg";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---- compact header ---- */
  function head(o) {
    var main = document.querySelector("main.screen"), tools = document.querySelector(".shop-tools") || document.querySelector("[data-chips]");
    if (!main || !tools) return;
    var h = document.createElement("header");
    h.className = "sf-head"; h.setAttribute("aria-hidden", "true");
    h.innerHTML = '<div class="status-bar"></div><div class="sf-head-in"><div class="sf-row"><div class="l">' +
      '<a class="icon-btn" href="home.html" data-back aria-label="Back"><img alt="" src="' + BACK + '" width="20" height="20"></a>' +
      '<p class="sf-name" title="' + esc(o.name) + '">' + esc(o.name) + "</p></div>" +
      '<div class="r"><button class="icon-btn" type="button" data-share aria-label="Share store"><img alt="" src="' + SHARE + '" width="20" height="20"></button>' +
      '<a class="icon-btn" href="cart.html" aria-label="Bag"><img alt="" src="' + BAG + '" width="20" height="20"></a></div></div>' +
      '<div class="sf-chips" role="group" aria-label="Categories"></div></div>';
    main.appendChild(h);
    // the status bar slot is filled the same way as every screen's (js/common.js runs before this on load)
    var sb = h.querySelector(".status-bar"); sb.setAttribute("aria-hidden", "true"); sb.innerHTML = darkBar();
    // chips mirror the page's chips; tapping one taps the original so the page's own filter runs
    var orig = document.querySelector("[data-chips]"), copy = h.querySelector(".sf-chips");
    function mirror() {
      if (!orig) { copy.hidden = true; return; }
      copy.innerHTML = orig.innerHTML;
      copy.querySelectorAll("[data-cat]").forEach(function (c) { c.removeAttribute("id"); });
    }
    mirror();
    if (orig) new MutationObserver(mirror).observe(orig, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"], childList: true });
    copy.addEventListener("click", function (e) {
      var c = e.target.closest("[data-cat]"); if (!c || !orig) return;
      var twin = orig.querySelector('[data-cat="' + c.dataset.cat + '"]'); if (twin) twin.click();
      var top = (document.querySelector("[data-sections]") || document.querySelector("[data-products]") || tools);
      var y = top.getBoundingClientRect().top + window.scrollY - h.offsetHeight - 12;
      if (window.scrollY > y) window.scrollTo({ top: y, behavior: "smooth" });
    });
    h.querySelector("[data-back]").addEventListener("click", function (e) { if (history.length > 1 && document.referrer) { e.preventDefault(); history.back(); } });
    h.querySelector("[data-share]").addEventListener("click", function () { var b = document.querySelector(".hero [data-share]"); if (b) b.click(); });
    var on = false;
    function check() {
      var show = tools.getBoundingClientRect().bottom < 0;
      if (show === on) return; on = show;
      h.classList.toggle("on", on); h.setAttribute("aria-hidden", String(!on));
      h.querySelectorAll("a, button").forEach(function (el) { if (on) el.removeAttribute("tabindex"); else el.setAttribute("tabindex", "-1"); });
    }
    h.querySelectorAll("a, button").forEach(function (el) { el.setAttribute("tabindex", "-1"); });
    window.addEventListener("scroll", check, { passive: true }); check();
    // bag badge: same count and look as the hero's (js/store.js paints badges on load, before this header exists)
    var bag = h.querySelector('a[href="cart.html"]'), bd = document.createElement("span"); bd.className = "badge"; bag.appendChild(bd);
    function badge() { var n = S ? S.totals().count : 0; bd.textContent = n > 99 ? "99+" : n; bd.hidden = !n; }
    badge(); document.addEventListener("cart:change", badge);
  }
  // dark status bar (same assets as js/common.js) for the compact header, which is added after common.js has run
  function darkBar() {
    return '<div class="sb-time"><img alt="9:41" src="' + A + '2bebf8efc44a6982f41b0353dcda984bd4cc44ca.svg" width="34.584" height="15.72"></div>' +
      '<div class="sb-icons"><img alt="" src="' + A + '325785e96676eb26f07f2f562d32e0d6f3066f4d.svg" width="20.96" height="14.672">' +
      '<img alt="" src="' + A + 'dc9fbc01c78351bb9ecae4eb00a428f83510dbc5.svg" width="16.768" height="14.672">' +
      '<img alt="" src="' + A + 'a8445e4e6676cc7fbf289fec82e4e63feab420a9.svg" width="26.2" height="12.576"></div>' +
      '<img class="sb-indicator" alt="" src="' + A + '98116a9e50f567ed6cf60b6eeeec15738e86388c.svg" width="6.288" height="6.288">';
  }

  /* ---- in-card stepper ---- */
  function steps() {
    if (!S) return;
    document.querySelectorAll(".product[data-product]").forEach(function (card) {
      var id = card.dataset.product, shot = card.querySelector(".shot"), add = shot && shot.querySelector(".add");
      if (!shot || !add) return;
      var q = S.get(id), st = shot.querySelector(".qstep"), blocked = card.classList.contains("vs-shut") || card.classList.contains("vb-out");
      if (!q || blocked) { if (st) st.hidden = true; add.classList.remove("sf-hide"); return; }
      if (!st) {
        st = document.createElement("div"); st.className = "qstep"; st.setAttribute("role", "group");
        st.innerHTML = '<button type="button" data-dec></button><output aria-live="polite"></output><button type="button" data-inc aria-label="Add one more"><img alt="" src="' + PLUS + '" width="18.6667" height="18.6667"></button>';
        shot.appendChild(st);
      }
      var nm = (S.catalog[id] || {}).name || "item", dec = st.querySelector("[data-dec]");
      st.hidden = false; add.classList.add("sf-hide");
      st.setAttribute("aria-label", "Quantity of " + nm);
      st.querySelector("output").textContent = q > 99 ? "99" : q;
      dec.innerHTML = q > 1 ? '<img alt="" src="' + MINUS + '" width="16" height="16">' : '<img alt="" src="' + BIN + '" width="14" height="14">';
      dec.setAttribute("aria-label", q > 1 ? "Remove one" : "Remove from cart");
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".qstep button"); if (!b || !S) return;
    e.preventDefault(); e.stopPropagation();
    var id = b.closest(".product").dataset.product, q = S.get(id);
    if (b.hasAttribute("data-inc")) S.add(id, 1);
    else { S.set(id, q - 1); if (q - 1 <= 0) S.toast && S.toast("Removed from cart"); }
  }, true);

  /* ---- View Cart (n) ---- */
  function cartBar(sid) {
    if (!S) return;
    var a = document.querySelector(".sf-cart");
    if (!a) { a = document.createElement("a"); a.className = "sf-cart"; a.href = "cart.html"; a.hidden = true; document.querySelector("main.screen").appendChild(a); }
    var n = S.totals().count, mine = !S.cartStore() || S.cartStore() === sid || S.cartStore() === (S.branchFor ? S.branchFor(sid) : sid);
    a.hidden = !n || !mine;
    a.textContent = "View Cart (" + (n > 99 ? "99+" : n) + ")";
    a.setAttribute("aria-label", "View cart, " + n + (n === 1 ? " item" : " items"));
    document.querySelector("main.screen").classList.toggle("has-cartbar", !a.hidden);   // room under the last row
  }

  /* ---- carousel dots ---- */
  function dots() {
    var rail = document.querySelector(".store-promos"); if (!rail) return;
    var ads = rail.querySelectorAll(".store-promo"); if (ads.length < 2) return;
    var d = document.createElement("div"); d.className = "sf-dots"; d.setAttribute("aria-hidden", "true");
    d.innerHTML = Array.prototype.map.call(ads, function (x, i) { return "<i" + (i ? "" : ' class="on"') + "></i>"; }).join("");
    rail.after(d);
    rail.addEventListener("scroll", function () {
      var w = ads[1].offsetLeft - ads[0].offsetLeft || 1, k = Math.round(rail.scrollLeft / w);
      if (rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2) k = ads.length - 1;
      d.querySelectorAll("i").forEach(function (x, i) { x.classList.toggle("on", i === k); });
    }, { passive: true });
  }

  window.VencoStorefront = {
    init: function (o) {
      o = o || {};
      if (o.head !== false) head(o);
      dots(); steps(); cartBar(o.sid);
      document.addEventListener("cart:change", function () { steps(); cartBar(o.sid); });
      document.addEventListener("closed:change", steps);
    },
    steps: steps
  };
})();
