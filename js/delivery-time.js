// Checkout — "Delivery Time" per store: Swift (now) or Scheduled, a 24–48 hour window.
// A store that only delivers on schedule to this estate, or a cart item the merchant marked "Scheduled delivery only",
// makes that store's whole order scheduled. Residents don't pick a slot: the window runs 24–48 hours from the order
// (from reopening, for a closed store). VencoStore.placeOrder attaches it to the order as slot {start, end, window: true}.
(function () {
  var S = window.VencoStore; if (!S) return;
  var PLAN_KEY = "venco:dplan", DAYS = 4, NOTICE = 90 * 60000;
  var DEFAULT_SLOTS = ["8:00am – 10:00am", "12:00pm – 2:00pm", "4:00pm – 6:00pm", "6:00pm – 8:00pm"];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mins(t) { var m = /(\d{1,2}):(\d{2})\s*(am|pm)/i.exec(t || ""); return m ? (+m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0)) * 60 + +m[2] : null; }
  function hm(ms) { var d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? "am" : "pm"); }
  function dayName(ms) { var d = new Date(ms), t = new Date(); t.setHours(0, 0, 0, 0); var x = new Date(ms); x.setHours(0, 0, 0, 0); var n = Math.round((x - t) / 864e5); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : DOW[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()]; }
  function label(sl) { return dayName(sl.start) + ", " + hm(sl.start) + "–" + hm(sl.end); }

  function storeCfg(sid) {
    var base = S.stores[sid] || {}, st = read("venco:m:settings:" + sid, {}) || {};
    var quick = st.quick != null ? !!st.quick : !base.scheduled, sched = st.scheduled != null ? !!st.scheduled : true;
    // coverage tier decides what this estate gets (RES-004): Swift (15–30 / 30–45 min) and/or Scheduled (24–48 hr)
    var sp = S.speedFor ? S.speedFor(sid) : null, tier = null;
    if (sp && (sp.swift || sp.sched)) { quick = !!sp.swift && st.quick !== false; if (sp.sched) sched = true; tier = sp; }
    var eta = tier && tier.swift ? tier.swift.replace(/ min$/, " minutes") : st.quickEta || base.time || "20 - 30 minutes";
    return { quick: quick, sched: sched || !quick, slots: (st.slots && st.slots.length ? st.slots : DEFAULT_SLOTS), eta: eta, window: tier && tier.sched };
  }
  function groups() {
    var g = {};
    S.lines().forEach(function (l) { var sid = l.item.sid || "unilever"; (g[sid] = g[sid] || { sid: sid, name: l.item.store || (S.stores[sid] || {}).short || "Store", lines: [] }).lines.push(l); });
    return Object.keys(g).map(function (k) {
      var x = g[k], cfg = storeCfg(k), inv = read("venco:inventory", {});
      x.cfg = cfg; x.forced = !cfg.quick || x.lines.some(function (l) { return (inv[l.id] || {}).sched; });
      x.why = !cfg.quick ? (cfg.window ? "Scheduled delivery (" + cfg.window + ")" : "This store delivers by appointment") : x.forced ? "Some items are delivered on a booked slot" : "";
      // closed for orders: only a slot after it reopens (and only if it offers scheduled delivery)
      x.shut = S.closedInfo && S.closedInfo(k);
      if (x.shut) {
        x.forced = true; x.blocked = !x.shut.sched || !cfg.sched; x.cfg = Object.assign({}, cfg, { after: x.shut.at });
        x.why = x.name + " is closed" + (x.shut.at ? " and opens " + x.shut.when : "");
        if (plan[k] && plan[k].start && plan[k].start < (x.shut.at || Infinity)) delete plan[k];
      }
      return x;
    });
  }
  function slotsFor(cfg, day) {
    return cfg.slots.map(function (lab) {
      var p = String(lab).split(/\s*[–-]\s*/), a = mins(p[0]), b = mins(p[1]); if (a == null) return null;
      var d = new Date(day); d.setHours(0, 0, 0, 0);
      var s = d.getTime() + a * 60000, e = d.getTime() + (b != null ? b : a + 120) * 60000;
      return { start: s, end: e, off: s - Date.now() < NOTICE || (cfg.after != null && s < cfg.after) };
    }).filter(Boolean);
  }
  var plan = read(PLAN_KEY, {}) || {};
  // drop stale picks
  Object.keys(plan).forEach(function (k) { if (plan[k] && plan[k].start && plan[k].start - Date.now() < NOTICE) delete plan[k]; });
  var view = {};   // sid -> selected day index

  var css = document.createElement("style");
  css.textContent =
    ".dt{display:flex;flex-direction:column;gap:16px}.dt[hidden]{display:none}" +
    ".dt-lbl{font:500 14px/24px var(--font-inter);color:#3c3c3c}" +
    ".dt-card{border:1px solid #e3e8ec;border-radius:12px;background:#fff;padding:14px;display:flex;flex-direction:column;gap:14px}" +
    ".dt-store{display:flex;align-items:center;justify-content:space-between;gap:10px;font:600 14px/20px var(--font-inter);color:var(--ink)}" +
    ".dt-store small{font:400 12px/16px var(--font-inter);color:#6e7073}" +
    ".dt-seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border-radius:12px;background:#f2f4f7}" +
    ".dt-seg button{height:44px;border-radius:9px;font:600 13px/16px var(--font-inter);color:#545555;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}" +
    ".dt-seg button small{font:400 11px/14px var(--font-inter);color:#6e7073}" +
    ".dt-seg button[aria-pressed=true]{background:#fff;color:var(--green-500);box-shadow:0 1px 3px rgba(16,24,40,.12)}" +
    ".dt-days{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -2px;padding:2px}" +
    ".dt-days::-webkit-scrollbar{display:none}" +
    ".dt-day{flex:none;min-width:74px;padding:8px 10px;border-radius:12px;border:1px solid #e3e8ec;background:#fff;display:flex;flex-direction:column;align-items:center;gap:2px;font:600 13px/16px var(--font-inter);color:var(--ink)}" +
    ".dt-day small{font:400 11px/14px var(--font-inter);color:#6e7073}" +
    ".dt-day[aria-pressed=true]{background:var(--green-500);border-color:var(--green-500);color:var(--lime)}.dt-day[aria-pressed=true] small{color:rgba(255,255,255,.7)}" +
    ".dt-slots{display:grid;grid-template-columns:1fr 1fr;gap:8px}" +
    ".dt-slot{height:44px;border-radius:10px;border:1px solid #e3e8ec;background:#fff;font:500 13px/16px var(--font-inter);color:var(--ink)}" +
    ".dt-slot[aria-pressed=true]{border-color:var(--green-500);box-shadow:0 0 0 3px var(--lime);font-weight:600;color:var(--green-500)}" +
    ".dt-slot:disabled{color:#b8bcc0;background:#f9f9f9;text-decoration:line-through;text-decoration-color:rgba(0,0,0,.15)}" +
    ".dt-why{display:flex;align-items:center;gap:6px;font:400 12px/16px var(--font-inter);color:#6e7073}" +
    ".dt-br{margin:10px 0 0;padding-top:10px;border-top:1px solid #eef0ef;font:400 12.5px/18px var(--font-inter);color:#5c6360}.dt-br b{font-weight:600;color:#11302d}" +
    ".dt-br button{font:600 12.5px/18px var(--font-inter);color:#11302d;text-decoration:underline;text-underline-offset:2px;background:none;border:0;padding:0;cursor:pointer}" +
    ".dt-why i{width:6px;height:6px;border-radius:50%;background:#22abe4;flex:none}" +
    ".dt-why.shut{color:#5f5451}.dt-why.shut i{background:#f0451f}" +
    ".dt-remove{align-self:flex-start;height:36px;padding:0 14px;border-radius:100px;border:1px solid #f0c4b5;background:#fff;font:600 13px/1 var(--font-inter);color:#1a1a1a;cursor:pointer}" +
    ".dt-card.dt-shut{background:#fff5f1;border-color:#ffd9cc}" +
    ".dt-err{font:500 12px/16px var(--font-inter);color:#d0342c}" +
    ".dt-card.err{border-color:#d0342c;box-shadow:0 0 0 3px rgba(208,52,44,.12)}" +
    ".dt-mode{display:flex;align-items:center;gap:12px}.dt-mode b{display:block;font:600 14px/20px var(--font-inter);color:var(--ink)}.dt-mode small{display:block;font:400 12.5px/17px var(--font-inter);color:#545555;margin-top:1px}" +
    ".dt-ic{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center}.dt-ic svg{width:20px;height:20px}.dt-ic.now{background:#eef8e0;color:var(--green-500)}.dt-ic.sch{background:#e8f4fb;color:#11618a}" +
    ".dt-note{font:400 12.5px/18px var(--font-inter);color:#6e7073;padding-top:10px;border-top:1px solid #eef0f2}.dt-note b{font-weight:600;color:var(--ink)}" +
    ".dt-card.dt-pk{gap:20px}.dt-pk-in{display:flex;flex-direction:column;gap:16px}.dt-noeta .eta{display:none}.dt-noeta .addr-top{border-radius:12px;padding:20px 16px}.dt-hide{display:none!important}.dt-ic.pk{background:#fff4e5;color:#b25e09}" +
    ".dt-dir{font-weight:600;color:var(--blue-link);white-space:nowrap}" +
    ".pp-lbl{font:500 12.5px/16px var(--font-inter);color:#6e7073}" +
    ".pp-list{display:flex;flex-direction:column;border:1px solid #e3e8ec;border-radius:12px;overflow:hidden}" +
    ".pp{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:0;border-top:1px solid #eef0f2;background:#fff;text-align:left;cursor:pointer}" +
    ".pp:first-child{border-top:0}.pp.on{background:#edffcf}" +
    ".pp-dot{flex:none;width:18px;height:18px;border-radius:50%;border:1.5px solid #c5cbd0;background:#fff}" +
    ".pp.on .pp-dot{border:5px solid #679a0f}" +
    ".pp-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.pp-t b{font:600 13.5px/18px var(--font-inter);color:var(--ink)}" +
    ".pp-t small{font:400 12px/16px var(--font-inter);color:#6e7073;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".pp-km{flex:none;font:500 12px/16px var(--font-inter);color:#545555}" +
    ".pp:disabled{cursor:default}.pp:disabled .pp-t b,.pp:disabled .pp-dot{opacity:.45}" +
    ".pp-more{display:flex;align-items:center;justify-content:center;gap:4px;width:100%;padding:12px 14px;border:0;border-top:1px solid #eef0f2;background:#fff;font:600 13px/16px var(--font-inter);color:var(--green-500);cursor:pointer}.pp-more svg{width:14px;height:14px}" +
    ".pp-sheet{position:fixed;inset:0;z-index:90;background:rgba(12,22,20,.6);display:flex;align-items:flex-end;justify-content:center}" +
    ".pp-sheet .in{width:100%;max-width:430px;max-height:82vh;background:#fff;border-radius:24px 24px 0 0;padding:10px 20px calc(20px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px}" +
    ".pp-sheet .grab{width:40px;height:4px;border-radius:4px;background:#dfe3e1;align-self:center}" +
    ".pp-sh-h{display:flex;align-items:center;justify-content:space-between}.pp-sh-h h3{font:600 17px/22px var(--font-sora);color:var(--ink)}" +
    ".pp-x{width:32px;height:32px;border:0;border-radius:100px;background:#f2f4f5;display:grid;place-items:center;cursor:pointer;color:var(--ink)}.pp-x svg{width:16px;height:16px}" +
    ".pp-sh-sub{margin-top:-8px;font:400 12.5px/17px var(--font-inter);color:#6e7073}" +
    ".pp-search{display:flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:12px;background:#f6f7f8;border:1px solid transparent}.pp-search:focus-within{background:#fff;border-color:var(--green-500)}" +
    ".pp-search svg{width:16px;height:16px;color:#8a918e;flex:none}.pp-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:400 14px/18px var(--font-inter);color:var(--ink)}" +
    ".pp-scroll{overflow-y:auto;min-height:0;flex:1}.pp-none{padding:20px 0;text-align:center;font:400 13px/18px var(--font-inter);color:#6e7073}" +
    ".pp-foot{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}" +
    ".dt-priv{display:flex;align-items:flex-start;gap:8px;margin-top:10px;font:400 12px/17px var(--font-inter);color:#6e7073}" +
    ".dt-priv svg{width:14px;height:14px;flex:none;margin-top:1px;color:var(--green-500)}";
  document.head.appendChild(css);

  var addrSec = (document.querySelector(".addr") || document.querySelector(".addr-top") || {}).closest ? (document.querySelector(".addr") || document.querySelector(".addr-top")).closest("section") : null;
  if (!addrSec) return;
  var etaText = addrSec.querySelector(".eta b");
  addrSec.classList.add("dt-noeta");   // Figma 3862:3820: the delivery method card carries the timing, so no lime strip under the address
  var box = document.createElement("section"); box.className = "dt"; box.id = "deliveryTime";
  addrSec.after(box);
  // privacy line under the address
  // (the privacy line that sat under the address is gone: the Figma checkout 3862:3820 doesn't have it)

  // Scheduled delivery = a 24–48 hour window from when the order is placed (or from reopening, for a closed store).
  // Residents don't pick a day or slot; the store delivers any time inside the window.
  var H = 3600000;
  // the window opens after the slowest "Scheduled delivery only" item is ready (its Time to prepare, 1 day … 2 weeks) and stays open a day
  function windowFor(g) {
    var base = Math.ceil(Math.max(Date.now(), (g.cfg && g.cfg.after) || 0) / H) * H, L = Math.max(1, leadOf(g)), start = base + L * 24 * H;
    var moved = S.afterClosures ? S.afterClosures(g.sid, start) : start;   // a holiday closure pushes the window past it
    return { start: moved, end: moved + 24 * H, window: true, lead: L, holiday: moved !== start };
  }   // rounded to the hour
  function leadWord(n) { return S.leadText(n); }                                                                     // "6 hours", "2 days"
  function leadPhrase(n) { return n < 1 ? "about " + S.leadText(n) : n === 1 ? "a day" : S.leadText(n); }               // "takes … to prepare"
  var CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>';
  var BOLT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/></svg>';
  function schedItems(g) { var inv = read("venco:inventory", {}); return g.lines.filter(function (l) { return (inv[l.id] || {}).sched; }).map(function (l) { return l.item.name || "An item"; }); }
  // longest Time to prepare among the bag's scheduled-only items from this store (0 when there are none)
  function leadOf(g) { var inv = read("venco:inventory", {}); return g.lines.reduce(function (m, l) { var o = inv[l.id] || {}; return o.sched ? Math.max(m, +o.leadDays || 1) : m; }, 0); }
  function slowest(g) { var inv = read("venco:inventory", {}), best = null, n = 0; g.lines.forEach(function (l) { var o = inv[l.id] || {}; if (o.sched && (+o.leadDays || 1) >= n) { n = +o.leadDays || 1; best = l.item.name || "An item"; } }); return best; }
  var STORE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12v8h13v-8"/><path d="M10 20v-4.5h4V20"/></svg>';
  // Pickup and scheduled delivery: a store that only delivers here on schedule is still ready for pickup in its packing time
  // (pickup is the quick option then). "Scheduled delivery only" items need the same lead time for pickup, and a closed
  // store's pickup starts when it reopens. Returns { at, why } or null for "ready in ~N min".
  function pickReady(g, pk) {
    var items = schedItems(g);
    if (g.shut && g.shut.at) return { at: g.shut.at + pk.readyMins * 60000, why: esc(g.name) + " is closed until then" };
    if (items.length && leadOf(g) < 1) { var Lh = leadOf(g), at0 = Math.ceil((Date.now() + Lh * 864e5) / 3e5) * 3e5; return { at: S.afterClosures ? S.afterClosures(g.sid, at0) : at0, lead: Lh, why: "<b>" + esc(items.length === 1 ? items[0] : slowest(g)) + "</b> takes " + leadPhrase(Lh) + " to prepare" }; }   // hours: ready later today or tomorrow
    if (items.length) { var L = Math.max(1, leadOf(g)); return { at: windowFor(g).start, lead: L, why: "<b>" + esc(items.length === 1 ? items[0] : slowest(g)) + "</b> takes " + leadPhrase(L) + " to prepare" }; }
    return null;
  }
  // "Ready in ~20 min", "Ready tomorrow", "Ready Thu" (within the week), "Ready in 1 week" / "in 2 weeks"
  function pickSub(r, pk) {
    if (!r) return "Ready in ~" + pk.readyMins + " min";
    if (r.lead && r.lead < 1) return "Ready in " + leadWord(r.lead);
    var d = dayName(r.at), days = Math.round((r.at - Date.now()) / 864e5);
    if (d === "Today" || d === "Tomorrow") return "Ready " + d;
    return days >= 6 ? "Ready in " + leadWord(Math.round(days / 7) * 7 || 7) : "Ready " + d.split(" ")[0];
  }
  function seg(g, pk, mode) {
    var L = g.forced ? windowFor(g).lead : 0, dSub = g.forced ? (L <= 1 ? "24–48 hrs" : "In " + leadWord(L)) : String(g.cfg.eta).replace(/ minutes$/, " min");
    function b(k, t, sub) { return '<button type="button" role="radio" aria-checked="' + (mode === k) + '" aria-pressed="' + (mode === k) + '" data-ful="' + k + '" data-sid="' + esc(g.sid) + '">' + t + "<small>" + esc(sub) + "</small></button>"; }
    return '<div class="dt-seg" role="radiogroup" aria-label="Delivery or pickup from ' + esc(g.name) + '">' + b("delivery", "Delivery", dSub) + b("pickup", "Pickup", pickSub(pickReady(g, pk), pk)) + "</div>";
  }
  function kmText(km) { return km == null ? "" : (km < 1 ? "<1" : Math.round(km * 10) / 10) + " km"; }
  var INLINE = 3;   // more locations than this: the nearest three inline, "See all N locations" opens a searchable sheet
  function ppRow(p, c, sid) {
    var off = p.on === false, on = !off && p.id === c.id;
    return '<button type="button" class="pp' + (on ? " on" : "") + '" role="radio" aria-checked="' + on + '"' + (off ? " disabled" : "") + ' data-pp="' + esc(p.id) + '" data-sid="' + esc(sid) + '">' +
      '<span class="pp-dot"></span><span class="pp-t"><b>' + esc(p.name) + "</b><small>" + esc(off ? "Not taking pickups right now" : p.addr || p.area || "") + "</small></span>" +
      '<span class="pp-km">' + (off ? "" : kmText(p.km)) + "</span></button>";
  }
  function pickupBody(g, pk) {
    var c = pk.chosen, many = pk.points.length > INLINE;
    var shown = many ? pk.points.filter(function (p) { return p.on !== false; }).slice(0, INLINE) : pk.points;
    if (many && shown.every(function (p) { return p.id !== c.id; })) shown = [c].concat(shown.slice(0, INLINE - 1));   // the chosen one stays visible
    var rows = shown.map(function (p) {
      var off = p.on === false, on = !off && p.id === c.id;
      return '<button type="button" class="pp' + (on ? " on" : "") + '" role="radio" aria-checked="' + on + '"' + (off ? " disabled" : "") + ' data-pp="' + esc(p.id) + '" data-sid="' + esc(g.sid) + '">' +
        '<span class="pp-dot"></span><span class="pp-t"><b>' + esc(p.name) + "</b><small>" + esc(off ? "Not taking pickups right now" : p.addr || p.area || "") + "</small></span>" +
        '<span class="pp-km">' + (off ? "" : kmText(p.km)) + "</span></button>";
    }).join("");
    var open = pk.points.filter(function (p) { return p.on !== false; }).length;
    var more = many ? '<button type="button" class="pp-more" data-pp-all="' + esc(g.sid) + '">See all ' + pk.points.length + " locations" + (open < pk.points.length ? " · " + open + " open" : "") + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>' : "";
    return '<div class="dt-pk-in"><p class="pp-lbl trim">Choose where to pick up</p><div class="pp-list" role="radiogroup" aria-label="Pickup locations for ' + esc(g.name) + '">' + rows + more + "</div></div>";
  }
  // a store with several branches: which one sends this order (pickup lists the branches itself)
  function branchLine(g) {
    var list = S.branchesOf ? S.branchesOf(g.sid) : []; if (list.length < 2) return "";
    var dest = S.branchFor(g.sid), cur = list.filter(function (b) { return b.id === dest; })[0] || list[0];
    return '<p class="dt-br">From the <b>' + esc(cur.area) + ' branch</b> · <button type="button" data-br-change="' + esc(g.sid) + '">Change</button></p>';
  }
  function deliveryBody(g) {
    if (!g.forced) return '<div class="dt-mode"><span class="dt-ic now">' + BOLT + '</span><div><b>Swift delivery</b><small>Arrives in about ' + esc(g.cfg.eta) + "</small></div></div>";
    var w = windowFor(g), items = schedItems(g), why;
    if (g.shut) why = esc(g.name) + " is closed, so the window starts when it reopens.";
    else if (items.length) why = "<b>" + esc(items.length === 1 ? items[0] : slowest(g)) + "</b> takes " + leadPhrase(w.lead) + " to prepare, so " + (g.lines.length > 1 ? "your whole order from " + esc(g.name) + " arrives" : "it arrives") + " within the window.";
    else why = "";   // a store that simply delivers here on schedule needs no note (Figma 3483:6469)
    if (w.holiday) why = esc(g.name) + " is closed for a holiday before then, so your window starts when it reopens. " + why;   // a closure pushed the window
    // Figma 3483:6469: "Scheduled delivery" / "Arrives within 24–48 hrs"; a reason note only when an item or a closure set the window
    return '<div class="dt-mode"><span class="dt-ic sch">' + CAL + '</span><div><b>Scheduled delivery</b><small>' + (w.holiday ? "Arrives after the store’s holiday" : w.lead <= 1 ? "Arrives within 24–48 hrs" : "Arrives in " + esc(leadWord(w.lead))) + '</small></div></div>' +
      (why ? '<p class="dt-note">' + why + " The store will let you know when it’s on the way.</p>" : "");
  }
  function paint() {
    var gs = groups();
    if (!gs.length) { box.hidden = true; return; } box.hidden = false;
    var anyPk = gs.some(function (g) { return !g.blocked && S.pickupFor(g.sid); });
    var allPick = gs.every(function (g) { return !g.blocked && S.fulfilOf(g.sid) === "pickup"; });
    box.innerHTML = '<h2 class="dt-lbl trim">' + "Delivery Method" + "</h2>" + gs.map(function (g) {
      var head = gs.length > 1 ? '<div class="dt-store"><span>' + esc(g.name) + "</span><small>" + g.lines.length + " item" + (g.lines.length === 1 ? "" : "s") + "</small></div>" : "";
      if (g.blocked) return '<div class="dt-card dt-shut" data-sid="' + g.sid + '">' + head +
        '<p class="dt-why shut"><i></i>' + esc(g.why) + (g.shut.at ? ". It doesn’t take scheduled orders, so these items can’t be ordered yet." : ". It hasn’t said when it’ll reopen, so these items can’t be ordered yet.") + "</p>" +
        '<button type="button" class="dt-remove" data-vs-remove="' + esc(g.sid) + '">Remove ' + (g.lines.length === 1 ? "item" : g.lines.length + " items") + " from " + esc(g.name) + "</button></div>";
      var pk = S.pickupFor(g.sid), mode = S.fulfilOf(g.sid);
      return '<div class="dt-card' + (mode === "pickup" ? " dt-pk" : "") + '" data-sid="' + g.sid + '">' + head + (pk ? seg(g, pk, mode) : "") + (mode === "pickup" ? pickupBody(g, pk) : deliveryBody(g) + branchLine(g)) + "</div>";
    }).join("");
    // the choice comes first when there is one, since it decides whether the address matters
    if (box.nextElementSibling !== addrSec) addrSec.before(box);   // Figma 3862:3820: Delivery Method comes first, then Delivery To
    // nothing to deliver: no address, no instructions for a rider
    addrSec.classList.toggle("dt-hide", allPick);
    var di = document.querySelector("[data-di]"); if (di) di.classList.toggle("dt-hide", allPick);
    // summary strip under the address
    if (etaText) {
      var one = gs.length === 1 ? gs[0] : null, sch = gs.filter(function (g) { return g.forced && !g.blocked && S.fulfilOf(g.sid) !== "pickup"; });
      var oneSched = one && one.forced && !one.blocked && S.fulfilOf(one.sid) !== "pickup";
      etaText.textContent = one ? (one.blocked ? "Not available" : oneSched ? (function (L) { return L <= 1 ? "Within 24–48 hours" : "In " + leadWord(L); })(windowFor(one).lead) : one.cfg.eta) : sch.length ? sch.length + " of " + gs.length + " stores within 24–48 hours" : "Varies by store";
      var pre = etaText.previousElementSibling; if (pre) pre.textContent = oneSched ? "Scheduled delivery:" : "Delivery Time:";
    }
    write(PLAN_KEY, {});
  }
  // Every pickup location in a sheet: search by name, street or area; open ones nearest first, paused ones last
  function openAll(sid) {
    var pk = S.pickupFor(sid); if (!pk) return;
    var g = groups().filter(function (x) { return x.sid === sid; })[0] || { name: "" };
    var sh = document.createElement("div"); sh.className = "pp-sheet"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true"); sh.setAttribute("aria-labelledby", "ppAllT");
    sh.innerHTML = '<div class="in"><span class="grab"></span><div class="pp-sh-h"><h3 id="ppAllT">Pickup locations</h3><button type="button" class="pp-x" aria-label="Close">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<p class="pp-sh-sub">' + esc(g.name) + " · " + pk.points.length + " locations, nearest first</p>" +
      '<label class="pp-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg><input type="search" placeholder="Search by area or street" aria-label="Search pickup locations"></label>' +
      '<div class="pp-list pp-scroll" role="radiogroup" aria-label="All pickup locations"></div><p class="pp-none" hidden>No locations match that</p></div>';
    document.body.appendChild(sh);
    var list = sh.querySelector(".pp-scroll"), q = sh.querySelector("input"), none = sh.querySelector(".pp-none");
    function draw() {
      var t = q.value.trim().toLowerCase(), pts = pk.points.filter(function (p) { return !t || [p.name, p.addr, p.area].join(" ").toLowerCase().indexOf(t) > -1; });
      list.innerHTML = pts.map(function (p) { return ppRow(p, pk.chosen, sid); }).join(""); list.hidden = !pts.length; none.hidden = !!pts.length;
    }
    draw(); q.addEventListener("input", draw);
    function close() { sh.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    sh.addEventListener("click", function (e) {
      if (e.target === sh || e.target.closest(".pp-x")) { close(); return; }
      var b = e.target.closest("[data-pp]"); if (!b || b.disabled) return;
      S.setPickPoint(sid, b.dataset.pp); close();
    });
    sh.querySelector(".pp-x").focus({ preventScroll: true });   // no keyboard pop-up on open (Figma 3483:7000 shows the search empty)
  }
  box.addEventListener("click", function (e) {
    var brc = e.target.closest("[data-br-change]"); if (brc) { S.branchSheet(brc.dataset.brChange, function (id, changed) { if (changed) location.reload(); }); return; }
    var all = e.target.closest("[data-pp-all]"); if (all) { openAll(all.dataset.ppAll); return; }
    var pp = e.target.closest("[data-pp]"); if (pp && !pp.disabled) { if (pp.getAttribute("aria-checked") !== "true") S.setPickPoint(pp.dataset.sid, pp.dataset.pp); return; }
    var b = e.target.closest("[data-ful]"); if (!b || b.getAttribute("aria-checked") === "true") return;
    S.setFulfil(b.dataset.sid, b.dataset.ful);                            // fires cart:change, which repaints this and the totals
  });

  // Place Order is blocked only while a closed store's items are in the bag
  window.VencoDelivery = {
    ready: function () {
      var shut = groups().filter(function (g) { return g.blocked; });
      shut.forEach(function (g) {
        var c = box.querySelector('[data-sid="' + g.sid + '"]'); if (!c) return;
        c.classList.add("err"); if (!c.querySelector(".dt-err")) c.insertAdjacentHTML("beforeend", '<p class="dt-err">Remove these items to place your order</p>');
      });
      if (shut.length) { box.scrollIntoView({ behavior: "smooth", block: "center" }); S.toast(shut[0].name + " is closed · remove its items to continue"); return false; }
      return true;
    },
    // each scheduled store's 24–48 hour window, attached to its order by VencoStore.placeOrder
    // pickup stores whose order can't be ready in the usual packing time: sid -> ready-from time (VencoStore.placeOrder sets order.readyBy)
    pickReady: function () { var out = {}; groups().forEach(function (g) { var pk = !g.blocked && S.fulfilOf(g.sid) === "pickup" && S.pickupFor(g.sid), r = pk && pickReady(g, pk); if (r) out[g.sid] = r.at; }); return out; },
    plan: function () { var out = {}; groups().forEach(function (g) { if (g.forced && !g.blocked && S.fulfilOf(g.sid) !== "pickup") out[g.sid] = windowFor(g); }); return out; }
  };
  paint(); document.addEventListener("cart:change", paint); document.addEventListener("closed:change", paint);
})();
