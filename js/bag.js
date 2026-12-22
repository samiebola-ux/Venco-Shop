// Bag extras (cart, cart-full, saved-cart, and the checkout screens):
//   RES-012  one store per cart: an older cart holding several stores is flagged, with "Keep <store>" buttons
//   RES-010  items that went out of stock while in the cart are flagged, with a Remove button (checkout blocks on them)
//   RES-013  free-delivery progress toward ₦10,000, then a "free delivery unlocked" confirmation
//   RES-013b quick-add strip: up to 4 in-stock items ≤ ₦1,500 from the same store that aren't in the cart
// Slots: [data-bag-alerts], [data-free], [data-quick]; delivery-fee cells: [data-sum=delivery].
// Look: the closed-store bag cards from js/store.js (.vs-bag-row), the Saved Cart notice colour (#edf9d9).
(function () {
  var S = window.VencoStore; if (!S) return;
  var CHEAP = 1500, MAX_QUICK = 4, naira = S.naira;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function short(n) { return String(n || "").split(" ").slice(0, 3).join(" "); }
  function storeName(sid) { var s = S.stores[sid] || {}; return s.short || s.name || "this store"; }

  function problems() {
    var l = S.lines(), sids = [];
    l.forEach(function (x) { var s = x.item.sid; if (s && sids.indexOf(s) < 0) sids.push(s); });
    return { oos: l.filter(function (x) { return x.item.available === false; }).map(function (x) { return x.id; }), stores: sids };
  }

  var css = document.createElement("style");
  css.textContent = [
    ".vb-alerts{display:flex;flex-direction:column;gap:10px}.vb-alerts:empty{display:none}",
    ".vb-alerts .vs-bag-t b{line-height:20px}",
    ".vb-sched{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:12px;background:#f3f6f5;border:1px solid #e3e9e7}",
    ".vb-sched-ic{flex:none;width:36px;height:36px;border-radius:50%;background:var(--green-500);color:var(--lime);display:grid;place-items:center}.vb-sched-ic svg{width:18px;height:18px}",
    ".vb-sched p{font:400 12.5px/18px var(--font-inter);color:#5c6360}.vb-sched b{display:block;margin-bottom:2px;font:600 13.5px/19px var(--font-inter);color:var(--ink)}",
    ".vb-shake{animation:vb-shake .4s ease}@keyframes vb-shake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}",
    ".vb-oos-line :is(.ci-thumb,.o-thumb){opacity:.5;filter:grayscale(1)}.vb-oos-line .amt{color:#9a9a9a!important;text-decoration:line-through}",
    ".vb-oos-note{margin-top:4px;font:600 12px/16px var(--font-inter);color:#d6331c;white-space:nowrap}",
    ":is(.ci-info,.item .info,.sc-item .info) > .vb-oos-note{margin-top:-10px}",
    /* free delivery progress */
    ".vb-free{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:12px;background:#edf9d9}",
    ".vb-free[hidden]{display:none}",
    ".vb-free-t{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:2px 10px;font:500 13px/18px var(--font-inter);color:var(--ink)}.vb-free-t>span{white-space:nowrap}",
    ".vb-free-t b{font-weight:700}.vb-free-t small{flex-shrink:0;font:500 12px/16px var(--font-inter);color:#5c6360}",
    ".vb-bar{position:relative;height:8px;border-radius:8px;background:#fff;overflow:hidden}",
    ".vb-bar > i{position:absolute;left:0;top:0;bottom:0;border-radius:8px;background:var(--green-500);transition:width .45s cubic-bezier(.2,.8,.2,1)}",
    ".vb-free-s{font:400 12px/16px var(--font-inter);color:#5c6360}",
    ".vb-won{flex-direction:row;align-items:center;gap:12px;background:var(--green-500);color:#fff;animation:vb-pop .5s cubic-bezier(.2,.9,.3,1.3)}",
    "@keyframes vb-pop{from{transform:scale(.94);opacity:.4}}",
    ".vb-won .vb-disc{flex:none;width:36px;height:36px;border-radius:50%;background:var(--lime);color:var(--green-500);display:grid;place-items:center}.vb-won .vb-disc svg{width:18px;height:18px}",
    ".vb-won p{font:600 14px/20px var(--font-sora);color:#fff}.vb-won p small{display:block;margin-top:2px;font:400 12px/16px var(--font-inter);color:rgba(255,255,255,.75)}",
    ".vb-won p small s{color:rgba(255,255,255,.55)}",
    /* quick add */
    ".vb-quick{display:flex;flex-direction:column;gap:12px}.vb-quick[hidden]{display:none}",
    ".vb-quick h2{font:600 14px/20px var(--font-inter);color:var(--ink)}.vb-quick h2 small{display:block;font:400 12px/16px var(--font-inter);color:#757575;margin-top:2px}",
    ".vb-rail{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;margin:0 -20px;padding:2px 20px;list-style:none}.vb-rail::-webkit-scrollbar{display:none}",
    ".vb-card{position:relative;flex:none;width:118px;display:flex;flex-direction:column;gap:8px;padding:8px;border:1px solid #e5e8ef;border-radius:12px;background:#fff}",
    ".vb-pic{position:relative;height:74px;border-radius:8px;background:#f7f8f7;display:grid;place-items:center;overflow:clip}",
    ".vb-pic .vs-thumb{position:relative}",
    ".vb-name{font:500 12px/16px var(--font-inter);color:var(--ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:32px}",
    ".vb-row{display:flex;align-items:center;justify-content:space-between}",
    ".vb-price{font:600 13px/18px var(--font-inter);color:var(--ink)}",
    ".vb-add{width:28px;height:28px;border-radius:50%;background:var(--green-500);color:var(--lime);display:grid;place-items:center;cursor:pointer}",
    ".vb-add svg{width:14px;height:14px}"
  ].join("");
  document.head.appendChild(css);
  var ICON = {
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>',
    store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5v10h16v-10M9.5 19.5v-5h5v5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
  };

  function paintAlerts(pr) {
    document.querySelectorAll("[data-bag-alerts]").forEach(function (box) {
      box.classList.add("vb-alerts"); box.setAttribute("role", "status");
      var h = "";
      if (pr.stores.length > 1) {
        h += '<div class="vs-bag-row"><span class="vs-closed-ic">' + ICON.store + '</span><div class="vs-bag-t"><b>Your cart has items from ' + pr.stores.length + " stores</b>" +
          "<span>You can only order from one store at a time. Choose the store to keep and we’ll remove the rest.</span>" +
          '<div class="vs-bag-acts">' + pr.stores.map(function (sid) {
            var n = S.lines().filter(function (l) { return l.item.sid === sid; }).reduce(function (s, l) { return s + l.qty; }, 0);
            return '<button type="button" data-vb-keep="' + esc(sid) + '">Keep ' + esc(storeName(sid)) + " (" + n + ")</button>";
          }).join("") + "</div></div></div>";
      }
      if (pr.oos.length) {
        var names = pr.oos.map(function (id) { return esc(short(S.catalog[id].name)); }), one = pr.oos.length === 1;
        var off = pr.oos.every(function (id) { return S.catalog[id].branchOff; }) ? S.catalog[pr.oos[0]].branchOff : "";   // the branch serving them doesn't sell it
        h += '<div class="vs-bag-row"><span class="vs-closed-ic">' + ICON.alert + '</span><div class="vs-bag-t"><b>' + (off ? (one ? "1 item isn’t" : pr.oos.length + " items aren’t") + " sold at the " + esc(off) + " branch" : (one ? "1 item is" : pr.oos.length + " items are") + " out of stock") + "</b>" +
          "<span>" + (off ? names.join(", ") + (one ? " isn’t" : " aren’t") + " available from the branch that delivers to you. Remove " + (one ? "it" : "them") + " to place your order."
            : names.join(", ") + " sold out since you added " + (one ? "it" : "them") + ". Remove " + (one ? "it" : "them") + " to place your order.") + "</span>" +
          '<div class="vs-bag-acts"><button type="button" data-vb-drop-oos>Remove ' + (pr.oos.length === 1 ? "item" : "items") + "</button></div></div></div>";
      }
      // one store: say up front when this order is a 24–48 hour scheduled delivery (and why)
      if (pr.stores.length === 1 && S.schedInfo && !document.querySelector("[data-place]")) {   // checkout explains it in Delivery Time
        var sid = pr.stores[0], ids = S.lines().map(function (l) { return l.id; }), info = S.schedInfo(sid, ids);
        if (info.sched) {
          var why = info.store ? esc(storeName(sid)) + " delivers to your estate on schedule."
            : "<b style=\"display:inline;font:inherit;font-weight:600\">" + esc(info.items.length === 1 ? short(info.items[0]) : info.items.length + " items") + "</b> " + (info.items.length === 1 ? "is" : "are") + " delivered on schedule" +
              (ids.length > info.items.length ? ", so everything from " + esc(storeName(sid)) + " comes together." : ".");
          h += '<div class="vb-sched"><span class="vb-sched-ic">' + ICON.cal + "</span><p><b>Scheduled delivery · arrives in 24–48 hrs</b>" + why + "</p></div>";
        }
      }
      if (box.innerHTML !== h) box.innerHTML = h;
    });
  }
  function flagRows(pr) {
    document.querySelectorAll("[data-cart-list] [data-item], #items .item[data-id], #scItems .sc-item[data-id]").forEach(function (r) {
      var id = r.dataset.item || r.dataset.id, out = pr.oos.indexOf(id) > -1, note = r.querySelector(".vb-oos-note");
      r.classList.toggle("vb-oos-line", out);
      if (out && !note) { note = document.createElement("p"); note.className = "vb-oos-note"; var bo = (S.catalog[id] || {}).branchOff; note.textContent = bo ? "Not at the " + bo + " branch · remove to continue" : "Out of stock · remove to continue"; var nm = r.querySelector(".ci-name, .name"); (nm || r).insertAdjacentElement(nm ? "afterend" : "beforeend", note); }
      if (!out && note) note.remove();
    });
  }
  function paintFree(t) {
    document.querySelectorAll("[data-free]").forEach(function (box) {
      box.hidden = !t.count || t.pickup; if (box.hidden) return;   // nothing to deliver on a pickup order
      box.className = "vb-free" + (t.freeDelivery ? " vb-won" : "");
      var h;
      if (t.freeDelivery) {
        var byCode = t.subtotal < t.freeAt;
        h = '<span class="vb-disc">' + ICON.check + "</span><p>" + (byCode ? "Free delivery applied" : "You’ve unlocked free delivery!") +
          "<small>" + (byCode ? "Your promo code covers the delivery fee" : "Your <s>" + naira(t.deliveryWas) + "</s> delivery fee is on us") + "</small></p>";
      } else {
        var pct = Math.min(100, t.subtotal / t.freeAt * 100);
        h = '<p class="vb-free-t"><span>Add <b>' + naira(t.toFree) + "</b> more for free delivery</span><small>" + naira(t.subtotal) + " / " + naira(t.freeAt) + "</small></p>" +
          '<div class="vb-bar" role="progressbar" aria-label="Progress to free delivery" aria-valuemin="0" aria-valuemax="' + t.freeAt + '" aria-valuenow="' + t.subtotal + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
          '<p class="vb-free-s">Delivery is free on orders of ' + naira(t.freeAt) + " or more</p>";
      }
      var key = t.freeDelivery + ":" + t.subtotal;
      if (box.dataset.k === key) return;
      // keep the bar element so the width animates
      var bar = box.querySelector(".vb-bar > i"), was = bar && bar.style.width;
      box.innerHTML = h; box.dataset.k = key;
      var nb = box.querySelector(".vb-bar > i");
      if (nb && was) { var w = nb.style.width; nb.style.width = was; void nb.offsetWidth; nb.style.width = w; }
    });
  }
  function quickItems(sid) {
    if (!sid || S.closedInfo(sid)) return [];
    return Object.keys(S.catalog).filter(function (id) {
      var it = S.catalog[id];
      return it.sid === sid && !it.hidden && !it.virtual && it.available !== false && S.stockOf(id) !== "out" && it.price <= CHEAP && !S.get(id);
    }).sort(function (a, b) { return S.catalog[a].price - S.catalog[b].price; }).slice(0, MAX_QUICK);
  }
  function paintQuick(pr) {
    document.querySelectorAll("[data-quick]").forEach(function (box) {
      var sid = pr.stores.length === 1 ? pr.stores[0] : null, ids = quickItems(sid);
      box.hidden = !ids.length; box.classList.add("vb-quick");
      var key = ids.join(); if (box.dataset.k === key) return; box.dataset.k = key;
      if (!ids.length) { box.innerHTML = ""; return; }
      box.innerHTML = "<h2>Add a little extra<small>Under " + naira(CHEAP) + " from " + esc(storeName(sid)) + "</small></h2>" +
        '<ul class="vb-rail">' + ids.map(function (id) {
          var it = S.catalog[id], r = it.box ? it.box[0] / it.box[1] : 1;
          return '<li class="vb-card" data-product="' + id + '"><span class="vb-pic">' + S.thumb(id, r >= 1 ? 60 : 64) + '</span><p class="vb-name">' + esc(it.name) + "</p>" +
            '<div class="vb-row"><span class="vb-price">' + naira(it.price) + '</span><button type="button" class="vb-add" data-add-to-cart="' + id + '" aria-label="Add ' + esc(short(it.name)) + '">' + ICON.plus + "</button></div></li>";
        }).join("") + "</ul>";
    });
  }
  function paintFees(t) {
    // cart screens: delivery fee cell shows ₦0 with ₦1,800 struck through once free (checkout does the same in js/pay.js)
    if (window.VencoPay && document.querySelector("[data-place]")) return;
    document.querySelectorAll("[data-sum=delivery]").forEach(function (el) {
      el.innerHTML = t.freeDelivery && t.count ? '<span style="font-weight:400;color:#9a9a9a;text-decoration:line-through;margin-right:6px">' + naira(t.deliveryWas) + '</span><span style="color:#679a0f">' + naira(0) + "</span>" : naira(t.deliveryWas);
    });
  }
  function paint() {
    var t = S.totals(), pr = problems();
    paintAlerts(pr); flagRows(pr); paintFree(t); paintQuick(pr); paintFees(t);
  }
  document.addEventListener("click", function (e) {
    var k = e.target.closest("[data-vb-keep]");
    if (k) { var keep = k.dataset.vbKeep; S.lines().forEach(function (l) { if (l.item.sid !== keep) S.remove(l.id); }); S.toast("Kept " + storeName(keep) + " · removed the rest"); return; }
    if (e.target.closest("[data-vb-drop-oos]")) { problems().oos.forEach(function (id) { S.remove(id); }); S.toast("Removed out-of-stock items"); }
  });
  document.addEventListener("cart:change", function () { setTimeout(paint, 0); });
  document.addEventListener("catalog:change", function () { S.refresh(); paint(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paint); else paint();
  window.VencoBag = { problems: problems, paint: paint, quickItems: quickItems };
})();
