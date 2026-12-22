/* Floating order tracker — Figma component set 5200:8381 "Order tracker" (section 5168:8308).
   "Sits 12 px above the tab bar on any screen while an order is active; tapping it or Track opens Order Tracking.
   Status follows the order stages."
   Reads the resident's orders (localStorage venco:orders through VencoStore), shows the most recent one that is still
   live (new / accepted / packed / rider_assigned / on_the_way) and hides itself when there is none.
   Include after js/store.js on any screen with a footer.tabbar (css/tabbar.css). Not shown in ?bg=1 backdrop mode. */
(function () {
  var S = window.VencoStore;
  if (!S || /[?&]bg=1/.test(location.search)) return;
  var bar = document.querySelector("footer.tabbar"); if (!bar) return;
  var A = "../assets/figma/";
  var LIVE = ["new", "accepted", "packed", "rider_assigned", "on_the_way"];
  // the tracking screen for each status (same map as js/orders-hub.js / js/tracking.js)
  var PAGE = { new: "track-confirmed.html", accepted: "track-rider-assigned.html", packed: "track-packed.html", rider_assigned: "track-packed.html", on_the_way: "track-on-the-way.html" };
  // the four Figma variants: Order confirmed 5200:8377, Rider assigned 5200:8378, Order packed 5200:8379, Rider is on the way 5200:8380
  var VAR = { new: "confirmed", accepted: "rider", packed: "packed", rider_assigned: "packed", on_the_way: "ontheway" };
  var LABEL = { confirmed: "Order confirmed", rider: "Rider assigned", packed: "Order packed", ontheway: "Rider is on the way" };
  var PICK_LABEL = { new: "Order confirmed", accepted: "Getting it ready", packed: "Ready for pickup" };
  var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  var css = document.createElement("style");
  css.textContent = [
    ".otrk{position:absolute;left:50%;bottom:calc(100% + 12px);transform:translateX(-50%);width:353px;max-width:calc(100% - 40px);z-index:6;",
    "display:flex;align-items:center;gap:12px;padding:12px;border:1px solid var(--otrk-line);border-radius:12px;background:var(--otrk-bg);overflow:clip;",
    "box-shadow:0 6px 20px rgba(33,33,31,.18);color:var(--otrk-ink);-webkit-tap-highlight-color:transparent;transition:transform .15s ease}",
    ".otrk:active{transform:translateX(-50%) scale(.98)}",
    ".otrk[hidden]{display:none}",
    ".otrk .halo{position:absolute;left:-44px;top:-44px;width:156px;height:156px;pointer-events:none}",
    ".otrk .st{position:relative;flex:none;width:44px;height:44px;border-radius:22px;background:var(--otrk-dot);display:grid;place-items:center;overflow:clip}",
    ".otrk .st img{width:23px;height:23px}",
    ".otrk .tx{position:relative;flex:1 0 0;min-width:1px;display:flex;flex-direction:column;gap:4px;overflow:clip;white-space:nowrap}",
    ".otrk .tx b{font:600 14px/normal var(--font-sora);overflow:hidden;text-overflow:ellipsis}",
    ".otrk .tx small{font:400 12px/normal var(--font-inter);color:var(--otrk-sub);overflow:hidden;text-overflow:ellipsis}",
    ".otrk .go{position:relative;flex:none;padding:10px 16px;border-radius:8px;background:var(--otrk-btn);color:var(--otrk-btn-ink);font:600 13px/normal var(--font-sora);white-space:nowrap}",
    ".otrk--confirmed{--otrk-bg:#ffe76a;--otrk-line:#ffbc0b;--otrk-ink:#21201e;--otrk-sub:rgba(33,32,30,.82);--otrk-dot:#fff;--otrk-btn:#fff;--otrk-btn-ink:#21201e}",
    ".otrk--rider{--otrk-bg:#6ccbf2;--otrk-line:#4db6e3;--otrk-ink:#220e5b;--otrk-sub:rgba(34,14,91,.82);--otrk-dot:#fff;--otrk-btn:#fff;--otrk-btn-ink:#220e5b}",
    ".otrk--packed{--otrk-bg:#220e5b;--otrk-line:#34217a;--otrk-ink:#fff;--otrk-sub:rgba(255,255,255,.82);--otrk-dot:#c1f16d;--otrk-btn:#c1f16d;--otrk-btn-ink:#063935}",
    ".otrk--ontheway{--otrk-bg:#c1f16d;--otrk-line:#a9de4f;--otrk-ink:#063935;--otrk-sub:rgba(6,57,53,.82);--otrk-dot:#fff;--otrk-btn:#fff;--otrk-btn-ink:#063935}",
    ".otrk-space{flex:none;height:82px}"
  ].join("");
  document.head.appendChild(css);

  var card = document.createElement("a");
  card.className = "otrk"; card.hidden = true; card.setAttribute("data-order-tracker", "");
  card.innerHTML = '<img class="halo" alt="" width="156" height="156"><span class="st"><img alt="" width="23" height="23"></span>' +
    '<span class="tx"><b></b><small></small></span><span class="go">Track</span>';
  bar.appendChild(card);
  // room under the last section so the card never covers it when scrolled to the bottom
  var space = document.createElement("div"); space.className = "otrk-space"; space.hidden = true;
  bar.parentNode.insertBefore(space, bar);

  function hm(ms) { var d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? "am" : "pm"); }
  function day(ms) {
    var t = new Date(); t.setHours(0, 0, 0, 0); var x = new Date(ms); x.setHours(0, 0, 0, 0); var n = Math.round((x - t) / 864e5);
    return n === 0 ? "Today" : n === 1 ? "Tomorrow" : DOW[new Date(ms).getDay()];
  }
  function sidOf(o) { return o.home || o.sid; }
  function current() {
    var list = (S.orders() || []).filter(function (o) { return o && LIVE.indexOf(o.status) > -1; });
    list.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    return list[0] || null;
  }
  // the second line: "<stage> · <when>" (no countdowns: the store's delivery window, the slot, or the pickup point)
  function when(o) {
    if (o.fulfil === "pickup") return o.pickup && o.pickup.name ? o.pickup.name : "Pickup";
    var sl = o.deliverAt && o.deliverAt.start ? o.deliverAt : o.slot;
    if (sl && sl.start) return day(sl.start) + " " + hm(sl.start);
    if (o.status === "on_the_way") return "about 10 mins";
    var sp = {}; try { sp = S.speedFor(sidOf(o), (o.customer && o.customer.estate) || S.currentEstate()) || {}; } catch (e) {}
    var w = String(sp.swift || "30–45 min").replace(/-/g, "–").replace(/\s*mins?\b.*$/, "");
    return w + " mins";
  }
  function render() {
    var o = current();
    if (!o) { card.hidden = true; space.hidden = true; return; }
    var v = VAR[o.status] || "confirmed", st = (S.stores || {})[sidOf(o)] || (S.stores || {})[o.sid] || {};
    var label = o.fulfil === "pickup" ? PICK_LABEL[o.status] || LABEL[v] : LABEL[v];
    card.className = "otrk otrk--" + v;
    card.href = (PAGE[o.status] || "track-confirmed.html") + "?o=" + encodeURIComponent(o.id);
    card.querySelector(".halo").src = A + "tracker-halo-" + v + ".svg";
    card.querySelector(".st img").src = A + "tracker-icon-" + v + ".svg";
    card.querySelector(".tx b").textContent = st.name || o.store || "Your order";
    card.querySelector(".tx small").textContent = label + " · " + when(o);
    card.setAttribute("aria-label", "Track your order from " + (st.name || "the store") + ": " + label);
    card.hidden = false; space.hidden = false;
  }
  render();
  document.addEventListener("orders:change", render);
  window.addEventListener("storage", function (e) { if (!e.key || /^venco:order/.test(e.key)) render(); });   // the store moves it on (merchant portal tab)
  window.addEventListener("pageshow", render);
  setInterval(render, 15000);
  window.VencoOrderTracker = { render: render };
})();
