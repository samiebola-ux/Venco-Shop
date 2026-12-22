// Order Tracking group — small behaviours shared by the track-*.html screens.
(function () {
  var sameOrigin = document.referrer.indexOf(location.origin) === 0;

  // Close / back: go back when we came from inside the prototype, else follow the href fallback.
  document.querySelectorAll("[data-back]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      if (history.length > 1 && sameOrigin) { e.preventDefault(); history.back(); }
    });
  });

  // Order Summary expands / collapses.
  document.querySelectorAll(".summary .sum-head").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var box = btn.closest(".summary");
      var closed = box.classList.toggle("closed");
      btn.setAttribute("aria-expanded", String(!closed));
    });
  });

  // Star rating (review form): tap a star to set the rating.
  var ON = "../assets/figma/c1d04b1d2b94754d0f8dc7611e6e84d8c2441270.svg";
  var OFF = "../assets/figma/c266a32bbea6d37eb9c32f8855fe00b38eabd76b.svg";
  var stars = document.querySelectorAll("[data-star]");
  function rate(n) {
    stars.forEach(function (s) {
      var on = Number(s.dataset.star) <= n;
      s.querySelector("img").src = on ? ON : OFF;
      s.setAttribute("aria-checked", String(Number(s.dataset.star) === n));
    });
  }
  stars.forEach(function (s) {
    s.setAttribute("role", "radio");
    s.addEventListener("click", function () { rate(Number(s.dataset.star)); });
  });
  if (stars.length) {
    var r = Number(new URLSearchParams(location.search).get("r"));
    rate(r >= 1 && r <= 5 ? r : 4);
  }

  // Feedback chips toggle.
  document.querySelectorAll(".chip").forEach(function (c) {
    c.addEventListener("click", function () {
      c.setAttribute("aria-pressed", String(c.getAttribute("aria-pressed") !== "true"));
    });
  });

  // Note field: hide the styled placeholder once there is text.
  document.querySelectorAll(".note textarea").forEach(function (t) {
    var sync = function () { t.parentNode.classList.toggle("filled", t.value.length > 0); };
    t.addEventListener("input", sync); sync();
  });

  // Timeline sheet: tap the scrim or the handle to close it.
  document.querySelectorAll("[data-close]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      if (history.length > 1 && sameOrigin) history.back();
      else location.href = el.getAttribute("href") || "track-on-the-way.html";
    });
  });
})();

