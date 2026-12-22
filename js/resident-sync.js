// Resident App ← merchant portal: things the store does in the portal that residents should see.
//   • Store reviews: the store's reviews with its PUBLIC replies (review replies are public only).
//   • Refunds: an order the store declines or cancels is refunded to the Venco Wallet once (paid by wallet).
//   • Back in stock (RES-011): a restock broadcast (venco:m:restocked) newer than the resident's alert shows a toast,
//     joins Notifications and clears the alert.
//   • Notifications: declines / cancellations with the store's reason and refund, and back-in-stock items.
// There is no store → resident messaging and no relay calls (FRD decision 2): tracking.js handles the order screens.
// Reads the shared localStorage the portal writes (same origin). Renders in the Figma markup + classes.
(function () {
  var S = window.VencoStore; if (!S) return;
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dmy(t) { var d = new Date(t); return d.getDate() + " " + MON[d.getMonth()]; }
  function ago(t) { var s = Math.max(1, Math.round((Date.now() - t) / 1000)); if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " hr ago"; var d = Math.round(s / 86400); return d === 1 ? "Yesterday" : d + " days ago"; }
  function mask(n) { var p = String(n || "Resident").trim().split(/\s+/); return p.length > 1 ? p[0] + " " + p[p.length - 1][0] + "." : p[0]; }
  function initials(n) { return String(n || "").split(/\s+/).map(function (w) { return w[0] || ""; }).slice(0, 2).join("").toUpperCase(); }
  var STAR = "M12.1257 5.49191L9.62526 7.64948L10.387 10.8761C10.4291 11.0513 10.4183 11.235 10.3559 11.404C10.2936 11.573 10.1826 11.7197 10.037 11.8257C9.89128 11.9316 9.71748 11.992 9.53749 11.9993C9.3575 12.0065 9.17941 11.9602 9.02572 11.8663L6.21971 10.1393L3.41204 11.8663C3.25836 11.9597 3.08049 12.0055 2.90081 11.998C2.72114 11.9905 2.54769 11.93 2.40232 11.8242C2.25695 11.7183 2.14614 11.5723 2.08378 11.4036C2.02142 11.2349 2.01028 11.0515 2.05176 10.8761L2.81628 7.64948L0.31584 5.49191C0.179945 5.37425 0.0816473 5.21925 0.0331899 5.04574C-0.0152676 4.87223 -0.0118026 4.68769 0.0431678 4.51613C0.0981382 4.34457 0.202225 4.19344 0.342477 4.08169C0.482729 3.96993 0.652757 3.90246 0.831342 3.88776L4.10913 3.62334L5.37364 0.562668C5.44214 0.395882 5.55842 0.253241 5.70773 0.152871C5.85704 0.0525013 6.03265 -0.000854492 6.21229 -0.000854492C6.39194 -0.000854492 6.56755 0.0525013 6.71686 0.152871C6.86617 0.253241 6.98245 0.395882 7.05095 0.562668L8.31489 3.62334L11.5927 3.88776C11.7716 3.90222 11.942 3.96948 12.0826 4.08112C12.2233 4.19276 12.3277 4.34385 12.383 4.51553C12.4382 4.68721 12.4418 4.87196 12.3933 5.04568C12.3448 5.21941 12.2464 5.37462 12.1103 5.49247L12.1257 5.49191Z";
  function stars(n) { var g = ""; for (var i = 0; i < 5; i++) g += '<path transform="translate(' + (i * 15.8678).toFixed(3) + ' 0)" d="' + STAR + '" ' + (i < n ? 'fill="#E4821C"' : 'fill="none" stroke="#E4821C" stroke-width=".7"') + "/>"; return '<svg width="75.9103" height="12" viewBox="-0.5 -0.5 76.9 13" aria-label="' + n + ' stars" role="img" style="display:block">' + g + "</svg>"; }

  /* ---------- store reviews: public replies only ---------- */
  (function () {
    var list = document.querySelector("[data-reviews]"); if (!list || !/store-reviews/.test(location.pathname)) return;
    var sid = new URLSearchParams(location.search).get("s") || "unilever", st = S.stores[sid] || {}, rv = read("venco:m:reviews:" + sid, null);
    if (!rv || !rv.length) return;   // the store hasn't opened the portal yet — keep the designed reviews
    var empty = list.querySelector("[data-rev-empty]"), logo = st.logo ? "../assets/figma/" + st.logo : "../assets/stores/pricepally/logo.svg";
    var rows = rv.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 12);
    [].slice.call(list.children).forEach(function (el) { if (el !== empty) el.remove(); });
    rows.forEach(function (r, i) {
      var pub = r.reply && r.replyVis !== "private";
      var html = (i ? '<div class="rule"><img alt="" src="../assets/figma/59ba75949a10e5a3f1332f80ce424d9879264ae6.svg" width="353" height="1"></div>' : "") +
        '<article class="review" data-stars="' + r.rating + '" data-order="' + (rows.length - i) + '"><div class="top"><div class="who"><span class="avatar"><span class="trim">' + esc(initials(mask(r.name))) + '</span></span>' +
        '<div class="id"><b class="trim">' + esc(mask(r.name)) + '</b><div class="when">' + stars(r.rating) + '<i></i><span class="trim">' + dmy(r.at) + "</span></div></div></div>" +
        '<span class="verified"><span class="ic"><img alt="" src="../assets/figma/220efacce8170627ef998f02aec27193ac16f4db.svg" width="13.5" height="13.5"></span><span class="trim">Verified order</span></span></div>' +
        '<div class="say" style="width:100%"><p class="trim">' + esc(r.text) + "</p>" + (r.tags && r.tags.length ? '<div class="tags">' + r.tags.map(function (t) { return '<span class="trim">' + esc(t) + "</span>"; }).join("") + "</div>" : "") + "</div>" +
        (pub ? '<div class="reply"><span class="logo"><img alt="" src="' + logo + '"></span><div class="txt"><b class="trim">' + esc(st.name || "Store") + '</b><p class="trim">' + esc(r.reply) + "</p></div></div>" : "") +
        '<button class="helpful" type="button" aria-pressed="false" data-helpful="0"><span class="lbl"><img alt="" src="../assets/figma/5db0a6bd71a894def2712ea38e30381f146ccc3b.svg" width="13.4405" height="12"><span class="trim">Helpful</span></span></button></article>';
      empty.insertAdjacentHTML("beforebegin", html);
    });
    var cnt = document.querySelector(".rev-bar .count"); if (cnt) cnt.textContent = rv.length + " reviews";
    list.querySelectorAll(".helpful").forEach(function (b) { b.addEventListener("click", function () { b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true")); }); });
  })();

  /* ---------- refunds for declined / cancelled orders (once per order) ---------- */
  function refunds() {
    S.orders().forEach(function (o) {
      if ((o.status !== "rejected" && o.status !== "cancelled") || o.refundedAt || !/wallet/i.test(o.payment || "")) return;
      var amt = (o.refund != null ? o.refund : (o.totals || {}).total || 0) + (o.addOn && o.addOn.total || 0);   // an extra pickup (RES-018) is refunded too
      S.updateOrder(o.id, { refundedAt: Date.now() });              // flag first so a second tab can't pay it twice
      if (amt > 0) S.walletCredit(amt, "Refund · Order " + o.id + (o.status === "rejected" ? " declined" : " cancelled"));
    });
  }

  /* ---------- back in stock: merchant broadcast newer than the resident's alert ---------- */
  var BIS = "venco:r:backinstock";
  function restocks() {
    var sent = read("venco:m:restocked", {}) || {}, alerts = read("venco:r:restock", {}) || {}, log = read(BIS, []) || [], hits = [];
    Object.keys(alerts).forEach(function (id) {
      if (!(sent[id] > alerts[id]) || !S.catalog[id]) return;
      S.restockAlert(id, false); hits.push(id); log.unshift({ id: id, at: sent[id] });
    });
    if (!hits.length) return;
    try { localStorage.setItem(BIS, JSON.stringify(log.slice(0, 20))); } catch (e) {}
    var it = S.catalog[hits[0]];
    setTimeout(function () { S.toast(hits.length > 1 ? hits.length + " items you wanted are back in stock" : it.name.split(" ").slice(0, 3).join(" ") + " is back in stock at " + (it.store || "the store")); }, 500);
    document.dispatchEvent(new CustomEvent("restock:change", { detail: hits }));
  }
  window.VencoResident = { refunds: refunds, restocks: restocks };
  refunds(); restocks();
  // same-tab changes (the storage event only fires in other tabs); refunds() flags an order before crediting, so this never pays twice
  document.addEventListener("orders:change", function () { refunds(); });
  window.addEventListener("storage", function (e) {
    if (e.key === "venco:orders") refunds();
    if (e.key === "venco:m:restocked" || e.key === "venco:inventory") restocks();
  });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { refunds(); restocks(); } });

  /* ---------- what the resident should be told about ---------- */
  function events() {
    var out = [];
    S.orders().forEach(function (o) {
      var st = S.stores[o.home || o.sid] || S.stores[o.sid] || {}, name = st.short || st.name || "Your store";
      if (o.status === "cancelled" || o.status === "rejected") {
        var h = (o.history || []).filter(function (x) { return x.status === o.status; }).pop() || {}, amt = S.naira(o.refund != null ? o.refund : (o.totals || {}).total || 0);
        var w = /wallet/i.test(o.payment || "");
        out.push({ at: h.at || o.at, kind: "stop", title: "Order " + o.id + " " + (o.status === "rejected" ? "declined" : "cancelled"), text: name + " · " + (o.reason ? o.reason + (o.cancelNote || o.rejectNote ? ": " + (o.cancelNote || o.rejectNote) : "") + " · " : "") + amt + (w ? " refunded to your wallet" : " refund on its way"), href: w ? "wallet.html" : "order-details.html?o=" + encodeURIComponent(o.id), cta: w ? "View wallet" : "View order" });
      }
    });
    (read(BIS, []) || []).forEach(function (b) {
      var it = S.catalog[b.id]; if (!it) return;
      out.push({ at: b.at, kind: "restock", title: (it.store || "Your store") + " restocked", text: it.name + " is back in stock", href: "product.html?p=" + encodeURIComponent(b.id), cta: "View item" });
    });
    return out.sort(function (a, b) { return b.at - a.at; });
  }

  /* ---------- notifications: prepend portal-driven items ---------- */
  (function () {
    var listEl = document.querySelector(".nt-list"); if (!listEl || !/notifications\.html/.test(location.pathname)) return;
    var ev = events().slice(0, 6); if (!ev.length) return;
    var seen = read("venco:r:seen", 0);
    var ICON = { stop: "../assets/figma/c9fffcfb35f3e1eab39975567f180c9a32754a1c.svg", restock: "../assets/figma/135296ce0050c0c581895e6acebd0f6738c38ca2.svg" };
    listEl.insertAdjacentHTML("afterbegin", ev.map(function (e) {
      var unread = e.at > seen;
      return '<article class="nt' + (unread ? " unread" : "") + '" data-live><span class="tile"><img alt="" src="' + ICON[e.kind] + '" width="20" height="20"><i class="dot"></i></span><div class="body"><div class="txt"><h3 class="trim">' + esc(e.title) + '</h3><p class="trim">' + esc(e.text) + '</p></div><div class="meta"><span class="ago">' + ago(e.at) + '</span><i></i><a href="' + e.href + '">' + e.cta + "</a></div></div></article>";
    }).join(""));
    var css = document.createElement("style");
    css.textContent = ".nt[data-live] .body{min-width:0;flex:1}.nt[data-live] .txt{min-width:0}.nt[data-live] .txt h3,.nt[data-live] .txt p{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}";
    document.head.appendChild(css);
    listEl.querySelectorAll("[data-live]").forEach(function (c) { c.addEventListener("click", function () { c.classList.remove("unread"); }); });
    var all = document.getElementById("markAll"); if (all) all.addEventListener("click", function () { try { localStorage.setItem("venco:r:seen", JSON.stringify(Date.now())); } catch (e) {} });
  })();
})();
