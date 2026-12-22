// Orders hub (FRD RES-014): My Cart / Ongoing / Completed, fed by js/store.js (venco:orders).
//   • My Cart tab opens saved-cart.html when there's a draft cart (with its age), else orders-empty.html.
//   • Ongoing: every order still in progress, with its stage (VencoStore.stage) and the delivery promise or
//     booked slot (no countdowns). None → empty state with a CTA to order.
//   • Completed: delivered / declined / cancelled orders (declined + cancelled carry a refund note), each with a
//     one-tap "Repeat order" that refills the cart and goes straight to checkout (RES-007). The designed cards stay
//     below as sample history.
// Load at the end of <body> on orders-ongoing.html, orders-completed.html and orders-empty.html.
(function () {
  var S = window.VencoStore; if (!S) return;
  var A = "../assets/figma/";
  var LIVE = ["new", "accepted", "packed", "rider_assigned", "on_the_way"], DONE = ["delivered", "rejected", "cancelled"];
  var PAGE = { new: "track-confirmed.html", accepted: "track-rider-assigned.html", packed: "track-packed.html", rider_assigned: "track-packed.html", on_the_way: "track-on-the-way.html", delivered: "track-on-the-way-2.html" };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function hm(ms) { var d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? "am" : "pm"); }
  function day(ms) { var t = new Date(); t.setHours(0, 0, 0, 0); var x = new Date(ms); x.setHours(0, 0, 0, 0); var n = Math.round((x - t) / 864e5); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : DOW[new Date(ms).getDay()]; }
  function age(ms) { var m = Math.max(1, Math.round((Date.now() - ms) / 60000)); return m < 60 ? m + "m" : m < 1440 ? Math.round(m / 60) + "h" : Math.round(m / 1440) + "d"; }
  function sidOf(o) { return o.home || o.sid || "unilever"; }
  function store(o) { return S.stores[sidOf(o)] || S.stores[o.sid] || {}; }
  function logo(o) {
    var st = store(o);
    if (!st.logo) return '<span class="o-logo"><b>' + esc(String(st.short || "S").charAt(0)) + "</b></span>";
    return '<span class="o-logo"' + (st.logoBg && st.logoBg !== "#fff" ? ' style="background:' + esc(st.logoBg) + '"' : "") + '><img alt="" src="' + A + esc(st.logo) + '" style="width:34px;height:34px;object-fit:contain;transform:translate(-50%, -50%)"></span>';
  }
  function track(o) { return (PAGE[o.status] || "track-confirmed.html") + "?o=" + encodeURIComponent(o.id); }
  function mine(list) { return S.orders().filter(function (o) { return list.indexOf(o.status) > -1; }).sort(function (a, b) { return b.at - a.at; }); }
  window.VencoOrders = { live: function () { return mine(LIVE); }, done: function () { return mine(DONE); } };

  /* ---------- tabs: My Cart follows the draft cart ---------- */
  function tabs() {
    var a = document.querySelector(".o-tabs a"); if (!a) return;
    var d = S.draft();
    if (a.getAttribute("aria-current") !== "page") a.setAttribute("href", d ? "saved-cart.html" : "orders-empty.html");
    a.querySelector(".trim").textContent = d ? "My Cart · " + age(d.at) : "My Cart";
    if (d) a.setAttribute("aria-label", "My Cart, " + d.count + (d.count === 1 ? " item" : " items") + ", started " + age(d.at) + " ago");
  }
  tabs();
  document.addEventListener("cart:change", tabs);

  /* ---------- Menu / profile "Orders" entry: live counts; the link opens the hub on the right tab ---------- */
  document.querySelectorAll("[data-orders-entry]").forEach(function (a) {
    var n = mine(LIVE).length, d = S.draft();
    a.setAttribute("href", "orders.html");
    var sm = a.querySelector(".txt small"); if (sm) sm.textContent = n ? n + (n === 1 ? " ongoing order" : " ongoing orders") : d ? "Cart saved " + age(d.at) + " ago" : "No ongoing orders";
    var c = a.querySelector(".cnt"); if (c) { c.hidden = !n; c.style.display = n ? "" : "none"; var t = c.querySelector(".trim"); if (t) t.textContent = n; }
  });

  // Venco Wallet balance on the menu / profile rows
  function bal() { document.querySelectorAll("[data-wallet-balance]").forEach(function (el) { el.textContent = "Balance: " + S.naira(S.wallet().balance); }); }
  bal(); document.addEventListener("wallet:change", bal);
  window.addEventListener("storage", function (e) { if (e.key === "venco:r:wallet") bal(); });

  /* Figma 3:8091 card wording: "Order Confirmed", "Preparing Order", "Rider on the way", "Arrives in 20 mins",
     rider as "Musa K. • 1.5km away". */
  var TITLE = { Placed: "Order Placed", Confirmed: "Order Confirmed", Accepted: "Order Confirmed", Preparing: "Preparing Order", "Out for delivery": "Rider on the way" };
  function minsLeft(o) { var due = S.swiftDue && S.swiftDue(o); if (!due) return ""; var m = Math.round((due - Date.now()) / 60000); return m > 0 ? m + (m === 1 ? " min" : " mins") : ""; }
  function shortName(n) { var p = String(n || "Rider").trim().split(/\s+/); return p.length > 1 ? p[0] + " " + p[p.length - 1][0] + "." : p[0]; }
  function kmAway(o) { if (o.rider && o.rider.km) return o.rider.km + "km away"; var h = 0, k = String(o.id); for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return (0.6 + (h % 20) / 10).toFixed(1) + "km away"; }

  /* ---------- Ongoing ---------- */
  var ongoing = document.querySelector("[data-ongoing]");
  function paintOngoing() {
    var list = mine(LIVE), empty = document.querySelector("[data-ongoing-empty]");
    ongoing.hidden = !list.length; if (empty) empty.hidden = !!list.length;
    ongoing.innerHTML = list.map(function (o) {
      var st = store(o), sg = S.stage(o), sched = o.slot && o.slot.start, r = o.rider, out = o.status === "on_the_way";
      var sp = S.speedFor(sidOf(o), (o.customer && o.customer.estate) || S.currentEstate()), win = sp.swift || (S.TIER[S.coverageOf(sidOf(o)).tier] || {}).swift || "30–45 min";
      var right = sched ? '<p class="trim"' + (sg.late ? ' style="color:#b86e00"' : "") + '>' + (sg.late ? "Late" : "Scheduled") + '</p><span><img alt="" src="' + A + 'ecfb4b454c7ace5de763a856ab3238a1f0d610c6.svg" width="10" height="10"><em class="trim" style="font-style:normal">' + (o.deliverAt && o.deliverAt.start ? (sg.late ? "due " + day(o.deliverAt.end) + " " + hm(o.deliverAt.end) : day(o.deliverAt.start) + " " + hm(o.deliverAt.start) + "–" + hm(o.deliverAt.end)) : o.slot.window ? (sg.late ? "due " : "by ") + day(o.slot.end) + " " + hm(o.slot.end) : day(o.slot.start) + " " + hm(o.slot.start) + "–" + hm(o.slot.end)) + "</em></span>"
        : '<p class="trim"' + (sg.late ? ' style="color:#b86e00"' : "") + '>' + (sg.late ? "Late" : "Arrives in") + '</p><span><img alt="" src="' + A + 'ecfb4b454c7ace5de763a856ab3238a1f0d610c6.svg" width="10" height="10"><em class="trim" style="font-style:normal">' + esc(sg.late ? "due " + hm(S.swiftDue(o)) : minsLeft(o) || win) + "</em></span>";
      if (S.isPickup && S.isPickup(o)) {                                  // pickup: where to collect, and when it's ready
        var pk = o.pickup || {}, acc = (o.history || []).filter(function (h) { return h.status === "accepted"; })[0];
        var when = o.status === "packed" ? "ready now" : o.readyBy && o.readyBy - Date.now() > 12 * 3600000 ? "ready " + (o.readyBy - Date.now() > 5 * 864e5 ? new Date(o.readyBy).getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][new Date(o.readyBy).getMonth()] : day(o.readyBy).replace(/^(Today|Tomorrow)$/, function (w) { return w.toLowerCase(); })) : o.readyBy ? "ready " + hm(o.readyBy) : acc ? "ready " + hm(acc.at + (pk.readyMins || 20) * 60000) : "ready in ~" + (pk.readyMins || 20) + " min";
        right = '<p class="trim">Pickup' + (pk.name ? " · " + esc(pk.name) : "") + '</p><span><img alt="" src="' + A + 'ecfb4b454c7ace5de763a856ab3238a1f0d610c6.svg" width="10" height="10"><em class="trim" style="font-style:normal">' + esc(when) + "</em></span>";
      }
      var cur = Math.min(sg.index, 3), bars = [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < cur ? "done" : i === cur ? "now" : "") + '"></i>'; }).join("");   // Figma 3:8182: four bars
      var note = out && r && r.name
        ? '<img alt="" src="' + A + '978bb1e682564e4f9baa2713dcf70e0bed06337c.svg" width="20" height="20"><span class="who"><span class="trim">' + esc(shortName(r.name)) + '</span><i></i><span class="trim">' + kmAway(o) + "</span></span>"
        : '<img alt="" src="' + A + '876a1dead08ea6eb224796ac287939e5a8fdcd04.svg" width="20" height="20"><span class="trim">' + esc(sg.sub) + "</span>";
      var call = out && r && r.phone ? '<a class="call" href="tel:' + String(r.phone).replace(/[^\d+]/g, "") + '" aria-label="Call ' + esc(r.name || "rider") + '"><img alt="" src="' + A + '7252eb2e06f81b1d4702cc858ee4bb0a8c7d09de.svg" width="16" height="16"></a>' : "";
      return '<article class="o-card" data-order="' + esc(o.id) + '"><a class="og-top" href="' + track(o) + '"><div class="og-row"><div class="og-store">' + logo(o) +
        '<div><small class="ell">' + esc(st.name || st.short || "Venco store") + '</small><b class="trim">' + esc(TITLE[sg.label] || sg.label) + '</b></div></div><div class="eta">' + right + "</div></div>" +
        '<div class="bars">' + bars + "</div></a>" +
        '<div class="o-foot"><div class="og-note">' + note + '</div><div class="og-actions">' + call + '<a class="o-pill-btn' + (call ? " tall" : "") + '" href="' + track(o) + '"><span class="trim">Track Order</span></a></div></div></article>';
    }).join("");
  }
  if (ongoing) {
    paintOngoing();
    window.addEventListener("storage", function (e) { if (e.key === "venco:orders") paintOngoing(); });
    document.addEventListener("orders:change", paintOngoing);
    window.addEventListener("pageshow", function (e) { if (e.persisted) paintOngoing(); });
  }

  /* ---------- Completed ---------- */
  var done = document.querySelector("[data-completed]");
  function refundNote(o) {
    var amt = S.naira(o.refund != null ? o.refund : (o.totals || {}).total || 0);
    return /wallet/i.test(o.payment || "") ? amt + " refunded to wallet" : amt + " refund on its way";
  }
  function paintCompleted() {
    done.innerHTML = mine(DONE).map(function (o) {
      var st = store(o), d = new Date(o.at), stop = o.status !== "delivered", t = (o.totals || {}).total || 0;
      var when = d.getDate() + " " + MON[d.getMonth()] + " · Order #" + o.id;
      var tag = o.status === "delivered" ? "Delivered" : o.status === "rejected" ? "Declined" : "Cancelled";
      var foot = stop
        ? '<p class="reason trim" title="' + esc(o.reason || "") + '">' + esc(o.reason ? o.reason + " · " : "") + refundNote(o) + "</p>"
        : '<a class="rate" href="track-on-the-way-2.html?o=' + encodeURIComponent(o.id) + '"><img alt="" src="' + A + '06f65811b7cee6c3d50dc29562659681f4274bf3.svg" width="12.4392" height="12"><span class="trim">Rate your order</span></a>';
      return '<article class="o-card" data-status="' + (stop ? "cancelled" : "delivered") + '" data-order="' + esc(o.id) + '">' +
        '<a class="co-top" href="order-details.html?o=' + encodeURIComponent(o.id) + '" aria-label="Order details, ' + esc(st.name || "") + '"><div class="co-store">' + logo(o) +
        '<div style="width:156px"><b class="trim">' + esc(st.name || st.short || "Venco store") + '</b><small class="ell">' + esc(when) + "</small></div></div>" +
        '<div class="co-price"><b class="trim">' + (stop ? "<s>" + S.naira(t) + "</s>" : S.naira(t)) + '</b><small class="ell' + (stop ? " bad" : "") + '">' + (stop ? (o.status === "rejected" ? "Declined" : "Refunded") : tag) + "</small></div></a>" +
        '<div class="o-foot">' + foot + '<button type="button" class="o-pill-btn outline" data-repeat="' + esc(o.id) + '"><span class="trim">Repeat Order</span></button></div></article>';
    }).join("");
  }
  if (done) {
    paintCompleted();
    window.addEventListener("storage", function (e) { if (e.key === "venco:orders") { paintCompleted(); document.dispatchEvent(new CustomEvent("orders:painted")); } });
  }

  /* ---------- Repeat order: refill the cart with that order, then straight to checkout (RES-007) ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-repeat]"); if (!b) return;
    e.preventDefault();
    var id = b.dataset.repeat, o = S.orders().filter(function (x) { return x.id === id; })[0];
    if (!o && b.dataset.lines) o = { lines: JSON.parse(b.dataset.lines) };   // designed sample cards
    if (!o || !S.reorder(o)) { S.toast("These items aren’t available right now"); return; }
    location.href = "checkout.html";
  });
})();