// Live order tracking (FRD RES-017, RES-018, RES-019).
// Every track-*.html screen (and order-cancel.html) paints one order: ?o=<order id>, else the resident's latest
// order (js/store.js venco:orders). The store moves it through its statuses in the merchant portal and these
// screens follow live via the storage event:
//   new → Placed · accepted (Packaging) → Preparing · packed / rider_assigned (Ready for pickup) → Preparing
//   on_the_way (Picked up) → Out for delivery · delivered → Delivered · rejected (Declined) / cancelled → stopped.
// The stepper and the timeline show VencoStore.STAGES driven by VencoStore.stage(o). No ETA countdowns: the strip
// shows the store's delivery promise (Swift) or the booked slot (Scheduled). With no live order each screen shows
// its own Figma stage as a demo order.
(function () {
  var S = window.VencoStore;
  if (!S || !S.stage) return;
  var A = "../assets/figma/", N = "../assets/new/";
  var here = location.pathname.split("/").pop() || "";
  if (!/^(track-|order-cancel)/.test(here) || here === "track-add-items.html") return;      // order-details.html only uses the generic behaviours above
  var qs = new URLSearchParams(location.search), QID = qs.get("o") || qs.get("id");
  var PAGE = { new: "track-confirmed.html", accepted: "track-rider-assigned.html", packed: "track-packed.html",
    rider_assigned: "track-packed.html", on_the_way: "track-on-the-way.html", delivered: "track-on-the-way-2.html" };
  var FOLLOW = ["track-confirmed.html", "track-rider-assigned.html", "track-packed.html", "track-on-the-way.html", "track-on-the-way-2.html"];
  // the stage each Figma screen shows when there is no live order
  var DEMO = { "track-confirmed.html": "new", "order-cancel.html": "new", "track-rider-assigned.html": "accepted", "track-packed.html": "packed",
    "track-on-the-way.html": "on_the_way", "track-timeline.html": "on_the_way", "track-on-the-way-2.html": "delivered",
    "track-on-the-way-3.html": "delivered", "track-on-the-way-4.html": "delivered" };
  var DELIVERED_PAGES = ["track-on-the-way-2.html", "track-on-the-way-3.html", "track-on-the-way-4.html"];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function tel(p) { return "tel:" + String(p || "").replace(/[^\d+]/g, ""); }
  function hm(ms) { var d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? "am" : "pm"); }
  function dayWord(ms, cap) {
    var t = new Date(); t.setHours(0, 0, 0, 0); var x = new Date(ms); x.setHours(0, 0, 0, 0); var n = Math.round((x - t) / 864e5), d = new Date(ms);
    var w = n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : DOW[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()];
    return cap ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  }
  // "Today", "Tomorrow", "Fri" within the next 5 days, else the full date "Fri 24 Oct" (long Time to prepare)
  function shortDay(ms) { var w = dayWord(ms, true); return /^\w{3} \d/.test(w) && ms - Date.now() < 5 * 864e5 ? w.slice(0, 3) : w; }
  function slotText(sl) { return dayWord(sl.start, true) + ", " + hm(sl.start) + "–" + hm(sl.end); }
  function withO(href, o) { return o && o.live ? href.split("?")[0] + "?o=" + encodeURIComponent(o.id) : href; }
  function sidOf(o) { return o.home || o.sid || "unilever"; }
  function isSched(o) { return !!(o.scheduled || (o.slot && o.slot.start)); }
  function isPick(o) { return !!o && o.fulfil === "pickup"; }
  function readyAt(o) { if (o.readyBy) return o.readyBy; var a = (o.history || []).filter(function (h) { return h.status === "accepted"; })[0]; return a ? a.at + ((o.pickup || {}).readyMins || 20) * 60000 : null; }
  // Swift orders: the store's promise window for this estate. Scheduled: the booked slot.
  function promise(o) {
    if (isPick(o)) {                                                                                                  // collected at the store
      if (o.status === "packed") return { k: "Pickup ·", v: "Ready Now" };
      if (o.status === "delivered") return { k: "Pickup ·", v: "Ready Now" };   // Figma 3737:3512 keeps the strip as it was
      var ra = readyAt(o); if (ra && ra - Date.now() > 12 * 3600000) return { k: "Pickup · ready from", v: dayWord(ra, true) + ", " + hm(ra) };
      return ra ? { k: "Pickup · ready by", v: hm(ra) } : { k: "Pickup ·", v: "ready about " + ((o.pickup || {}).readyMins || 20) + " min after the store accepts" };
    }
    if (isSched(o) && o.deliverAt && o.deliverAt.start) {                                                          // the store set the delivery time
      var dA = o.deliverAt;
      return S.stage(o).late ? { k: "Was due by:", v: shortDay(dA.end) + " " + hm(dA.end) } : { k: "Arriving:", v: shortDay(dA.start) + " " + hm(dA.start).replace(/(am|pm)$/, hm(dA.start).slice(-2) === hm(dA.end).slice(-2) ? "" : "$1") + "–" + hm(dA.end) };
    }
    if (isSched(o) && o.slot && o.slot.start && o.slot.window) {                                                    // 24–48 hour window: both ends
      if (S.stage(o).late) return { k: "Was due by:", v: shortDay(o.slot.end) + " " + hm(o.slot.end) };
      return Date.now() >= o.slot.start ? { k: "Arrives by:", v: shortDay(o.slot.end) + " " + hm(o.slot.end) } : { k: "Arrives:", v: shortDay(o.slot.start) + " " + hm(o.slot.start) + " – " + shortDay(o.slot.end) + " " + hm(o.slot.end) };
    }
    if (isSched(o) && o.slot && o.slot.start) return { k: "Delivery slot:", v: slotText(o.slot) };
    var sp = S.speedFor(sidOf(o), (o.customer && o.customer.estate) || S.currentEstate()), c = S.coverageOf(sidOf(o));
    if (S.stage(o).late) return { k: "Was due by:", v: hm(S.swiftDue(o)) };
    if (o.status === "on_the_way") return { k: "Arriving in", v: "about 10 minutes" };
    if (o.status === "packed" || o.status === "rider_assigned") return { k: "Pickup:", v: "rider arriving at the store" };
    if (!o.live) return { k: "Delivery Time:", v: "20 - 30 minutes" };   // the Figma frames' promise
    var sw = String(sp.swift || (S.TIER[c.tier] || {}).swift || "20–30 min").replace(/\s*min.*$/, "").replace(/[–-]/, " - ");
    return { k: "Delivery Time:", v: sw + " minutes" };
  }
  function gateText(o) {
    var g = o.gate; if (!g) return "";
    // short enough to stay a one-line pill; the slot itself is in the delivery bar above
    if (isSched(o) && o.slot && o.slot.window) return Date.now() < g.from ? "From " + shortDay(g.from) + " " + hm(g.from) : "Till " + shortDay(g.to) + " " + hm(g.to);
    if (isSched(o)) return "Valid in your slot";
    var dw = dayWord(g.to); return "Valid till " + hm(g.to) + (dw === "today" ? "" : " " + dw);
  }

  // which order this screen shows
  function liveOrder() {
    if (QID) { var m = S.orders().filter(function (x) { return x.id === QID; })[0]; if (m) return m; }
    return S.latestOrder();
  }
  function demoOrder() {
    var now = Date.now(), st = qs.get("st") || DEMO[here] || "new", pk = qs.get("pick") === "1", end = qs.get("end");
    if (pk) return demoPickup(now, st);
    if (end) return Object.assign(demoOrder0(now, "new"), { status: end, cancelledBy: end === "cancelled" ? "resident" : undefined, reason: end === "rejected" ? "Out of stock" : "I ordered by mistake",
      rejectNote: end === "rejected" ? "Rose Belle Toilet Rolls are out of stock today" : undefined, refund: 3640, payment: "Venco Wallet", history: [{ status: "new", at: now - 20 * 60000 }, { status: end, at: now - 15 * 60000 }] });
    return demoOrder0(now, st);
  }
  // Figma 3526:7991 / 3526:8681 / 3543:3451 / 3737:3512: a pickup order at Cash 'N' Carry Victoria Island
  function demoPickup(now, st) {
    var ready = new Date(now + 2 * 864e5); ready.setHours(16, 0, 0, 0);
    var o = { id: "VE-01101", live: false, paint: true, sid: "cashncarry", home: "cashncarry", status: st, fulfil: "pickup", code: "2356", at: now - 30 * 60000, readyBy: st === "packed" || st === "delivered" ? now - 5 * 60000 : ready.getTime(),
      pickup: { id: "pp-vi", name: "Victoria Island", area: "Victoria Island", addr: "23 Adeola Odeku Street", note: "" }, customer: { estate: "Parkview Estate" }, payment: "Venco Wallet",
      lines: [{ id: "j-electronics-2", qty: 1 }, { id: "j-electronics-1", qty: 1 }], totals: { subtotal: 277245, delivery: 0, service: 800, discount: 400, total: 277645 },
      history: [{ status: "new", at: now - 30 * 60000 }, { status: "accepted", at: now - 26 * 60000 }, { status: "packed", at: now - 10 * 60000 }, { status: "delivered", at: now }].slice(0, { new: 1, accepted: 2, packed: 3, delivered: 4 }[st] || 1) };
    return o;
  }
  function demoOrder0(now, st) {
    return { id: "VE-00981", live: false, sid: "unilever", home: "unilever", status: st, code: "3071", deliveryCode: "8650", confirmedBy: st === "delivered" ? "code" : undefined, at: now - 20 * 60000,
      gate: { code: "482913", from: now - 20 * 60000, to: (function () { var d = new Date(); d.setHours(23, 0, 0, 0); return Math.max(d.getTime(), now + 60 * 60000); })() }, customer: { estate: "Parkview Estate" },
      rider: st === "new" || (st === "accepted" && here !== "track-rider-assigned.html") ? null : { name: "Musa Qaudri", phone: "+2348000000000", partnerName: "Kwik Delivery" },
      history: [{ status: "new", at: now - 20 * 60000 }, { status: "accepted", at: now - 16 * 60000 }, { status: "packed", at: now - 9 * 60000 }, { status: "on_the_way", at: now - 4 * 60000 }, { status: "delivered", at: now }]
        .slice(0, { new: 1, accepted: 2, packed: 3, rider_assigned: 3, on_the_way: 4, delivered: 5 }[st] || 1) };
  }
  function pick() {
    var o = liveOrder();
    if (o) {
      var touched = QID || o.status !== "new" || (o.history || []).length > 1;
      var want = PAGE[o.status];
      // follow the store's status to the matching screen (keeps ?o=)
      if (touched && want && FOLLOW.indexOf(here) > -1 && want !== here && !(o.status === "delivered" && DELIVERED_PAGES.indexOf(here) > -1)) { location.replace(want + location.search); return null; }
      // an untouched new order only takes over the screens that show "Placed" (the others stay walkable demos)
      if (touched || FOLLOW.indexOf(here) < 0 || want === here) return Object.assign({ live: true }, o);
    }
    return demoOrder();
  }

  var css = document.createElement("style");
  css.textContent = ".trk-stop{display:flex;gap:10px;align-items:flex-start;padding:14px 16px;border-radius:12px;background:#fff2ef;color:#c22a0f;font:500 13px/18px Inter,system-ui,sans-serif}" +
    ".trk-stop b{display:block;font-weight:600;margin-bottom:2px}.trk-stop i{width:8px;height:8px;border-radius:50%;background:#e33516;flex:none;margin-top:5px}" +
    ".vt-tip{display:inline-grid;place-items:center;width:13px;height:13px;margin-left:6px;vertical-align:-2px;border-radius:50%;background:#545555;color:#fff;font:700 9px/1 Inter,system-ui,sans-serif;cursor:pointer;border:0;padding:0}" +
    ".vt-tip[aria-expanded=true]{background:var(--green-500,#11302d);color:#c1f16d}" +
    ".box.pick .pick-where{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding-top:12px;margin-top:12px;border-top:1px solid #eef0f2}" +
    ".box.pick .pick-where p{display:flex;flex-direction:column;gap:3px;min-width:0;font:400 12.5px/17px Inter,system-ui,sans-serif;color:#5c6360}.box.pick .pick-where b{font:600 13.5px/18px Inter,system-ui,sans-serif;color:#1a1a1a}" +
    ".box.pick .pick-dir{flex:none;height:32px;padding:0 14px;border-radius:100px;background:#f2f4f5;display:grid;place-items:center;font:600 12.5px/1 Inter,system-ui,sans-serif;color:#1a1a1a}" +
    ".box.pick .gate-when{background:#fff4e5;color:#8a4b0a}.box.pick .gate-when.past{background:#f2f4f7;color:#6e7073}.box.pick .gate-when.now{background:#edf9d9;color:#3f6a10}.box.pick .gate-note{margin-top:10px}" +
    ".vt-pop{position:fixed;z-index:60;max-width:240px;padding:10px 12px;border-radius:10px;background:var(--green-500,#11302d);color:#fff;font:400 12.5px/18px Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(16,24,40,.18)}";
  document.head.appendChild(css);

  /* ---------- tap tooltips: short labels on the page, the longer "why" on tap ---------- */
  function tip(text) { return '<button type="button" class="vt-tip" aria-expanded="false" aria-label="More info" data-tip="' + esc(text) + '">i</button>'; }
  var pop = null, popFor = null;
  function closeTip() { if (pop) { pop.remove(); pop = null; } if (popFor) { popFor.setAttribute("aria-expanded", "false"); popFor = null; } }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".vt-tip");
    if (!b) { closeTip(); return; }
    e.preventDefault(); e.stopPropagation();
    if (popFor === b) { closeTip(); return; }
    closeTip();
    pop = document.createElement("div"); pop.className = "vt-pop"; pop.setAttribute("role", "tooltip"); pop.textContent = b.getAttribute("data-tip");
    document.body.appendChild(pop); popFor = b; b.setAttribute("aria-expanded", "true");
    var r = b.getBoundingClientRect(), w = pop.offsetWidth, x = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12);
    pop.style.left = x + "px"; pop.style.top = (r.bottom + 8) + "px";
  }, true);
  window.addEventListener("scroll", closeTip, true);

  /* ---------- stepper (Figma 1:4312 → 3737:3512): four steps ----------
     Delivery: Placed / Accepted → Packed → On the way → Delivered.  Pickup: Placed / Accepted → Packed → Ready for pickup → Picked up.
     The first step names where the order is (Placed, Accepted, Confirmed, Cancelled); done steps are a dark disc with a lime tick,
     the step in progress a lime disc with a green ring, the rest grey. */
  var STEP_IC = [A + "25b279a3821f5e6d431f5667019cf5873cb72601.svg", A + "dbb91c37426a980394a1955924147c945e86e972.svg", A + "82c4ca5d3e08728d13d635d0eaa2816fb8b57fe1.svg", A + "17434bbf48567840f2418d8fcfcb68ef0626db82.svg"];
  var STEP_IC_PICK = [STEP_IC[0], N + "stage-package.svg", N + "stage-store.svg", N + "stage-pickedup.svg"];
  var STEP_PAGE = ["track-confirmed.html", "track-packed.html", "track-on-the-way.html", "track-on-the-way-2.html"];
  var DONE = A + "25b279a3821f5e6d431f5667019cf5873cb72601.svg";
  var STOP_IC = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#e33516"/><path d="M7 7l6 6M13 7l-6 6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>');
  function steps4(o, sg) {
    var pick = isPick(o), st = o.status, rider = !!(o.rider && o.rider.name);
    var first = sg.ended ? "Cancelled" : st === "new" ? "Placed" : isSched(o) && st === "accepted" ? "Confirmed" : "Accepted";
    var labels = [first, "Packed"].concat(pick ? ["Ready for pickup", "Picked up"] : ["On the way", "Delivered"]);
    // state of each step: done, now (in progress) or todo
    var k = sg.ended ? ["stop", "todo", "todo", "todo"]
      : st === "delivered" ? (pick ? ["done", "done", "done now", "todo"] : ["done", "done", "done", "done"])   // Figma 3737:3512 leaves "Picked up" grey
      : st === "on_the_way" ? ["done", "done", "now", "todo"]
      : st === "packed" || st === "rider_assigned" ? (pick ? ["done", "done", "now", "todo"] : ["done", "done", "todo", "todo"])
      : st === "accepted" ? ["done", rider ? "now" : "todo", "todo", "todo"]
      : ["done", "todo", "todo", "todo"];
    return { labels: labels, k: k, ic: pick ? STEP_IC_PICK : STEP_IC };
  }
  function paintStepper(o, sg) {
    var m = steps4(o, sg);
    document.querySelectorAll(".stepper").forEach(function (nav) {
      nav.classList.remove("s5");
      nav.innerHTML = m.labels.map(function (label, i) {
        var cls = m.k[i];
        var ic = /done/.test(cls) ? '<img alt="" src="' + DONE + '" width="36" height="36">' : cls === "stop" ? '<img alt="" src="' + STOP_IC + '" width="20" height="20">' : '<img alt="" src="' + m.ic[i] + '" width="20.8" height="20.8">';
        var tag = o.live || o.paint || sg.ended ? "span" : "a", href = tag === "a" ? ' href="' + STEP_PAGE[i] + '"' : "";
        return (i ? '<i class="seg' + (!isPick(o) && (cls === "done" || cls === "now") ? " on" : "") + '"></i>' : "") +   // pickup frames keep grey connectors
          "<" + tag + ' class="step ' + cls + (i === 0 ? " first" : "") + (i === 3 ? " last" : "") + '"' + href + (cls === "now" ? ' aria-current="step"' : "") + '><span class="dot">' + ic + '</span><span class="trim">' + label + "</span></" + tag + ">";
      }).join("");
    });
  }

  /* ---------- title, sub line and the lime strip ---------- */
  // Swift orders after the store accepts: "Estimated arrival 7:40 - 8:00pm" (a 20-minute window, 20–40 min after acceptance)
  function round5(t) { return Math.round(t / 300000) * 300000; }
  function eta(o) { var a = (o.history || []).filter(function (h) { return h.status === "accepted"; })[0], base = a ? a.at : o.at || Date.now(); return [round5(base + 20 * 60000), round5(base + 40 * 60000)]; }
  function hmPair(a, b) { var x = hm(a), y = hm(b); return (x.slice(-2) === y.slice(-2) ? x.slice(0, -2) : x) + " - " + y; }
  function figmaSub(o, sg) {
    if (isPick(o) || isSched(o) || sg.late) return "";
    if (o.status === "new") return "Waiting for the store to accept";
    var w = eta(o); return "Estimated arrival " + hmPair(w[0], w[1]);
  }
  // titles as the Figma frames word them (1:4312, 3751:3468, 1:4656, 1:4827, 18:4789, 3526:11179)
  var TITLE = { new: "Your order is Placed", accepted: "Your order is Accepted", packed: "Your order is packed", rider_assigned: "Your order is packed",
    on_the_way: "Your rider is on the way", delivered: "Order delivered!", rejected: "Order cancelled", cancelled: "Order cancelled" };
  // scheduled orders: placed → scheduled (confirmed) → window open → late, instead of "being prepared" for two days
  function schedTitle(o, sg) {
    if (sg.ended || o.status === "delivered" || o.status === "on_the_way") return "";
    if (sg.late) return "Your delivery is running late";   // scheduled past its window, or Swift past 45 minutes
    if (!isSched(o)) return "";
    if (o.status === "new") return "Your order is Placed";
    if (o.status === "accepted") return sg.index === 1 ? "Your delivery is scheduled" : "Your delivery window is open";
    return "";
  }
  var TITLE_PICK = { new: "Your order is Placed", accepted: "Your order is Accepted", packed: "Ready for pickup", delivered: "Order Picked Up" };
  function paintHead(o, sg) {
    var h1 = document.querySelector(".trk-title h1");
    if (h1 && isPick(o) && o.status === "delivered") h1.textContent = "Order Picked Up";
    else if (h1 && DELIVERED_PAGES.indexOf(here) < 0 || (h1 && sg.ended)) h1.textContent = (isPick(o) && !sg.ended ? TITLE_PICK[o.status] : schedTitle(o, sg) || TITLE[o.status]) || h1.textContent;
    var sub = document.querySelector(".trk-sub p");
    if (sub) {
      var d = (o.history || []).filter(function (x) { return x.status === "delivered"; }).pop();
      sub.textContent = o.status === "delivered" ? (isPick(o) ? "You picked it up at " + hm(d ? d.at : Date.now()) : "Handed over " + hm(d ? d.at : Date.now())) : sg.ended ? sub.textContent : figmaSub(o, sg) || sg.sub;
    }
    var pr = promise(o);
    if (isPick(o)) document.querySelectorAll(".trk-status .eta > img, .trk-status .eta .ico img, .tl-pill > img").forEach(function (im) { im.src = N + "stage-store.svg"; });
    if (!isPick(o) && !isSched(o) && !sg.ended && !sg.late && o.status !== "delivered") document.querySelectorAll(".tl-pill > span").forEach(function (t) { t.setAttribute("data-fixed", ""); t.innerHTML = '<span class="trim">Estimated Delivery Time:</span><b class="trim">20 mins</b>'; });
    document.querySelectorAll(".trk-status .eta .txt, .tl-pill > span:not([data-fixed])").forEach(function (t) {
      t.innerHTML = sg.ended ? '<span class="trim">' + (isPick(o) ? "No pickup ·" : "No delivery ·") + '</span><b class="trim">' + refundLine(o, true) + "</b>" : '<span class="trim">' + pr.k + '</span><b class="trim">' + esc(pr.v) + "</b>";
    });
    document.querySelectorAll(".trk-sub a, a.eta").forEach(function (a) { a.href = withO("track-timeline.html", o); });
  }

  /* ---------- rider: chat / call only once out for delivery (RES-019) ---------- */
  var CALL = A + "7ae65ff381c1f1f5421c1a5e3fc4b9d2f40f52c7.svg", CHAT = A + "eda12f94d8909ae609afa226b3dc358227847409.svg";
  // Pickup: no rider. The resident shows their order code at the store's counter instead.
  /* Pickup (Figma 3526:7991 → 3737:3512): a pickup-code card with a grey note, then a separate Pickup Location card */
  function paintPickup(o, sg) {
    var grp = document.querySelector(".trk-group"), box = document.querySelector("[data-pickup]"), loc = document.querySelector("[data-pickloc]");
    if (!grp || !isPick(o)) { if (box) box.remove(); if (loc) loc.remove(); return; }
    document.querySelectorAll(".box.rider").forEach(function (b) { b.hidden = true; b.style.display = "none"; });
    if (!box) { box = document.createElement("section"); box.className = "box pick"; box.setAttribute("data-pickup", ""); grp.insertBefore(box, grp.firstChild); }
    if (!loc) { loc = document.createElement("section"); loc.className = "box pick-loc"; loc.setAttribute("data-pickloc", ""); box.insertAdjacentElement("afterend", loc); }
    box.hidden = sg.ended; box.style.display = box.hidden ? "none" : "";
    loc.hidden = sg.ended; loc.style.display = loc.hidden ? "none" : "";
    var pk = o.pickup || {}, st = S.stores[sidOf(o)] || {}, code = String(o.code || ""), done = o.status === "delivered", ready = o.status === "packed" || done;
    var where = pk.addr || pk.area || "", map = "https://maps.google.com/?q=" + encodeURIComponent((st.name || "") + ", " + where + ", Lagos"), ra = readyAt(o);
    var note = ra && ra - Date.now() > 12 * 3600000 || (ready && o.readyBy && o.readyBy - (o.at || 0) > 12 * 3600000)
      ? "Ready from <b>" + esc(dayWord(o.readyBy || ra, true)) + ", " + hm(o.readyBy || ra) + ".</b> We’ll remind you the day before, and again when it’s ready."
      : ready ? "Your order is waiting at the counter. Show this code to collect it. The store holds it for 24 hours."
      : "We’ll let you know the moment it’s ready. Head over then, no need to wait at the counter.";
    if (o.paint && !o.live) note = "Ready from <b>" + esc(dayWord(Date.now() + 2 * 864e5, true)) + ", 4pm.</b> We’ll remind you the day before, and again when it’s ready.";   // the Figma demo note
    box.innerHTML = '<div class="pick-top"><span class="disc40 lilac"><img alt="" src="' + N + 'pickup-store.svg" width="24" height="24"></span>' +
      '<div class="txt"><p class="lbl trim">Pickup code' + tip("Show this at the counter. The store checks it before handing over your order, so keep it to yourself.") + "</p>" +
      '<b class="gate-code" aria-label="Pickup code ' + code.split("").join(" ") + '">' + esc(code) + "</b></div>" +
      '<span class="gate-when' + (ready ? " now" : "") + '">' + (ready ? "Ready now" : "Not ready yet") + "</span></div>" +
      '<p class="pick-note">' + note + "</p>";
    loc.innerHTML = '<div class="txt"><p class="lbl trim">Pickup Location</p><b>' + esc((st.short || st.name || "The store") + (pk.name ? " · " + pk.name : "")) + "</b>" + (where ? "<small>" + esc(where) + "</small>" : "") + "</div>" +
      '<a class="pick-dir" href="' + map + '" target="_blank" rel="noopener">Directions</a>';
  }

  /* ---------- rider + delivery code, one card (Figma 1:4312 / 1:4485 / 1:4827) ----------
     Top: the rider (a lilac bike disc until one is assigned, then their initials) with call and chat once named.
     Bottom, on grey: the delivery code the resident gives the rider at the door (it confirms the delivery). */
  function paintRider(o, sg) {
    if (isPick(o)) return;
    var gone = sg.ended || o.status === "delivered";
    document.querySelectorAll(".box.rider").forEach(function (box) {
      box.hidden = gone; box.style.display = gone ? "none" : "";
      var r = o.rider, named = !!(r && r.name), out = o.status === "on_the_way";
      var who = box.querySelector(".rider-who"), name = box.querySelector(".rider .name"), lbl = box.querySelector(".rider-who .lbl");
      if (named) {
        name.textContent = r.name;
        var av = who.querySelector(".avatar"), ini = r.name.split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join("").toUpperCase();
        if (!av) { var ph = who.querySelector(":scope > img"); av = document.createElement("span"); av.className = "avatar"; av.innerHTML = '<span class="trim"></span>'; if (ph) ph.replaceWith(av); else who.insertBefore(av, who.firstChild); }
        av.querySelector(".trim").textContent = ini;
      } else {
        name.textContent = o.status === "packed" || o.status === "rider_assigned" ? "Finding you a rider" : isSched(o) && o.slot && Date.now() < o.slot.start ? "Assigned on delivery day" : "Assigned once packed";
        var av0 = who.querySelector(".avatar");
        if (av0) { var ph0 = document.createElement("img"); ph0.alt = ""; ph0.width = 40; ph0.height = 40; ph0.src = A + "61fdb6f3a053a88203f32a17b66adbd123f63c88.svg"; av0.replaceWith(ph0); }
      }
      if (lbl) lbl.textContent = "Your rider";
      var acts = box.querySelector(".rider-acts");
      if (acts) {
        acts.classList.toggle("off", !named); acts.classList.remove("locked");
        if (named) acts.removeAttribute("aria-hidden"); else acts.setAttribute("aria-hidden", "true");
        acts.innerHTML = named ? (r.phone ? '<a class="ring" href="' + tel(r.phone) + '" aria-label="Call ' + esc(r.name) + '"><img alt="" src="' + CALL + '" width="18" height="18"></a>' : '<span class="ring" aria-disabled="true"><img alt="" src="' + CALL + '" width="18" height="18"></span>') +
          '<a class="ring" href="' + withO("rider-chat.html", o) + '" aria-label="Chat with ' + esc(r.name) + '"><img alt="" src="' + CHAT + '" width="18" height="18"></a>' : "";
      }
      var hint = box.querySelector(".rider-hint"); if (hint) hint.remove();
      // order.code is the store's pickup code (merchant reads it to the rider at the store): never show it to the resident
      box.querySelectorAll(".code").forEach(function (c) { c.remove(); });
      // delivery code section
      var dc = box.querySelector(".rider-code"), code = String(o.deliveryCode || "");
      if (!code) { if (dc) dc.remove(); return; }
      if (!dc) { dc = document.createElement("div"); dc.className = "rider-code"; box.appendChild(dc); }
      dc.classList.toggle("live", out);
      dc.innerHTML = '<div class="txt"><p class="lbl trim">Delivery code</p><b>Share this code with your rider on delivery</b></div>' +
        '<span class="rc-tiles" aria-label="Delivery code ' + code.split("").join(" ") + '">' + code.split("").map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("") + "</span>";
    });
  }
  // the delivery code now lives inside the rider card; drop the old standalone box if a page still has one
  function paintDelivCode() { document.querySelectorAll("[data-dcode]").forEach(function (b) { b.remove(); }); }

  /* ---------- estate access code (RES-017, Figma "Estate Access Code"): automatic, read-only ---------- */
  function paintGate(o, sg) {
    var grp = document.querySelector(".trk-group"); if (!grp || !o.gate || isPick(o)) return;
    var box = document.querySelector("[data-gate]");
    if (!box) {
      box = document.createElement("section"); box.className = "box acc"; box.setAttribute("data-gate", "");
      var rider = grp.querySelector(".box.rider"), addr = grp.querySelector(".box.addr");
      if (rider) rider.insertAdjacentElement("afterend", box); else if (addr) grp.insertBefore(box, addr); else grp.insertBefore(box, grp.firstChild);
    }
    box.hidden = sg.ended || o.status === "delivered"; box.style.display = box.hidden ? "none" : "";
    var late = sg.late && o.status !== "delivered";
    var code = String(o.gate.code), past = !late && o.gate.to < Date.now();
    var sub = past ? "Code expired" : esc(late ? "Active until delivered" : gateText(o).replace(/^Valid till (\d+)(am|pm)/, "Valid till $1:00$2").replace(/^Valid till (\S+)$/, "Valid till $1 today"));
    var info = "Your rider shows this at the estate gate to get in. You don’t need to do anything.";
    box.className = "box acc" + (past ? " off" : "");
    box.innerHTML = '<span class="disc40"><img alt="" src="' + N + 'gate.svg" width="24" height="24"></span>' +
      '<div class="txt"><p class="lbl trim">Estate Access Code' + tip(info) + "</p>" +
      '<b class="acc-head">Shared with Rider</b><small class="acc-sub">' + sub + "</small></div>" +
      '<span class="acc-code" aria-label="Access code ' + code.split("").join(" ") + '">' + code.slice(0, 3) + " " + code.slice(3) + "</span>";
  }

  /* ---------- add items from another store (RES-018): Scheduled orders only ---------- */
  function paintAddOn(o, sg) {
    var grp = document.querySelector(".trk-group"); if (!grp) return;
    var box = document.querySelector("[data-addon]");
    var can = isSched(o) && !sg.ended && !sg.late && o.status !== "delivered" && FOLLOW.indexOf(here) > -1;
    if (!can && !o.addOn) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement("section"); box.className = "box addon"; box.setAttribute("data-addon", ""); var addr = grp.querySelector(".box.addr"); grp.insertBefore(box, addr || null); }
    var st = o.addOn ? (S.stores[o.addOn.sid] || {}) : null;
    box.innerHTML = o.addOn
      ? '<span class="disc40"><img alt="" src="' + N + 'store-plus.svg" width="24" height="24"></span><div class="txt"><p class="lbl trim">Extra pickup added</p>' +
        "<b>" + esc(st.short || st.name || "Another store") + " · " + o.addOn.count + (o.addOn.count === 1 ? " item" : " items") + "</b>" +
        "<small>" + S.naira(o.addOn.items) + " items + " + S.naira(o.addOn.fee) + " detour fee · paid from wallet</small></div>"
      : '<span class="disc40"><img alt="" src="' + N + 'store-plus.svg" width="24" height="24"></span><div class="txt">' +
        "<b style=\"white-space:nowrap\">Add another store" + tip("They come with this delivery, in the same window. You’ll see the detour fee before you pay.") + "</b></div>" +
        (o.live ? '<a class="view-store" href="track-add-items.html?o=' + encodeURIComponent(o.id) + '"><span class="trim">Add items</span></a>' : '<a class="view-store" href="track-add-items.html"><span class="trim">Add items</span></a>');
  }

  /* ---------- store, address, summary follow the order ---------- */
  function paintOrder(o) {
    if (!o.live && !o.paint) return;
    var st = S.stores[sidOf(o)] || {};
    document.querySelectorAll(".box.shop").forEach(function (b) {
      var h = b.querySelector("h3"); if (h) h.textContent = st.short || st.name || h.textContent;
      var km = o.distanceKm != null ? o.distanceKm : S.storeDistance(sidOf(o), o.customer && o.customer.estate);
      var m = b.querySelector(".shop-meta > .trim"); if (m && km != null) m.textContent = km + "km away";
      var c = b.querySelector(".shop-meta .cat .trim"); if (c && st.cat) c.textContent = st.cat;
      var lg = b.querySelector(".logo40 img"); if (lg && st.logo) { lg.src = A + st.logo; lg.style.cssText = "width:35px;height:35px;object-fit:contain"; }
      var v = b.querySelector(".view-store"); if (v) v.href = "store-profile.html?s=" + encodeURIComponent(sidOf(o));
    });
    // pickup: the address box shows where to collect instead
    if (isPick(o)) document.querySelectorAll(".box.addr").forEach(function (b) { b.hidden = true; b.style.display = "none"; });
    else if (o.address) document.querySelectorAll(".txt > .lbl").forEach(function (l) {
      if (l.textContent.trim() === "Delivery Address" && l.nextElementSibling) l.nextElementSibling.textContent = o.address.title + ", " + o.address.sub;
    });
    var t = o.totals || {}, lines = (o.lines || []).filter(function (x) { return S.catalog[x.id]; });
    document.querySelectorAll(".summary").forEach(function (sum) {
      var totals = sum.querySelector(".totals"); if (!totals || !lines.length) return;
      sum.querySelectorAll(".item").forEach(function (el) { el.remove(); });
      totals.insertAdjacentHTML("beforebegin", lines.map(function (l) {
        var it = S.catalog[l.id], r = it.box ? it.box[0] / it.box[1] : 1;
        var th = S.thumb(l.id, r >= 1 ? 33 : 39).replace('class="vs-thumb"', 'class="vs-thumb crop"');
        return '<div class="item"' + (l.unavailable ? ' style="opacity:.5"' : "") + '><span class="thumb">' + th + '</span><div class="txt"><h4>' + esc(l.name || it.name) + "</h4>" +
          '<div class="qty"><span class="trim">' + S.naira(l.price != null ? l.price : it.price) + '</span><small class="trim">X</small><span class="trim">' + l.qty + "</span></div></div></div>";
      }).join(""));
      var map = { "item subtotal": t.subtotal, "delivery fee": t.delivery, "service fee": t.service, "total": t.total };
      totals.querySelectorAll(".row").forEach(function (row) {
        var k = row.querySelector("span").textContent.trim().toLowerCase(), b = row.querySelector("b");
        if (k === "discount") b.textContent = "– " + S.naira(t.discount || 0); else if (k in map && map[k] != null) b.textContent = S.naira(map[k]);
      });
    });
    document.querySelectorAll(".pay .amt, [data-order-total]").forEach(function (el) { el.textContent = S.naira(t.total || 0); });
    document.querySelectorAll(".pay .txt b").forEach(function (el) { el.textContent = o.payment; });
  }

  /* ---------- declined / cancelled: refund note (the wallet credit itself is in js/resident-sync.js) ---------- */
  function refundAmt(o) { return S.naira(o.refund != null ? o.refund : (o.totals || {}).total || 0); }
  function refundLine(o, short) {
    var w = /wallet/i.test(o.payment || "");
    return short ? (w ? "refunded to wallet" : "refund to " + String(o.payment || "your card").toLowerCase())
      : w ? refundAmt(o) + " is back in your Venco Wallet" : refundAmt(o) + " goes back to your " + String(o.payment || "card").replace(/^Venco /, "") + " within 3–5 working days";
  }
  function paintStop(o, sg) {
    var el = document.querySelector("[data-trk-stop]");
    if (!sg.ended) { if (el) el.remove(); return; }
    var st = S.stores[sidOf(o)] || {}, last = (o.history || []).filter(function (h) { return h.status === o.status; }).pop() || {};
    var who = o.status === "rejected" ? "Declined by " + (st.short || st.name || "the store") : o.cancelledBy === "resident" ? "You cancelled this order" : "Cancelled by " + (st.short || st.name || "the store");
    var why = o.reason ? String(o.reason) + ((o.rejectNote || o.cancelNote) ? ": " + (o.rejectNote || o.cancelNote) : "") : (last.note && !/^Cancelled by the store$/.test(last.note) ? last.note : "");
    if (!el) {
      el = document.createElement("div"); el.className = "trk-stop"; el.setAttribute("data-trk-stop", ""); el.setAttribute("role", "alert");
      var body = document.querySelector(".trk-body") || document.querySelector(".tl-body") || document.querySelector("main");
      body.insertBefore(el, body.firstChild);
    }
    el.innerHTML = "<i></i><div><b>" + esc(who) + "</b>" + (why ? "Reason: " + esc(why.replace(/[.]$/, "")) + ". " : "") + esc(refundLine(o)) + ".</div>";
    var sub = document.querySelector(".trk-sub p"); if (sub) sub.textContent = /wallet/i.test(o.payment || "") ? "Refunded to your Venco Wallet" : "Refund on its way";
    document.querySelectorAll('a[href^="order-cancel.html"]').forEach(function (a) { a.style.display = "none"; });
    // Figma 3526:11179: "Order Again" (lime) under a cancelled or declined order
    var body = document.querySelector(".trk-body");
    if (body && !body.querySelector("[data-again]")) {
      var ag = document.createElement("a"); ag.className = "btn-lime"; ag.setAttribute("data-again", ""); ag.innerHTML = '<span class="trim">Order Again</span>';
      ag.href = "store-profile.html?s=" + encodeURIComponent(sidOf(o));
      ag.addEventListener("click", function (e) { if (S.reorder && o.lines && o.lines.length && S.reorder({ lines: o.lines.map(function (l) { return { id: l.id, qty: l.qty }; }) })) { e.preventDefault(); location.href = "cart.html"; } });
      body.appendChild(ag);
    }
  }

  /* ---------- timeline sheet (track-timeline.html) ---------- */
  var TL_DONE = A + "3947548af37ac81828bc54a049af5727cc9bd7e6.svg", TL_TODO = A + "760a3432865bf14349d06138d8b8b9ac82b37fb2.svg";
  function paintTimeline(o, sg) {
    var ol = document.querySelector(".tl-list"); if (!ol) return;
    var H = o.history || [], at = function (ks) { var h = H.filter(function (x) { return ks.indexOf(x.status) > -1; })[0]; return h ? h.at : null; };
    var st = S.stores[sidOf(o)] || {}, name = st.short || st.name || "the store";
    var sch = S.isSchedOrder && S.isSchedOrder(o), opened = o.slot && o.slot.start && Date.now() >= o.slot.start;
    var pk = isPick(o) ? (o.pickup || {}) : null, ra = pk && readyAt(o);
    var rows = pk ? [   // pickup: no rider; the resident collects with their code
      { t: at(["new"]) || o.at, done: "Sent to " + name, todo: "" },
      { t: at(["accepted"]), done: name + " accepted your order", todo: "Waiting for the store to accept" },
      { t: at(["accepted", "packed"]), done: at(["packed"]) ? "Packed and ready" : "The store is getting it ready" + (ra ? " · ready " + (ra - Date.now() > 12 * 3600000 ? "from " + dayWord(ra) + ", " : "by ") + hm(ra) : ""), todo: "The store gets your items ready" },
      { t: at(["packed"]), done: "Waiting for you at " + (pk.name ? name + " · " + pk.name : name), todo: "We’ll tell you when it’s ready to collect" },
      { t: at(["delivered"]), done: "You showed your code and collected it", todo: "Show your pickup code at the counter" }
    ] : sch ? [
      { t: at(["new"]) || o.at, done: "Sent to " + name, todo: "" },
      { t: at(["accepted"]), done: o.deliverAt && o.deliverAt.start ? name + " set delivery for " + dayWord(o.deliverAt.start) + ", " + hm(o.deliverAt.start) + "–" + hm(o.deliverAt.end) : name + " confirmed your delivery", todo: "Waiting for the store to confirm and set a time" },
      { t: at(["packed", "rider_assigned"]) || (opened && o.slot.start), done: at(["packed", "rider_assigned"]) ? "Packed · handed to the rider at pickup" : "Your delivery window opened", todo: o.deliverAt && o.deliverAt.start ? "Delivery day: " + dayWord(o.deliverAt.start) : o.slot && o.slot.start ? "Your window opens " + dayWord(o.slot.start) + ", " + hm(o.slot.start) : "Your delivery window opens" },
      { t: at(["on_the_way"]), done: "Your rider picked up your order", todo: "Your rider picks up your order" },
      { t: at(["delivered"]), done: o.confirmedBy === "code" ? "Delivered · confirmed with your delivery code" : "Your rider confirmed delivery", todo: (S.schedTimes(o) || {}).due ? (sg.late ? "Running late · was due by " : "Delivered by ") + dayWord(S.schedTimes(o).due) + ", " + hm(S.schedTimes(o).due) : "Your rider hands over your order" }
    ] : [
      { t: at(["new"]) || o.at, done: "Sent to " + name, todo: "" },
      { t: at(["accepted"]), done: name + " accepted your order", todo: "Waiting for the store to accept" },
      { t: at(["accepted", "packed", "rider_assigned"]), done: at(["packed", "rider_assigned"]) ? "Packed · handed to the rider at pickup" : "The store is packing your order", todo: "The store packs your items" },
      { t: at(["on_the_way"]), done: "Your rider picked up your order", todo: "Your rider picks up your order" },
      { t: at(["delivered"]), done: o.confirmedBy === "code" ? "Delivered · confirmed with your delivery code" : "Your rider confirmed delivery", todo: sg.late ? "Running late · was due by " + hm(S.swiftDue(o)) : o.deliveryCode ? "Give your delivery code to the rider at the door" : "Your rider hands over your order" }
    ];
    // Swift delivery: the seven steps of Figma 1:5149 (Order Received → Order Delivered)
    if (!pk && !sch) {
      var rN = !!(o.rider && o.rider.name), st0 = o.status, delivered = st0 === "delivered";
      var reach = [true, ["accepted", "packed", "rider_assigned", "on_the_way", "delivered"].indexOf(st0) > -1, rN || ["rider_assigned", "on_the_way", "delivered"].indexOf(st0) > -1,
        ["packed", "rider_assigned", "on_the_way", "delivered"].indexOf(st0) > -1 && (rN || st0 !== "packed"), ["on_the_way", "delivered"].indexOf(st0) > -1, delivered, delivered];
      if (sg.ended) reach = [true, false, false, false, false, false, false];
      var R7 = [["Order Received", "Waiting for vendor to confirm your order", at(["new"]) || o.at], ["Preparing Your Order", "Your order will be ready in 1 minute", at(["accepted"])],
        ["Rider Accepted Order", "Your order has been assigned to a rider", at(["rider_assigned", "packed"])], ["Rider At The Vendor", "Rider is waiting to pick up your order", at(["rider_assigned", "packed"])],
        ["Rider Picked Up Order", "Your order is on its way", at(["on_the_way"])], ["Order Arrived", "Your rider is around to deliver your order", at(["delivered"])], ["Order Delivered", "Your order has been delivered", at(["delivered"])]];
      ol.innerHTML = R7.map(function (r, i) {
        var on = reach[i], last = i === R7.length - 1;
        var ic = on ? '<img alt="" src="' + TL_DONE + '" width="20" height="62">' : '<span class="ring2"><img alt="" src="' + TL_TODO + '" width="10.079" height="10.079"></span>' + (last ? "" : '<i class="line"></i>');
        return '<li class="' + (on ? "" : "todo") + (last ? " last" : "") + '"><div class="tl-row"><span class="tl-ic">' + ic + '</span><div class="txt"><h3 class="trim">' + r[0] + '</h3><time class="trim">' + (on && r[2] ? hm(r[2]) : "–") + "</time></div></div>" +
          '<p class="tl-note trim">' + esc(r[1]) + "</p></li>";
      }).join("");
      document.querySelectorAll("[data-close]").forEach(function (a) { a.setAttribute("href", withO(PAGE[o.status] || "track-on-the-way.html", o)); });
      return;
    }
    var cur = o.status === "delivered" ? 4 : sg.index;
    var labels = S.stagesFor ? S.stagesFor(o) : S.STAGES;
    ol.innerHTML = labels.map(function (label, i) {
      var reached = !sg.ended ? i <= cur : i === 0, last = i === labels.length - 1, r = rows[i];
      var ic = reached ? '<img alt="" src="' + TL_DONE + '" width="20" height="62">' : '<span class="ring2"><img alt="" src="' + TL_TODO + '" width="10.079" height="10.079"></span>' + (last ? "" : '<i class="line"></i>');
      var time = reached && r.t ? hm(r.t) : "–";
      return '<li class="' + (reached ? "" : "todo") + (last ? " last" : "") + '"><div class="tl-row"><span class="tl-ic">' + ic + '</span><div class="txt"><h3 class="trim">' + label + '</h3><time class="trim">' + time + "</time></div></div>" +
        '<p class="tl-note trim">' + esc(reached ? r.done : r.todo) + "</p></li>";
    }).join("");
    document.querySelectorAll("[data-close]").forEach(function (a) { a.setAttribute("href", withO(PAGE[o.status] || "track-on-the-way.html", o)); });
  }

  function apply() {
    var o = pick(); if (!o) return;
    var sg = S.stage(o);
    // tab title follows the real stage, not the Figma frame name (e.g. "Rider assigned")
    if (FOLLOW.indexOf(here) > -1) document.title = "Venco Shop · Order Tracking · " + (sg.ended ? sg.label : o.status === "new" ? "Placed" : sg.label);
    window.VencoTrack = { order: o, stage: sg };
    paintOrder(o);
    if (document.querySelector(".trk-title") || document.querySelector(".tl-pill")) paintHead(o, sg);
    paintStepper(o, sg);
    paintRider(o, sg);
    paintPickup(o, sg);
    paintGate(o, sg); paintDelivCode(o, sg);
    paintAddOn(o, sg);
    paintStop(o, sg);
    paintTimeline(o, sg);
    if (o.live) document.querySelectorAll('a[href="order-cancel.html"], a[href="track-timeline.html"]').forEach(function (a) { a.href = withO(a.getAttribute("href"), o); });
    // a new (not yet accepted) order can be cancelled; a scheduled one until it's packed or its window opens
    document.querySelectorAll('a[href^="order-cancel.html"]').forEach(function (a) { a.style.display = (S.canCancel ? S.canCancel(o) : o.status === "new") ? "" : "none"; });
  }
  apply();
  try { var tt = sessionStorage.getItem("venco:r:addon-toast"); if (tt) { sessionStorage.removeItem("venco:r:addon-toast"); setTimeout(function () { S.toast(tt); }, 300); } } catch (e) {}
  window.addEventListener("storage", function (e) { if (e.key === "venco:orders" || e.key === "venco:order") apply(); });
  document.addEventListener("orders:change", function () { apply(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) apply(); });
})();
