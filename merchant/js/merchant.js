// Venco Merchant Portal — data layer + page shell.
// Sits on top of the Resident App's shared store (../js/catalog.js + ../js/store.js), so:
//   • orders residents place (venco:orders) arrive here live, and status changes made here show in the Resident App;
//   • price / stock / availability edits (venco:inventory) and new products (venco:products) show in the Resident App.
// Everything else a merchant owns (history, reviews, payouts, promos, settings) lives under venco:m:* keys.
// Load order on every portal page: ../js/catalog.js, ../js/store.js, js/merchant.js, then the page script.
(function () {
  /* VENCO_DEMO (js/config.js in the handover build; on in the prototype): sample order history, reviews, the demo
     order feed, the "Test store" shortcut and the code autofill chips. Every demo-only branch checks DEMO. */
  var DEMO = window.VENCO_DEMO !== false;
  var S = window.VencoStore;
  var ROOT = (document.currentScript.src || "").replace(/merchant\/js\/merchant\.js.*$/, "");
  var FIG = ROOT + "assets/figma/";

  /* ---------- storage ---------- */
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // a page opened inside a portal pop-up (e.g. Add product): no sidebar, top bar, order alerts or tour
  var EMBED = /[?&]embed=1(&|$)/.test(location.search) && window.parent !== window;
  function emit(name, detail) { document.dispatchEvent(new CustomEvent(name, { detail: detail })); }

  /* ---------- helpers ---------- */
  var naira = S.naira;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function rng(seed) { var h = 2166136261; for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(t, withTime) {
    var d = new Date(t), s = d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
    if (withTime) s += ", " + fmtTime(t);
    return s;
  }
  function fmtTime(t) { var d = new Date(t), h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + ":" + (m < 10 ? "0" : "") + m + (h < 12 ? "am" : "pm"); }
  // a time that may not be today: "3:00pm", "tomorrow, 3:00pm" or "19 Oct, 3:00pm" (scheduled pickups are ready a day later)
  function fmtWhen(t) {
    var d = new Date(t), a = new Date(); a.setHours(0, 0, 0, 0); var x = new Date(t); x.setHours(0, 0, 0, 0); var n = Math.round((x - a) / 864e5);
    return n === 0 ? fmtTime(t) : n === 1 ? "tomorrow, " + fmtTime(t) : d.getDate() + " " + MONTHS[d.getMonth()] + ", " + fmtTime(t);
  }
  // a time window: "tomorrow, 11:00am to 2:00pm", or "today 10:00pm to tomorrow, 8:00am" across days
  function fmtSpan(a, b) { a = new Date(a).getTime(); b = new Date(b).getTime(); return new Date(a).toDateString() === new Date(b).toDateString() ? fmtWhen(a) + " to " + fmtTime(b) : fmtWhen(a) + " to " + fmtWhen(b); }
  function until(t) {
    var s = (t - Date.now()) / 1000; if (s < 60) return "now";
    if (s < 3600) return "in " + Math.round(s / 60) + " min"; if (s < 86400) return "in " + Math.round(s / 3600) + " hr";
    var d = Math.round(s / 86400); return d === 1 ? "tomorrow" : "in " + d + " days";
  }
  function ago(t) {
    var s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return "just now"; if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " hr ago"; var d = Math.round(s / 86400); return d === 1 ? "yesterday" : d + " days ago";
  }
  function initials(n) { return String(n).split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join("").toUpperCase(); }

  /* ---------- session / current store ---------- */
  var STORES = S.stores;
  /* ---------- new stores & verification ----------
     A store registered through onboarding (venco:m:newstores) starts "in review": Venco checks the business,
     address, payout account and documents (venco:m:verify:<store>). Until it's approved the store is portal-only:
     the owner can set up products, stock, the store profile, hours and delivery, but the store isn't listed on the
     Resident App and can't open, take orders, run promotions or ads, add branches or withdraw.
     status: "pending" → "changes" (Venco needs something fixed, owner resubmits → "pending") → "approved" | "rejected".
     Stores without a record (the demo stores) count as approved. */
  var NEW_STORES = read("venco:m:newstores", {});
  Object.keys(NEW_STORES).forEach(function (k) { STORES[k] = Object.assign({}, NEW_STORES[k], { fresh: true }); });
  /* ---------- businesses & branches ----------
     A merchant can run several branches under one business. `home` is the store that owns the shared catalogue
     (names, photos, prices) and never changes; `main` is the headline branch the owner picks. Each branch has its
     own stock, hours, delivery settings, orders and reviews. Owners can add, edit, pause, close, reopen and delete
     branches (Store & settings → Branches); records live in venco:m:biz. Scope "all" (owners) adds branches up.
     Branch status: "review" (new, Venco is checking the address — can be set up, can't take orders),
     "active", "closed" (hidden from residents, history kept, can reopen). Pausing = settings.open false.
     Extra branches exist in the portal only (prototype). */
  var BIZ_DEFAULTS = S.BIZ_DEFAULTS;   // demo business + branches live in js/store.js so the Resident App sees them too
  var BUSINESSES = read("venco:m:biz", null) || JSON.parse(JSON.stringify(BIZ_DEFAULTS));
  if (!read("venco:m:biz", null)) write("venco:m:biz", BUSINESSES);   // the Resident App reads branches from here
  function registerBranches() {
    Object.keys(BUSINESSES).forEach(function (b) {
      var biz = BUSINESSES[b], home = STORES[biz.home];
      biz.branches.forEach(function (br) {
        if (br.id !== biz.home && home && (!STORES[br.id] || STORES[br.id].branchOnly)) STORES[br.id] = Object.assign({}, home, { name: br.name || (home.short || biz.name) + ", " + br.area, area: br.area, branchOnly: true });
        if (STORES[br.id]) { STORES[br.id].business = b; STORES[br.id].branchArea = br.area; STORES[br.id].branchStatus = br.status; }
      });
    });
  }
  registerBranches();
  function saveBiz() { write("venco:m:biz", BUSINESSES); registerBranches(); emit("m:branches"); }
  function bizKey(s) { var st = STORES[s || sid()]; return st && st.business || null; }
  // PRD: multi-location chains and promotions are deferred ("coming soon"); both can be previewed from their pages.
  // Released features are always on; the rest stay "coming soon" until previewed (?preview=1). Branches released 17 Oct 2026.
  var RELEASED = { branches: true, promotions: true };   // Promotions released 3 Nov 2026 (sponsored ads stay behind their own "ads" preview)
  function preview(k, on) { if (RELEASED[k]) return true; if (on === undefined) return !!read("venco:m:preview:" + k, false); write("venco:m:preview:" + k, !!on); return !!on; }
  function biz(s) { if (!preview("branches")) return null; var b = bizKey(s); return b ? BUSINESSES[b] : null; }
  function branchRec(s) { var z = biz(s); return z ? z.branches.filter(function (x) { return x.id === s; })[0] || null : null; }
  function branchEstates(s) { var br = branchRec(s); return br && br.estates || null; }
  // every branch that isn't closed, main first (closed branches: allBranches)
  function allBranches(s) { var z = biz(s); if (!z) return [{ id: s || sid(), area: (STORES[s || sid()] || {}).area, status: "active" }]; return z.branches.slice().sort(function (a, b) { return (b.id === z.main) - (a.id === z.main) || a.idx - b.idx; }); }
  function sessionBranches() { var ses = read("venco:m:session", null) || {}; return Array.isArray(ses.branches) ? ses.branches : []; }
  // branches this person may work in: owners get every open branch; others get their Branch access (or all if none set)
  function allowedFor(s) {
    var st = STORES[s]; if (!st || !st.business) return null;
    var z = BUSINESSES[st.business], open = z.branches.filter(function (b) { return b.status !== "closed"; }).map(function (b) { return b.id; });
    var mine = isOwnerRole() ? [] : sessionBranches().filter(function (b) { return open.indexOf(b) > -1; });
    return mine.length ? mine : open;
  }
  function branchIds(s) { var z = biz(s); if (!z) return [s || sid()]; var al = allowedFor(z.home) || []; return allBranches(s).filter(function (x) { return x.status !== "closed" && al.indexOf(x.id) > -1; }).map(function (x) { return x.id; }); }
  function mainOf(s) { var z = biz(s); return z ? z.home : (s || sid()); }            // catalogue owner (stock key for the shared catalogue)
  function mainBranch(s) { var z = biz(s); return z ? z.main : (s || sid()); }       // the branch the owner calls main
  function multiBranch() { return branchIds().length > 1; }
  function branchLabel(s) { var st = STORES[s]; return st ? (st.branchArea || st.area || "") : ""; }
  function branchStatus(s) { var br = branchRec(s); if (!br) return settings(s).open === false || pausedNow(s) ? "paused" : "open"; return br.status === "review" ? "review" : br.status === "closed" ? "closed" : settings(s).open === false || pausedNow(s) ? "paused" : "open"; }
  // pause presets shared by Storefront → Visibility and Branches: [key, label]; pauseTime(key) → Date, localDT(d) → "2026-10-19T18:30"
  var PAUSES = [["30", "30 min"], ["60", "1 hour"], ["120", "2 hours"], ["tmr", "Until tomorrow, 8am"]];
  function pauseTime(key) { var d = new Date(); if (key === "tmr") { d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d; } return new Date(Date.now() + +key * 60000); }
  function localDT(d) { var p2 = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + "T" + p2(d.getHours()) + ":" + p2(d.getMinutes()); }
  function pausedNow(s) { var u = settings(s).pauseUntil; return !!u && new Date(u).getTime() > Date.now(); }   // Storefront → Visibility "Pause orders"
  function scope() { return multiBranch() && isOwnerRole() && read("venco:m:scope", "branch") === "all" ? "all" : "branch"; }
  function isAll() { return scope() === "all"; }
  function setScope(v, branch) { write("venco:m:scope", v); if (branch) write("venco:m:store", branch); }
  function isOwnerRole() { var r = (read("venco:m:session", null) || {}).role; return !r || r === "Owner"; }
  function bizName() { var z = biz(); return z ? z.name : (store().short || store().name); }
  // what the portal is showing: "Unilever · All branches", "Unilever · Ikeja", or the store's own name
  function scopeName() { if (isAll()) return bizName() + " · All branches"; if (multiBranch()) return bizName() + " · " + branchLabel(sid()); var st = store(); return st.short || st.name || bizName(); }
  function branchTag(o) { return isAll() && o && o.sid ? '<span class="br-tag" data-tip="' + esc(STORES[o.sid] ? STORES[o.sid].name : "") + '">' + icon("pin") + esc(branchLabel(o.sid)) + "</span>" : ""; }
  function slugify(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  // add a branch; a single store becomes a business on its first extra branch
  function addBranch(d) {
    var cur = sid(), key = bizKey(cur);
    if (!key) {
      key = cur; var st0 = STORES[cur] || {};
      BUSINESSES[key] = { name: (st0.short || st0.name || "Store").replace(/ Store$/, ""), home: cur, main: cur, branches: [{ id: cur, area: st0.area || "Main", address: settings(cur).address || "", phone: settings(cur).phone || "", status: "active", idx: 0 }] };
    }
    var z = BUSINESSES[key], base = slugify(z.home + "-" + d.area), id = base, n = 2;
    while (STORES[id] && !STORES[id].branchOnly || z.branches.some(function (x) { return x.id === id; })) id = base + "-" + n++;
    var idx = z.branches.reduce(function (a, x) { return Math.max(a, x.idx || 0); }, 0) + 1;
    logActivity("branch", "Added the " + d.area + " branch", d.address + " · waiting for Venco to check the address", "branches.html");
    z.branches.push({ id: id, area: d.area, name: d.name, address: d.address, phone: d.phone, estates: d.estates.slice(), status: "review", idx: idx, manager: d.manager || "", createdAt: Date.now() });
    saveBiz();
    // start from another branch's hours, delivery and fees; its own estates and name
    var src = read("venco:m:settings:" + (d.copyFrom || cur), {}), cp = {};
    ["hours", "delivery", "partners", "autoPartner", "quick", "quickEta", "scheduled", "slots", "deliveryFee", "feeMode", "feeRegions", "feeEstates", "minRegions", "minEstates", "minOrder", "prepMins", "tabs", "pickup"].forEach(function (k) { if (src[k] !== undefined) cp[k] = JSON.parse(JSON.stringify(src[k])); });
    write("venco:m:settings:" + id, Object.assign(cp, { name: d.name, address: d.address, phone: d.phone, estates: d.estates.slice(), servedEstates: d.estates.slice(), open: false }));
    // starting stock: a copy of another branch, or zero
    var from = products(d.copyFrom || cur), inv = {};
    from.forEach(function (p) { inv[p.id] = { stock: d.stock === "copy" ? p.stock : 0, lowAt: p.lowAt }; });
    write("venco:m:binv:" + id, inv); write("venco:m:seed:" + id, { v: 3, orders: [] }); write("venco:m:reviews:" + id, []);
    return id;
  }
  function updateBranch(id, patch) {
    var br = branchRec(id); if (!br) return;
    var nm = br.area || id, was = br.status;
    logActivity("branch", patch.status === "closed" ? "Closed the " + nm + " branch" : patch.status === "active" && patch.approvedAt ? "Venco approved the " + nm + " branch" : patch.status === "active" && was === "closed" ? "Reopened the " + nm + " branch" : "Edited the " + nm + " branch",
      patch.closeReason ? "Reason: " + patch.closeReason : Object.keys(patch).filter(function (k) { return ["name", "address", "phone", "estates", "manager", "area"].indexOf(k) > -1; }).map(function (k) { return { name: "name", address: "address", phone: "phone", estates: "estates", manager: "manager", area: "area" }[k]; }).join(", "), "branches.html");
    Object.assign(br, patch); saveBiz();
    var k = "venco:m:settings:" + id, st = read(k, {});
    if (patch.address != null) st.address = patch.address; if (patch.phone != null) st.phone = patch.phone; if (patch.name) st.name = patch.name;
    if (patch.estates) { st.estates = patch.estates.slice(); st.servedEstates = (st.servedEstates || patch.estates).filter(function (e) { return patch.estates.indexOf(e) > -1; }); if (!st.servedEstates.length) st.servedEstates = patch.estates.slice(); }
    write(k, st); emit("m:settings");
  }
  function openOrdersOf(b) { return rawOrders(b).filter(function (o) { return ["new", "accepted", "packed", "rider_assigned", "on_the_way"].indexOf(o.status) > -1; }); }
  function closeBranch(id, reason) { updateBranch(id, { status: "closed", closedAt: Date.now(), closeReason: reason || "" }); var k = "venco:m:settings:" + id; write(k, Object.assign(read(k, {}), { open: false })); leaveIfGone(id); }
  function reopenBranch(id) { updateBranch(id, { status: "active", closedAt: null, closeReason: "" }); }
  function approveBranch(id) { updateBranch(id, { status: "active", approvedAt: Date.now() }); var k = "venco:m:settings:" + id; write(k, Object.assign(read(k, {}), { open: true })); }
  function setMainBranch(id) { var z = biz(id); if (!z) return; z.main = id; saveBiz(); logActivity("branch", "Made " + branchLabel(id) + " the main branch", "", "branches.html"); }
  function deleteBranch(id) {
    var z = biz(id); if (!z || id === z.home || id === z.main || rawOrders(id).length) return false;
    logActivity("branch", "Deleted the " + ((branchRec(id) || {}).area || id) + " branch", "", "branches.html");
    z.branches = z.branches.filter(function (x) { return x.id !== id; }); saveBiz();
    ["settings", "seed", "binv", "reviews", "payouts", "seen", "read", "ntAt"].forEach(function (k) { try { localStorage.removeItem("venco:m:" + k + ":" + id); } catch (e) {} });
    delete STORES[id]; leaveIfGone(id); return true;
  }
  // if the branch you're in was closed or deleted, move to the main branch
  function leaveIfGone(id) { if (read("venco:m:store", "") === id) write("venco:m:store", mainBranch(id) === id ? mainOf(id) : mainBranch(id)); }
  function sid() {
    var s = read("venco:m:store", "unilever"); if (!STORES[s]) return "unilever";
    if (STORES[s].branchStatus === "closed") { var z = BUSINESSES[STORES[s].business]; if (z) s = z.main; }
    var al = allowedFor(s); if (al && al.length && al.indexOf(s) < 0) s = al[0];   // outside your Branch access → your first branch
    return s;
  }
  function store() {
    var s = sid(), base = STORES[s] || {}, st = settings(), o = { id: s, open: st.open };
    ["name", "short", "about", "phone", "email"].forEach(function (k) { if (st[k]) o[k] = st[k]; });   // edited on store.html
    if (st.logoImg) { o.logoSrc = st.logoImg; if (st.logoBg) o.logoFill = st.logoBg; }
    if (st.bannerImg) o.bannerSrc = st.bannerImg;
    if (st.cat) o.cat = st.cat;
    o.tabs = storeTabs();
    return Object.assign({}, base, o);
  }
  var V_CHECKS = [["business", "Business details", "Store name, category and owner"], ["address", "Store address", "The location you deliver from"],
    ["bank", "Settlement account", "Account name matches your business"], ["cac", "CAC certificate", "Registration number and certificate"], ["id", "Owner’s ID", "A clear photo of a valid ID"]];
  var V_LABEL = { limited: "Setup incomplete", pending: "In review", appeal: "Appeal in review", changes: "More info needed", rejected: "Not approved", approved: "Approved" };
  function verify(s) { s = mainOf(s || sid()); var v = read("venco:m:verify:" + s, null); return v || { status: "approved" }; }
  function isLive(s) { return verify(s).status === "approved"; }
  function isFresh(s) { return !!(STORES[s || sid()] || {}).fresh; }
  function setVerify(patch, s) { s = mainOf(s || sid()); var v = Object.assign(verify(s), patch, { updatedAt: Date.now() }); write("venco:m:verify:" + s, v); emit("m:verify"); return v; }
  /* ---------- activity log ----------
     Every change a team member makes in the portal is recorded for the business (venco:m:activity:<home store>,
     newest first, last 600): who (name + role), which branch, what area, what changed (before → after), when.
     The mutators below (orders, products, stock, settings, promos, branches, payouts, reviews, verification) log
     themselves, so no page can forget. Owners read it on activity.html. Demo stores start with a week of history. */
  var ACT_AREAS = { order: ["Orders", "orders"], product: ["Products", "box"], stock: ["Inventory", "stock"], store: ["Store profile", "store"], delivery: ["Hours & delivery", "bike"],
    team: ["Team", "users"], settings: ["Settings", "gear"], promo: ["Promotions", "tag"], branch: ["Branches", "stores"], wallet: ["Settlements", "wallet"], review: ["Reviews", "star"], verify: ["Account", "shield"], security: ["Security", "shield"] };
  function actKey() { return "venco:m:activity:" + mainOf(); }
  function activity() {
    var key = actKey(), have = read(key, null); if (have) return have;
    var list = [];
    if (!isFresh()) {
      var now = Date.now(), H = 3600000, D = 86400000, br = branchIds().length > 1;
      var seed = [
        [0.4, "Tobi Martins", "Manager", "", "order", "Accepted order VE-02007", "Prep time 15 min", "order.html?id=VE-02007"],
        [1.2, "Grace Etim", "Packer", "unilever-ikeja", "order", "Marked order VE-02105 ready for pickup", "", ""],
        [2.5, "Adaeze Nwosu", "Owner", "", "product", "Changed the price of Knorr Chicken Bouillon", "₦1,850 → ₦1,905", ""],
        [3.1, "Tobi Martins", "Manager", "", "stock", "Restocked Rose Belle Serviettes (1ply)", "Stock 4 → 40 · Supplier delivery", "inventory.html"],
        [5, "Tobi Martins", "Manager", "", "order", "Declined order VE-00973", "Reason: Item out of stock", "order.html?id=VE-00973"],
        [7, "Adaeze Nwosu", "Owner", "", "delivery", "Updated opening hours", "Sun 12pm–8pm", "store.html#hours"],
        [22, "Grace Etim", "Packer", "unilever-ikeja", "stock", "Logged a stock change for Rose Belle Toilet Rolls", "−2 · Damaged", "inventory.html"],
        [26, "Adaeze Nwosu", "Owner", "", "promo", "Created discount code WELCOME10", "10% off · min ₦3,000", "promotions.html"],
        [28, "Tobi Martins", "Manager", "", "review", "Replied publicly to a review from Kelechi U.", "“Thank you for shopping with us!”", "reviews.html"],
        [30, "Adaeze Nwosu", "Owner", "", "team", "Invited Grace Etim as Staff", "Branch access: Ikeja", "settings.html#team"],
        [49, "Adaeze Nwosu", "Owner", "", "wallet", "Requested a withdrawal of ₦185,297", "To GTBank •••• 4821", "wallet.html"],
        [52, "Tobi Martins", "Manager", "", "product", "Hid Air Wick Air Freshener from the store", "Visible → Hidden", ""],
        [75, "Adaeze Nwosu", "Owner", "", "delivery", "Changed delivery areas", "Added Osapa London", "store.html#areas"],
        [98, "Adaeze Nwosu", "Owner", "", "settings", "Turned on 2-step verification", "", "settings.html#security"],
        [120, "Tobi Martins", "Manager", "", "product", "Added product Mama Lemon Dishwashing Liquid (1100ml)", "₦1,940 · 32 in stock", ""],
        [150, "Adaeze Nwosu", "Owner", "", "branch", "Made Lekki the main branch", "", "branches.html"]
      ];
      if (!br) seed = seed.filter(function (x) { return !x[3]; });
      list = seed.map(function (x, i) { return { id: "seed" + i, at: now - x[0] * H, user: x[1], role: x[2], branch: x[3] || mainBranch(), area: x[4], action: x[5], detail: x[6], href: x[7] }; });
    }
    write(key, list); return list;
  }
  function logActivity(area, action, detail, href, by, branch) {   // branch: the branch it happened at (defaults to the current one)
    var list = activity();
    list.unshift({ id: "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), user: by ? by[0] : user(), role: by ? by[1] : role(), branch: branch != null ? branch : isAll() ? "" : sid(), area: area, action: action, detail: detail || "", href: href || "" });
    write(actKey(), list.slice(0, 600)); emit("m:activity");
  }
  // onboarding → a new, empty store in review (its own catalogue, no orders, only the owner on the team)
  function createStore(a) {
    var base = slugify(a.name) || "my-store", id = base, n = 2;
    while (STORES[id]) id = base + "-" + n++;
    var area = placeShort(a.estate) || "Lagos";
    NEW_STORES[id] = { name: a.name + (a.estate ? ", " + area : ""), short: a.name, area: area, cat: a.cat || "Groceries", rating: 0, reviews: 0, time: "20-25 mins", tabs: [], logoBg: "#fff", at: Date.now() };
    write("venco:m:newstores", NEW_STORES); STORES[id] = Object.assign({}, NEW_STORES[id], { fresh: true });
    var last4 = String(a.acct || "").slice(-4);
    write("venco:m:settings:" + id, { open: false, phone: a.phone, email: a.email, address: a.address || "", estates: a.serve && a.serve.length ? a.serve.slice() : a.estate ? [a.estate] : [], servedEstates: a.serve && a.serve.length ? a.serve.slice() : a.estate ? [a.estate] : [],
      hours: a.hours, delivery: a.rider === "own" ? "own" : a.rider === "venco" ? "venco" : "", quick: (a.deliv || ["quick"]).indexOf("quick") > -1, scheduled: (a.deliv || []).indexOf("scheduled") > -1, tabs: [],
      about: "", bank: a.bank && a.acct ? { name: a.bank, number: a.acct, holder: a.holder || a.name, label: a.bank + " •••• " + last4 } : { none: true },
      staff: [{ name: a.owner, role: "Owner", email: a.email, active: true }], notify: { newOrder: true, sound: true, lowStock: true, reviews: true, payouts: true, email: false, demoFeed: false } });
    write("venco:m:seed:" + id, { v: 4, orders: [] }); write("venco:m:reviews:" + id, []); write("venco:m:promos:" + id, []); write("venco:m:payouts:" + id, []);
    write("venco:m:verify:" + id, { status: a.status || "pending", ref: a.ref, submittedAt: Date.now(), updatedAt: Date.now(), checks: { business: "ok", address: "checking", bank: "ok", cac: "checking", id: "checking" } });
    write("venco:m:activity:" + id, [{ id: "a0", at: Date.now(), user: a.owner, role: "Owner", branch: id, area: "verify", action: a.status === "limited" ? "Created the store" : "Submitted the store application", detail: "Ref " + a.ref, href: "dashboard.html" }]);
    return id;
  }
  // "Parkview Estate" → "Parkview", "Lekki Phase 1 (Admiralty Way)" → "Lekki Phase 1": the place part of a store name
  function placeShort(p) { return String(p || "").replace(/ Estate$/, "").replace(/\s*\(.*\)$/, "").trim(); }
  // stores in town (a business area, not an estate): coverage home is an area (VencoStore.AREAS)
  function inTown(s) { var R = window.VencoStore; if (!R || !R.isArea) return false; var st = read("venco:m:settings:" + mainOf(s || sid()), {}) || {}; return !!(st.coverage ? R.isArea(st.coverage.home) : st.storeType === "town" || R.coverageOf(mainOf(s || sid())).inTown); }
  function townNeedsCac(s) { return !!(window.VencoStore && VencoStore.INTOWN_NEEDS_CAC) && inTown(s); }
  /* ---------- store category & tabs ----------
     One category list for onboarding and Store → Profile. A store whose category isn't listed picks "Other"
     and types its own (saved as the category text itself).
     Store tabs = the chips on the store page. Stores start with the catalogue's tabs and can add, remove and
     reorder them (settings.tabs); the Resident App reads the same list. */
  // Venco's live categories (js/store.js CATEGORIES, 28 Oct 2026); the rest are listed as "Coming soon" and can't be picked
  var STORE_CATS = (S.CATEGORIES || []).filter(function (c) { return c.live; }).map(function (c) { return c.name; });
  var STORE_CATS_SOON = (S.CATEGORIES || []).filter(function (c) { return !c.live && c.key !== "services"; }).map(function (c) { return c.name; });
  var TAB_MAX = 12, TAB_LEN = 24;
  function storeTabs() { var t = settings().tabs; return Array.isArray(t) ? t.slice() : ((STORES[sid()] || {}).tabs || []).slice(); }
  // Checks a new tab name against a list; returns an error message or "" when it's fine
  function tabError(name, list) {
    var n = String(name || "").trim().replace(/\s+/g, " ");
    if (!n) return "Enter a sub-category name";
    if (n.length > TAB_LEN) return "Keep it under " + TAB_LEN + " characters";
    if (/^all$/i.test(n)) return "“All” is added for you";
    if ((list || storeTabs()).some(function (t) { return t.toLowerCase() === n.toLowerCase(); })) return "You already have that sub-category";
    if ((list || storeTabs()).length >= TAB_MAX) return "You can have up to " + TAB_MAX + " sub-categories";
    return "";
  }
  function addStoreTab(name) {
    var n = String(name || "").trim().replace(/\s+/g, " "), list = storeTabs(), err = tabError(n, list);
    if (err) return { error: err };
    list.push(n); saveSettings({ tabs: list }); return { tab: n, tabs: list };
  }
  // a session ends when it expires ("Keep me signed in" off = 12 hours, on = 30 days; sessions without exp never expire)
  function signedIn() { var ses = read("venco:m:session", null); if (ses && ses.exp && ses.exp < Date.now()) { signOut(); return false; } return !!ses; }
  function signInAs(x, storeId) {
    var ses = { user: x.name, email: x.email || "", role: x.role, branches: x.role === "Owner" ? [] : (x.branches || []).slice(), at: Date.now() };
    write("venco:m:session", ses);
    if (storeId) write("venco:m:store", storeId);
    if (x.role !== "Owner") { write("venco:m:scope", "branch"); if (ses.branches.length) write("venco:m:store", ses.branches[0]); }
  }
  // each demo store has its own owner, so signing in as Medplus doesn't greet Unilever's owner
  var OWNERS = { unilever: "Adaeze Nwosu", medplus: "Kemi Adeyemi", nestle: "Chidi Okafor", cashncarry: "Bola Ahmed", westcoast: "Ngozi Eze", cway: "Funke Bello", reckitt: "Segun Lawal" };
  function ownerOf(s) {
    s = mainOf(s || sid()); var acc = (read("venco:m:settings:" + s, {}) || {}).account, own = ((read("venco:m:settings:" + s, {}) || {}).staff || [])[0];
    if (acc && acc.name) return acc.name;
    if (STORES[s] && STORES[s].fresh && own && own.name) return own.name;
    return OWNERS[s] || (own && own.name) || "Adaeze Nwosu";
  }
  var OWNER_EMAIL = { unilever: "merchant-test@venco.co" };   // demo owner login for the main test store
  function ownerEmail(s) { return OWNER_EMAIL[s] || ownerOf(s).split(" ")[0].toLowerCase().replace(/[^a-z]/g, "") + "@venco.shop"; }
  function signIn(storeId, user) { write("venco:m:store", storeId); write("venco:m:session", { user: user || ownerOf(storeId), at: Date.now() }); }
  function signOut() { try { localStorage.removeItem("venco:m:session"); } catch (e) {} }
  function user() { var ses = read("venco:m:session", null) || {}; return !ses.role || ses.role === "Owner" ? ownerOf() : ses.user || ownerOf(); }
  // Roles: only the store Owner sees money (balance, withdrawals, payout history). Others get an owner-only screen.
  var ROLES = ["Owner", "Manager", "Staff"];
  var LEGACY_ROLE = { Packer: "Staff", Cashier: "Staff" };
  var OWNER_ONLY = { branches: true };
  /* ---------- team access (set by the store owner) ----------
     Owners always have full access. Each role has default access the owner can change (settings.access), and the
     owner can give an individual member custom access (staff[i].access). Pages and nav follow VM.can(area). */
  var ACCESS = [
    ["orders", "Orders", "View, accept, decline and update orders"],
    ["inventory", "Inventory", "Products, prices, stock and bulk uploads"],
    ["storefront", "Storefront", "Store profile, hours, delivery and coverage"],
    ["reviews", "Reviews & customers", "Reply to reviews and see customers"],
    ["insights", "Insights", "Sales, trends and exports"],
    ["settlements", "Settlements", "Settlements and bank accounts"],
    ["team", "Team", "Invite members and change their access"],
    ["activity", "Activity log", "See who changed what on the portal"]
  ];
  var ACCESS_DEFAULT = {   // FRD MER-022: Manager has full access incl. Settlements; Staff has no Settlements access
    Manager: { orders: true, inventory: true, storefront: true, reviews: true, insights: true, settlements: true, team: true, activity: false },
    Staff: { orders: true, inventory: true, storefront: true, reviews: true, insights: true, settlements: false, team: false, activity: false }
  };
  function roleAccess(r) { if (r === "Owner") { var all = {}; ACCESS.forEach(function (a) { all[a[0]] = true; }); return all; } return Object.assign({}, ACCESS_DEFAULT[r] || ACCESS_DEFAULT.Staff, (settings(mainOf()).access || {})[r]); }
  function accessFor(r, member) { var a = roleAccess(r); if (r !== "Owner" && member && member.access) Object.assign(a, member.access); return a; }
  function meMember() { var u = user(); return (settings(mainOf()).staff || []).filter(function (m) { return m.name === u; })[0] || null; }
  function can(area) { return !!accessFor(role(), meMember())[area]; }
  var PAGE_AREA = { orders: "orders", order: "orders", products: "inventory", inventory: "inventory", product: "inventory", store: "storefront", reviews: "reviews", customers: "reviews", reports: "insights", export: "insights", wallet: "settlements", activity: "activity" };
  function restricted(k) { if (OWNER_ONLY[k]) return !isOwner(); var a = PAGE_AREA[k]; return a ? !can(a) : false; }
  function role() { var r = (read("venco:m:session", null) || {}).role; r = LEGACY_ROLE[r] || r; return ROLES.indexOf(r) > -1 ? r : "Owner"; }
  function isOwner() { return role() === "Owner"; }
  function setRole(r) { var ses = read("venco:m:session", null) || { user: user(), at: Date.now() }; ses.role = r; write("venco:m:session", ses); }

  /* ---------- products (from the shared catalogue) ---------- */
  // stock, availability, alert level and an optional branch price (bprice) are per branch; everything else comes from the shared catalogue
  var BRANCH_KEYS = ["stock", "available", "lowAt", "bprice"];
  // settings that belong to the business, not a branch: always read from and saved on the home store
  var BUSINESS_KEYS = ["staff", "access", "account", "twoFA", "sessions", "pwChanged", "deleteRequest", "payoutMode", "adPay", "notify"];
  function invFor(s) {
    s = s || sid(); var inv = read("venco:inventory", {});
    if (s === mainOf(s)) return inv;
    var b = read("venco:m:binv:" + s, {}), out = {};
    Object.keys(inv).forEach(function (id) { out[id] = Object.assign({}, inv[id]); BRANCH_KEYS.forEach(function (k) { delete out[id][k]; }); });
    Object.keys(b).forEach(function (id) { out[id] = Object.assign(out[id] || {}, b[id]); });
    return out;
  }
  /* Venco Admin product review (admin/moderation.html): venco:inventory[id].blocked = { at, by, why } hides a product
     from residents and the store can't re-list it; a queue item in venco:a:modq with status "fix" is Venco asking the
     store to fix the listing (its latest history entry holds the message). Restore in admin clears both. */
  function vencoFix(id) {
    var q = (read("venco:a:modq", []) || []).filter(function (x) { return x.pid === id && x.status === "fix"; })[0]; if (!q) return null;
    var h = (q.history || []).filter(function (x) { return x.text; }).slice(-1)[0] || {};
    return { id: q.id, text: h.text || q.note || "", at: h.at || q.decidedAt || q.at, by: h.by || "Venco" };
  }
  function products(s) {
    s = s || sid();
    var cat = S.catalog, inv = invFor(s), home = mainOf(s);
    return Object.keys(cat).filter(function (id) { return cat[id].sid === home && !cat[id].virtual && !(inv[id] && inv[id].archived); }).map(function (id) {
      var it = cat[id], o = inv[id] || {}, r = rng(s === home ? id : id + s);
      // until the store edits it, stock follows the Resident App's defaults (catalog.js VENCO_STOCK): out → 0, low → a few left
      var def = (window.VENCO_STOCK || {})[id], stock = o.stock != null ? +o.stock : Math.round(8 + r() * 60);
      if (o.stock == null && def === "out") stock = 0; else if (o.stock == null && def === "low") stock = 2 + Math.round(r() * 2);
      var bp = s !== home && o.bprice != null ? +o.bprice : null, price = bp != null ? bp : it.price, was = it.was || o.was || null;
      if (was && was <= price) was = null;   // a branch price at or above the offer price: no "was" here
      return { id: id, name: it.name, price: price, mainPrice: it.price, branchPrice: bp != null, was: was, cat: it.cat, tab: it.tab || "", src: S.src(it),
        stock: stock, available: o.available !== false && stock > 0 && !o.blocked, blocked: o.blocked || null, vfix: vencoFix(id), lowAt: o.lowAt != null ? +o.lowAt : 5,
        sku: o.sku || ("VN-" + id.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-6)), desc: o.desc || "", partner: o.partner || null, custom: !!(read("venco:products", {})[id]),
        cost: costOf(id, home) };
    });
  }
  /* Cost prices are the store's own numbers: kept in a merchant-only key (never venco:inventory, which the Resident
     App reads) and shared by all branches. margin() = what the store keeps per unit after Venco's commission. */
  function costKey(s) { return "venco:m:costs:" + mainOf(s || sid()); }
  function costOf(id, s) { var c = read(costKey(s), {})[id]; return c == null ? null : +c; }
  function setCost(id, v) {
    var all = read(costKey(), {}), was = all[id] == null ? null : +all[id], now = v === "" || v == null ? null : Math.round(+v);
    if (now == null) delete all[id]; else all[id] = now; write(costKey(), all);
    if (was !== now) { var p0 = product(id); if (p0) logActivity("product", (now == null ? "Removed the cost price of " : "Set the cost price of ") + p0.name, now == null ? "" : (was == null ? "" : naira(was) + " → ") + naira(now), "product.html?id=" + id); }
  }
  function margin(price, cost) {
    price = +price || 0; if (!(price > 0) || cost == null || cost === "" || isNaN(+cost)) return null;
    var fee = Math.round(price * COMMISSION), keep = price - fee, profit = keep - Math.round(+cost);
    return { fee: fee, keep: keep, profit: profit, pct: Math.round(profit / price * 1000) / 10, markup: +cost > 0 ? Math.round((price - cost) / cost * 1000) / 10 : null };
  }
  function product(id) { return products().filter(function (p) { return p.id === id; })[0] || null; }
  // the branches that sell this product at their own price: [{ id, area, price }]
  function branchPrices(id, s) {
    var home = mainOf(s); return branchIds(home).filter(function (b) { return b !== home; }).map(function (b) {
      var o = read("venco:m:binv:" + b, {})[id]; return o && o.bprice != null ? { id: b, area: branchLabel(b), price: +o.bprice } : null;
    }).filter(Boolean);
  }
  // write one branch's stock (used by stock moves between branches)
  function setBranchStock(b, id, qty) {
    qty = Math.max(0, Math.round(+qty || 0));
    var p0 = products(b).filter(function (x) { return x.id === id; })[0];
    if (p0 && p0.stock !== qty) { var lb = activity(); lb.unshift({ id: "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), user: user(), role: role(), branch: b, area: "stock", action: "Set stock of " + p0.name + " to " + qty + (branchIds().length > 1 ? " at " + branchLabel(b) : ""), detail: p0.stock + " → " + qty, href: "inventory.html" }); write(actKey(), lb.slice(0, 600)); }
    if (b === mainOf(b)) { var waitB = p0 && p0.stock <= 0 && qty > 0 && b === sid() ? waitingCount(id) : 0; var inv = read("venco:inventory", {}); inv[id] = Object.assign(inv[id] || {}, { stock: qty }); write("venco:inventory", inv); S.refresh(); if (waitB) notifyRestock(id, waitB); }
    else { var k = "venco:m:binv:" + b, bi = read(k, {}); bi[id] = Object.assign(bi[id] || {}, { stock: qty }); write(k, bi); }
    emit("catalog:change");
  }
  // how a multi-branch business is paid: "combined" (one payout to the business account) or "branch" (each branch to its own account)
  // where a branch's money goes: its own account when paid per branch (and one is set), otherwise the business account
  function payoutBank(b) { b = b || sid(); var h = mainOf(b), own = read("venco:m:settings:" + b, {}).bank; return payoutMode() === "branch" && own ? own : settings(h).bank; }
  function payoutMode() { var h = mainOf(); return (read("venco:m:settings:" + h, {}).payoutMode) || "combined"; }
  function branchMoney(b) {
    var os = rawOrders(b), done = os.filter(function (o) { return o.status === "delivered"; }), wk = 7 * 86400000, now = Date.now();
    var sinceFri = (function () { var d = new Date(); d.setHours(0, 0, 0, 0); var back = (d.getDay() + 2) % 7; return d.getTime() - back * 86400000; })();
    var net = function (l) { return l.reduce(function (a, o) { return a + keepOf(o); }, 0); };
    return { earned30: net(done.filter(function (o) { return o.at > now - 30 * 86400000; })), available: net(done.filter(function (o) { return o.at >= sinceFri; })),
      pending: net(os.filter(function (o) { return ["accepted", "packed", "rider_assigned", "on_the_way"].indexOf(o.status) > -1; })), bank: payoutBank(b), ownBank: !!read("venco:m:settings:" + b, {}).bank && b !== mainOf(b), orders: done.length };
  }
  function describeProduct(before, patch) {
    var n = before.name, out = [];
    if (patch.price != null && +patch.price !== before.price) out.push(["Changed the price of " + n, naira(before.price) + " → " + naira(patch.price)]);
    if (patch.bprice !== undefined && (patch.bprice == null ? before.branchPrice : !before.branchPrice || +patch.bprice !== before.price)) out.push(patch.bprice == null
      ? ["Set " + n + " back to the main price at " + branchLabel(sid()), naira(before.price) + " → " + naira(before.mainPrice)]
      : ["Set the " + branchLabel(sid()) + " price for " + n, naira(before.price) + " → " + naira(patch.bprice)]);
    if (patch.stock != null && +patch.stock !== before.stock) out.push(["Set stock of " + n + " to " + (+patch.stock), before.stock + " → " + (+patch.stock), "stock"]);
    if (patch.available != null && patch.available !== before.available && !(patch.available && before.stock <= 0)) out.push([(patch.available ? "Showed " : "Hid ") + n + (patch.available ? " in the store" : " from the store"), patch.available ? "Hidden → Visible" : "Visible → Hidden"]);
    if (patch.archived) out.push(["Deleted product " + n, ""]);
    if (patch.name && patch.name !== n) out.push(["Renamed " + n, n + " → " + patch.name]);
    if (patch.was !== undefined && (patch.was || null) !== (before.was || null)) out.push([patch.was ? "Set a discount price on " + n : "Removed the discount on " + n, patch.was ? "Was " + naira(patch.was) + " · now " + naira(patch.price != null ? patch.price : before.price) : ""]);
    if (patch.lowAt != null && +patch.lowAt !== before.lowAt) out.push(["Changed the low-stock alert for " + n, before.lowAt + " → " + (+patch.lowAt), "stock"]);
    if (!out.length && ["desc", "tab", "sku", "partner", "src", "cat", "sched"].some(function (k) { return k in patch; })) out.push(["Edited " + n, ["desc", "tab", "sku", "partner", "src", "cat", "sched"].filter(function (k) { return k in patch; }).map(function (k) { return { desc: "description", tab: "store tab", sku: "SKU", partner: "delivery partner", src: "photo", cat: "category", sched: "delivery type" }[k]; }).join(", ")]);
    return out;
  }
  var quietLog = false;
  function saveProduct(id, patch) {
    if (patch.available === true && ((read("venco:inventory", {}) || {})[id] || {}).blocked) { patch = Object.assign({}, patch); delete patch.available; toast("Venco has hidden this product, so you can’t show it to residents. Contact support to sort it out."); }   // Venco Admin moderation
    var prev = patch.stock != null ? product(id) : null, waitN = prev && prev.stock <= 0 && +patch.stock > 0 ? waitingCount(id) : 0;
    var before = !quietLog && (prev || product(id));
    if (before) describeProduct(before, patch).forEach(function (x) { logActivity(x[2] || "product", x[0], x[1], patch.archived ? "products.html" : "product.html?id=" + id); });
    var s = sid(), shared = Object.assign({}, patch);
    if (s !== mainOf(s)) {   // another branch: its stock stays with that branch
      var bk = "venco:m:binv:" + s, b = read(bk, {}), mine = b[id] || {};
      BRANCH_KEYS.forEach(function (k) { if (k in shared) { mine[k] = shared[k]; delete shared[k]; } });
      b[id] = mine; write(bk, b);
    }
    var inv = read("venco:inventory", {}), cur = inv[id] || {};
    inv[id] = Object.assign(cur, shared); write("venco:inventory", inv); S.refresh(); emit("catalog:change");
    if (waitN) { notifyRestock(id, waitN); lastTold = { id: id, n: waitN }; }
  }
  var lastTold = null;   // the product page reads it to say "3 residents notified" in its saved toast
  // store categories are labels ("Health & Beauty"); products use the catalogue keys ("beauty"), "other" if it doesn't map
  function catKeyOf(label) {
    var c = S.catByName ? S.catByName(label) : null; return c && c.key !== "services" ? c.key : "other";   // all of Venco's categories, live or coming soon
  }
  // the catalogue is shared, so a new product belongs to the business's home store; its opening stock goes to the
  // branch you're in, and every other branch starts at 0
  function addProduct(p) {
    var s = sid(), home = mainOf(s), extra = read("venco:products", {}), id = "m-" + home + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    var qty = p.stock != null ? +p.stock : 10;
    extra[id] = { name: p.name, price: +p.price, sid: home, cat: p.cat || catKeyOf(store().cat), tab: p.tab || "", src: p.src || (ROOT + "assets/new/product-placeholder.svg") };
    write("venco:products", extra); quietLog = true;
    allBranches(home).forEach(function (b) {
      if (b.id === s) return;
      if (b.id === home) { var inv = read("venco:inventory", {}); inv[id] = Object.assign(inv[id] || {}, { stock: 0 }); write("venco:inventory", inv); }
      else { var k = "venco:m:binv:" + b.id, bi = read(k, {}); bi[id] = Object.assign(bi[id] || {}, { stock: 0 }); write(k, bi); }
    });
    logActivity("product", "Added product " + p.name, naira(p.price) + " · " + qty + " in stock" + (multiBranch() ? " at " + branchLabel(s) : ""), "product.html?id=" + id);
    try { saveProduct(id, { stock: qty, available: true, price: +p.price, was: p.was ? +p.was : null, desc: p.desc || "", sku: p.sku || "" }); } finally { quietLog = false; }
    return id;
  }
  function deleteProduct(id) {
    var extra = read("venco:products", {}), p0 = product(id);
    if (extra[id]) { extra[id].deleted = true; write("venco:products", extra); if (p0) logActivity("product", "Deleted product " + p0.name, "", "products.html"); }
    else saveProduct(id, { available: false, archived: true });
    S.refresh(); emit("catalog:change");
  }

  /* ---------- orders: live (Resident App) + seeded history ---------- */
  var CUSTOMERS = [
    ["Samuel Okafor", "Block C, Flat 4", "Parkview Estate"], ["Chioma Eze", "House 12", "Lekki Gardens Estate"],
    ["Tunde Bakare", "Block D, House 4", "Lekki Gardens Estate"], ["Aisha Bello", "Flat 2B", "Ikoyi Heights"],
    ["Emeka Nwankwo", "House 7", "Parkview Estate"], ["Funke Adeyemi", "Block A, Flat 9", "Chevron Drive Estate"],
    ["Ibrahim Musa", "House 21", "Banana Island"], ["Ngozi Obi", "Flat 5", "Parkview Estate"],
    ["Kelechi Ude", "Block F, Flat 1", "Osapa London"], ["Bisi Alade", "House 3", "Ikoyi Heights"],
    ["Yemi Ogunleye", "Block B, Flat 6", "Parkview Estate"], ["Zainab Lawal", "House 15", "Lekki Gardens Estate"]
  ];
  var RIDERS = [["Musa Qaudri", "0803 441 2210"], ["Chinedu Obi", "0812 900 1784"], ["Ahmed Sani", "0706 552 9031"]];
  // Third-party delivery partners on the Venco Logistics network (placeholder names — swap in real partners)
  var PARTNERS = [
    { id: "kwik", name: "Kwik Delivery", short: "KW", color: "#6a2bd9", vehicles: ["Bike", "Car"], pickup: 12, ontime: 95, rating: 4.7, best: "Everyday orders", contact: "Kwik’s merchant team", riders: [["Tunde Bakare", "0809 120 4432"], ["Sadiq Yusuf", "0813 551 0192"]] },
    { id: "gokada", name: "Gokada", short: "GK", color: "#e3342f", vehicles: ["Bike"], pickup: 10, ontime: 94, rating: 4.6, best: "Quick estate trips", contact: "Gokada’s partnerships team", riders: [["Kelechi Eze", "0810 663 2290"], ["Ayo Bello", "0706 118 4435"]] },
    { id: "maxng", name: "MAX.ng", short: "MX", color: "#0a7a55", vehicles: ["Bike", "Van"], pickup: 15, ontime: 93, rating: 4.6, best: "Bulky and scheduled orders", contact: "MAX’s business desk", riders: [["Emeka Nwosu", "0816 330 7710"], ["Bolaji Ade", "0705 219 8820"]] }
  ];
  /* ---------- quick vs scheduled ----------
     Quick orders: answer within 5 minutes, delivered in ~20–30 min.
     Scheduled orders: a 24–48 hour delivery window (older orders: a booked slot), 30 minutes to accept and a "pack by" time. */
  function isScheduled(o) { return !!(o && o.fulfil !== "pickup" && (o.slot || o.scheduled || (STORES[o.sid] && STORES[o.sid].scheduled))); }   // pickup orders have no slot
  function slaMs(o) { return (isScheduled(o) ? 30 : 5) * 60000; }
  function parseSlotTime(t) { var m = /(\d{1,2}):(\d{2})\s*(am|pm)/i.exec(t || ""); if (!m) return null; var h = +m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0); return h * 60 + +m[2]; }
  function slotOf(o) {
    if (!isScheduled(o)) return null;
    if (o.deliverAt && o.deliverAt.start) return { start: o.deliverAt.start, end: o.deliverAt.end, window: false, set: true, label: slotLabel(o.deliverAt.start, o.deliverAt.end), short: slotLabel(o.deliverAt.start, o.deliverAt.end, true) };   // the time the merchant set
    if (o.slot && o.slot.start) return { start: o.slot.start, end: o.slot.end, window: !!o.slot.window || o.slot.end - o.slot.start > 6 * 3600000, label: slotLabel(o.slot.start, o.slot.end), short: slotLabel(o.slot.start, o.slot.end, true) };
    // already delivered / out for delivery: use the 2-hour window it was actually delivered in
    var hist = o.history || [], dv = hist.filter(function (x) { return x.status === "delivered" || x.status === "on_the_way"; }).pop();
    if (dv) { var ds = new Date(dv.at); ds.setMinutes(0, 0, 0); ds.setHours(ds.getHours() - ds.getHours() % 2); var st0 = ds.getTime(); return { start: st0, end: st0 + 7200000, label: slotLabel(st0, st0 + 7200000), short: slotLabel(st0, st0 + 7200000, true) }; }
    var list = settings(o.sid).slots || ["12:00pm – 2:00pm", "4:00pm – 6:00pm"], h = 0, id = String(o.id);
    for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    var lab = list[h % list.length], parts = String(lab).split(/\s*[–-]\s*/), a = parseSlotTime(parts[0]), b = parseSlotTime(parts[1]);
    var day = new Date(o.at); day.setHours(0, 0, 0, 0);
    var placedMin = new Date(o.at).getHours() * 60 + new Date(o.at).getMinutes();
    if (a == null || a - placedMin < 90) day.setDate(day.getDate() + 1);   // slots need at least 90 min notice
    var start = day.getTime() + (a || 600) * 60000, end = day.getTime() + (b || (a || 600) + 120) * 60000;
    return { start: start, end: end, label: slotLabel(start, end), short: slotLabel(start, end, true) };
  }
  function slotLabel(start, end, short) {
    var d = new Date(start), today = new Date(); today.setHours(0, 0, 0, 0);
    var dd = new Date(start); dd.setHours(0, 0, 0, 0);
    var diff = Math.round((dd - today) / 86400000), dn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
    var day = diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : short ? dn : dn + " " + d.getDate() + " " + MONTHS[d.getMonth()];
    function t(ms, suf) { var x = new Date(ms), h = x.getHours(), m = x.getMinutes(); return ((h % 12) || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (suf ? (h < 12 ? "am" : "pm") : ""); }
    if (end - start > 6 * 3600000) {   // a 24–48 hour scheduled window spans days: "Fri 9 Oct, 3pm – Sat 10 Oct, 3pm"
      var de = new Date(end), de0 = new Date(end); de0.setHours(0, 0, 0, 0);
      var df = Math.round((de0 - today) / 86400000), dne = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][de.getDay()];
      var dayE = df === 0 ? "Today" : df === 1 ? "Tomorrow" : short ? dne : dne + " " + de.getDate() + " " + MONTHS[de.getMonth()];
      return short ? "By " + dayE + " " + t(end, true) : day + ", " + t(start, true) + " – " + dayE + ", " + t(end, true);
    }
    var samePart = new Date(start).getHours() < 12 === new Date(end).getHours() < 12;
    return short ? day + " " + t(start, !samePart) + "–" + t(end, true) : day + ", " + t(start, true) + "–" + t(end, true);
  }
  function packBy(o) { var sl = slotOf(o); return sl ? sl.start - 30 * 60000 : null; }   // ready 30 min before the slot opens
  function deliveryTag(o, full) {
    var sl = slotOf(o);
    return sl ? '<span class="dtag sched" data-tip="Scheduled delivery · ' + esc(sl.label) + '">' + icon("calendar") + esc(full ? sl.label : sl.short) + "</span>"
      : '<span class="dtag quick" data-tip="Swift delivery · 15–45 min by coverage">' + icon("bolt") + "Swift</span>";
  }
  function partner(id) { return PARTNERS.filter(function (p) { return p.id === id; })[0] || null; }
  // Pick the partner for an order: a product-level override wins, then the store's ranked preferences, then the fastest available
  // Every order goes to the one partner the store has selected (switchable any time, not chosen per order)
  function partnerFor(o) { var id = settings(o && o.sid).partner; return { p: partner(id) || PARTNERS[0], why: "Your delivery partner" }; }
  // FRD MER-016: New → Packaging → Ready for pickup → Picked up → Delivered (or Declined at New).
  // "rider_assigned" is kept only for older records and shows as Ready for pickup.
  var FLOW = ["new", "accepted", "packed", "on_the_way", "delivered"];
  var LABEL = { new: "Awaiting acceptance", accepted: "Preparing order", packed: "Ready for delivery", rider_assigned: "Ready for delivery", on_the_way: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled", rejected: "Declined" };
  /* Pickup (16 Oct 2026): the customer collects the order at the store. o.fulfil === "pickup", o.pickup = { addr, note, readyMins },
     o.code = the customer's pickup code. Flow: new → accepted → packed ("Ready for pickup") → delivered ("Picked up", + pickedUpAt).
     Never rider_assigned / on_the_way. Use statusLabel(o) wherever an order's status is shown. */
  var PFLOW = ["new", "accepted", "packed", "delivered"];
  var LABEL_PICK = Object.assign({}, LABEL, { packed: "Ready for pickup", rider_assigned: "Ready for pickup", delivered: "Picked up" });
  function isPickup(o) { return !!o && o.fulfil === "pickup"; }
  function statusLabel(o, st) { st = st || (o && o.status); return (isPickup(o) ? LABEL_PICK : LABEL)[st] || st || ""; }
  // stores that offer pickup in the demo out of the box (the demo merchant's store and Cash n Carry)
  var PICKUP_DEMO = { unilever: 1, "unilever-ikeja": 1, "unilever-vi": 1, cashncarry: 1 };   // every demo Unilever branch offers pickup
  var PICKUP_NOTE = "Collect at the customer service desk";
  /* Pickup locations: settings.pickupPoints = [{ id: "pp-…", name, area (an AREAS or ESTATES name from js/store.js, used for
     distance), addr (street), note (where to collect), on (false = not taking pickups right now) }]. A pickup order carries
     the location the resident chose: o.pickup = { id, name, area, addr, note, readyMins }. */
  var PICKUP_POINTS = {
    unilever: [{ id: "pp-main", name: "Lekki Phase 1", area: "Lekki Phase 1 (Admiralty Way)", addr: "12 Admiralty Way", note: PICKUP_NOTE, on: true }],
    // same defaults the Resident App uses for Cash n Carry (js/store.js PICKUP_DEFAULT); not written to storage
    cashncarry: [
      { id: "pp-lekki", name: "Lekki Phase 1", area: "Lekki Phase 1 (Admiralty Way)", addr: "12 Admiralty Way", note: "Collect at the customer service desk", on: true },
      { id: "pp-vi", name: "Victoria Island", area: "Victoria Island", addr: "23 Adeola Odeku Street", note: "Pickup counter by the main entrance", on: true },
      { id: "pp-ikoyi", name: "Ikoyi", area: "Ikoyi (Awolowo Road)", addr: "41 Awolowo Road", note: "Ask at the front desk", on: false }]
  };
  function pickupPointsOf(s) { return (PICKUP_POINTS[s] || []).map(function (p) { return Object.assign({}, p); }); }
  // A business with branches: each branch is its own pickup location (its address from Branches, its "Where to collect" note)
  function branchPoint(s) {
    var rec = branchRec(s); if (!rec) return null;
    var a = (S.AREAS || []).filter(function (x) { return x.area === rec.area || x.name === rec.area; })[0];
    return { id: s, branch: true, name: rec.area, area: a ? a.name : rec.area, addr: settings(s).address || rec.address || "", note: settings(s).pickupNote != null ? settings(s).pickupNote : PICKUP_NOTE };
  }
  function pointLabel(p) { return p ? [p.name, p.addr].filter(Boolean).join(" · ") : ""; }
  // The Resident App reads venco:m:settings:<sid> directly, so the demo merchant store's pickup default is written once
  // (only when the store has never set pickup itself). Cash n Carry's defaults already live in the Resident App.
  (function () { if (!DEMO) return; var k = "venco:m:settings:unilever", cur = read(k, {}) || {}; if (cur.pickup !== undefined) return;
    write(k, Object.assign(cur, { pickup: true, pickupPoints: cur.pickupPoints || pickupPointsOf("unilever") })); })();
  // When an order counts as ready, and how long it has waited at the counter
  function pickupReadyBy(o) {
    if (!isPickup(o)) return null;
    var acc = (o.history || []).filter(function (h) { return h.status === "accepted" && !h.event; }).map(function (h) { return h.at; })[0];
    if (o.readyBy) return o.readyBy;
    var mins = +o.prepMins || +(o.pickup && o.pickup.readyMins) || settings(o.sid).prepMins || 15;
    return acc ? acc + mins * 60000 : null;
  }

  // Medplus is the demo's Venco Verified store: its history is kept clean (under 3% cancellations) so it earns the badge
  var TOP_STORE = { medplus: 1 };
  function seedV(s) { return (TOP_STORE[s] ? 7 : 6) + (PICKUP_DEMO[s] ? 10 : 0); }   // +10: the pickup demo stores' history includes pickup orders
  function seedOrders(s) {
    if (!DEMO) return [];   // real build: orders only come from residents
    var key = "venco:m:seed:" + s, have = read(key, null);
    if (have && have.v === seedV(s)) return have.orders;
    var rec = branchRec(s); if ((rec && !rec.demo) || isFresh(s)) { write(key, { v: 4, orders: [] }); return []; }   // a branch you added starts with no history
    var r = rng("orders-" + s), prods = products(s), out = [], now = Date.now(), day = 86400000;
    var bi = (branchRec(s) || { idx: 0 }).idx || 0, idOff = bi > 0 ? 2000 + bi * 1000 : 0;   // each branch gets its own order-number range
    if (!prods.length) { write(key, { v: 4, orders: [] }); return []; }
    for (var i = 0; i < 140; i++) {
      var dAgo = Math.floor(Math.pow(r(), 1.25) * 30), at = now - dAgo * day - Math.floor(r() * 12 + 8) * 3600000 + Math.floor(r() * 3600000);
      if (dAgo === 0) at = now - Math.floor(r() * 6 * 3600000) - 20 * 60000;
      var n = 1 + Math.floor(r() * 3), lines = [], used = {};
      for (var j = 0; j < n; j++) { var p = prods[Math.floor(r() * prods.length)]; if (used[p.id]) continue; used[p.id] = 1; lines.push({ id: p.id, qty: 1 + Math.floor(r() * 3), name: p.name, price: p.price }); }
      var sub = lines.reduce(function (a, l) { return a + l.qty * l.price; }, 0);
      var c = CUSTOMERS[Math.floor(r() * CUSTOMERS.length)], x = r(), bE = branchEstates(s);
      if (bE) c = [c[0], c[1], bE[Math.floor(r() * bE.length)]];
      var cx = TOP_STORE[s] ? [.012, .02] : [.07, .09];
      var status = dAgo > 0 ? (x < cx[0] ? "cancelled" : x < cx[1] ? "rejected" : "delivered") : (x < .5 ? "delivered" : x < .65 ? "on_the_way" : x < .8 ? "packed" : "accepted");
      var hist = [{ status: "new", at: at }], k = FLOW.indexOf(status);
      var GAP = [0, [2, 12], [8, 20], [4, 18], [12, 26]], tq = at;
      if (k > 0) for (var q = 1; q <= k; q++) { tq += Math.round((GAP[q][0] + r() * GAP[q][1]) * 60000); hist.push({ status: FLOW[q], at: tq }); }
      if (status === "cancelled" || status === "rejected") hist.push({ status: status, at: at + 6 * 60000, note: status === "rejected" ? "Item out of stock" : "Customer cancelled" });
      var rider = k >= 2 ? RIDERS[Math.floor(r() * RIDERS.length)] : null;
      // ~20% of a pickup store's orders are collected by the customer: no rider, no delivery fee, no slot
      if (PICKUP_DEMO[s] && r() < .2) { out.push(pickupSeed(s, i, idOff, at, lines, sub, c, status, r)); continue; }
      out.push({ id: "VE-" + String(980 + idOff - i).padStart(5, "0"), sid: s, at: at, seed: true, lines: lines,
        totals: { subtotal: sub, delivery: 1800, service: 800, discount: 0, total: sub + 2600, count: lines.reduce(function (a, l) { return a + l.qty; }, 0) },
        payment: r() < .7 ? "Venco Wallet" : r() < .5 ? "Debit Card" : "Bank Transfer",
        customer: { name: c[0], unit: c[1], estate: c[2], phone: "080" + Math.floor(10000000 + r() * 89999999) },
        address: { title: c[1], sub: c[2] + ", Lagos" }, code: String(1000 + Math.floor(r() * 9000)),
        status: status, history: hist, rider: rider ? { name: rider[0], phone: rider[1] } : null,
        scheduled: STORES[s] && STORES[s].scheduled ? true : r() < .15, delivery: r() < .3 ? "own" : "venco" });   // per order: store's own rider or Venco's delivery partner
    }
    out.sort(function (a, b) { return b.at - a.at; });
    out.slice(0, 2).forEach(function (o, i) { o.status = "new"; o.at = now - (4 + i * 7) * 60000; o.history = [{ status: "new", at: o.at }]; o.rider = null; });
    if (PICKUP_DEMO[s]) {
      // make sure every pickup step has an example: a new one, one ready at the counter, one not collected after a day
      var nw = out[1]; if (nw.fulfil !== "pickup") Object.assign(nw, pickupSeed(s, 0, idOff, nw.at, nw.lines, nw.totals.subtotal, [nw.customer.name, nw.customer.unit, nw.customer.estate], "new", r), { id: nw.id });
      var today = out.filter(function (o) { return o.fulfil === "pickup" && o.at > now - 86400000 && o.status !== "new"; });
      if (!today.some(function (o) { return o.status === "packed"; })) { var t0 = out.filter(function (o) { return o.at > now - 6 * 3600000 && o.status !== "new" && o.fulfil !== "pickup"; })[0]; if (t0) Object.assign(t0, pickupSeed(s, 0, idOff, t0.at, t0.lines, t0.totals.subtotal, [t0.customer.name, t0.customer.unit, t0.customer.estate], "packed", r), { id: t0.id }); }
      var old = out.filter(function (o) { return o.fulfil === "pickup" && o.status === "delivered" && o.at < now - 30 * 3600000 && o.at > now - 4 * 86400000; })[0];
      if (old) Object.assign(old, pickupSeed(s, 0, idOff, old.at, old.lines, old.totals.subtotal, [old.customer.name, old.customer.unit, old.customer.estate], "packed", r), { id: old.id });
    }
    write(key, { v: seedV(s), orders: out });
    return out;
  }
  // one demo pickup order (statuses follow the pickup flow: delivered = picked up, on_the_way becomes ready for pickup)
  function pickupSeed(s, i, idOff, at, lines, sub, c, status, r) {
    if (status === "on_the_way") status = "packed";
    var prep = settings(s).prepMins || 15, hist = [{ status: "new", at: at }], k = PFLOW.indexOf(status), tq = at, GAP = [0, [2, 10], [prep - 3, 8], [10, 80]];
    if (k > 0) for (var q = 1; q <= k; q++) { tq += Math.round((GAP[q][0] + r() * GAP[q][1]) * 60000); hist.push({ status: PFLOW[q], at: tq, note: PFLOW[q] === "packed" ? "Ready for pickup · customer told" : PFLOW[q] === "delivered" ? "Customer showed their pickup code" : "" }); }
    if (status === "cancelled" || status === "rejected") hist.push({ status: status, at: at + 6 * 60000, note: status === "rejected" ? "Item out of stock" : "Customer cancelled" });
    var o = { id: "VE-" + String(980 + idOff - i).padStart(5, "0"), sid: s, at: at, seed: true, lines: lines, fulfil: "pickup",
      pickup: (function () { var bp = biz(s) ? branchPoint(s) : null, pts = bp ? [bp] : (settings(s).pickupPoints || []).filter(function (p) { return p.on !== false; }), pt = pts[Math.floor(r() * pts.length)] || pickupPointsOf("unilever")[0];
        return { id: pt.id, name: pt.name, area: pt.area, addr: pt.addr, note: pt.note || "", readyMins: prep }; })(),
      totals: { subtotal: sub, delivery: 0, service: 800, discount: 0, total: sub + 800, count: lines.reduce(function (a, l) { return a + l.qty; }, 0) },
      payment: r() < .7 ? "Venco Wallet" : "Debit Card",
      customer: { name: c[0], unit: c[1], estate: c[2], phone: "080" + Math.floor(10000000 + r() * 89999999) },
      address: { title: c[1], sub: c[2] + ", Lagos" }, code: String(1000 + Math.floor(r() * 9000)),
      status: status, history: hist, rider: null };
    if (k >= 1) { o.prepMins = prep; o.readyBy = hist[1].at + prep * 60000; }
    if (status === "delivered") { o.pickedUpAt = hist[hist.length - 1].at; o.stockOut = true; }
    return o;
  }
  function rawOrders(s) {
    if (!s && isAll()) return [].concat.apply([], branchIds().map(function (b) { return rawOrders(b); })).sort(function (a, b) { return b.at - a.at; });
    s = s || sid();
    var live = S.orders().filter(function (o) { return o.sid === s; });
    return live.concat(seedOrders(s)).sort(function (a, b) { return b.at - a.at; });
  }

  /* ---------- order records ----------
     The portal reads every order through protect(), which adds what the FRD (MER-014) asks the store to see:
     the resident's name and phone (tap-to-call, no in-app chat), payment method, distance, fragile items and
     the estate gate code. The raw records stay in the shared store (the Resident App works from the same ones). */
  /* ---------- order details for the store (FRD MER-014) ----------
     Every order carries the resident's name and phone number so the store can call if it genuinely needs to —
     there is no in-app chat between stores and residents. It also shows the payment method, distance,
     fragile items and the estate gate code Venco generated when the order was placed (same code the resident sees). */
  var FRAGILE = /\b(egg|eggs|milk|yoghurt|yogurt|glass|bottle|jar|bread|cake|pastr|wine|juice|bulb|screen|phone|laptop)\b/i;
  function isFragile(id, name) { var inv = read("venco:inventory", {})[id] || {}; if (inv.fragile != null) return !!inv.fragile; return FRAGILE.test(name || ((S.catalog[id] || {}).name) || ""); }
  function gateOf(o) {
    if (o.gate && o.gate.code) return o.gate;
    var h = 0, k = String(o.id); for (var i = 0; i < k.length; i++) h = (h * 131 + k.charCodeAt(i)) >>> 0;
    var sl = o.slot && o.slot.start ? o.slot : null;
    return { code: String(100000 + h % 900000), from: sl ? sl.start : o.at, to: sl ? sl.end : o.at + 4 * 3600e3 };
  }
  // Resident privacy (applies to every portal screen, export and printout, because they all read orders through here):
  // - the name is always first name + last initial ("Samuel O."), and the customer ID is an anonymous code
  // - self-delivery stores see the resident's phone number and unit/flat while the order is open (their rider needs
  //   them, Samuel 1 Dec 2026); everyone else sees the estate only and no phone. Once an order is delivered,
  //   cancelled or declined, the phone, unit and gate code are hidden again.
  function isOwnDelivery(o) { return o.fulfil !== "pickup" && ((o.delivery || deliveryMode(o)) === "own" || !!(o.rider && o.rider.own)); }
  // Self-delivery orders: the store set the delivery fee and its own rider delivers, so the store keeps it (Samuel, 1 Dec 2026).
  // Venco commission is still only on the item subtotal. Venco-partner and pickup orders: the store keeps items minus commission.
  function dlvKeep(o) { return isOwnDelivery(o) ? Math.round((o.totals && o.totals.delivery) || 0) : 0; }
  function keepOf(o) { return o.totals.subtotal * (1 - COMMISSION) + dlvKeep(o); }
  function isClosed(o) { return ["delivered", "cancelled", "rejected"].indexOf(o.status) > -1; }
  function protect(o) {
    var c = o.customer || {}, estate = String(c.estate || (o.address && String(o.address.sub || "").split(",")[0]) || "Estate").replace(/,\s*Lagos$/i, "");
    var p = Object.assign({}, o), own = isOwnDelivery(o), closed = isClosed(o), show = own && !closed;
    var ref = anonRef(c.name || "resident");   // stable, anonymous id for the customers list (never built from the name itself)
    p.customer = { name: maskName(c.name), first: String(c.name || "Resident").split(" ")[0], estate: estate, ref: ref, phone: show && c.phone ? telFmt(c.phone) : "",
      unit: show ? c.unit || (o.address && o.address.title) || "" : "",
      relay: show && !!c.phone,   // true = the store can call the resident (self-delivery, order open)
      masked: show ? false : closed ? "closed" : o.fulfil === "pickup" ? "pickup" : "partner" };
    p.address = show ? o.address : { title: "", sub: estate + ", Lagos" };
    p.payment = o.payment || "Venco Wallet"; p.paid = true; p.riderNotes = o.riderNotes || [];
    p.lines = (o.lines || []).map(function (l) { return Object.assign({}, l, { fragile: isFragile(l.id, l.name) }); });
    p.gate = closed || o.fulfil === "pickup" ? null : gateOf(o);   // pickup: no rider at the estate gate
    p.distanceKm = o.distanceKm != null ? o.distanceKm : (S.storeDistance ? S.storeDistance(mainOf(o.sid), estate) : null);
    p.delivery = o.fulfil === "pickup" ? "pickup" : o.delivery || deliveryMode(o);
    if (o.rider) p.rider = { name: o.rider.name, phone: o.rider.phone || null, own: !!o.rider.own, pass: o.rider.pass || null, partner: o.rider.partner || o.partner || null };
    return p;
  }
  var PAID = "Paid";
  // review cards show the reviewer as first name + last initial (public reviews)
  function anonRef(n) { var h = 2166136261, k = String(n).toLowerCase(); for (var i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return "CUS-" + String(h % 1000000).padStart(6, "0"); }   // customer ID in the house style (VE-… orders, INV-… invoices); the backend issues the real one
  function telFmt(p) { var d = String(p).replace(/\D/g, "").replace(/^234/, "0"); return d.length === 11 ? d.slice(0, 4) + " " + d.slice(4, 7) + " " + d.slice(7) : String(p); }
  // tel: link for the resident on an open self-delivery order (direct), else Venco's relay line
  function residentTel(o) { var t = o && o.customer && o.customer.phone; return t ? "tel:" + t.replace(/\D/g, "") : relayTel(o); }
  function maskTel(p) { var d = String(p).replace(/\D/g, "").replace(/^234/, "0"); return d.length >= 7 ? d.slice(0, 4) + " ••• ••" + d.slice(-2) : "•••"; }
  // Venco's relay line: the call is connected to the resident without either side seeing the other's number
  var RELAY = "+2342013308000";
  function relayTel(o) { return "tel:" + RELAY + ",," + String(o.id || "").replace(/\D/g, ""); }
  function maskName(n) { var p = String(n || "Resident").trim().split(/\s+/); return p.length > 1 ? p[0] + " " + p[p.length - 1][0] + "." : p[0]; }
  function telOf(n) { return "tel:" + String(n || "").replace(/[^\d+]/g, ""); }
  // a branch's default delivery (pass an order or a branch id; the current branch otherwise)
  function deliveryMode(x) { var s = x && typeof x === "object" ? x.sid : x; return settings(s || undefined).delivery === "own" ? "own" : "venco"; }
  function relayCall(who) { toast("Calling " + esc(who || "the resident") + "…"); }
  /* ---------- contact the assigned rider (directions / pickup instructions) ----------
     Own riders are store staff; partner riders' numbers come with the assignment. Calls are direct. */
  var RIDER_TIPS = ["Use the side entrance", "Ask for the order at the counter", "The bag is heavy, bring a crate", "Call when you arrive", "We need 5 more minutes", "Order is ready for pickup"];
  // stores can chat with or call the rider once one is assigned (ready for pickup → picked up)
  function canContactRider(o) { return !!(o && o.rider && o.rider.name && ["packed", "rider_assigned", "on_the_way"].indexOf(o.status) > -1); }
  function riderThread(id) {
    var raw = rawOrders().filter(function (x) { return x.id === id; })[0] || {};
    var chat = (raw.riderChat || []).slice();
    (raw.riderNotes || []).forEach(function (n) { if (!chat.some(function (m) { return m.at === n.at; })) chat.push({ from: "store", text: n.text, at: n.at }); });
    return chat.sort(function (a, b) { return a.at - b.at; });
  }
  function riderReply(text, o) {
    var t = String(text).toLowerCase();
    if (/minute|wait|late|delay/.test(t)) return "No wahala, I’ll wait. Let me know when it’s packed.";
    if (/entrance|gate|counter|back|side/.test(t)) return "Okay, noted. I’ll come through there.";
    if (/crate|heavy|bulky/.test(t)) return "Thanks for the heads-up. I’ve got a crate on the bike.";
    if (/ready/.test(t)) return o.status === "on_the_way" ? "Already picked up, heading to the resident now." : "On my way to you now, about 5 minutes.";
    if (/call|arrive|here/.test(t)) return "Sure, I’ll call when I’m outside.";
    return o.status === "on_the_way" ? "Got it. I’m on the way to the resident." : "Okay, got it. See you shortly.";
  }
  function riderContact(id) {
    var o = order(id); if (!canContactRider(o)) { toast("A rider can be contacted once one is assigned"); return; }
    var r = o.rider, p = !r.own && partner(r.partner || o.partner), co = r.own ? "Your rider" : (p ? p.name : "Venco delivery partner");
    var stat = o.status === "on_the_way" ? "Delivering " + o.id : "Heading to your store for " + o.id;
    var m = modal('<div class="rch"><div class="rch-h"><span class="rc-av">' + initials(r.name) + '<i class="rch-on"></i></span><div class="rch-t"><b>' + esc(r.name) + "</b><small>" + esc(co) + " · " + esc(stat) + "</small></div>" +
        (r.phone ? '<a class="btn btn-sm btn-outline" href="' + telOf(r.phone) + '" data-call>' + icon("phone") + "Call</a>" : "") +
        '<button class="m-x" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      '<div class="rch-body" data-thread></div>' +
      '<div class="rch-tips">' + RIDER_TIPS.map(function (t) { return '<button type="button" class="chip" data-tip-msg="' + esc(t) + '">' + esc(t) + "</button>"; }).join("") + "</div>" +
      '<form class="rch-f" data-form><input class="input" data-msg maxlength="200" autocomplete="off" placeholder="Message ' + esc(r.name.split(" ")[0]) + ', e.g. blue gate opposite the pharmacy"><button class="btn btn-primary" type="submit" aria-label="Send">' + icon("send") + "</button></form>" +
      '<p class="rch-note">' + icon("info") + "<span>Chats with riders are about pickups and directions. Venco keeps a copy for support.</span></p></div>", "rch-modal");
    var box = m.querySelector("[data-thread]"), inp = m.querySelector("[data-msg]");
    function paint(typing) {
      var th = riderThread(id);
      box.innerHTML = (th.length ? "" : '<p class="rch-empty">Say hi to ' + esc(r.name.split(" ")[0]) + ", or send pickup directions.</p>") + th.map(function (x) {
        return '<div class="rch-m ' + (x.from === "rider" ? "in" : "out") + '"><span>' + esc(x.text) + "</span><time>" + fmtTime(x.at) + "</time></div>"; }).join("") +
        (typing ? '<div class="rch-m in typing"><span><i></i><i></i><i></i></span></div>' : "");
      box.scrollTop = box.scrollHeight;
    }
    function save(msg) { var raw = rawOrders().filter(function (x) { return x.id === id; })[0]; var chat = (raw && raw.riderChat || []).concat([msg]); updateOrder(id, { riderChat: chat }); }
    function send(text) {
      text = String(text || "").trim(); if (!text) { inp.focus(); return; }
      save({ from: "store", text: text, at: Date.now() }); inp.value = ""; paint(true);
      logActivity("order", "Messaged the rider on order " + id, "“" + (text.length > 60 ? text.slice(0, 60) + "…" : text) + "”", "order.html?id=" + id);
      setTimeout(function () { if (!m.isConnected) return; save({ from: "rider", text: riderReply(text, o), at: Date.now() }); paint(false); }, 1400 + Math.random() * 900);
    }
    m.querySelector("[data-form]").addEventListener("submit", function (e) { e.preventDefault(); send(inp.value); });
    m.addEventListener("click", function (e) { var t = e.target.closest("[data-tip-msg]"); if (t) send(t.dataset.tipMsg); });
    paint(false); setTimeout(function () { inp.focus(); }, 60);
  }
  /* ---------- contacting the resident ----------
     PRD: stores and residents never message each other in the app. The store can phone the resident using the
     number on the order (tap-to-call) if it genuinely needs to. */
  // where the order goes, as the store may see it: "House 21, Banana Island" on an open self-delivery order, else the estate
  function whereOf(o) { var c = (o && o.customer) || {}; return [c.unit, c.estate].filter(Boolean).join(", "); }
  function residentContact(o) { return o && o.customer && o.customer.relay ? { ok: true, tel: residentTel(o) } : { ok: false, why: o && o.customer && o.customer.masked || "none" }; }
  function residentMessage(id) { var o = order(id); if (o && o.customer.relay) location.href = residentTel(o); }
  function orders(s) { return rawOrders(s).map(protect); }
  function order(id) { var o = rawOrders().filter(function (x) { return x.id === id; })[0]; return o ? protect(o) : null; }
  // an order at any branch you can work in (order.html offers to switch when it isn't in the current scope): { order, sid } | null
  function findOrder(id) { var ids = branchIds(); for (var i = 0; i < ids.length; i++) { var o = rawOrders(ids[i]).filter(function (x) { return x.id === id; })[0]; if (o) return { order: protect(o), sid: ids[i] }; } return null; }
  var ACT_ORDER = { accepted: "Accepted order", packed: "Marked order {id} ready for delivery", rider_assigned: "Requested a Venco rider for order", on_the_way: "Confirmed pickup of order", delivered: "Marked order {id} delivered", cancelled: "Cancelled order", rejected: "Declined order" };
  var ACT_PICK = Object.assign({}, ACT_ORDER, { packed: "Marked order {id} ready for pickup", delivered: "Confirmed customer pickup of order {id}" });
  function updateOrder(id, patch) {
    var o = rawOrders().filter(function (x) { return x.id === id; })[0]; if (!o) return null;
    // stock rule: deduct from On hand when the rider picks the order up (reserved until then; released if declined or cancelled first)
    if (patch.status === "on_the_way" && o.status !== "on_the_way" && !o.stockOut) { deductStock(o); patch.stockOut = true; }
    if (patch.status === "delivered" && isPickup(o) && !o.stockOut) { deductStock(o); patch.stockOut = true; }   // pickup: stock leaves when the customer collects it
    var ACT = isPickup(o) ? ACT_PICK : ACT_ORDER;
    if (patch.status && patch.status !== o.status && ACT[patch.status] && !patch.deliveredBy) { var a = ACT[patch.status]; logActivity("order", a.indexOf("{id}") > -1 ? a.replace("{id}", id) : a + " " + id, patch.note || (patch.prepMins ? "Prep time " + patch.prepMins + " min" : patch.rider && patch.rider.name ? "Rider: " + patch.rider.name : ""), "order.html?id=" + id, null, o.sid); }
    else if (patch.lines) logActivity("order", "Marked an item unavailable on order " + id, patch.note || "", "order.html?id=" + id, null, o.sid);
    if (!o.seed) { var res = S.updateOrder(id, patch); emit("m:orders"); return res; }
    var key = "venco:m:seed:" + o.sid, box = read(key, { v: 3, orders: [] }), t = box.orders.filter(function (x) { return x.id === id; })[0];
    if (patch.status && patch.status !== t.status) t.history.push({ status: patch.status, at: Date.now(), note: patch.note || "" });
    Object.assign(t, patch); write(key, box); emit("m:orders"); return t;
  }
  // Take an order's items off On hand in its branch (a bulk line such as a Pack of 12 counts as 12 of the parent),
  // and record each move in that branch's stock log as a Sale. Never below 0.
  function deductStock(o) {
    var b = o.sid || sid(), main = b === mainOf(b), key = main ? "venco:inventory" : "venco:m:binv:" + b, inv = read(key, {}), have = {}, out = {};
    products(b).forEach(function (p) { have[p.id] = p.stock; });
    (o.lines || []).forEach(function (l) {
      if (l.unavailable) return;
      var m = /^(.*)~b(\d+)$/.exec(l.id || ""), id = m ? m[1] : l.id, n = +l.qty || 0;
      if (m) { var v = S.catalog[l.id], par = S.catalog[m[1]] || {}, bk = (par.bulk || [])[+m[2]]; n *= (v && v.per) || (bk && bk.n) || 1; }
      if (have[id] == null) return;
      out[id] = (out[id] || 0) + n;
    });
    var logK = "venco:m:stocklog:" + b, lg = read(logK, []);
    Object.keys(out).forEach(function (id) {
      var now = Math.max(0, have[id] - out[id]); inv[id] = Object.assign({}, inv[id], { stock: now });
      lg.unshift({ at: Date.now(), id: id, change: -(have[id] - now), reason: "sale", by: "Venco", note: "Order " + o.id + " picked up" });
    });
    if (Object.keys(out).length) { write(key, inv); write(logK, lg.slice(0, 500)); emit("m:products"); }
  }
  // Prototype stand-in for the rider's app: a rider confirms delivery about 20 min after pickup, and the order
  // moves to Delivered on its own. In the real build the rider (Delivery Pass) or Venco's partner sends this.
  var RIDER_MINS = 20;
  function riderDeliveries() {
    if (!DEMO || !signedIn()) return;
    var now = Date.now();
    rawOrders().forEach(function (o) {
      if (o.status !== "on_the_way") return;
      var t = (o.history || []).filter(function (h) { return h.status === "on_the_way"; }).map(function (h) { return h.at; }).pop() || o.at;
      if (now - t >= RIDER_MINS * 60000) updateOrder(o.id, { status: "delivered", deliveredBy: "rider", note: "Rider confirmed delivery" });
    });
  }
  setTimeout(riderDeliveries, 1500); setInterval(riderDeliveries, 30000);
  function assignRider(id) {
    var o = rawOrders().filter(function (x) { return x.id === id; })[0]; if (!o) return null;
    var pick = partnerFor(o), p = pick.p, r = p.riders[Math.floor(Math.random() * p.riders.length)];
    updateOrder(id, { status: "rider_assigned", delivery: "venco", partner: p.id, partnerWhy: pick.why, rider: { name: r[0], phone: r[1], partner: p.id, partnerName: p.name }, note: p.name + " rider assigned · " + pick.why.toLowerCase() });
    return order(id);
  }
  // Own-rider dispatch: Venco texts the rider a one-time Delivery Pass (address + estate gate code). The store never sees it.
  function dispatchOwn(id, rider) {
    var pass = { id: "DP-" + Math.random().toString(36).slice(2, 7).toUpperCase(), sentAt: Date.now(), expires: "on delivery", opened: 0 };
    updateOrder(id, { status: "on_the_way", delivery: "own", rider: { name: rider.name, phone: rider.phone, own: true, pass: pass, storeName: (store().short || store().name) }, note: "Dispatched with " + rider.name + " · Delivery Pass sent" });
    return order(id);
  }
  // Branded PDF export: pages hand over an aggregated document (no resident data) and export.html renders it on A4
  function exportPdf(doc) {
    doc.back = doc.back || location.pathname.split("/").pop() + location.search;
    try { sessionStorage.setItem("venco:m:export", JSON.stringify(doc)); } catch (e) { toast("Couldn’t prepare the PDF. Try a shorter date range"); return; }
    location.href = "export.html";
  }
  function ownRiders() { return (settings().staff || []).filter(function (m) { return m.role === "Rider" && m.active !== false; }); }

  /* ---------- stats ---------- */
  function stats(days) {
    days = days || 7;
    var now = Date.now(), dayMs = 86400000, start = new Date(); start.setHours(0, 0, 0, 0);
    var all = orders(), from = start.getTime() - (days - 1) * dayMs, prevFrom = from - days * dayMs;
    function ok(o) { return o.status !== "cancelled" && o.status !== "rejected"; }
    var cur = all.filter(function (o) { return o.at >= from && ok(o); }), prev = all.filter(function (o) { return o.at >= prevFrom && o.at < from && ok(o); });
    var sum = function (l) { return l.reduce(function (a, o) { return a + o.totals.subtotal; }, 0); };
    var series = [];
    for (var i = 0; i < days; i++) {
      var d0 = from + i * dayMs, d1 = d0 + dayMs, dayOrders = cur.filter(function (o) { return o.at >= d0 && o.at < d1; });
      series.push({ t: d0, sales: sum(dayOrders), orders: dayOrders.length });
    }
    var top = {};
    cur.forEach(function (o) { o.lines.forEach(function (l) { var t = top[l.id] = top[l.id] || { id: l.id, name: l.name, qty: 0, sales: 0 }; t.qty += l.qty; t.sales += l.qty * l.price; }); });
    var custs = {}; cur.forEach(function (o) { custs[o.customer.ref] = 1; });
    return { sales: sum(cur), prevSales: sum(prev), orders: cur.length, prevOrders: prev.length,
      aov: cur.length ? sum(cur) / cur.length : 0, prevAov: prev.length ? sum(prev) / prev.length : 0,
      customers: Object.keys(custs).length, series: series,
      top: Object.keys(top).map(function (k) { return top[k]; }).sort(function (a, b) { return b.sales - a.sales; }).slice(0, 5),
      cancelled: all.filter(function (o) { return o.at >= from && !ok(o); }).length };
  }
  // true when the store has orders covering the whole period before the last `days` days (so a % change is fair)
  function hasHistory(days) {
    var first = rawOrders().reduce(function (a, o) { return Math.min(a, o.at); }, Infinity), d0 = new Date(); d0.setHours(0, 0, 0, 0);
    return first <= d0.getTime() - (2 * days - 1) * 86400000 + 86400000;
  }
  function pct(a, b) { if (!b) return a ? 100 : 0; return Math.round((a - b) / b * 100); }

  /* ---------- reporting periods (Overview, Insights, exports) ----------
     period(key[, from, to]) → { key, from, to (exclusive), days, label, short, prevFrom, prevTo }.
     Keys: today, yesterday, week (Mon → now), month (1st → now), 7d, 14d, 30d, 90d, custom (from/to as "YYYY-MM-DD"). */
  var PERIODS = [["today", "Today"], ["week", "This week"], ["month", "This month"], ["7d", "7D"], ["30d", "30D"], ["90d", "90D"]];
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function period(key, f, t) {
    var D = 86400000, d0 = new Date(); d0.setHours(0, 0, 0, 0); var today = d0.getTime(), end = today + D, from, to = end, label, sh;
    if (key === "yesterday") { from = today - D; to = today; label = "Yesterday"; sh = "yesterday"; }
    else if (key === "week") { var wd = (new Date(today).getDay() + 6) % 7; from = today - wd * D; label = "This week"; sh = "this week"; }
    else if (key === "month") { var m = new Date(today); m.setDate(1); from = m.getTime(); label = "This month"; sh = "this month"; }
    else if (/^\d+d$/.test(key)) { var n = parseInt(key, 10); from = today - (n - 1) * D; label = "Last " + n + " days"; sh = "last " + n + " days"; }
    else if (key === "custom" && f) {
      from = new Date(f + "T00:00:00").getTime(); to = new Date((t || f) + "T00:00:00").getTime() + D;
      if (to < from) { var x = from; from = to - D; to = x + D; }
      to = Math.min(to, end);
      label = fmtDate(from) + (to - from > D ? " – " + fmtDate(to - D) : ""); sh = to - from > D ? fmtDate(from) + " – " + fmtDate(to - D) : "on " + fmtDate(from);
    } else { key = "today"; from = today; label = "Today"; sh = "today"; }
    var days = Math.max(1, Math.round((to - from) / D)), span = to - from;
    return { key: key, from: from, to: to, days: days, label: label, short: sh, prevFrom: from - span, prevTo: from, f: dayKey(from), t: dayKey(to - D) };
  }
  // The period picker: one compact button ("Today · Sun 11 Oct ▾") opening a short menu of periods and a custom range.
  // Renders into `el`, keeps state in sessionStorage under `store`, calls onChange(period). Returns { get, set }.
  var PERIOD_MENU = [["today", "Today"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["90d", "Last 90 days"]];
  var MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DOW3 = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function rangeText(p) {
    var a = new Date(p.from), z = new Date(p.to - 1);
    if (p.days === 1) return DOW3[a.getDay()] + " " + a.getDate() + " " + MON3[a.getMonth()];
    return a.getMonth() === z.getMonth() ? a.getDate() + "–" + z.getDate() + " " + MON3[z.getMonth()] : a.getDate() + " " + MON3[a.getMonth()] + " – " + z.getDate() + " " + MON3[z.getMonth()];
  }
  function periodBar(el, opts) {
    opts = opts || {}; var keyS = "venco:m:period:" + (opts.store || location.pathname.split("/").pop()), items = opts.menu || PERIOD_MENU;
    var saved = null; try { saved = JSON.parse(sessionStorage.getItem(keyS)); } catch (e) {}
    // a remembered choice that's no longer offered (e.g. "This week") falls back to the page default
    var ok = saved && saved.key && (saved.key === "custom" || items.some(function (x) { return x[0] === saved.key; }));
    var cur = ok ? period(saved.key, saved.f, saved.t) : period(opts.def || "today");
    var CHEV = '<svg class="pb-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    var TICK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
    function save() { try { sessionStorage.setItem(keyS, JSON.stringify({ key: cur.key, f: cur.f, t: cur.t })); } catch (e) {} }
    function name(p) { var m = items.filter(function (x) { return x[0] === p.key; })[0]; return m ? m[1] : p.key === "custom" ? "Custom" : p.label; }
    function paint(open, custom) {
      var max = dayKey(Date.now());
      el.innerHTML = '<div class="pb' + (open ? " open" : "") + '"><button type="button" class="pb-btn" aria-haspopup="true" aria-expanded="' + !!open + '" aria-label="Reporting period: ' + esc(name(cur)) + ", " + esc(rangeText(cur)) + '">' + icon("calendar") +
        '<span class="pb-l">' + esc(name(cur)) + '</span><span class="pb-d">' + esc(rangeText(cur)) + "</span>" + CHEV + "</button>" +
        '<div class="pb-pop"' + (open ? "" : " hidden") + ">" +
        (custom
          ? '<div class="pb-cust"><b>Custom range</b><div class="pb-row"><label>From<input class="input" type="date" data-pf value="' + cur.f + '" max="' + max + '"></label><label>To<input class="input" type="date" data-pt value="' + cur.t + '" max="' + max + '"></label></div>' +
            '<div class="pb-f"><button type="button" class="btn btn-sm btn-outline" data-pback>Back</button><button type="button" class="btn btn-sm btn-primary" data-papply>Apply</button></div></div>'
          : items.map(function (x) { var on = cur.key === x[0], p = period(x[0]); return '<button type="button" class="pb-it' + (on ? " on" : "") + '" data-pk="' + x[0] + '"><span>' + x[1] + "</span><small>" + esc(rangeText(p)) + "</small>" + (on ? TICK : "<i></i>") + "</button>"; }).join("") +
            '<div class="pb-sep"></div><button type="button" class="pb-it' + (cur.key === "custom" ? " on" : "") + '" data-pcustom><span>Custom range</span><small>' + (cur.key === "custom" ? esc(rangeText(cur)) : "") + "</small>" + (cur.key === "custom" ? TICK : "<i></i>") + "</button>") +
        "</div></div>";
      if (custom) setTimeout(function () { var f = el.querySelector("[data-pf]"); if (f) f.focus(); }, 0);
    }
    function set(p) { cur = p; save(); paint(false); if (opts.onChange) opts.onChange(cur); }
    el.addEventListener("click", function (e) {
      if (e.target.closest(".pb-btn")) { var open = !el.querySelector(".pb.open"); paint(open); if (open) { var on = el.querySelector(".pb-it.on") || el.querySelector(".pb-it"); if (on) on.focus(); } return; }
      var b = e.target.closest("[data-pk]"); if (b) { set(period(b.dataset.pk)); el.querySelector(".pb-btn").focus(); return; }
      if (e.target.closest("[data-pcustom]")) { paint(true, true); return; }
      if (e.target.closest("[data-pback]")) { paint(true); return; }
      if (e.target.closest("[data-papply]")) { var f = el.querySelector("[data-pf]").value, t = el.querySelector("[data-pt]").value; if (!f) { el.querySelector("[data-pf]").focus(); return; } set(period("custom", f, t || f)); }
    });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.querySelector(".pb.open")) { paint(false); el.querySelector(".pb-btn").focus(); }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && e.target.closest(".pb-pop")) { var l = [].slice.call(el.querySelectorAll(".pb-it")), i = l.indexOf(document.activeElement); if (l.length) { e.preventDefault(); l[(i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length].focus(); } }
    });
    // outside click closes it (a click that re-rendered the menu leaves a detached target: ignore that)
    document.addEventListener("click", function (e) { if (el.querySelector(".pb.open") && e.target.isConnected && !el.contains(e.target)) paint(false); });
    paint(false);
    return { get: function () { return cur; }, set: set, text: function () { return rangeText(cur); } };
  }

  /* ---------- report: one source of truth for Overview, Insights and exports ----------
     Definitions (shown to merchants in the "How we count" notes):
     - Sales = item value of orders placed in the period that weren't declined or cancelled (paid orders, including ones still in progress).
       Delivery and service fees aren't part of sales. Service fees go to Venco; delivery fees go to Venco's partner,
       except on self-delivery orders, where the store keeps the delivery fee (added to net earnings as deliveryFees).
     - Completed sales = the part of Sales already delivered. Only delivered orders settle to the merchant.
     - Cancelled & declined = item value refunded to residents in full; never counted in Sales.
     - Venco commission = COMMISSION of completed sales. Net earnings = completed sales − commission + delivery fees kept (self-delivery).
     - Stage times are medians, each measured on its own: acceptance (placed → accepted), preparation (accepted → ready),
       waiting for rider (ready → picked up) and delivery (picked up → delivered).
     - Daily average = Sales ÷ days in the period (days so far when the period runs to today).
     filters: { estate, cat, status ("open" | "delivered" | "closed" | a raw status), provider ("own" | "venco"), branch (sid) } */
  function deliveryBy(o) { return o.fulfil === "pickup" ? "pickup" : o.delivery === "own" || (o.rider && o.rider.own) ? "own" : o.delivery === "venco" || (o.rider && !o.rider.own) ? "venco" : deliveryMode(o); }
  function stageAt(o, st) { var h = (o.history || []).filter(function (e) { return e.status === st && !e.event; }); return h.length ? h[0].at : null; }
  function median(a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function report(p, f) {
    p = p || period("today"); f = f || {};
    var all = f.branch ? orders(f.branch) : orders(), CAT = (window.VencoStore && VencoStore.catalog) || {};
    var bad = function (o) { return o.status === "cancelled" || o.status === "rejected"; };
    var catOf = function (l) { var pr = product(l.id); return (pr && pr.cat) || (CAT[l.id] || {}).cat || "other"; };
    function pass(o) {
      if (f.estate && o.customer.estate !== f.estate) return false;
      if (f.provider && deliveryBy(o) !== f.provider) return false;
      if (f.cat && !o.lines.some(function (l) { return catOf(l) === f.cat; })) return false;
      if (f.status === "open" && (bad(o) || o.status === "delivered")) return false;
      if (f.status === "delivered" && o.status !== "delivered") return false;
      if (f.status === "closed" && !bad(o)) return false;
      if (f.status && ["open", "delivered", "closed"].indexOf(f.status) < 0 && o.status !== f.status) return false;
      return true;
    }
    // with a category filter, money counts only that category's lines
    function val(o) { return f.cat ? o.lines.reduce(function (a, l) { return a + (!l.unavailable && catOf(l) === f.cat ? l.qty * l.price : 0); }, 0) : o.totals.subtotal; }
    var D = 86400000, inR = function (o, a, b) { return o.at >= a && o.at < b; };
    var scoped = all.filter(pass), cur = scoped.filter(function (o) { return inR(o, p.from, p.to); }), prev = scoped.filter(function (o) { return inR(o, p.prevFrom, p.prevTo); });
    function money(list) {
      var ok = list.filter(function (o) { return !bad(o); }), del = list.filter(function (o) { return o.status === "delivered"; }), canc = list.filter(bad);
      var sum = function (l) { return l.reduce(function (a, o) { return a + val(o); }, 0); }, sales = sum(ok), done = sum(del), comm = Math.round(done * COMMISSION), fees = f.cat ? 0 : del.reduce(function (a, o) { return a + dlvKeep(o); }, 0);
      return { sales: sales, orders: ok.length, completed: done, completedOrders: del.length, inProgress: sales - done, inProgressOrders: ok.length - del.length,
        cancelled: sum(canc), cancelledOrders: canc.length, commission: comm, deliveryFees: fees, net: done - comm + fees, aov: ok.length ? sales / ok.length : 0 };
    }
    var now = money(cur), was = money(prev);
    var first = all.reduce(function (a, o) { return Math.min(a, o.at); }, Infinity), hasPrev = first < p.prevFrom + D;   // orders cover the previous period
    var series = [], daysSoFar = Math.max(1, Math.ceil((Math.min(p.to, Date.now()) - p.from) / D));
    for (var i = 0; i < p.days; i++) {
      var a = p.from + i * D, b = a + D, day = cur.filter(function (o) { return inR(o, a, b) && !bad(o); });
      series.push({ t: a, sales: day.reduce(function (s2, o) { return s2 + val(o); }, 0), orders: day.length, aov: day.length ? day.reduce(function (s2, o) { return s2 + val(o); }, 0) / day.length : 0 });
    }
    // fulfilment stages, each on its own
    var ST = { accept: [], prep: [], wait: [], deliver: [], total: [] };
    cur.forEach(function (o) {
      var t0 = o.at, t1 = stageAt(o, "accepted"), t2 = stageAt(o, "packed") || stageAt(o, "rider_assigned"), t3 = stageAt(o, "on_the_way"), t4 = stageAt(o, "delivered");
      if (o.fulfil === "pickup") t3 = t4 = null;   // pickup: no rider wait or delivery; customer collection time isn't a delivery time
      if (t1) ST.accept.push(t1 - t0); if (t1 && t2) ST.prep.push(t2 - t1); if (t2 && t3) ST.wait.push(t3 - t2); if (t3 && t4) ST.deliver.push(t4 - t3); if (t4) ST.total.push(t4 - t0);
    });
    var stages = {}; Object.keys(ST).forEach(function (k) { var m = median(ST[k]); stages[k] = { mins: m == null ? null : Math.round(m / 60000), n: ST[k].length }; });
    // customers: first-time = their first order with this store falls in the period
    var firstAt = {}; all.forEach(function (o) { var r = o.customer.ref; if (!(r in firstAt) || o.at < firstAt[r]) firstAt[r] = o.at; });
    var cs = {}; cur.filter(function (o) { return !bad(o); }).forEach(function (o) { cs[o.customer.ref] = 1; });
    var refs = Object.keys(cs), newC = refs.filter(function (r) { return firstAt[r] >= p.from; }).length;
    // products: best and slowest (catalogue items with the fewest units, including none)
    var pr = {};
    cur.filter(function (o) { return !bad(o); }).forEach(function (o) { o.lines.forEach(function (l) { if (l.unavailable || (f.cat && catOf(l) !== f.cat)) return; var t = pr[l.id] = pr[l.id] || { id: l.id, name: l.name, qty: 0, sales: 0 }; t.qty += l.qty; t.sales += l.qty * l.price; }); });
    var listP = Object.keys(pr).map(function (k) { return pr[k]; });
    var catalogue = products().filter(function (x) { return !x.hidden && (!f.cat || x.cat === f.cat); }).map(function (x) { return pr[x.id] || { id: x.id, name: x.name, qty: 0, sales: 0 }; });
    var slow = catalogue.slice().sort(function (a, b) { return a.qty - b.qty || a.sales - b.sales || String(a.name).localeCompare(b.name); }).slice(0, 5);
    var estates = {}, cats = {};
    all.forEach(function (o) { estates[o.customer.estate] = 1; o.lines.forEach(function (l) { cats[catOf(l)] = 1; }); });
    function change(a, b) { return hasPrev ? { diff: a - b, pct: b ? Math.round((a - b) / b * 100) : null } : null; }
    return {
      period: p, filters: f, orders: cur, prevOrders: prev,
      sales: now.sales, completed: now.completed, inProgress: now.inProgress, cancelled: now.cancelled, commission: now.commission, deliveryFees: now.deliveryFees, net: now.net,
      orderCount: now.orders, completedOrders: now.completedOrders, inProgressOrders: now.inProgressOrders, cancelledOrders: now.cancelledOrders, aov: now.aov,
      dailyAvg: now.sales / daysSoFar, daysSoFar: daysSoFar,
      prev: was, hasPrev: hasPrev,
      change: { sales: change(now.sales, was.sales), orders: change(now.orders, was.orders), aov: change(now.aov, was.aov), net: change(now.net, was.net), customers: null },
      series: series, stages: stages,
      customers: { total: refs.length, firstTime: newC, returning: refs.length - newC },
      top: listP.slice().sort(function (a, b) { return b.sales - a.sales; }).slice(0, 5), slow: slow,
      options: { estates: Object.keys(estates).sort(), cats: Object.keys(cats).sort() },
      commissionRate: COMMISSION
    };
  }
  // "+₦1,200 (+12%) vs previous 7 days" / "No earlier data to compare yet"
  function changeText(c, fmt, p) {
    if (!c) return "No earlier data to compare yet";
    var f = fmt || String, s = c.diff > 0 ? "+" : c.diff < 0 ? "−" : "";
    return (c.diff === 0 ? "No change" : s + f(Math.abs(c.diff)) + (c.pct != null ? " (" + s + Math.abs(c.pct) + "%)" : "")) + " vs " + (p ? prevLabel(p) : "previous period");
  }
  function prevLabel(p) { return p.key === "today" ? "yesterday" : p.key === "yesterday" ? "the day before" : p.key === "week" ? "the same days last week" : p.key === "month" ? "the same days last month" : "the previous " + (p.days === 1 ? "day" : p.days + " days"); }

  /* ---------- reviews ---------- */
  var REVIEW_TEXT = [
    [5, "Fast delivery and everything was well packed. Will order again."], [4, "Good prices. Rider called before arriving, which I liked."],
    [5, "Items exactly as described. Great service from this store."], [3, "Delivery took a bit longer than the estimate."],
    [4, "Fresh stock and fair prices. Packaging could be better."], [5, "Always reliable. My go-to store in the estate."],
    [2, "One item was missing, but support refunded me quickly."], [4, "Nice selection. Would love more sizes."]
  ];
  function reviews() {
    var s0 = sid(), list = isAll() ? [].concat.apply([], branchIds().map(function (b) { return rawReviews(b).map(function (r) { return Object.assign({}, r, { sid: b }); }); })).sort(function (a, b) { return b.at - a.at; }) : rawReviews(s0).map(function (r) { return Object.assign({}, r, { sid: s0 }); });
    return list.map(function (r) { return Object.assign({}, r, { name: maskName(r.name) }); });
  }
  // demo reviews link to one of that branch's own delivered orders (each branch has its own order-number range)
  function demoDelivered(s) { return seedOrders(s).filter(function (o) { return o.status === "delivered"; }); }
  function idOffOf(s) { var bi = (branchRec(s) || { idx: 0 }).idx || 0; return bi > 0 ? 2000 + bi * 1000 : 0; }
  function rawReviews(s) {
    s = s || sid(); var key = "venco:m:reviews:" + s, have = read(key, null);
    if (have) {
      // reviews seeded before 19 Oct 2026 pointed every branch at Lekki's orders: move them onto this branch's own
      if (DEMO && s !== mainOf(s) && have.length && !read("venco:m:revfix:" + s, false)) {
        var dl0 = demoDelivered(s), mine = {}; rawOrders(s).forEach(function (o) { mine[o.id] = 1; });
        if (dl0.length) have.forEach(function (rv, i) { if (rv.order && !mine[rv.order] && !/^m-|^r-/.test(rv.id)) rv.order = dl0[(i * 7) % dl0.length].id; });
        write(key, have); write("venco:m:revfix:" + s, true);
      }
      return have;
    }
    if (!DEMO) return [];   // real build: reviews only come from residents
    if (isFresh(s)) { write(key, []); return []; }
    var r = rng("rev-" + s), out = [], dl = demoDelivered(s), off = idOffOf(s);
    for (var i = 0; i < 18; i++) {
      var t = REVIEW_TEXT[Math.floor(r() * REVIEW_TEXT.length)], c = CUSTOMERS[Math.floor(r() * CUSTOMERS.length)];
      var at = Date.now() - Math.floor(r() * 40) * 86400000 - Math.floor(r() * 20) * 3600000, ri = r(), od = dl.length ? dl[Math.floor(ri * dl.length)] : null;
      out.push({ id: (s === mainOf(s) ? "rv" : s + "-rv") + i, name: c[0], estate: od && od.customer ? od.customer.estate : c[2], rating: t[0], text: t[1], at: at,
        order: od ? od.id : "VE-" + String(980 + off - Math.floor(ri * 140)).padStart(5, "0"), tags: ["Good quality", "Well packed", "Good value", "Fast delivery"].filter(function () { return r() < .35; }),
        reply: r() < .35 ? "Thank you for shopping with us! We're glad you enjoyed it." : "" });
    }
    out.sort(function (a, b) { return b.at - a.at; });
    write(key, out); return out;
  }
  // The items a review is about: the linked order's lines, or (for demo reviews whose order isn't on file)
  // a stable pick of this store's products so every review shows what was bought.
  function reviewItems(r) {
    var ro = r.order ? rawOrders(r.sid || sid()).filter(function (x) { return x.id === r.order; })[0] : null, o = ro ? protect(ro) : null;
    if (o && o.lines && o.lines.length) return { order: o, lines: o.lines.map(function (l) { var p = product(l.id); return { id: l.id, name: l.name, qty: l.qty, price: l.price, src: p ? p.src : "", unavailable: !!l.unavailable }; }) };
    var ps = products(), g = rng("rvi-" + r.id), n = 1 + Math.floor(g() * 3), out = [], used = {};
    for (var i = 0; i < n && ps.length; i++) { var p = ps[Math.floor(g() * ps.length)]; if (used[p.id]) continue; used[p.id] = 1; out.push({ id: p.id, name: p.name, qty: 1 + Math.floor(g() * 3), price: p.price, src: p.src }); }
    return { order: null, lines: out };
  }
  function reviewStars(n) { var h = ""; for (var i = 1; i <= 5; i++) h += '<span style="color:' + (i <= n ? "#e0892b" : "#dcdcd8") + '">★</span>'; return '<span class="rvm-stars" aria-label="' + n + ' out of 5">' + h + "</span>"; }
  function reviewModal(id, onReply) {
    var r = reviews().filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var it = reviewItems(r), o = it.order, sub = it.lines.reduce(function (a, l) { return a + (l.unavailable ? 0 : l.qty * l.price); }, 0);
    var m = modal('<div class="m-modal-h"><div class="rvm-h"><span class="rvm-av">' + initials(r.name) + '</span><div><h2>' + esc(r.name) + '</h2><p>' + esc(r.estate) + " · " + fmtDate(r.at) + '</p></div></div><button class="m-x" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      '<div class="rvm-review">' + reviewStars(r.rating) + "<p>“" + esc(r.text) + "”</p>" + (r.tags && r.tags.length ? '<div class="rvm-tags">' + r.tags.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" : "") +
        (r.reply ? '<div class="rvm-reply"><b>' + (r.replyVis === "private" ? icon("lock") + " Private reply · only " + esc(r.name.split(" ")[0]) + " sees this" : "Public reply · shown on your store page") + "</b><span>" + esc(r.reply) + "</span></div>" : "") + "</div>" +
      '<div class="rvm-sec"><span class="lbl">Items in this order</span><span class="rvm-meta">' + esc(r.order) + (o ? " · " + deliveryTag(o) : "") + "</span></div>" +
      '<div class="rvm-items">' + it.lines.map(function (l) {
        return '<a class="rvm-item" href="product.html?id=' + encodeURIComponent(l.id) + '"><span class="th"><img alt="" src="' + esc(l.src) + '"></span><span class="nm"><b>' + esc(l.name) + "</b><small>" + l.qty + " × " + naira(l.price) + (l.unavailable ? ' · <em>unavailable, refunded</em>' : "") + '</small></span><span class="amt">' + naira(l.unavailable ? 0 : l.qty * l.price) + "</span></a>";
      }).join("") + "</div>" +
      '<div class="rvm-tot"><span>' + it.lines.length + " item" + (it.lines.length === 1 ? "" : "s") + " · item subtotal</span><b>" + naira(sub) + "</b></div>" +
      '<div class="m-modal-f">' + (o ? '<a class="btn btn-outline" href="order.html?id=' + encodeURIComponent(r.order) + '">View order</a>' : "") +
        '<button class="btn btn-primary" data-rvm-reply>' + (r.reply ? "Edit reply" : "Reply") + "</button></div>");
    m.addEventListener("click", function (e) { if (e.target.closest("[data-rvm-reply]")) { m.close(); replyModal(r.id, onReply); } });
  }
  /* ---------- reply to a review (modal) — public, or privately to the resident ---------- */
  function replyTemplates(r) {
    var n = String(r.name).split(" ")[0], st = store().short;
    return [
      ["Thank you", "Thank you, " + n + "! We’re glad you enjoyed your order and hope to serve you again soon."],
      ["Glad it arrived well", "Thanks for the kind words, " + n + ". Our team works hard to pack every order carefully. See you next time!"],
      ["Sorry about that", "We’re sorry, " + n + ". This isn’t the experience we want for you. Please message us through support so we can make it right."],
      ["Delivery delay", "Sorry your delivery took longer than expected, " + n + ". We’ve added more riders at busy times so it doesn’t happen again."],
      ["Missing item", "Apologies for the missing item, " + n + ". We’ve reviewed our packing checks, and " + st + " will make sure it doesn’t happen again."]
    ];
  }
  function replyModal(id, done) {
    var r = reviews().filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var n = String(r.name).split(" ")[0], vis = "public", tpl = replyTemplates(r), was = !!r.reply;
    var m = modal('<div class="m-modal-h"><div><h2>' + (was ? "Edit your reply" : "Reply to " + esc(n)) + "</h2><p>" + reviewStars(r.rating) + " · “" + esc(r.text.length > 90 ? r.text.slice(0, 90) + "…" : r.text) + '”</p></div><button class="m-x" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      // PRD: no private store↔resident messages — replies are public, shown under the review on the store page
      '<p class="rc-note" style="margin-bottom:12px">' + icon("users") + "<span>Replies are public. They show under this review on your store page.</span></p>" +
      '<div class="field"><label for="rpText" data-lbl></label><textarea class="textarea" id="rpText" maxlength="500" rows="5" placeholder="Write your reply">' + esc(r.reply || "") + "</textarea>" +
        '<span class="hint" data-chars></span><span class="hint" data-err hidden style="color:var(--m-danger)">Write a reply first (at least 5 characters)</span></div>' +
      '<div class="rp-tpl" aria-label="Quick replies">' + tpl.map(function (t, i) { return '<button type="button" class="chip" data-tpl="' + i + '">' + esc(t[0]) + "</button>"; }).join("") + "</div>" +
      '<div class="m-modal-f">' + (was ? '<button class="btn btn-danger" data-del style="margin-right:auto">Delete reply</button>' : "") + '<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" data-post></button></div>', "wide");
    var ta = m.querySelector("#rpText");
    function sync() {
      m.querySelectorAll("[data-vis]").forEach(function (b) { b.setAttribute("aria-checked", b.dataset.vis === vis); });
      m.querySelector("[data-lbl]").textContent = vis === "private" ? "Message " + n + " privately" : "Reply publicly to " + n;
      m.querySelector("[data-chars]").textContent = ta.value.length + " / 500 · " + (vis === "private" ? "only " + n + " will see this" : "shown on your store’s reviews");
      m.querySelector("[data-post]").textContent = vis === "private" ? (was ? "Save private reply" : "Send privately") : (was ? "Save reply" : "Post reply");
    }
    sync(); setTimeout(function () { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 50);
    ta.addEventListener("input", function () { m.querySelector("[data-err]").hidden = true; ta.removeAttribute("aria-invalid"); sync(); });
    m.addEventListener("click", function (e) {
      var v = e.target.closest("[data-vis]"); if (v) { vis = v.dataset.vis; sync(); ta.focus(); }
      var t = e.target.closest("[data-tpl]"); if (t) { ta.value = tpl[+t.dataset.tpl][1]; sync(); ta.focus(); }
      if (e.target.closest("[data-post]")) {
        var txt = ta.value.trim();
        if (txt.length < 5) { m.querySelector("[data-err]").hidden = false; ta.setAttribute("aria-invalid", "true"); ta.focus(); return; }
        m.close(); replyReview(id, txt, vis);
        toast(vis === "private" ? "<b>Private reply sent</b> · only " + esc(n) + " can see it, in their Venco inbox" : "<b>Reply " + (was ? "updated" : "posted") + "</b> · shown under " + esc(n) + "’s review on your store");
        if (done) done();
      }
      if (e.target.closest("[data-del]")) { m.close(); confirmBox("Delete your reply?", "It will be removed" + (r.replyVis === "private" ? " from " + n + "’s inbox." : " from " + n + "’s review."), "Delete reply", true).then(function (ok) { if (ok) { replyReview(id, ""); toast("Reply deleted"); if (done) done(); } }); }
    });
  }
  // vis: "public" (shown under the review on the store page) or "private" (sent only to the resident's Venco inbox)
  function replyReview(id, text, vis) {
    var r0 = reviews().filter(function (r) { return r.id === id; })[0];
    var s = r0 && r0.sid || (isAll() ? (branchIds().filter(function (b) { return rawReviews(b).some(function (r) { return r.id === id; }); })[0] || sid()) : sid());
    if (r0) logActivity("review", text ? (r0.reply ? "Edited the reply to " : vis === "private" ? "Replied privately to " : "Replied publicly to ") + r0.name + "’s review" : "Deleted the reply to " + r0.name + "’s review", text ? "“" + (text.length > 70 ? text.slice(0, 70) + "…" : text) + "”" : "", "reviews.html", null, s); var key = "venco:m:reviews:" + s, list = rawReviews(s); list.forEach(function (r) { if (r.id === id) { r.reply = text; r.replyAt = Date.now(); r.replyVis = text ? (vis === "private" ? "private" : "public") : undefined; } }); write(key, list); emit("m:reviews"); }

  /* ---------- wallet ---------- */
  var COMMISSION_DEFAULT = 0.08;
  /* Venco Admin sets commission (venco:a:commission): a per-merchant override (keyed by the business's home store),
     else the store's category rate (Admin's saved rate, else Venco's default for that category), else the default rate.
     Read once per page for the signed-in store. */
  function commissionFor(s) {
    try {
      var c = read("venco:a:commission", {}) || {}, h = mainOf(s || sid()), cat = (read("venco:m:settings:" + h, {}) || {}).cat || (STORES[h] || {}).cat || "";
      // store override → a category rate Venco Admin saved → the category's default rate (js/store.js CATEGORIES) → default
      var cc = S.catByName ? S.catByName(cat) : null, cn = cc ? cc.name : cat, cats = c.cats || {};
      var r = c.overrides && c.overrides[h] != null ? c.overrides[h] : cats[cn] != null ? cats[cn] : cats[cat] != null ? cats[cat] : S.rateForCat && S.rateForCat(cat) != null ? S.rateForCat(cat) : c.rate != null ? c.rate : COMMISSION_DEFAULT;
      return isFinite(+r) ? +r : COMMISSION_DEFAULT;
    } catch (e) { return COMMISSION_DEFAULT; }
  }
  var COMMISSION = commissionFor();
  /* Venco can hold a business's settlements (Venco Admin → Settlements, venco:a:holds:<home store>): from the moment of
     the hold, nothing is paid out until Venco releases it. */
  function vencoHold(s) { var h = read("venco:a:holds:" + mainOf(s || sid()), null); return h && !h.releasedAt ? h : null; }
  /* Every delivered order settles to the store's bank account automatically the next day (9:00am).
     No manual withdrawals and no other settlement frequency. With no bank account, settlements are on hold. */
  function hasBank(s) { var b = payoutBank(s); return !!(b && b.number && !b.none); }
  function wallet() {
    var bank = payoutBank(), onFile = hasBank(), day = 86400000, now = Date.now(), hold = vencoHold();
    var done = orders().filter(function (o) { return o.status === "delivered"; });
    function dayOf(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
    function doneAt(o) { var h = (o.history || []).filter(function (x) { return x.status === "delivered"; }).slice(-1)[0]; return h ? h.at : o.at; }
    var buckets = {};
    done.forEach(function (o) { var d = dayOf(doneAt(o)); (buckets[d] = buckets[d] || []).push(o); });
    var net = function (os) { return Math.round(os.reduce(function (a, o) { return a + keepOf(o); }, 0)); };
    var today = dayOf(now), payouts = Object.keys(buckets).map(Number).filter(function (d) { return d < today; }).sort(function (a, b) { return b - a; }).map(function (d) {
      var at = d + day + 9 * 3600000, ymd = new Date(d);
      return { id: "ST-" + ymd.getFullYear() + String(ymd.getMonth() + 1).padStart(2, "0") + String(ymd.getDate()).padStart(2, "0"), for: d, at: at, orders: buckets[d].length,
        amount: net(buckets[d]), status: !onFile || (hold && at > hold.at) ? "on_hold" : at <= now ? "paid" : "scheduled", bank: onFile ? bank.label : "No bank account" };
    });
    var next = { for: today, at: today + day + 9 * 3600000, orders: (buckets[today] || []).length, amount: net(buckets[today] || []), status: onFile && !hold ? "scheduled" : "on_hold" };
    // sponsored-ad payments taken from settlements (paid "from my settlements", or an overdue invoice): the next
    // settlement is paid after these come off. Each ad keeps its own running total in promo.pay.
    next.gross = next.amount; next.deductions = [];
    if (onFile) (read(promoKey(), []) || []).forEach(function (p) {
      var pay = p.type === "ad" && p.pay; if (!pay || p.req === "cancelled") return;
      var owed = pay.method === "settlement" ? pay.amount - (pay.taken || 0) : pay.method === "invoice" && pay.due && pay.due < now && !pay.paidAt ? pay.amount - (pay.taken || 0) : 0;
      var take = Math.max(0, Math.min(owed, next.amount)); if (!take) return;
      next.amount -= take; next.deductions.push({ id: p.id, name: p.name, amount: take, kind: pay.method });
    });
    var pending = orders().filter(function (o) { return ["accepted", "packed", "rider_assigned", "on_the_way"].indexOf(o.status) > -1; }).reduce(function (a, o) { return a + keepOf(o); }, 0);
    var held = onFile && !hold ? 0 : payouts.filter(function (p) { return p.status === "on_hold"; }).reduce(function (a, p) { return a + p.amount; }, 0) + next.amount;
    var tx = done.slice(0, 400).map(function (o) { return { id: o.id, at: doneAt(o), type: "sale", label: "Order " + o.id, gross: o.totals.subtotal + dlvKeep(o), delivery: dlvKeep(o), fee: Math.round(o.totals.subtotal * COMMISSION), amount: Math.round(keepOf(o)) }; })
      .concat(payouts.map(function (p) { return { id: p.id, at: p.at, type: "payout", label: (p.status === "on_hold" ? "Settlement on hold · " : "Settlement to ") + p.bank, amount: -p.amount, status: p.status }; }))
      .sort(function (a, b) { return b.at - a.at; });
    var recent = payouts.slice(0, 14), avgDaily = recent.length ? Math.round(recent.reduce(function (a, p) { return a + p.amount; }, 0) / recent.length) : 0;
    return { schedule: "next-day", next: next, pending: Math.round(pending), held: held, hasBank: onFile, hold: hold, commission: COMMISSION, payouts: payouts, tx: tx, bank: bank, available: 0, adPaid: 0, avgDaily: avgDaily };
  }
  function requestPayout(amount) {
    var s = sid(), key = "venco:m:payouts:" + s, list = read(key, []);
    list.unshift({ id: "PO-" + (2400 + list.length + 1), at: Date.now(), amount: Math.round(amount), status: "processing", bank: payoutBank().label });
    logActivity("wallet", "Requested a withdrawal of " + naira(amount), "To " + payoutBank().label, "wallet.html");
    write(key, list); emit("m:wallet");
  }

  /* ---------- promotions ---------- */
  /* Promotions belong to the business (the Resident App reads venco:m:promos:<home store>). Lists saved per branch
     before 19 Oct 2026 are merged into the home list once. */
  function promoKey() { return "venco:m:promos:" + mainOf(); }
  function mergeBranchPromos(h) {
    var fk = "venco:m:promos-merged:" + h; if (read(fk, false)) return;
    var key = "venco:m:promos:" + h, base = read(key, null), extra = [];
    allBranches(h).forEach(function (b) { if (b.id === h) return; var l = read("venco:m:promos:" + b.id, null); if (Array.isArray(l)) extra = extra.concat(l); });
    if (extra.length) {
      var list = base || [], ids = {}; list.forEach(function (p) { ids[p.id] = 1; });
      extra.forEach(function (p) { if (p && !ids[p.id]) { ids[p.id] = 1; list.push(p); } });
      write(key, list);
    }
    write(fk, true);
  }
  // the demo item sales (js/store.js saleSeed) join the store's list the first time the portal reads it
  function seedSales(s, list) {
    var fk = "venco:m:sales-seeded:" + s; if (read(fk, false)) return list;
    var seed = S.saleSeed ? S.saleSeed(s) : []; seed.forEach(function (x) { if (!list.some(function (y) { return y.id === x.id; })) list.push(x); });
    write("venco:m:promos:" + s, list); write(fk, true); return list;
  }
  function promos() {
    var s = mainOf(), key = promoKey(), have = read(key, null);
    if (have && !read("venco:m:sales-seeded:" + s, false)) have = seedSales(s, have);
    if (have) { if (biz() && !read("venco:m:promos-merged:" + s, false)) { mergeBranchPromos(s); return read(key, have); } return have; }
    if (isFresh(s)) { write(key, []); return []; }
    var list = [
      { id: "pr1", type: "code", name: "WELCOME10", title: "10% off first order", value: 10, kind: "percent", min: 3000, uses: 42, limit: 200, active: true, ends: Date.now() + 20 * 86400000 },
      { id: "pr2", type: "discount", name: "Weekend Toiletries", title: "₦300 off toiletries", value: 300, kind: "amount", min: 0, uses: 18, limit: 0, active: true, ends: Date.now() + 3 * 86400000 },
      { id: "pr3", type: "ad", name: "Home banner · Doorstep", title: "Sponsored banner on the Resident App home", budget: 25000, spent: 16450, impressions: 12840, clicks: 611, active: true, ends: Date.now() + 9 * 86400000 },
      { id: "pr4", type: "code", name: "PARKVIEW5", title: "5% off for Parkview residents", value: 5, kind: "percent", min: 0, uses: 96, limit: 100, active: false, ends: Date.now() - 2 * 86400000 }
    ];
    seedSales(s, list); list = read(key, list);
    if (biz()) { mergeBranchPromos(s); return read(key, list); } return list;
  }
  function savePromo(p) {
    var old = p.id ? promos().filter(function (x) { return x.id === p.id; })[0] : null, kind = p.type === "code" ? "discount code" : p.type === "ad" ? "sponsored ad" : p.type === "sale" ? (p.kind === "flash" ? "flash sale" : "discount sale") : "automatic discount";
    logActivity("promo", !old ? (p.type === "ad" ? "Requested sponsored ad " : "Created " + kind + " ") + p.name : old.active !== p.active ? (p.active ? "Resumed " : "Paused ") + kind + " " + p.name : old.req !== p.req && p.req ? ({ paid: "Paid for sponsored ad ", cancelled: "Withdrew sponsored ad ", in_review: "Resubmitted sponsored ad ", approved: "Venco approved sponsored ad ", changes: "Venco asked for changes to ad ", rejected: "Venco declined ad " }[p.req] || "Updated ") + p.name : "Edited " + kind + " " + p.name,
      p.type === "ad" ? (p.price ? naira(p.price) : "") : p.type === "sale" ? pl((p.items || []).length, "item") : p.value ? (p.kind === "percent" ? p.value + "% off" : naira(p.value) + " off") : "", "promotions.html");
    return savePromo0(p);
  }
  function savePromo0(p) { var key = promoKey(), list = promos(), i = list.findIndex(function (x) { return x.id === p.id; }); if (i > -1) list[i] = p; else { p.id = "pr" + Date.now().toString(36); list.unshift(p); } write(key, list); emit("m:promos"); return p; }
  function deletePromo(id) { var key = promoKey(), p0 = promos().filter(function (x) { return x.id === id; })[0]; if (p0) logActivity("promo", "Deleted " + p0.name, "", "promotions.html"); write(key, promos().filter(function (p) { return p.id !== id; })); emit("m:promos"); }

  /* ---------- settings ---------- */
  function settings(s) { return settingsOf(s); }
  function settings0(s) {
    s = s || sid(); var key = "venco:m:settings:" + s, base = STORES[s] || {}, brE = branchEstates(s);
    return Object.assign({
      open: true, busy: false, prepMins: 15, minOrder: 1500, delivery: "venco", partner: "kwik",
      quick: !base.scheduled, scheduled: true, deliveryFee: 1800,
      pickup: !!PICKUP_DEMO[s], pickupPoints: pickupPointsOf(s),
      estates: brE ? brE.slice() : ["Parkview Estate", "Lekki Gardens Estate", "Ikoyi Heights", "Chevron Drive Estate", "Banana Island", "Osapa London"],
      servedEstates: brE ? brE.slice(0, 3) : ["Parkview Estate", "Lekki Gardens Estate", "Ikoyi Heights"],
      hours: [["Mon", "08:00", "21:00", true], ["Tue", "08:00", "21:00", true], ["Wed", "08:00", "21:00", true], ["Thu", "08:00", "21:00", true], ["Fri", "08:00", "22:00", true], ["Sat", "09:00", "22:00", true], ["Sun", "12:00", "20:00", false]],
      phone: "0901 234 5678", email: (base.short || "store").toLowerCase().replace(/[^a-z]/g, "") + "@venco.shop",
      about: "Your trusted " + (base.cat || "grocery").toLowerCase() + " store, delivering to estates across Lagos.",
      bank: { name: "GTBank", number: "0123454821", holder: base.name || "Store", label: "GTBank •••• 4821" },
      notify: { newOrder: true, sound: true, lowStock: true, reviews: true, promotions: true, payouts: true, email: false },
      staff: [{ name: ownerOf(s), role: "Owner", email: ownerEmail(s), active: true }, { name: "Tobi Martins", role: "Manager", email: "tobi@venco.shop", active: true }, Object.assign({ name: "Grace Etim", role: "Staff", email: "grace@venco.shop", active: true }, mainOf(s) === "unilever" && branchRec("unilever-ikeja") ? { branches: ["unilever-ikeja"] } : {}), { name: "Kunle Adebayo", role: "Rider", email: "kunle@venco.shop", phone: "0816 220 4471", active: true }, { name: "Ifeanyi Obi", role: "Rider", email: "ifeanyi@venco.shop", phone: "0703 118 9025", active: true }]
    }, read(key, {}), (function () { var h = mainOf(s); if (h === s) return {}; var hs = read("venco:m:settings:" + h, {}), out = {}; BUSINESS_KEYS.forEach(function (k) { if (hs[k] !== undefined) out[k] = hs[k]; }); return out; })());
  }
  function splitBiz(b, patch) { var h = mainOf(b); if (h === b) return null; var up = {}, n = 0; patch = Object.assign({}, patch); BUSINESS_KEYS.forEach(function (k) { if (k in patch) { up[k] = patch[k]; delete patch[k]; n++; } }); if (n) { var hk = "venco:m:settings:" + h; write(hk, Object.assign(read(hk, {}), up)); } return patch; }
  function settingsOf(s) {
    var st = settings0(s);
    st.notify = Object.assign({ promotions: true }, st.notify, { newOrder: true });            // MER-022: new-order alerts can't be turned off
    st.staff = (st.staff || []).map(function (m) { return LEGACY_ROLE[m.role] ? Object.assign({}, m, { role: LEGACY_ROLE[m.role] }) : m; });
    if (st.staff[0] && st.staff[0].role === "Owner" && st.staff[0].name !== ownerOf(s)) st.staff[0] = Object.assign({}, st.staff[0], { name: ownerOf(s), email: st.account && st.account.email || ownerEmail(s) });   // older saves copied Unilever's owner onto every store
    if (!partner(st.partner)) st.partner = (st.partners || []).filter(partner)[0] || "kwik";   // MER-012: one partner
    return st;
  }
  // the team is shared by every branch, so staff changes are saved on the business's home store
  function saveSettingsOf(b, patch) { var k = "venco:m:settings:" + b; if (patch.bank) logActivity("wallet", "Changed " + branchLabel(b) + "’s settlement account", ((read(k, {}).bank || {}).label || "Business account") + " → " + patch.bank.label, "settings.html#payout", null, b); patch = splitBiz(b, patch) || patch; write(k, Object.assign(read(k, {}), patch)); emit("m:settings"); }
  var SET_GROUPS = [
    ["store", ["name", "short", "about", "phone", "email", "address", "cat", "cats", "logoImg", "logoBg", "bannerImg", "tabs", "estate", "tagline"], "Updated the store profile"],
    ["delivery", ["hours", "holiday", "holidayNote", "holidays"], "Updated opening hours"],
    ["delivery", ["delivery", "partner", "partners", "autoPartner", "quick", "quickEta", "scheduled", "slots", "deliveryFee", "feeMode", "feeRegions", "feeEstates", "minRegions", "minEstates", "minOrder", "prepMins", "busy", "pickup", "pickupPoints", "pickupNote"], "Updated delivery settings"],
    ["delivery", ["servedEstates", "estates", "coverage"], "Changed delivery coverage"],
    ["team", ["access"], "Changed what each role can access"], ["settings", ["notify", "orderStyle"], "Changed notification settings"], ["settings", ["twoFA"], "Changed 2-step verification"],
    ["wallet", ["payoutMode"], "Changed how branches are paid"], ["settings", ["account"], "Updated account details"], ["settings", ["pwChanged"], "Changed the account password"], ["settings", ["sessions"], "Signed out other devices"]
  ];
  var SET_NAMES = { logoBg: "logo frame colour", name: "store name", short: "short name", about: "description", phone: "phone", email: "email", address: "address", cat: "main category", cats: "categories", logoImg: "logo", bannerImg: "banner", tabs: "sub-categories",
    delivery: "who delivers", partner: "delivery partner", partners: "delivery partners", tagline: "tagline", coverage: "coverage tier", quick: "quick delivery", scheduled: "scheduled delivery", slots: "delivery slots", deliveryFee: "delivery fee", feeMode: "delivery fee type", feeRegions: "delivery fees by region", feeEstates: "delivery fees by estate", minOrder: "minimum order", prepMins: "prep time", quickEta: "delivery time", busy: "busy mode", autoPartner: "auto partner",
    pickup: "customer pickup", pickupPoints: "pickup locations", pickupNote: "pickup note" };
  function describeSettings(patch, before) {
    var out = [], ks = Object.keys(patch).filter(function (k) { return JSON.stringify(patch[k]) !== JSON.stringify(before[k]); });
    if (!ks.length) return out;
    if (ks.indexOf("open") > -1) out.push(["store", patch.open ? "Opened the store" : "Closed the store", patch.open ? "Residents can order again" : "Residents can’t order until it reopens"]);
    if (ks.indexOf("pauseNext") > -1) out.push(["store", patch.pauseNext ? "Scheduled a pause" : "Cancelled the scheduled pause", patch.pauseNext ? fmtSpan(patch.pauseNext.from, patch.pauseNext.until) : ""]);
    if (ks.indexOf("pauseUntil") > -1) out.push(["store", patch.pauseUntil ? "Paused new orders" : "Resumed orders", patch.pauseUntil ? "Until " + fmtDate(new Date(patch.pauseUntil).getTime(), true) : ""]);
    if (ks.indexOf("bank") > -1) out.push(["wallet", "Changed the settlement account", ((before.bank || {}).label || "—") + " → " + (patch.bank.label || "")]);
    if (ks.indexOf("staff") > -1) {
      var a = before.staff || [], b = patch.staff || [];
      b.forEach(function (m) { var o = a.filter(function (x) { return x.email === m.email; })[0];
        if (!o) out.push(["team", "Invited " + m.name + " as " + m.role, (m.branches && m.branches.length ? "Branch access: " + m.branches.map(branchLabel).join(", ") : "All branches")]);
        else if (o.role !== m.role) out.push(["team", "Changed " + m.name + "’s role", o.role + " → " + m.role]);
        else if (JSON.stringify(o.branches || []) !== JSON.stringify(m.branches || [])) out.push(["team", "Changed " + m.name + "’s branch access", (m.branches && m.branches.length ? m.branches.map(branchLabel).join(", ") : "All branches")]);
        else if ((o.active !== false) !== (m.active !== false)) out.push(["team", (m.active === false ? "Deactivated " : "Reactivated ") + m.name, ""]); });
      a.forEach(function (o) { if (!b.some(function (m) { return m.email === o.email; })) out.push(["team", "Removed " + o.name + " from the team", o.role]); });
    }
    if (ks.indexOf("deleteRequest") > -1) out.push(["settings", patch.deleteRequest ? "Requested store deletion" : "Cancelled the deletion request", ""]);
    SET_GROUPS.forEach(function (g) { var hit = ks.filter(function (k) { return g[1].indexOf(k) > -1; }); if (hit.length) out.push([g[0], g[2], hit.map(function (k) { return SET_NAMES[k]; }).filter(Boolean).join(", ")]); });
    return out;
  }
  function saveSettings(patch) {
    var s = sid(), key = "venco:m:settings:" + s, h = mainOf(s);
    // Venco Admin suspension (admin/store.html): only Venco can reopen a suspended store
    if (patch.open === true && (read(key, {}) || {}).suspended) { toast("You can’t reopen your store while Venco has it suspended. Contact support."); patch = Object.assign({}, patch); delete patch.open; }
    // "Get your store ready" ticks: saving hours or delivery choices counts as setting them
    if (patch.hours && !patch.hoursSetAt) patch = Object.assign({}, patch, { hoursSetAt: Date.now() });
    if ((patch.delivery || patch.partner) && !patch.deliverySetAt) patch = Object.assign({}, patch, { deliverySetAt: Date.now() });
    describeSettings(patch, settings(s)).forEach(function (x) { logActivity(x[0], x[1], x[2], { store: "store.html", delivery: "store.html#delivery", team: "settings.html#team", wallet: "settings.html#payout", settings: "settings.html" }[x[0]]); });
    if (h !== s) patch = splitBiz(s, patch);   // team, roles, account, security, payouts and alerts are saved for the whole business
    write(key, Object.assign(read(key, {}), patch)); emit("m:settings");
  }

  /* ---------- notifications ---------- */
  // Stock alerts and the Verified badge have no event time of their own: pin each one to when it first appeared, so its
  // read state (keyed by kind|href|time) sticks and "mark all as read" doesn't wear off as the clock moves.
  function pinnedAt(memo, k, fallback) { if (!memo.v[k]) { memo.v[k] = fallback; memo.dirty = true; } memo.live[k] = 1; return memo.v[k]; }
  // read state is kept per branch, and separately for the All branches view
  function ntKey() { return isAll() ? mainOf() + ":all" : sid(); }
  function notifications() {
    var list = [], seen = read("venco:m:seen:" + ntKey(), 0), mk = "venco:m:ntAt:" + ntKey(), had = read(mk, null), memo = { v: had || {}, live: {}, dirty: false };
    orders().filter(function (o) { return o.status === "new"; }).forEach(function (o) { list.push({ at: o.at, kind: "order", title: (isPickup(o) ? "New pickup order " : "New order ") + o.id, text: o.customer.name + " · " + naira(o.totals.subtotal) + " · " + o.totals.count + " item" + (o.totals.count === 1 ? "" : "s"), href: "order.html?id=" + o.id, sid: o.sid, branch: branchLabel(o.sid) }); });
    (isAll() ? branchIds() : [sid()]).forEach(function (b) {
      var all = isAll();
      products(b).filter(function (p) { return p.stock <= p.lowAt; }).slice(0, 6).forEach(function (p, i) { list.push({ at: pinnedAt(memo, "stock|" + (all ? b + "|" : "") + p.id + "|" + (p.stock ? "low" : "out"), had ? Date.now() : Date.now() - (i + 1) * 3600000), kind: "stock", title: p.stock ? "Low stock" : "Out of stock", text: p.name + " · " + p.stock + " left" + (all ? " at " + branchLabel(b) : ""), href: "product.html?id=" + p.id, sid: b, branch: branchLabel(b) }); });
    });
    reviews().slice(0, 4).forEach(function (r) { list.push({ at: r.at, kind: "review", title: "New review from " + r.name, text: r.text, rating: r.rating, href: "reviews.html", sid: r.sid, branch: branchLabel(r.sid) }); });
    wallet().payouts.slice(0, 2).forEach(function (p) { list.push({ at: p.at, kind: "payout", title: p.status === "paid" ? "Settlement paid" : p.status === "on_hold" ? "Settlement on hold" : "Settlement scheduled", text: naira(p.amount) + (p.status === "on_hold" ? " · add a bank account to receive it" : " to " + p.bank), href: "wallet.html" }); });
    // Venco Admin product review: hidden products and fix requests (see vencoFix)
    products(mainOf()).forEach(function (p) {
      if (p.blocked) list.push({ at: p.blocked.at || Date.now(), kind: "venco", title: "Venco hid " + p.name, text: p.blocked.why || "It doesn’t meet Venco’s listing rules.", href: "product.html?id=" + p.id });
      else if (p.vfix) list.push({ at: p.vfix.at || Date.now(), kind: "venco", title: "Venco asked you to fix " + p.name, text: p.vfix.text, href: "product.html?id=" + p.id });
    });
    var v = verify();
    if (v.submittedAt && v.status !== "limited") { var vt = vCopy(v); list.push({ at: v.updatedAt || v.submittedAt, kind: "verify", title: plain(vt[0]), text: plain(vt[1]), href: "dashboard.html" }); }
    var vf = v.status === "approved" ? verifiedInfo() : null;
    if (vf && vf.on) list.push({ at: vf.at || pinnedAt(memo, "verified", Date.now()), kind: "verify", title: "You’re now Venco Verified!", text: "Your badge is live on your store page, at no cost.", href: "dashboard.html" });
    // forget pins whose alert has cleared (restocked), so a new low-stock alert later counts as new
    Object.keys(memo.v).forEach(function (k) { if (!memo.live[k]) { delete memo.v[k]; memo.dirty = true; } });
    if (memo.dirty || !had) write(mk, memo.v);
    list.sort(function (a, b) { return b.at - a.at; });
    var rd = read("venco:m:read:" + ntKey(), {});
    list.forEach(function (n) { n.key = n.kind + "|" + n.href + "|" + n.at; n.unread = n.at > seen && !rd[n.key]; });
    return list;
  }
  /* ---------- notification rows (bell dropdown + Notifications page share one look) ----------
     A coloured tile per kind (orders lime, reviews gold, stock orange, payouts green), gold stars on reviews,
     compact times, a lime dot for unread. */
  var NT_IC = { order: "orders", stock: "stock", review: "star", payout: "wallet", verify: "shield", venco: "alert" };
  function shortAgo(t) { var s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? "now" : s < 3600 ? Math.round(s / 60) + "m" : s < 86400 ? Math.round(s / 3600) + "h" : s < 604800 ? Math.round(s / 86400) + "d" : fmtDate(t); }
  function stars(n) { var h = ""; for (var i = 1; i <= 5; i++) h += '<i class="' + (i <= n ? "on" : "") + '">★</i>'; return '<span class="nt-stars" aria-label="' + n + ' out of 5 stars">' + h + "</span>"; }
  // vCopy() returns escaped HTML; notifRow escapes again, so hand it plain text
  function plain(h) { var d = document.createElement("div"); d.innerHTML = String(h || ""); return d.textContent; }
  function notifRow(n, cls) {
    return '<a class="nt-row' + (n.unread ? " unread" : "") + (cls ? " " + cls : "") + '" href="' + esc(n.href) + '" data-nk="' + esc(n.key) + '">' +
      '<span class="nt-ic k-' + n.kind + '">' + icon(NT_IC[n.kind] || "bell") + "</span>" +
      '<span class="nt-tx"><span class="nt-t"><b>' + esc(n.title) + '</b><time datetime="' + new Date(n.at).toISOString() + '" title="' + esc(fmtDate(n.at, true)) + '">' + shortAgo(n.at) + "</time></span>" +
      (n.rating ? '<span class="nt-s">' + stars(n.rating) + '<span class="nt-q">“' + esc(n.text) + "”</span></span>" : '<span class="nt-s">' + esc(n.text) + "</span>") + "</span>" +
      '<span class="nt-dot" aria-hidden="true"></span></a>';
  }
  // waiting new orders fold into one summary row
  function ordersSummary(list) {
    var o = list.filter(function (n) { return n.kind === "order"; }); if (!o.length) return "";
    var oldest = o.reduce(function (a, n) { return Math.min(a, n.at); }, Infinity), late = Date.now() - oldest > 5 * 60000;
    return '<a class="nt-sum" href="orders.html?tab=new"><span class="nt-ic k-sum">' + icon("orders") + "<em>" + o.length + '</em></span><span class="nt-tx"><b>' + o.length + " order" + (o.length === 1 ? "" : "s") + " waiting for you</b>" +
      '<span class="nt-s">' + (late ? "Oldest waiting " + ago(oldest) : "Accept or reject within 5 min") + '</span></span><span class="nt-go">Review' + icon("chev") + "</span></a>";
  }
  function markSeen() { write("venco:m:seen:" + ntKey(), Date.now()); write("venco:m:read:" + ntKey(), {}); emit("m:notifications"); }
  // one notification opened → read (keys older than the "seen" mark are dropped to keep this small)
  function markRead(key) {
    var k = "venco:m:read:" + ntKey(), rd = read(k, {}), seen = read("venco:m:seen:" + ntKey(), 0);
    rd[key] = 1; Object.keys(rd).forEach(function (x) { if (+x.split("|").pop() <= seen) delete rd[x]; });
    write(k, rd); emit("m:notifications");
  }

  /* ---------- UI: icons ---------- */
  var P = {
    dot: '<circle cx="12" cy="12" r="3.2"/>',
    send: '<path d="M21 3 10.5 13.5"/><path d="M21 3 14.5 21l-4-7.5L3 9.5z"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    sync: '<path d="M20 11a8 8 0 0 0-14.3-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.5L20 16"/><path d="M20 20v-4h-4"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
    bank: '<path d="M3 10h18L12 4 3 10zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
    hourglass: '<path d="M7 3h10M7 21h10M8 3c0 4 8 5 8 9s-8 5-8 9M16 3c0 4-8 5-8 9s8 5 8 9"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    orders: '<path d="M6 3h12l2 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7z"/><path d="M4 7h16M9 11h6"/>',
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    stock: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    store: '<path d="M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2M6 6l9-3 1 3"/>',
    chart: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    preview: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9 4.5v15"/>',
    dots: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    alert: '<path d="M12 7.5v6"/><path d="M12 17h.01"/>',
    spark: '<path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 10.9 10.1 9z"/><path d="M19 3v3M17.5 4.5h3"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    chevl: '<path d="m15 6-6 6 6 6"/>',
    arrowl: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    arrowr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    chevu: '<path d="m6 15 6-6 6 6"/>',
    chevd: '<path d="m6 9 6 6 6-6"/>',
    updown: '<path d="m8 9.5 4-4 4 4M8 14.5l4 4 4-4"/>',
    bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
    ext: '<path d="M8 16 16 8M9.5 8H16v6.5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    back: '<path d="m15 6-6 6 6 6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
    bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17 9 9h6l3.5 8M9 9 7.5 6H5M15 9l1.5-3H19"/>',
    print: '<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    stores: '<path d="M3 10h8l-.7-4H3.7zM3.5 10v9h7v-9M14 8h7l-.6-3.5h-5.8zM14.5 8v11h6V8M6 19v-4h2v4"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"/>',
    megaphone: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'
  };
  function icon(n, cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || "") + "</svg>"; }

  /* ---------- UI: shell ---------- */
  // Everyday sections sit flat (no headings); less-used ones live in collapsible groups.
  // FRD MER-010: Overview, Orders, Insights, Inventory · Grow · Money · Store. Items marked "soon" are built but
  // not released this cycle: Promotions (codes, automatic discounts, ads). Branches were released 17 Oct 2026.
  var NAV = [
    [null, [["dashboard", "Overview", "home"], ["orders", "Orders", "orders", "new"], ["reports", "Insights", "chart"], ["products", "Inventory", "box", "low"]]],
    ["grow", [["promotions", "Promotions", "tag"], ["reviews", "Reviews", "star"], ["customers", "Customers", "users"]], "Grow", "spark"],
    ["money", [["wallet", "Settlements", "wallet"]], "Money", "wallet"],
    ["store", [["store", "Storefront", "store"], ["branches", "Branches", "stores"], ["settings", "Settings", "gear"], ["support", "Support", "help"]], "Store", "sliders"]
  ];
  // pages that live under another nav item
  var NAV_PARENT = { inventory: "products", activity: "settings", notifications: null, export: "reports" };
  function navOpen(k, v) {
    var o = read("venco:m:nav", {}); if (v === undefined) return o[k];
    o[k] = v; write("venco:m:nav", o);
  }
  function counts() {
    return { new: orders().filter(function (o) { return o.status === "new"; }).length,
      low: (isAll() ? branchIds() : [sid()]).reduce(function (a, b) { return a + products(b).filter(function (p) { return p.stock <= p.lowAt; }).length; }, 0),
      notif: notifications().filter(function (n) { return n.unread; }).length };
  }
  function storeStatus(open, label) {
    var st = store(), where = st.area || String(st.name || "").split(",").slice(1).join(",").trim(), v = verify();
    // a small status pill (dot + word), then the area in quiet text
    if (v.status !== "approved") return '<span class="st-pill rev ' + v.status + '"><i class="m-dot ' + v.status + '"></i>' + V_LABEL[v.status] + "</span>" + (where ? '<span class="wh">' + esc(where) + "</span>" : "");
    if (open && !label && window.VencoStore && VencoStore.closureOn && VencoStore.closureOn(VencoStore.settingsWithBiz ? VencoStore.settingsWithBiz(sid()) : settings(), Date.now())) { open = false; label = "Holiday"; }   // a holiday closure covers today
    var k = !open ? "off" : label === "Paused" ? "paused" : "on";
    return '<span class="st-pill ' + k + '"><i class="m-dot' + (open ? "" : " off") + '"></i>' + (label || (open ? "Open" : "Closed")) + "</span>" + (where ? '<span class="wh">' + esc(where) + "</span>" : "");
  }
  function logoImg(st) { return st.logoSrc ? '<img alt="" src="' + esc(st.logoSrc) + '"' + (st.logoFill ? ' style="width:100%;height:100%;max-width:none;max-height:none;padding:12%;box-sizing:border-box;object-fit:contain;background:' + esc(st.logoFill) + '"' : '') + '>' : st.logo ? '<img alt="" src="' + esc(FIG + st.logo) + '">' : '<b style="color:var(--green-500)">' + esc(initials(st.short || "S")) + "</b>"; }

  // Detail pages (order, product) get a clear Back button. It returns to where the vendor came from —
  // the same list, tab, filters and scroll — or falls back to the section's main list.
  var PAGE_NAME = { "dashboard.html": "overview", "orders.html": "orders", "customers.html": "customers", "reviews.html": "reviews", "notifications.html": "notifications", "wallet.html": "settlements", "products.html": "products", "inventory.html": "inventory", "reports.html": "insights", "settings.html": "settings", "activity.html": "activity log", "store.html": "storefront", "support.html": "help", "branches.html": "branches" };
  function backTarget(fallbackHref, fallbackLabel) {
    try {
      var ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.origin === location.origin && ref.pathname.indexOf("/merchant/") > -1) {
        var f = ref.pathname.split("/").pop();
        if (PAGE_NAME[f] && f !== location.pathname.split("/").pop()) return { href: f + ref.search + ref.hash, label: PAGE_NAME[f], history: true };
      }
    } catch (e) {}
    return { href: fallbackHref, label: fallbackLabel, history: false };
  }
  /* ---------- setup checklist, review and Venco Verified (FRD MER-001 → MER-009, MER-018) ----------
     Onboarding never gates the portal: four fields get a merchant in. Identity, bank details and the Merchant
     Agreement are finished from the setup checklist; the store can't go live (and inventory sync stays locked)
     until all three are done AND Venco has approved the application. Venco's decision is played by demo links. */
  function kyc(s) {
    s = mainOf(s || sid()); var k = read("venco:m:kyc:" + s, null); if (k) return k;
    return isFresh(s) ? {} : { identity: { type: "cac", number: "RC 1748291", check: "match" }, licence: isPharmacy(s) ? { type: "pcn", number: "PCN/PR/2019/04417" } : null, agreement: { at: Date.now() - 400 * 86400000 }, legacy: true };
  }
  function isPharmacy(s) { s = mainOf(s || sid()); return (read("venco:m:settings:" + s, {}).cat || (STORES[s] || {}).cat) === "Pharmacy"; }
  function saveKyc(patch, s) { s = mainOf(s || sid()); var k = Object.assign({}, kyc(s), patch); write("venco:m:kyc:" + s, k); emit("m:kyc"); return k; }
  // Identity = the owner's personal ID, plus the RC/BN number and certificate for CAC-registered businesses
  // (kyc.bizType "cac"). Records from before accounts (kyc.identity.type "cac", no bizType) still count.
  // Pharmacies also need their PCN premises licence (kyc.licence).
  function kycItems(s) {
    var k = kyc(s), b = hasBank(s), id = k.identity, biz = k.business, lic = k.licence, town = townNeedsCac(s), cacStore = k.bizType === "cac" || (town && !k.legacy);
    var personal = id && id.type !== "cac" ? id : null, legacyCac = !k.bizType && id && id.type === "cac";
    var idOk = legacyCac || (!!personal && (!cacStore || !!biz));
    var flag = (personal && personal.check === "review") || (biz && biz.check === "review");
    var idSub = legacyCac ? "CAC certificate · " + esc(id.number || "") :
      idOk ? esc(ID_NAMES[personal.type] || "Personal ID") + " · " + esc(personal.number || "") + (cacStore ? " · CAC " + esc(biz.number || "") : "") + (flag ? " · flagged for manual review" : "") :
      cacStore ? (personal ? (town && k.bizType !== "cac" ? "Retail outlets need a CAC registration (RC or BN) to go live" : "Add your RC or BN number and CAC certificate") : biz ? "Add the owner’s personal ID" : "The owner’s personal ID, plus your RC or BN number and CAC certificate") : "The owner’s personal ID with its number and a photo";
    var out = [
      ["identity", "Identity verification", idSub, idOk],
      ["bank", "Bank account", b ? esc(payoutBank(s).label) + (settings(mainOf(s)).bank && settings(mainOf(s)).bank.nameCheck === "mismatch" ? " · name flagged for review" : "") : "The account Venco settles your sales to", b],
      ["agreement", "Merchant Agreement", k.agreement ? "Accepted " + fmtDate(k.agreement.at) : "Read and accept the Merchant Agreement", !!k.agreement]
    ];
    if (isPharmacy(s)) out.splice(1, 0, ["licence", "PCN premises licence", lic ? "Licence " + esc(lic.number || "") : "Your Pharmacists Council of Nigeria premises licence", k.legacy || !!lic]);
    // the owner's ID, CAC papers, licence and bank details are private to the owner: team members only see the status
    if (!isOwner()) out.forEach(function (x) { x[2] = x[3] ? "Completed by the store owner" : "The store owner completes this step"; });
    return out;
  }
  /* ---------- "Get your store ready" (new stores; separate from the MER-009 checklist) ----------
     first product, logo, opening hours and delivery method; each ticks off by itself when it's done. */
  function readyItems(s) {
    s = s || sid(); var st = settings(s), own = products(s).length > 0;
    return [
      ["product", "Add your first product", own ? products(s).length + " product" + (products(s).length === 1 ? "" : "s") + " in your catalog" : "Residents need something to order", own, "product.html?new=1"],
      ["logo", "Upload your logo", st.logoImg ? "Looks good on your store page" : "Shown on your store page and in search", !!st.logoImg, "store.html#profile"],
      ["hours", "Set your opening hours", st.hoursSetAt ? "Saved " + fmtDate(st.hoursSetAt) : "We started you on 8am to 9pm, every day", !!st.hoursSetAt, "store.html#hours"],
      ["delivery", "Choose how you deliver", st.deliverySetAt ? (st.delivery === "own" ? "You deliver yourself" : "Venco delivery partner · " + ((partner(st.partner) || {}).name || "")) : "A Venco delivery partner, or your own riders", !!st.deliverySetAt, "store.html#delivery"]
    ].concat(emailAsk() ? [["email", "Confirm your email", emailOk() ? "Confirmed" : "So Venco can email you about your application", emailOk(), "settings.html#confirm-email"]] : []);
  }
  // the signed-in account's email: created unconfirmed at sign-up (VAUTH, venco:m:accounts), confirmed later in Settings
  function myAccount() { var ses = read("venco:m:session", null) || {}, all = read("venco:m:accounts", {}) || {}; return ses.acct ? all[ses.acct] || null : null; }
  function emailAsk() { var a = myAccount(); return !!(a && a.emailAsk); }
  function emailOk() { var a = myAccount(); return !a || !a.verified || a.verified.email !== false; }
  var ID_NAMES = { cac: "CAC certificate", nin: "National ID (NIN)", voter: "Voter’s Card", driver: "Driver’s License", passport: "International Passport" };
  function kycPct(s) { var it = kycItems(s); return Math.round(it.filter(function (x) { return x[3]; }).length / it.length * 100); }
  function kycDone(s) { return kycPct(s) === 100; }
  var V_STATE = { ok: ["ok", "Verified"], checking: ["accepted", "Checking"], fix: ["new", "Needs a fix"], fail: ["bad", "Didn’t pass"] };
  var V_REF = function (v) { return v.ref ? " · Ref " + esc(v.ref) : ""; };
  function canGoLive() { return verify().status === "approved"; }
  // the checklist a limited merchant is sent to instead of going live
  function showChecklist(why) {
    var v = verify(), items = kycItems();
    var m = modal('<div class="m-modal-h"><div><h2>' + (why || "Finish setting up to go live") + '</h2><p>' + (v.status === "limited" ? kycPct() + "% complete · your store goes live once these are done and Venco approves your application." : vCopy(v)[1]) + '</p></div><button class="m-x" type="button" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      '<ul class="v-check">' + items.map(function (x) { return '<li class="' + (x[3] ? "done" : "") + '"><span class="vc-ic">' + icon(x[3] ? "check" : "dot") + '</span><span><b>' + x[1] + "</b><small>" + x[2] + "</small></span>" + (x[3] ? '<span class="pill ok">Done</span>' : isOwner() ? '<a class="btn btn-sm btn-primary" href="onboarding.html?complete=' + x[0] + '">Complete now</a>' : '<span class="pill muted">Owner only</span>') + "</li>"; }).join("") + "</ul>" +
      '<div class="m-modal-f"><button class="btn btn-outline" type="button" data-close>Close</button></div>');
    return m;
  }
  function vCopy(v) {
    return {
      limited: ["Finish setting up to go live", "You can add products anytime. Finish these " + (kycItems().length === 4 ? "four" : "three") + " steps so Venco can review your store."],
      pending: ["Application submitted · in review", "Venco reviews applications within 3 business days" + V_REF(v) + ". Keep building your catalog meanwhile."],
      appeal: ["Your appeal is in review", "Venco will look at your appeal within 3 business days" + V_REF(v) + "."],
      changes: ["Venco needs more information", "“" + esc(v.note || "Please update your details.") + "” Update it and resubmit. We’ll review it again within 3 business days."],
      rejected: ["Your application wasn’t approved", "Reviewer’s note: “" + esc(v.note || "") + "” You can appeal this decision, or start a new application."],
      approved: [esc(store().short) + " is approved", "Set up your storefront and publish it to go live on Venco Shop."]
    }[v.status] || ["", ""];
  }
  function verifyBanner(v, page) {
    if (v.status === "limited") return goLiveCard();
    if (v.status === "approved") return approvedCard(page === "store");
    var c = vCopy(v), act = "", body = "";
    if (v.status === "changes") act = '<button class="btn btn-sm btn-primary" type="button" data-v-fix>Update and resubmit</button>';
    if (v.status === "rejected") act = '<button class="btn btn-sm btn-primary" type="button" data-v-appeal>Appeal this decision</button><a class="btn btn-sm btn-outline" href="onboarding.html?reapply=1">Start a new application</a>';
    if (v.status === "approved") act = '<button class="btn btn-sm btn-primary" type="button" data-v-open>Open my store</button><button class="m-icon-btn" type="button" data-v-dismiss aria-label="Dismiss">' + icon("x") + "</button>";
    return '<div class="vbar ' + v.status + '" role="status"><span class="vb-ic">' + icon(v.status === "approved" ? "check" : v.status === "limited" ? "shield" : ["pending", "appeal"].indexOf(v.status) > -1 ? "hourglass" : v.status === "changes" ? "alert" : "x") + '</span>' +
      '<div class="vb-t"><b>' + c[0] + "</b><span>" + c[1] + "</span>" + body + '</div><div class="vb-a">' + act + "</div></div>";
  }
  // limited stores: progress ring, the next step as the main action, and one tile per go-live item
  var GL_HINT = { identity: "Owner’s ID", licence: "PCN premises licence", bank: "Where settlements go", agreement: "Read and accept" };
  var GL_SHORT = { identity: "Identity", licence: "PCN licence", bank: "Bank account", agreement: "Agreement" };
  function goLiveCard() {
    var items = kycItems(), done = items.filter(function (x) { return x[3]; }).length, n = items.length, next = items.filter(function (x) { return !x[3]; })[0];
    var R = 17, C = 2 * Math.PI * R;
    var ring = '<span class="gl-ring"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="' + R + '" class="bg"/><circle cx="20" cy="20" r="' + R + '" class="fg" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - done / n)).toFixed(1) + '"/></svg><b>' + done + "/" + n + "</b></span>";
    var ob = read("venco:m:obsession", null), me = myAccount();
    var more = ob && me && String(ob.email).toLowerCase() === String(me.email).toLowerCase() ? '<a class="btn btn-sm btn-outline" href="onboarding.html">Continue setup</a>' : "";
    var tiles = items.map(function (x, i) {
      var own = isOwner(), tg = own ? "a" : "div";
      return "<" + tg + ' class="gl-step' + (x[3] ? " done" : "") + (own && next && x[0] === next[0] ? " next" : "") + '"' + (own ? ' href="onboarding.html?complete=' + x[0] + '"' : "") + '><span class="gl-n">' + (x[3] ? icon("check") : i + 1) + '</span><span class="gl-tx"><b>' + x[1] + "</b><small>" + (x[3] ? "Done" : own ? GL_HINT[x[0]] || "To do" : "Owner only") + "</small></span>" + (x[3] || !own ? "" : icon("chev")) + "</" + tg + ">";
    }).join("");
    return '<div class="vbar limited gl" role="status"><div class="gl-top">' + ring + '<div class="gl-msg"><b>Finish setup to go live</b><span>' + (done === n ? "All done. Venco is reviewing your store." : !isOwner() ? "Your store owner is finishing these steps, then Venco reviews the store." : (n - done === 1 ? "One step left" : n - done + " steps left") + ", then Venco reviews your store.") + "</span></div>" +
      '<div class="gl-act">' + (isOwner() ? more : "") + (next && isOwner() ? '<a class="btn btn-sm btn-primary" href="onboarding.html?complete=' + next[0] + '">Next: ' + (GL_SHORT[next[0]] || next[1]) + "</a>" : "") + "</div></div>" +
      '<div class="gl-steps" style="--n:' + n + '">' + tiles + "</div></div>";
  }
  // approved, not yet open: a celebration card with confetti, a pulsing seal and the one action that matters
  var AP_COLORS = ["#c1f16d", "#ffffff", "#8fd14f", "#f5d76e", "#9fe0d0"];
  function confetti(n) {
    var h = "";
    for (var i = 0; i < n; i++) {
      var x = (i * 37 + 11) % 100, d = (i * 53) % 600, r = (i * 71) % 360, c = AP_COLORS[i % AP_COLORS.length], w = 5 + (i % 3) * 2;
      h += '<i style="--x:' + x + "%;--d:" + d + "ms;--r:" + r + "deg;--c:" + c + ";--w:" + w + 'px"></i>';
    }
    return '<span class="ap-conf" aria-hidden="true">' + h + "</span>";
  }
  // approved but not live yet: residents can't see the store until the merchant sets up the storefront and publishes.
  // Everywhere: context + "Set up my storefront". On Storefront (onStore): the readiness list + "Publish and go live".
  // full-screen confetti for the go-live moment; removes itself
  function burst() {
    var el = document.createElement("div"); el.className = "ap-burst"; el.innerHTML = confetti(70);
    document.body.appendChild(el); setTimeout(function () { el.remove(); }, 3200);
  }
  var AP_DONE = { product: "First product", logo: "Logo", hours: "Opening hours", delivery: "Delivery" };
  // approved but not live yet: residents can't see the store until the merchant sets up the storefront and publishes.
  // Everywhere: a 3-part track + "Set up my storefront". On Storefront (onStore): the readiness list + "Publish and go live".
  function approvedCard(onStore) {
    var st = store(), ready = readyItems().filter(function (x) { return x[0] !== "email"; }), rd = ready.filter(function (x) { return x[3]; }).length;
    var pill = '<span class="apx-pill">' + icon("check") + "Approved by Venco</span>";
    var body, act;
    if (onStore) {
      body = "<b>Publish to go live</b><span>Residents can’t see " + esc(st.short) + " yet. " + rd + " of " + ready.length + " ready.</span>" +
        '<ul class="apx-list">' + ready.map(function (x) {
          var lbl = AP_DONE[x[0]] || x[1], dot = '<i class="d">' + (x[3] ? icon("check") : "") + "</i>";
          return "<li" + (x[3] ? ' class="ok"' : "") + ">" + (x[3] ? dot + lbl : '<a href="' + x[4] + '">' + dot + lbl + "</a>") + "</li>";
        }).join("") + "</ul>";
      act = '<button class="apx-go" type="button" data-v-launch>Publish and go live' + icon("arrowr") + "</button>";
    } else {
      var seg = [["Approved", 1], ["Storefront", rd / ready.length], ["Live", 0]];
      body = "<b>" + esc(st.short) + " is approved</b><span>Residents can’t see your store yet. Publish your storefront to go live.</span>" +
        '<ol class="apx-track">' + seg.map(function (x, i) { return '<li class="' + (x[1] >= 1 ? "done" : i === 1 ? "now" : "") + '"><i><em style="width:' + Math.round(Math.max(x[1], i === 1 ? .08 : 0) * 100) + '%"></em></i><span>' + x[0] + (i === 1 ? " · " + rd + "/" + ready.length : "") + "</span></li>"; }).join("") + "</ol>";
      act = '<a class="apx-go" href="store.html">Set up my storefront' + icon("arrowr") + "</a>";
    }
    return '<div class="vbar approved apx" role="status">' + confetti(30) + '<div class="apx-t">' + pill + body + '</div><div class="apx-a">' + act + "</div></div>";
  }
  function fixModal(v) {
    var m = modal('<div class="m-modal-h"><div><h2>Update and resubmit</h2><p>Venco said: “' + esc(v.note || "") + '”</p></div><button class="m-x" type="button" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      '<form class="stack" style="gap:14px" novalidate><div class="field"><span class="lbl">New document</span><label class="acc-upload" data-up><input type="file" accept="image/*,application/pdf" id="vFile"><span class="ic">' + icon("upload") + '</span><span><b>Upload a clear photo or PDF</b><small>Images up to 1 MB, PDF up to 5 MB · all four corners visible</small></span></label><span class="f-err" hidden></span></div>' +
      '<div class="field"><label for="vNote">Note to Venco <span class="muted">(optional)</span></label><textarea class="textarea" id="vNote" placeholder="e.g. Re-took the photo in daylight"></textarea></div>' +
      '<div class="m-modal-f"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary" type="submit">Resubmit for review</button></div></form>');
    var f = m.querySelector("form"), inp = m.querySelector("#vFile"), er = m.querySelector(".f-err");
    inp.addEventListener("change", function () { var fl = inp.files[0]; if (!fl) return; if (fileErr(fl)) { er.textContent = fileErr(fl); er.hidden = false; return; } er.hidden = true; m.querySelector("[data-up] b").textContent = fl.name; m.querySelector("[data-up]").classList.add("done"); });
    f.addEventListener("submit", function (e) { e.preventDefault(); if (!inp.files[0]) { er.textContent = "Upload the document to resubmit"; er.hidden = false; return; }
      var ch = Object.assign({}, v.checks); Object.keys(ch).forEach(function (k) { if (ch[k] === "fix") ch[k] = "checking"; });
      setVerify({ status: "pending", note: "", checks: ch, resubmittedAt: Date.now() }); logActivity("verify", "Resubmitted the application", "Sent the requested information"); m.close(); toast("<b>Resubmitted</b> · Venco will review it within 3 business days"); setTimeout(function () { location.reload(); }, 700); });
  }
  // MER-008: an appeal is its own thing — visibly different from starting a new application
  function appealModal(v) {
    var m = modal('<div class="m-modal-h"><div><h2>Appeal this decision</h2><p>You’re asking Venco to look again at application ' + esc(v.ref || "") + '. This is not a new application.</p></div><button class="m-x" type="button" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      '<div class="v-quote"><span class="lbl">Reviewer’s note</span><p>“' + esc(v.note || "") + '”</p></div>' +
      '<form class="stack" style="gap:14px" novalidate><div class="field"><label for="apTxt">Why should Venco reconsider?</label><textarea class="textarea" id="apTxt" maxlength="600" placeholder="e.g. Our CAC name changed in 2024. The new certificate is attached"></textarea><span class="f-err" hidden>Write a short explanation to appeal</span></div>' +
      '<div class="field"><span class="lbl">Supporting document <span class="muted">(optional)</span></span><label class="acc-upload" data-up><input type="file" accept="image/*,application/pdf"><span class="ic">' + icon("upload") + '</span><span><b>Attach a file</b><small>Images up to 1 MB, PDF up to 5 MB</small></span></label></div>' +
      '<div class="m-modal-f"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary" type="submit">Submit appeal</button></div></form>');
    var apUp = m.querySelector("[data-up] input"); if (apUp) apUp.addEventListener("change", function () { var fl = this.files[0], er = fileErr(fl), sm = this.closest("[data-up]").querySelector("small"); if (er) { this.value = ""; sm.textContent = er; this.closest("[data-up]").classList.add("bad"); } else if (fl) { sm.textContent = Math.max(1, Math.round(fl.size / 1024)) + " KB · " + fl.name; this.closest("[data-up]").classList.remove("bad"); } });
    m.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); var t = m.querySelector("#apTxt").value.trim(); if (t.length < 10) { m.querySelector(".f-err").hidden = false; return; }
      setVerify({ status: "appeal", appeal: { text: t, at: Date.now() } }); logActivity("verify", "Appealed the decision", "“" + t.slice(0, 70) + "”"); m.close(); toast("<b>Appeal submitted</b> · Venco will reply within 3 business days"); setTimeout(function () { location.reload(); }, 700); });
  }
  /* ---------- Venco Verified (MER-018) ----------
     Earned, never bought: Venco's backend checks the criteria in the Merchant Agreement. When all are met the store
     gets a notification and a dashboard banner, and the badge shows on its storefront — at no cost. */
  var VERIFIED_RULES = "approved business identity · 50+ completed orders · rating 4.8+ across 20+ reviews · performance score 90+ · under 3% cancellations in 90 days · 90+ days trading";
  function verifiedInfo(s) {
    s = mainOf(s || sid()); var st = STORES[s] || {}, os = rawOrders(s), done = os.filter(function (o) { return o.status === "delivered"; }).length;
    var d90 = os.filter(function (o) { return o.at > Date.now() - 90 * 86400000; }), canc = d90.length ? d90.filter(function (o) { return o.status === "cancelled" || o.status === "rejected"; }).length / d90.length * 100 : 0;
    var tenure = isFresh(s) ? Math.floor((Date.now() - ((NEW_STORES[s] || {}).at || Date.now())) / 86400000) : 420;
    var perf = isFresh(s) ? 0 : Math.round(96 - Math.min(6, canc));
    var c = [["Approved identity", verify(s).status === "approved"], ["50+ completed orders", done >= 50], ["Rating 4.8+ across 20+ reviews", (st.rating || 0) >= 4.8 && (st.reviews || 0) >= 20],
      ["Performance score 90+", perf >= 90], ["Under 3% cancellations (90 days)", canc < 3], ["90+ days trading", tenure >= 90]];
    var ok = c.every(function (x) { return x[1]; }), flag = read("venco:m:verified:" + s, null);
    if (ok && !(flag && flag.on)) { flag = { on: true, at: Date.now(), auto: true }; write("venco:m:verified:" + s, flag); }
    return { on: !!(flag && flag.on), at: flag && flag.at, criteria: c, perf: perf, cancelPct: Math.round(canc * 10) / 10, orders: done, tenure: tenure };
  }
  /* Venco's review runs on its own: a submitted application (or appeal) is approved a short while after it arrives.
     ?review=changes|rejected on any page plays the other outcomes. */
  var REVIEW_MS = 45000;
  function decide(v, s) {
    var ch = Object.assign({}, v.checks);
    logActivity("verify", { approved: "Venco approved the store", changes: "Venco asked for more information", rejected: "Venco rejected the application" }[s], "", "dashboard.html", ["Venco", "Venco review"]);
    if (s === "approved") { Object.keys(ch).forEach(function (k) { ch[k] = "ok"; }); setVerify({ status: "approved", approvedAt: Date.now(), celebrate: true, checks: ch, note: "" }); setTimeout(function () { toast("<b>You’re approved</b> · set up your storefront and publish it to go live", 5200); }, 400); }
    if (s === "changes") { ch.id = "fix"; setVerify({ status: "changes", checks: ch, note: "The photo of your ID is blurry. Upload a clear photo of the front with all four corners visible." }); }
    if (s === "rejected") { ch.cac = "fail"; setVerify({ status: "rejected", checks: ch, note: "We couldn’t match your CAC registration number to the business name on the certificate." }); }
  }
  function autoReview(v) {
    var forced = new URLSearchParams(location.search).get("review");
    if (forced && ["approved", "changes", "rejected"].indexOf(forced) > -1 && ["pending", "appeal"].indexOf(v.status) > -1) { decide(v, forced); return true; }
    if (["pending", "appeal"].indexOf(v.status) < 0) return false;
    var since = (v.status === "appeal" ? v.appeal && v.appeal.at : v.resubmittedAt || v.submittedAt) || v.queuedAt;
    if (!since) { setVerify({ queuedAt: Date.now() }); since = Date.now(); }
    // the review clock only runs while the vendor has the portal open this visit, so an old application doesn't flip
    // to approved the instant a page loads; the decision arrives a short while into the visit, with a notification
    var sk = "venco:m:reviewSeen:" + sid(), seen = 0;
    try { seen = +sessionStorage.getItem(sk) || 0; if (!seen) { seen = Date.now(); sessionStorage.setItem(sk, String(seen)); } } catch (e) { seen = Date.now(); }
    since = Math.max(since, seen);
    var left = since + REVIEW_MS - Date.now();
    if (left <= 0) { decide(v, "approved"); return true; }
    setTimeout(function () { if (["pending", "appeal"].indexOf(verify().status) > -1) { decide(verify(), "approved"); location.reload(); } }, left + 200);
    return false;
  }
  function verifyLayer(app, page, opts) {
    // Venco Admin suspension: a non-dismissable notice on every page, and the open/close switches are locked
    var sus = (read("venco:m:settings:" + sid(), {}) || {}).suspended;
    if (sus) {
      document.body.classList.add("m-suspended");
      if (!document.getElementById("m-sus-css")) document.head.insertAdjacentHTML("beforeend", '<style id="m-sus-css">.m-suspended .status-pill,.m-suspended [data-open-switch],.m-suspended .m-open-toggle{pointer-events:none;opacity:.55}</style>');
      document.getElementById("m-content").insertAdjacentHTML("afterbegin", '<div class="vbar rejected" role="alert"><span class="vb-ic">' + icon("lock") + '</span><div class="vb-t"><b>Your store is suspended by Venco</b><span>Residents can’t see or order from ' + esc(store().short || store().name) + " right now." + (sus.reason ? " Reason: " + esc(sus.reason) + "." : "") + ' Only Venco can lift this. <a href="support.html" style="text-decoration:underline">Contact support</a></span></div></div>');
    }
    var v = verify();
    if (autoReview(v)) v = verify();
    var live = v.status === "approved";
    if (!live || v.celebrate) app.querySelectorAll('.m-view-store, a[href^="../screens/store-profile.html"]').forEach(function (a) { a.removeAttribute("href"); a.removeAttribute("target"); a.classList.add("is-off"); a.setAttribute("aria-disabled", "true"); a.dataset.tip = live ? "Your store appears to residents once you publish it" : "Your store goes public once Venco approves it"; });
    // MER-009: persistent on every tab until approved · MER-018: the Verified banner never shows alongside it
    if (!live || v.celebrate) document.getElementById("m-content").insertAdjacentHTML("afterbegin", verifyBanner(v, opts.active));
    else if (!sus && opts.active === "dashboard" && verifiedInfo().on && !read("venco:m:verifiedHide:" + sid(), false)) {
      document.getElementById("m-content").insertAdjacentHTML("afterbegin",
        '<div class="vbar verified" role="status"><span class="vb-ic">' + icon("shield") + '</span><div class="vb-t"><b>You’re Venco Verified</b><span>Your badge is live on ' + esc(store().short) + '’s store page, at no cost. It was awarded automatically because you meet every criterion in the Merchant Agreement.</span></div>' +
        '<button type="button" class="vb-x" data-verified-hide aria-label="Dismiss">' + icon("x") + "</button></div>");
      // dismissing hides the banner for this store; the badge itself stays on the store page
      document.querySelector("[data-verified-hide]").addEventListener("click", function () { write("venco:m:verifiedHide:" + sid(), true); var b = this.closest(".vbar"); if (b) b.remove(); });
    }
    document.getElementById("m-content").addEventListener("click", function (e) {
      if (e.target.closest("[data-v-fix]")) fixModal(v);
      if (e.target.closest("[data-v-appeal]")) appealModal(v);
      if (e.target.closest("[data-v-open]")) {
        var ap = e.target.closest(".ap"); if (ap) { ap.insertAdjacentHTML("afterbegin", confetti(40)); ap.classList.add("ap-launch"); }
        saveSettings({ open: true }); setVerify({ celebrate: false }); toast("<b>" + esc(store().short) + " is live</b> · residents can now order from you"); setTimeout(function () { location.reload(); }, ap ? 1300 : 700);
      }
      if (e.target.closest("[data-v-dismiss]")) { setVerify({ celebrate: false }); var b = e.target.closest(".vbar"); if (b) b.remove(); }
    });
  }
  /* ---------- loading skeleton (20 Oct 2026) ----------
     On a slow connection the shell (sidebar, top bar) shows at once and the page's content is drawn as grey shapes,
     traced from the page's own layout, until it fades in. With a real backend, keep it up until the page's data has
     arrived. The prototype fakes the wait: it shows on slow connections (2G/3G, Data Saver, low downlink), or with
     ?slow=1 to try it (sticky; ?slow=0 turns it off). ?slow=hold keeps it on screen, for design captures. */
  var loadQ = null;
  function whenLoaded(fn) { if (loadQ) loadQ.push(fn); else fn(); }
  var HOLD = /[?&]slow=hold(&|$)/.test(location.search);
  function slowNet() {
    if (HOLD) return true;
    var q = /[?&]slow=([01])(&|$)/.exec(location.search);
    if (q) write("venco:m:slow", q[1] === "1");
    if (read("venco:m:slow", false)) return true;
    var c = navigator.connection;
    return !!(c && (c.saveData || /2g|3g/.test(c.effectiveType || "") || (c.downlink && c.downlink < 1.2)));
  }
  function skeleton(page) {
    var host = document.getElementById("m-content"); if (!host) return;
    loadQ = [];
    var sk = document.createElement("div"); sk.className = "m-skel"; sk.setAttribute("aria-hidden", "true");
    var say = document.createElement("p"); say.className = "m-sr"; say.setAttribute("role", "status"); say.textContent = "Loading…";
    page.classList.add("m-loading"); host.setAttribute("aria-busy", "true"); host.appendChild(sk); host.appendChild(say);
    var LEAF = "img,svg,input,select,textarea,button,canvas,video,.btn,.pill,.tag,.chip,.count,.badge,.av,.logo,.th,.swatch,[class*='avatar']";
    function lum(c) { var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c); if (!m || (m[4] != null && +m[4] < 0.05)) return -1; return (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255; }
    function draw() {
      var hr = host.getBoundingClientRect(), maxY = innerHeight * 1.5, html = [], n = 0;
      var clip = null;   // shapes stay inside any parent that crops its content (cover photos, scrollers)
      function box(r, cls, css) {
        if (clip) { var L = Math.max(r.left, clip.left), T = Math.max(r.top, clip.top), R = Math.min(r.left + r.width, clip.right), B = Math.min(r.top + r.height, clip.bottom); r = { left: L, top: T, width: R - L, height: B - T }; }
        if (n > 320 || r.top > maxY || r.width < 3 || r.height < 3) return;
        html.push('<i class="' + cls + '" style="left:' + (r.left - hr.left).toFixed(1) + "px;top:" + (r.top - hr.top).toFixed(1) + "px;width:" + r.width.toFixed(1) + "px;height:" + r.height.toFixed(1) + "px;" + (css || "") + '"></i>'); n++;
      }
      function radius(cs, r) { var v = parseFloat(cs.borderTopLeftRadius) || 0; return "border-radius:" + (v >= Math.min(r.width, r.height) / 2 - 1 ? "999px" : Math.max(v, 6) + "px"); }
      function texts(el) {
        for (var t = el.firstChild; t; t = t.nextSibling) {
          if (t.nodeType !== 3 || !t.nodeValue.trim()) continue;
          var rg = document.createRange(); rg.selectNodeContents(t);
          [].forEach.call(rg.getClientRects(), function (r) { var h = Math.min(Math.max(r.height * 0.58, 8), 16); box({ left: r.left, top: r.top + (r.height - h) / 2, width: r.width, height: h }, "b", "border-radius:5px"); });
        }
      }
      (function walk(el) {
        for (var i = 0; i < el.children.length; i++) {
          var k = el.children[i]; if (k.hidden || k.classList.contains("m-skel")) continue;
          var cs = getComputedStyle(k); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0 || cs.position === "fixed") continue;
          var r = k.getBoundingClientRect(); if (r.top > maxY) continue;
          if (k.matches(LEAF)) { box(r, "b", radius(cs, r)); continue; }
          var bg = lum(cs.backgroundColor), bws = ["Top", "Right", "Bottom", "Left"].map(function (sd) { return parseFloat(cs["border" + sd + "Width"]) || 0; }), bw = Math.max.apply(null, bws);
          if ((bg >= 0 || bw > 0) && r.width > 40 && r.height > 24) {
            // surfaces keep their shape and dividers; colour goes neutral (green banners, tinted icon discs) so the page doesn't flash colour
            var fill = bg < 0 ? "transparent" : bg > 0.97 ? "#fff" : bg > 0.9 ? "var(--m-sunk)" : "#efefed";
            box(r, "s", "background:" + fill + ";border-style:solid;border-color:var(--m-line);border-width:" + bws.join("px ") + "px;border-radius:" + cs.borderTopLeftRadius + (cs.boxShadow !== "none" ? ";box-shadow:var(--m-shadow)" : ""));
          }
          texts(k);
          if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
            var was = clip; clip = was ? { left: Math.max(was.left, r.left), top: Math.max(was.top, r.top), right: Math.min(was.right, r.right), bottom: Math.min(was.bottom, r.bottom) } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
            walk(k); clip = was;
          } else walk(k);
        }
      })(page);
      sk.innerHTML = html.join("");
    }
    function trace() { requestAnimationFrame(function () { requestAnimationFrame(draw); }); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", trace); else trace();
    if (!HOLD) setTimeout(function () {
      sk.classList.add("out"); page.classList.remove("m-loading"); page.classList.add("m-loaded"); host.removeAttribute("aria-busy"); say.textContent = "";
      setTimeout(function () { sk.remove(); say.remove(); page.classList.remove("m-loaded"); var q = loadQ; loadQ = null; q.forEach(function (fn) { fn(); }); }, 280);
    }, 1100 + Math.random() * 700);
  }

  function mount(opts) {
    if (!signedIn() && !opts.public) { location.replace("index.html?next=" + encodeURIComponent(location.pathname.split("/").pop() + location.search)); return; }
    // a new merchant can't use the portal until they've accepted the Merchant Agreement (17 Oct 2026): back to their setup
    if (!opts.public && isFresh(sid()) && !kyc(sid()).agreement && !/(agreement|onboarding)\.html/.test(location.pathname)) { location.replace("onboarding.html"); return; }
    var st = store(), c = counts(), page = document.getElementById("page");
    if (["orders", "customers", "reviews", "notifications", "dashboard"].indexOf(opts.active) > -1 || /order\.html/.test(location.pathname)) document.body.setAttribute("data-private", "");
    document.title = opts.title + " · " + (st.short || "Venco") + " · Venco Merchant";
    if (EMBED) document.body.classList.add("embed");
    var act = NAV_PARENT[opts.active] !== undefined ? NAV_PARENT[opts.active] : opts.active;
    var nav = NAV.map(function (g) {
      var items = g[1].filter(function (i) { return !restricted(i[0]); });
      if (!items.length) return "";
      var links = items.map(function (i) {
        var n = i[3] && c[i[3]] ? '<span class="count" data-count="' + i[3] + '">' + c[i[3]] + "</span>" : (i[3] ? '<span class="count" data-count="' + i[3] + '" hidden></span>' : "");
        var lock = OWNER_ONLY[i[0]] && i[4] !== "soon" ? ' data-tip="Only the store owner can see this" data-owner-tip="Only the store owner can see this"' : "";
        var soon = i[4] === "soon" ? '<span class="soon-tag" data-tip="' + (preview(i[0]) ? "Preview on · not released yet" : "Coming soon") + '">Soon</span>' : "";
        return '<a href="' + i[0] + '.html"' + (act === i[0] ? ' aria-current="page"' : "") + lock + ">" + icon(i[2]) + "<span>" + i[1] + "</span>" + n + soon + "</a>";
      }).join("");
      if (!g[0]) return links;
      // one group open at a time: the one holding this page, else the last one the vendor opened
      var hereG = NAV.filter(function (x) { return x[0] && x[1].some(function (i) { return i[0] === act; }); })[0], one = hereG ? hereG[0] : read("venco:m:nav1", null), open = one === g[0];
      var sum = items.reduce(function (a, i) { return a + (i[3] && c[i[3]] ? c[i[3]] : 0); }, 0);
      return '<div class="m-grp' + (open ? " open" : "") + '" data-grp="' + g[0] + '"><button type="button" class="m-grp-h" aria-expanded="' + open + '">' + icon(g[3]) + "<span>" + g[2] + "</span>" +
        '<span class="count grp-sum"' + (sum ? "" : " hidden") + ">" + sum + "</span>" + icon("chev", "chev") + '</button><div class="m-grp-b"><div>' + links + "</div></div></div>";
    }).join("");
    var home = opts.active === "dashboard";   // search bar and View store live on Overview only
    var app = document.createElement("div");
    app.className = "m-app";
    app.innerHTML =
      '<aside class="m-side" aria-label="Main">' +
        '<div class="m-brand-row"><a class="m-brand" href="dashboard.html" aria-label="Venco Merchant, go to Overview"><img class="wm" src="../assets/new/venco-logo.png" alt="Venco"><img class="mk" src="../assets/new/venco-mark.png" alt=""><span class="tag">Merchant</span></a>' +
          '<button class="m-collapse" type="button" data-collapse aria-label="Collapse sidebar" data-tip="Collapse sidebar">' + icon("panel") + "</button></div>" +
        '<button class="m-store" type="button" data-switch-store data-tip="Your store"><span class="logo">' + logoImg(st) + '</span><span class="t"><b>' + esc(st.short || st.name) + '</b><small>' + (isAll() ? allStatus() : storeStatus(st.open && !(settings().pauseUntil && new Date(settings().pauseUntil).getTime() > Date.now()), st.open && settings().pauseUntil && new Date(settings().pauseUntil).getTime() > Date.now() ? "Paused" : "")) + "</small></span>" + '<span class="sw-ic" aria-hidden="true">' + icon("updown") + "</span></button>" +
        '<nav class="m-nav">' + nav + "</nav>" +
        '<div class="m-side-spacer"></div>' +
        '<button type="button" class="m-tour-link" data-tour data-tip="Take the tour">' + icon("compass") + "<span>Take the tour</span></button>" +
        '<div class="m-me"><button type="button" class="m-me-btn" data-me aria-haspopup="menu" aria-expanded="false"><span class="m-me-av">' + initials(user()) + '</span><span class="m-me-t"><b>' + esc(user()) + "</b><small>" + esc(role()) + " · " + esc(st.short || st.name) + "</small></span>" + icon("dots") + "</button>" +
          '<div class="m-me-menu" role="menu" hidden>' +
            '<a role="menuitem" href="settings.html">' + icon("gear") + "Settings</a>" +
            '<a role="menuitem" href="../screens/store-profile.html?s=' + st.id + '" target="_blank" rel="noopener">' + icon("preview") + "View your store</a>" +
            '<a role="menuitem" href="support.html"' + (opts.active === "support" ? ' aria-current="page"' : "") + ">" + icon("help") + "Support</a>" +
            '<button type="button" role="menuitem" data-switch-store>' + icon("store") + (branchIds().length > 1 ? "Switch branch" : "Your store") + "</button>" +
            '<a role="menuitem" href="#" data-signout class="danger">' + icon("logout") + "Sign out</a></div></div>" +
      "</aside>" +
      '<div class="m-main">' +
        '<header class="m-top">' +
          (opts.back ? "" : '<button class="m-icon-btn m-menu-btn" type="button" data-nav-toggle aria-label="Open menu">' + icon("menu") + "</button>") +
          (opts.back ? '<a class="m-back" href="' + esc(opts.back.href) + '" data-back data-tip="Back to ' + esc(opts.back.label) + ' (Esc)" aria-label="Back to ' + esc(opts.back.label) + '">' + icon("arrowl") + '<span>' + esc(opts.back.label.charAt(0).toUpperCase() + opts.back.label.slice(1)) + "</span></a>" : "") +
          '<div class="m-title"><h1>' + esc(opts.title) + "</h1></div>" +   // no breadcrumb line: the back button and the sidebar already say where you are
          '<div class="m-top-actions">' +
            (home ? '<label class="m-search">' + icon("search") + '<input type="search" placeholder="Search orders, products…" data-global-search></label>' : "") +
            (opts.actions || "") +
            (home ? '<a class="m-view-store hide-sm" href="../screens/store-profile.html?s=' + st.id + '" target="_blank" rel="noopener" data-tip="See your store the way residents do (opens the Venco Shop app)">' + icon("preview") + "<span>View store</span></a>" : "") +
            '<div class="m-bell"><button type="button" class="m-icon-btn" data-bell aria-haspopup="dialog" aria-expanded="false" aria-label="Notifications' + (c.notif ? " · " + c.notif + " unread" : "") + '">' + icon("bell") + '<span class="badge" data-count="notif"' + (c.notif ? "" : " hidden") + ">" + c.notif + "</span></button></div>" +
            '<a class="m-avatar hide-sm" href="settings.html" data-tip="' + esc(user()) + " · " + role() + ' · Account settings" aria-label="Account settings">' + initials(user()) + "</a>" +
          "</div>" +
        "</header>" +
        '<main class="m-content" id="m-content"></main>' +
      "</div>" +
      '<nav class="m-tabbar" aria-label="Quick">' +
        [["dashboard", "Overview", "home"], ["orders", "Orders", "orders", "new"], ["products", "Inventory", "box"], !restricted("wallet") ? ["wallet", "Settlements", "wallet"] : ["reports", "Insights", "chart"], ["store", "Storefront", "store"]].map(function (i) {
          return '<a href="' + i[0] + '.html"' + (act === i[0] ? ' aria-current="page"' : "") + '><span class="ic">' + icon(i[2]) + "</span>" + i[1] +
            (i[3] ? '<span class="count" data-count="' + i[3] + '"' + (c[i[3]] ? "" : " hidden") + ">" + c[i[3]] + "</span>" : "") + "</a>";
        }).join("") +
      "</nav>";
    page.parentNode.insertBefore(app, page);
    if (restricted(opts.active)) {
      var areaName = ((ACCESS.filter(function (a) { return a[0] === PAGE_AREA[opts.active]; })[0]) || [0, "this page"])[1];
      [].forEach.call(page.children, function (c) { c.hidden = true; c.setAttribute("aria-hidden", "true"); });   // keep the page's markup so its script still runs
      page.insertAdjacentHTML("afterbegin", '<div class="card" data-owner-lock><div class="empty" style="padding:64px 20px"><span class="art">' + icon("lock") + '</span><h3>' + (OWNER_ONLY[opts.active] ? "Only the store owner can see this" : "You don’t have access to " + esc(areaName)) + '</h3>' +
        '<p style="max-width:420px">' + (OWNER_ONLY[opts.active] ? "Adding, pausing and closing branches is limited to the owner of " + esc(bizName()) + "." : "The owner of " + esc(bizName()) + " decides what each team member can open. Ask them to add " + esc(areaName) + " to your access in Settings → Team & roles.") + ' You’re signed in as <b>' + role() + '</b>.</p>' +
        '<div class="row" style="justify-content:center;margin-top:10px"><a class="btn btn-primary" href="dashboard.html">Back to overview</a><button class="btn btn-outline" type="button" data-switch-store>Switch account</button></div></div></div>');
      page.dataset.locked = "1";
      if (location.search) history.replaceState(null, "", location.pathname);   // e.g. ?payout=1 must not open the withdraw flow
      window.__vmLocked = true;
    }
    verifyLayer(app, page, opts);
    document.getElementById("m-content").appendChild(page);
    page.hidden = false;
    if (!EMBED && !page.dataset.locked && slowNet()) skeleton(page);

    app.addEventListener("click", function (e) {
      if (e.target.closest("[data-nav-toggle]")) app.classList.toggle("nav-open");
      else if (app.classList.contains("nav-open") && !e.target.closest(".m-side")) app.classList.remove("nav-open");
      if (e.target.closest("[data-signout]")) { e.preventDefault(); signOut(); location.href = "index.html"; }
      if (e.target.closest("[data-switch-store]")) switchStore();
      if (e.target.closest("[data-tour]")) { app.classList.remove("nav-open"); startTour(true); }
    });
    // MER-023: page tours. A vendor who just signed up gets each page's short tour the first time they open it.
    if (!EMBED && read("venco:m:tour-due", null) === sid()) { try { localStorage.removeItem("venco:m:tour-due"); localStorage.removeItem("venco:m:tour-pages"); localStorage.removeItem("venco:m:tour"); } catch (e) {} write("venco:m:tour-seen", false); }
    if (!EMBED && !read("venco:m:tour-seen", false)) whenLoaded(function () { startTour(false); });
    var gs = app.querySelector("[data-global-search]");
    if (gs) (function () {
    // quick search: orders, products, customers and pages as you type
    var sr = document.createElement("div"); sr.className = "m-sr"; sr.hidden = true; sr.setAttribute("role", "listbox"); gs.parentNode.appendChild(sr);
    var PAGES = [];
    NAV.forEach(function (g) { g[1].forEach(function (i) { if (!restricted(i[0])) PAGES.push([i[1], i[0] + ".html", i[2]]); }); });
    PAGES.push(["Support", "support.html", "help"], ["Add a product", "product.html?new=1", "plus"], ["Delivery settings", "store.html#delivery", "bike"], ["Opening hours", "store.html#hours", "clock"]);
    function srPaint() {
      var q = gs.value.trim().toLowerCase(); if (!q) { sr.hidden = true; return; }
      var hit = function (t) { return String(t || "").toLowerCase().indexOf(q) > -1; }, groups = [];
      var os = orders().filter(function (o) { return hit(o.id) || hit(o.customer.name) || hit(o.customer.estate) || o.lines.some(function (l) { return hit(l.name); }); }).slice(0, 4);
      var all = isAll();
      if (os.length) groups.push(["Orders", os.map(function (o) { return ['order.html?id=' + encodeURIComponent(o.id), icon("orders"), "<b>" + esc(o.id) + "</b> " + pill(o.status, o), esc(o.customer.name) + " · " + naira(o.totals.subtotal) + (all ? " · " + esc(branchLabel(o.sid)) : "")]; })]);
      var ps = products(sid()).filter(function (p) { return hit(p.name) || hit(p.sku); }).slice(0, 4);
      if (ps.length) groups.push(["Products", ps.map(function (p) { return ["product.html?id=" + encodeURIComponent(p.id), '<span class="th"><img alt="" src="' + esc(p.src) + '"></span>', esc(p.name), naira(p.price) + " · " + (all ? branchIds().map(function (b) { var q = products(b).filter(function (x) { return x.id === p.id; })[0]; return esc(branchLabel(b)) + " " + (q ? q.stock : 0); }).join(", ") : p.stock + " in stock")]; })]);
      var seen = {}, cs = [];
      orders().forEach(function (o) { var c = o.customer; if (!seen[c.ref] && (hit(c.name) || hit(c.ref))) { seen[c.ref] = 1; cs.push(c); } });
      if (cs.length) groups.push(["Customers", cs.slice(0, 3).map(function (c) { return ["customers.html?c=" + String(c.ref).toLowerCase(), '<span class="av">' + initials(c.name) + "</span>", esc(c.name), esc(c.estate) + (c.phone ? " · " + esc(c.phone) : "")]; })]);
      var pg = PAGES.filter(function (x) { return hit(x[0]); }).slice(0, 4);
      if (pg.length) groups.push(["Go to", pg.map(function (x) { return [x[1], icon(x[2]), esc(x[0]), ""]; })]);
      sr.innerHTML = groups.length ? groups.map(function (g) { return '<div class="m-sr-g"><span class="m-sr-h">' + g[0] + "</span>" + g[1].map(function (r) { return '<a class="m-sr-i" role="option" href="' + r[0] + '"><span class="ic">' + r[1] + '</span><span class="tx"><span class="t1">' + r[2] + "</span>" + (r[3] ? '<span class="t2">' + r[3] + "</span>" : "") + "</span></a>"; }).join("") + "</div>"; }).join("") +
        '<a class="m-sr-all" href="orders.html?q=' + encodeURIComponent(gs.value.trim()) + '">Search all orders for “' + esc(gs.value.trim()) + "” →</a>"
        : '<div class="m-sr-empty">No matches for “' + esc(gs.value.trim()) + "”</div>";
      sr.hidden = false; var f = sr.querySelector(".m-sr-i"); if (f) f.classList.add("on");
    }
    gs.addEventListener("input", srPaint);
    gs.addEventListener("focus", function () { if (gs.value.trim()) srPaint(); });
    gs.addEventListener("keydown", function (e) {
      var items = [].slice.call(sr.querySelectorAll(".m-sr-i, .m-sr-all")), cur = sr.querySelector(".on"), i = items.indexOf(cur);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!items.length) return; if (cur) cur.classList.remove("on"); i = (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; items[i].classList.add("on"); items[i].scrollIntoView({ block: "nearest" }); }
      else if (e.key === "Enter" && gs.value.trim()) { e.preventDefault(); location.href = cur ? cur.getAttribute("href") : "orders.html?q=" + encodeURIComponent(gs.value.trim()); }
      else if (e.key === "Escape") { sr.hidden = true; gs.blur(); }
    });
    document.addEventListener("click", function (e) { if (!e.target.closest(".m-search")) sr.hidden = true; });
    })();
    var top = app.querySelector(".m-top");
    function onScroll() { top.classList.toggle("scrolled", window.scrollY > 4); }
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    if (gs) document.addEventListener("keydown", function (e) { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); gs.focus(); } });
    // Back: use browser history when we came from that list (keeps scroll/filters), else go to the list
    var bk = app.querySelector("[data-back]");
    if (bk) {
      bk.addEventListener("click", function (e) { if (opts.back.history && history.length > 1) { e.preventDefault(); history.back(); } });
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".m-scrim, .dp, .m-sr:not([hidden])")) return;
        var t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
        bk.click();
      });
    }
    // sidebar: collapse to an icon rail (remembered), profile menu
    function applyCollapse(on) {
      app.classList.toggle("collapsed", on);
      var btn = app.querySelector("[data-collapse]");
      btn.setAttribute("aria-label", on ? "Expand sidebar" : "Collapse sidebar"); btn.setAttribute("data-tip", on ? "Expand sidebar" : "Collapse sidebar");
      app.querySelectorAll(".m-nav a, .m-grp-h, .m-side-promo, .m-me-btn, .m-store").forEach(function (a) {
        var t = (a.querySelector("span") || {}).textContent || a.textContent;
        if (a.classList.contains("m-store")) t = "Switch store · " + (st.short || st.name);
        if (a.classList.contains("m-me-btn")) t = user() + " · " + role();
        if (a.classList.contains("m-side-promo")) t = "Resident view of your store page";
        if (on) a.setAttribute("data-tip", String(t).trim()); else if (a.dataset.ownerTip) a.setAttribute("data-tip", a.dataset.ownerTip); else if (!a.classList.contains("m-side-promo") && !a.classList.contains("m-store")) a.removeAttribute("data-tip");
      });
      if (!on) { var sw = app.querySelector(".m-store"); if (sw) sw.setAttribute("data-tip", "Switch store"); var pr = app.querySelector(".m-side-promo"); if (pr) pr.setAttribute("data-tip", "Opens the Venco Shop app in a new tab"); }
    }
    applyCollapse(!!read("venco:m:collapsed", false));
    app.querySelector("[data-collapse]").addEventListener("click", function () { var on = !app.classList.contains("collapsed"); write("venco:m:collapsed", on); applyCollapse(on); });
    // in the rail, a group icon expands the sidebar so its items are readable
    app.querySelectorAll(".m-grp-h").forEach(function (h) { h.addEventListener("click", function (e) { if (app.classList.contains("collapsed")) { e.stopImmediatePropagation(); write("venco:m:collapsed", false); applyCollapse(false); var g = h.parentNode; document.querySelectorAll(".m-grp.open").forEach(function (x) { if (x !== g) { x.classList.remove("open"); x.querySelector(".m-grp-h").setAttribute("aria-expanded", "false"); } }); g.classList.add("open"); h.setAttribute("aria-expanded", "true"); write("venco:m:nav1", g.dataset.grp); } }, true); });
    var meBtn = app.querySelector("[data-me]"), meMenu = app.querySelector(".m-me-menu");
    meBtn.addEventListener("click", function (e) { e.stopPropagation(); var open = meMenu.hidden; meMenu.hidden = !open; meBtn.setAttribute("aria-expanded", open); });
    document.addEventListener("click", function (e) { if (!e.target.closest(".m-me")) { meMenu.hidden = true; meBtn.setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !meMenu.hidden) { meMenu.hidden = true; meBtn.setAttribute("aria-expanded", "false"); meBtn.focus(); } });
    // All branches view: pages that are per branch say which branch they're showing
    if (isAll() && ["products", "inventory", "store"].indexOf(opts.active) > -1) {
      var mc = document.getElementById("m-content"), note = document.createElement("div");
      note.className = "br-note";
      note.innerHTML = icon("pin") + "<span>" + (opts.active === "store" ? "Hours, delivery and visibility are set per branch." : "Stock is kept per branch; names, photos and prices are shared.") + " Showing <b>" + esc(branchLabel(sid())) + "</b>.</span>" +
        '<button class="btn-text" type="button" data-switch-store>Change branch</button>';
      mc.insertBefore(note, mc.firstChild);
    }
    watchOrders();
    try { var fl = sessionStorage.getItem("venco:m:flash"); if (fl) { sessionStorage.removeItem("venco:m:flash"); setTimeout(function () { toast(fl, 3600); }, 250); } } catch (e) {}
    bellMenu(app.querySelector("[data-bell]"));
  }
  /* ---------- notification bell dropdown ----------
     The bell opens the latest notifications in place; "View all" goes to notifications.html. Opening an item
     marks it read; "Mark all read" clears the badge. Refreshes live while open. */
  var BELL_IC = { order: "orders", stock: "stock", review: "star", payout: "wallet" };
  function bellMenu(btn) {
    if (!btn) return;
    var wrap = btn.parentNode, panel = null, tab = "all";
    function group(t) { var d0 = new Date(); d0.setHours(0, 0, 0, 0); return t >= d0.getTime() ? "Today" : "Earlier"; }
    function paint() {
      if (!panel) return;
      var all = notifications(), unread = all.filter(function (n) { return n.unread; }), pool = tab === "unread" ? unread : all;
      var sum = ordersSummary(pool), rest = pool.filter(function (n) { return n.kind !== "order"; }).slice(0, 8), last = "", body = "";
      rest.forEach(function (n) { var g = group(n.at); if (g !== last) { body += '<div class="nd-grp">' + g + "</div>"; last = g; } body += notifRow(n); });
      panel.innerHTML =
        '<div class="nd-h"><b>Notifications' + (unread.length ? '<span class="nd-n">' + unread.length + "</span>" : "") + '</b><span class="nd-acts"><button type="button" class="nd-mark" data-nd-mark' + (unread.length ? "" : " disabled") + ' data-tip="Mark all as read" aria-label="Mark all as read">' + icon("check") + '</button><a class="nd-mark" href="settings.html#notifications" data-tip="Notification settings" aria-label="Notification settings">' + icon("gear") + "</a></span></div>" +
        '<div class="nd-tabs" role="tablist"><button type="button" role="tab" data-nd-tab="all" aria-selected="' + (tab === "all") + '">All</button><button type="button" role="tab" data-nd-tab="unread" aria-selected="' + (tab === "unread") + '">Unread' + (unread.length ? "<span>" + unread.length + "</span>" : "") + "</button></div>" +
        '<div class="nd-list">' + sum + (body || (!sum ? '<div class="nd-empty">' + icon("bell") + "<b>" + (tab === "unread" ? "You’re all caught up" : "No notifications yet") + "</b><small>New orders, stock alerts, reviews and payouts show up here.</small></div>" : "")) + "</div>" +
        '<a class="nd-all" href="notifications.html">View all notifications' + icon("chev") + "</a>";
    }
    function open() {
      if (panel) return;
      panel = document.createElement("div"); panel.className = "nd"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Notifications");
      wrap.appendChild(panel); paint(); btn.setAttribute("aria-expanded", "true"); document.body.classList.add("nd-open");
      void panel.offsetWidth; panel.classList.add("on");
      var first = panel.querySelector(".nt-sum, .nt-row, .nd-all"); if (first) first.focus({ preventScroll: true });
    }
    function close(focusBtn) {
      if (!panel) return; var p = panel; panel = null; btn.setAttribute("aria-expanded", "false"); document.body.classList.remove("nd-open");
      p.classList.remove("on"); setTimeout(function () { p.remove(); }, 160); if (focusBtn) btn.focus();
    }
    btn.addEventListener("click", function (e) { e.stopPropagation(); panel ? close() : open(); });
    wrap.addEventListener("click", function (e) {
      if (!panel || !panel.contains(e.target)) return;
      var t = e.target.closest("[data-nd-tab]"); if (t) { tab = t.dataset.ndTab; paint(); return; }
      if (e.target.closest("[data-nd-mark]")) { markSeen(); paintCounts(); paint(); toast("<b>All caught up</b> · notifications marked as read"); return; }
      var it = e.target.closest("[data-nk]"); if (it) markRead(it.dataset.nk);
    });
    // clicks inside the panel re-render it, detaching the target — only a click on a connected element outside closes it
    document.addEventListener("click", function (e) { if (panel && e.target.isConnected && !wrap.contains(e.target)) close(); });
    document.addEventListener("keydown", function (e) {
      if (!panel) return;
      if (e.key === "Escape") { e.stopPropagation(); close(true); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        var its = [].slice.call(panel.querySelectorAll(".nt-sum, .nt-row, .nd-all")), i = its.indexOf(document.activeElement);
        if (its.length) { e.preventDefault(); its[(i + (e.key === "ArrowDown" ? 1 : -1) + its.length) % its.length].focus(); }
      }
    }, true);
    ["m:orders", "m:notifications", "m:reviews", "m:wallet", "catalog:change"].forEach(function (ev) { document.addEventListener(ev, paint); });
    setInterval(function () { if (panel) paint(); }, 15000);   // keep "x min ago" fresh
  }
  /* ---------- stacked tables on phones ----------
     A table.tbl.m-stack becomes one row per record at ≤560px: the main cell (data-stack-main, default 0) on the left,
     the value cell (data-stack-val, default the last) on the right, the rest as a labelled line underneath.
     Cells are labelled from the header here; the layout itself is CSS. */
  function stackTables() {
    document.querySelectorAll("table.tbl.m-stack").forEach(function (t) {
      var hs = [].map.call(t.querySelectorAll("thead th"), function (th) { return th.textContent.trim(); });
      var main = +(t.dataset.stackMain || 0), val = t.dataset.stackVal != null ? +t.dataset.stackVal : hs.length - 1;
      t.querySelectorAll("tbody tr").forEach(function (tr) {
        if (tr.dataset.st === String(tr.children.length)) return;
        tr.dataset.st = tr.children.length;
        [].forEach.call(tr.children, function (td, i) {
          if (td.colSpan > 1) { td.classList.add("st-full"); return; }
          td.classList.toggle("st-main", i === main); td.classList.toggle("st-val", i === val && i !== main);
          if (hs[i] && i !== main && i !== val) td.dataset.label = hs[i];
        });
      });
    });
  }
  // order alerts tick every second and tooltips/toasts come and go: those changes never need a re-scan
  function noise(recs) { return recs.every(function (r) { var t = r.target.nodeType === 1 ? r.target : r.target.parentElement; return t && t.closest && t.closest(".op-stack, .m-tip, .m-toast, .ac-tip, .ac-ov"); }); }
  var stT; new MutationObserver(function (recs) { if (noise(recs)) return; clearTimeout(stT); stT = setTimeout(stackTables, 0); }).observe(document.documentElement, { childList: true, subtree: true });
  function paintCounts() {
    var c = counts();
    document.querySelectorAll("[data-count]").forEach(function (el) {
      var n = c[el.dataset.count] || 0;
      if (el.textContent !== String(n)) el.textContent = n;     // only touch the DOM when a count changes
      if (el.hidden !== !n) el.hidden = !n;
    });
    document.querySelectorAll("[data-bell]").forEach(function (b) { b.setAttribute("aria-label", "Notifications" + (c.notif ? " · " + c.notif + " unread" : "")); });
    // collapsed groups show the sum of what's inside
    document.querySelectorAll(".m-grp").forEach(function (g) {
      var sum = 0; g.querySelectorAll(".m-grp-b [data-count]").forEach(function (el) { sum += c[el.dataset.count] || 0; });
      var b = g.querySelector(".grp-sum"); if (!b) return;
      if (b.textContent !== String(sum)) b.textContent = sum; if (b.hidden !== !sum) b.hidden = !sum;
    });
  }
  document.addEventListener("click", function (e) {
    var h = e.target.closest && e.target.closest(".m-grp-h"); if (!h) return;
    var g = h.parentNode, open = !g.classList.contains("open");
    if (open) document.querySelectorAll(".m-grp.open").forEach(function (x) { if (x !== g) { x.classList.remove("open"); x.querySelector(".m-grp-h").setAttribute("aria-expanded", "false"); } });
    g.classList.toggle("open", open); h.setAttribute("aria-expanded", open); write("venco:m:nav1", open ? g.dataset.grp : null);
  });


  function allStatus() {
    var ids = branchIds(), open = ids.filter(function (b) { return branchStatus(b) === "open"; }).length;
    return '<span class="st-pill ' + (open ? "on" : "off") + '"><i class="m-dot' + (open ? "" : " off") + '"></i>' + open + " of " + ids.length + ' open</span><span class="wh">All branches</span>';
  }
  function switchStore() {
    var cur = sid(), ids = branchIds(), multi = ids.length > 1, owner = isOwner(), inBiz = !!biz();
    function brRow(b) {
      var set = settings(b), n = rawOrders(b).filter(function (o) { return o.status === "new"; }).length, here = !isAll() && b === cur;
      return '<button class="opt-m" role="radio" aria-checked="' + here + '" data-branch="' + b + '"><span class="prod-cell"><span class="th br-ic">' + icon("pin") + "</span><span><b>" + esc(branchLabel(b)) + (b === mainBranch(b) ? ' <span class="muted small">· main</span>' : "") + '</b><span class="sub">' + ({ open: "Open", paused: "Paused", review: "In review", closed: "Closed" })[branchStatus(b)] + (n ? " · " + n + " waiting" : "") + '</span></span></span><span class="rd"></span></button>';
    }
    // single-store owners can start a second location from here (Branches, released 17 Oct 2026)
    var SOON_BRANCH = '<a class="sw-add" href="branches.html?add=1">' + icon("plus") + '<span><b>Add a branch</b><small>Run another location under the same business</small></span></a>';
    var branchesHtml = multi ? '<div class="field" style="margin-bottom:16px"><span class="lbl">' + esc(bizName()) + (owner ? " branches" : " · your branches") + "</span>" +
      '<div class="opt-list">' + (!owner ? "" : '<button class="opt-m" role="radio" aria-checked="' + isAll() + '" data-branch="all"><span class="prod-cell"><span class="th br-ic all">' + icon("stores") + "</span><span><b>All branches</b><span class=\"sub\">Sales, orders and reviews added up · " + ids.length + " branches</span></span></span><span class=\"rd\"></span></button>") +
      ids.map(brRow).join("") + "</div>" + (owner ? '<a class="btn-text sw-manage" href="branches.html">' + icon("sliders") + "Manage branches</a>" : "") + "</div>" : "";
    // What a merchant sees: their own store (or their branches) and who they're signed in as.
    // The store and role switcher is a prototype tool, shown only with ?dev=1 (kept for this browser session).
    try { if (/[?&]dev=1\b/.test(location.search)) sessionStorage.setItem("venco:m:dev", "1"); } catch (e) {}
    var dev = false; try { dev = sessionStorage.getItem("venco:m:dev") === "1"; } catch (e) {}
    var me = esc(user()) + " · " + esc(role());
    // Testing: every newly registered store can also open the demo Unilever Store (and get back to its own store from there)
    function testRow() {
      if (!DEMO) return "";
      var TEST = "unilever", ses = read("venco:m:session", null) || {}, accs = read("venco:m:accounts", {}) || {}, acc = ses.acct ? accs[String(ses.acct).toLowerCase()] : null, own = acc && acc.sid;
      var target = cur !== TEST ? TEST : own && own !== TEST && STORES[own] ? own : null;
      if (!target || !STORES[target]) return "";
      var t = STORES[target], back = target !== TEST;
      return '<span class="sw-test-h">' + (back ? "Your registered store" : "Test store") + '</span><button type="button" class="sw-test" data-test-store="' + target + '"><span class="th">' + logoImg(t) + '</span><span class="t"><b>' + esc(t.name) + "</b><small>" + (back ? "Go back to your own store" : "Demo store with sample orders and products, for testing") + '</small></span><span class="go">' + icon("chev") + "</span></button>";
    }
    if (!dev) {
      var st0 = store(), set0 = settings();
      var paused0 = !!(set0.pauseUntil && new Date(set0.pauseUntil).getTime() > Date.now()), v0 = verify();
      var pk = v0.status !== "approved" ? "rev" : !st0.open ? "off" : paused0 ? "paused" : "on", pl = v0.status !== "approved" ? V_LABEL[v0.status] : !st0.open ? "Closed" : paused0 ? "Paused" : "Open";
      var here = '<div class="sw-cur"><span class="th">' + logoImg(st0) + '</span><span class="t"><b>' + esc(st0.name) + "</b><small>" + esc([st0.cat, st0.area].filter(Boolean).join(" · ")) + '</small></span><span class="sw-pill ' + pk + '"><i></i>' + esc(pl) + "</span></div>";
      var m = modal('<div class="m-modal-h"><div><h2>' + (multi ? "Switch branch" : "Your store") + "</h2><p>Signed in as " + me + "</p></div>" + '<button class="m-x" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
        (multi ? branchesHtml : here + (owner ? SOON_BRANCH : "")) + testRow(), "sw-modal");
      m.addEventListener("click", function (e) {
        var ts = e.target.closest("[data-test-store]"); if (ts) { leaveCheck(function () { write("venco:m:store", ts.dataset.testStore); write("venco:m:scope", "branch"); location.href = "dashboard.html"; }); return; }
        var br = e.target.closest("[data-branch]"); if (br) leaveCheck(function () { if (br.dataset.branch === "all") setScope("all"); else setScope("branch", br.dataset.branch); location.reload(); });
      });
      return;
    }
    var m = modal('<div class="m-modal-h"><div><h2>' + (multi ? "Switch branch or role" : "Switch store or role") + "</h2><p>" + (multi ? "Pick a branch, or see all of them together." : "See the portal as another store or team member.") + "</p></div>" + '<button class="m-x" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      (inBiz ? (function () {
        var staff = (settings().staff || []).filter(function (x) { return x.active !== false && x.role !== "Rider"; });
        return '<div class="field" style="margin-bottom:16px"><label class="lbl" for="swMember">Signed in as</label><select class="select" id="swMember" data-member>' + staff.map(function (x, i) {
          var acc = x.role === "Owner" || !(x.branches || []).length ? "All branches" : x.branches.map(branchLabel).join(", ");
          return '<option value="' + i + '"' + (x.name === user() ? " selected" : "") + ">" + esc(x.name) + " · " + esc(x.role) + " · " + esc(acc) + "</option>";
        }).join("") + '</select><span class="hint">Their role and branch access apply.</span></div>';
      })() : '<div class="field" style="margin-bottom:16px"><span class="lbl">Signed in as</span><div class="seg" data-role-seg>' + ROLES.map(function (r) { return '<button type="button" data-role="' + r + '" aria-pressed="' + (r === role()) + '">' + r + "</button>"; }).join("") + '</div><span class="hint">Only the Owner can see the wallet, balance and payouts.</span></div>') +
      branchesHtml + (multi ? '<span class="lbl" style="display:block;margin-bottom:8px">Sign in as another store</span>' : "") +
      '<div class="opt-list">' + Object.keys(STORES).filter(function (k) { return !STORES[k].branchOnly && !(multi && ids.indexOf(k) > -1); }).map(function (k) {
        var s = STORES[k];
        return '<button class="opt-m" role="radio" aria-checked="' + (k === cur) + '" data-store="' + k + '"><span class="prod-cell"><span class="th">' + logoImg(s) + "</span><span><b>" + esc(s.name) + '</b><span class="sub">' + esc(s.cat) + " · " + esc(s.area) + '</span></span></span><span class="rd"></span></button>';
      }).join("") + "</div>");
    m.addEventListener("click", function (e) {
      var b = e.target.closest("[data-store]"); if (b) leaveCheck(function () { write("venco:m:store", b.dataset.store); write("venco:m:scope", "branch"); location.reload(); });
      var br = e.target.closest("[data-branch]"); if (br) leaveCheck(function () { if (br.dataset.branch === "all") setScope("all"); else setScope("branch", br.dataset.branch); location.reload(); });
      var r = e.target.closest("[data-role]"); if (r) { setRole(r.dataset.role); location.reload(); }
    });
    var mem = m.querySelector("[data-member]");
    if (mem) mem.addEventListener("change", function () {
      var x = (settings().staff || []).filter(function (y) { return y.active !== false && y.role !== "Rider"; })[+this.value]; if (!x) return;
      signInAs(x); location.reload();
    });
  }

  /* ---------- live order alerts ----------
     Every order still waiting for an answer keeps its pop-up, on every page, until it's accepted, rejected or
     dismissed (dismissals last for this browser session). Handling an order anywhere closes its pop-up. */
  var knownNew = null, POP_OFF = /(^|\/)(onboarding|export|receipt)\.html$/, POP_DISMISS = "venco:m:popDismissed";
  function popDismissed() { try { return JSON.parse(sessionStorage.getItem(POP_DISMISS) || "[]"); } catch (e) { return []; } }
  function popDismiss(id) { var d = popDismissed(); if (d.indexOf(id) < 0) d.push(id); try { sessionStorage.setItem(POP_DISMISS, JSON.stringify(d.slice(-80))); } catch (e) {} }
  // how many full pop-ups fit: 3 on desktop, 1 on tablets and phones (the rest fold into the "+N more" card)
  // as many pop-ups as fit on screen (up to 3; 1 on phones), leaving room for the "+N more" card; the rest fold into it
  function popMax() {
    if (window.matchMedia && matchMedia("(max-width: 900px)").matches) return 1;
    var mini = settings().notify.orderStyle === "toast", card = mini ? 96 : 212, room = innerHeight - 96 - 76;
    return Math.max(1, Math.min(3, Math.floor(room / (card + 10))));
  }
  function pendingNew() { return orders().filter(function (o) { return o.status === "new"; }); }
  function popWanted(list) {
    var here = /order\.html$/.test(location.pathname) ? new URLSearchParams(location.search).get("id") : null, d = popDismissed();
    return list.filter(function (o) { return d.indexOf(o.id) < 0 && o.id !== here; });
  }
  function watchOrders() {
    if (EMBED) return;
    if (POP_OFF.test(location.pathname)) return;
    knownNew = pendingNew().map(function (o) { return o.id; });
    function on() { return settings().notify.newOrder !== false; }
    function check() {
      demoTick();
      var now = pendingNew();
      var fresh = now.filter(function (o) { return knownNew.indexOf(o.id) === -1; });
      knownNew = now.map(function (o) { return o.id; });
      paintCounts();
      // close pop-ups for orders that were answered elsewhere
      if (popWrap) popWrap.querySelectorAll(".op[data-op]:not([data-test])").forEach(function (el) { if (!now.some(function (o) { return o.id === el.dataset.op; }) && el._close) el._close(true); });
      if (fresh.length) {
        if (on()) popWanted(fresh).slice(0, popMax()).reverse().forEach(function (x) { orderPop(x); });
        if (settings().notify.sound) chime();
        emit("m:orders");
      }
      popMore();
    }
    // bring back the pop-ups for orders still waiting (newest on top, no sound — they aren't new)
    if (on()) popWanted(pendingNew()).slice(0, popMax()).reverse().forEach(function (x) { orderPop(x, { restore: true }); });
    popMore();
    window.addEventListener("storage", function (e) { if (e.key === "venco:orders" || (e.key || "").indexOf("venco:m:seed:") === 0) check(); });
    document.addEventListener("orders:change", check);
    document.addEventListener("m:orders", function () { setTimeout(check, 0); });
    setInterval(check, 3000);
  }
  // "+N more waiting" card under the stack, so nothing is hidden silently
  function popMore() {
    if (!popWrap && !pendingNew().length) return;
    popStack();
    // a slot freed up: move the next waiting order into the stack
    if (settings().notify.newOrder !== false) {
      var liveEls = [].slice.call(popWrap.querySelectorAll(".op[data-op]:not(.out):not([data-test])"));
      liveEls.slice(popMax()).forEach(function (el) { el.remove(); });   // screen got shorter: fold extras into "+N more" (not dismissed)
      var live = popWrap.querySelectorAll(".op[data-op]:not(.out)").length;
      popWanted(pendingNew()).filter(function (o) { return !popWrap.querySelector('.op[data-op="' + o.id + '"]'); }).slice(0, Math.max(0, popMax() - live)).forEach(function (o) { orderPop(o, { restore: true, append: true }); });
    }
    // dismissed pop-ups fold into this card too; it stays until every new order is accepted or rejected
    var here = /order\.html$/.test(location.pathname) ? new URLSearchParams(location.search).get("id") : null;
    var shown = popWrap.querySelectorAll(".op[data-op]:not([data-test]):not(.out)").length;
    var waiting = settings().notify.newOrder !== false ? pendingNew().filter(function (o) { return o.id !== here; }).length : 0;
    var n = waiting - shown, card = popWrap.querySelector(".op-rest");
    if (!card) card = document.querySelector(".op-rest");
    if (n <= 0) { popWrap.classList.remove("solo"); setTimeout(liftToasts, 300); if (card) { card.classList.add("out"); setTimeout(function () { if (card.classList.contains("out")) card.remove(); }, 220); } return; }
    if (!card) { card = document.createElement("a"); card.className = "op-rest"; card.href = "orders.html?tab=new"; card.draggable = false; }
    // phones: with no pop-up open, the card docks at the top of the page instead of floating over it
    var dock = null;   // it always floats (bottom on phones, bottom-right on desktop) instead of docking into the page
    if (dock && card.parentNode !== dock) { card.classList.add("docked"); dock.insertBefore(card, dock.firstChild); }
    else if (!dock && card.parentNode !== popWrap) { card.classList.remove("docked"); popWrap.appendChild(card); }
    card.classList.remove("out");
    popWrap.classList.toggle("solo", !shown && !dock); setTimeout(liftToasts, 0);   // desktop: a lone card waits bottom-right, out of the way
    var html = '<span class="op-rest-n">' + (shown ? "+" : "") + n + "</span><span><b>" + n + (shown ? " more" : "") + " new order" + (n === 1 ? "" : "s") + "</b><small>Waiting for you to accept</small></span>" + icon("chev");
    if (card.innerHTML !== html) card.innerHTML = html;
  }

  /* ---------- demo feed ----------
     Prototype only: while the store is open, a resident order arrives every 40–90 s (never more than 5 waiting),
     so the live alerts can be seen working. Settings → Notifications → "Demo orders" turns it off. */
  var DEMO_NEXT = "venco:m:demoNext", DEMO_SEQ = "venco:m:demoSeq";
  function demoTick() {
    var st = settings(); if (!DEMO || st.notify.demoFeed === false || st.open === false) return;
    var now = Date.now(), next = +read(DEMO_NEXT, 0);
    if (!next || next - now > 120000) { write(DEMO_NEXT, now + 15000); return; }
    if (now < next) return;
    write(DEMO_NEXT, now + 40000 + Math.floor(Math.random() * 50000));
    if (pendingNew().length < 5) demoOrder();
  }
  function demoOrder() {
    var bs = (isAll() ? branchIds() : [sid()]).filter(function (b) { return branchStatus(b) === "open"; }); if (!bs.length) return null;
    var s = bs[Math.floor(Math.random() * bs.length)], prods = products(s).filter(function (p) { return p.available; }); if (!prods.length) return null;
    seedOrders(s);
    var key = "venco:m:seed:" + s, box = read(key, { v: 3, orders: [] }), now = Date.now();
    var n = 1 + Math.floor(Math.random() * 3), lines = [], used = {};
    for (var j = 0; j < n; j++) { var p = prods[Math.floor(Math.random() * prods.length)]; if (used[p.id]) continue; used[p.id] = 1; lines.push({ id: p.id, qty: 1 + Math.floor(Math.random() * 2), name: p.name, price: p.price }); }
    var sub = lines.reduce(function (a, l) { return a + l.qty * l.price; }, 0), c = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)], bE = branchEstates(s);
    if (bE) c = [c[0], c[1], bE[Math.floor(Math.random() * bE.length)]];
    var seq = +read(DEMO_SEQ, 2000) + 1; write(DEMO_SEQ, seq);
    var o = { id: "VE-" + String(seq).padStart(5, "0"), sid: s, at: now, seed: true, demo: true, lines: lines,
      totals: { subtotal: sub, delivery: 1800, service: 800, discount: 0, total: sub + 2600, count: lines.reduce(function (a, l) { return a + l.qty; }, 0) },
      payment: "Venco Wallet", customer: { name: c[0], unit: c[1], estate: c[2], phone: "080" + Math.floor(10000000 + Math.random() * 89999999) },
      address: { title: c[1], sub: c[2] + ", Lagos" }, code: String(1000 + Math.floor(Math.random() * 9000)),
      status: "new", history: [{ status: "new", at: now }], rider: null, scheduled: !!(STORES[s] && STORES[s].scheduled) || Math.random() < .25 };
    box.orders.unshift(o); write(key, box);
    return o;
  }
  /* ---------- new-order pop-up ----------
     Slides in top-right (full-width on phones), stacks up to 3 (the rest fold into a "+N more" card) and counts down the response window. */
  var popWrap = null, POP_SLA = 5 * 60000;
  // when order alerts sit at the bottom (sticky-toast style, or a lone "N new orders" card), other toasts stack above them
  /* ---------- floating alerts: draggable, smart snap, no overlaps ----------
     New-order cards (the whole stack) and toasts can be dragged anywhere; on release they glide to the nearest of six
     snap spots in the content area (top/bottom × left/centre/right; top/bottom only on phones) and remember it.
     Double-click an alert to put it back where it started. A toast never sits on top of the order cards: when they
     share a spot, it stacks just beside them. */
  var FLOAT_KEY = { op: "venco:m:float:op", toast: "venco:m:float:toast" };
  function fNarrow() { return innerWidth <= 900; }
  // bars docked at the bottom of a page that floating alerts must never cover
  var FLOAT_AVOID = ".actbar, .dirty-bar, .ag-dock, .nav-f, .vt-chip, [data-float-avoid]";
  function fBounds() {
    var side = document.querySelector(".m-side"), top = document.querySelector(".m-top"), bar = document.querySelector(".m-tabbar");
    var B = { l: 16, r: innerWidth - 16, t: 16, b: innerHeight - 16 };
    if (side && !fNarrow()) { var sr = side.getBoundingClientRect(); if (sr.width && sr.right < innerWidth / 2) B.l = sr.right + 16; }
    if (top) B.t = Math.max(B.t, top.getBoundingClientRect().bottom + 10);
    if (bar && fNarrow() && getComputedStyle(bar).display !== "none") B.b = Math.min(B.b, bar.getBoundingClientRect().top - 10);
    // page action bars docked at the bottom (product save bar, unsaved-changes bar, agreement dock): alerts sit above them
    document.querySelectorAll(FLOAT_AVOID).forEach(function (x) {
      if (x.hidden || x.closest(".op-stack") || getComputedStyle(x).display === "none") return; var r = x.getBoundingClientRect();
      if (r.height && r.bottom >= B.b - 40 && r.top < innerHeight && r.right > B.l && r.left < B.r) B.b = Math.min(B.b, r.top - 10);   // B.b already sits above the phone tab bar
    });
    return B;
  }
  function fAnchor(kind) { if (fNarrow()) return "bc"; return read(FLOAT_KEY[kind], null); }   // phones: always bottom centre, above the tab bar
  function fPos(a, w, h, B) { B = B || fBounds(); return { x: a[1] === "l" ? B.l : a[1] === "r" ? B.r - w : Math.round((B.l + B.r - w) / 2), y: a[0] === "t" ? B.t : B.b - h }; }
  function fApply(el, a, off) {
    if (!fNarrow()) { el.style.left = "0px"; el.style.right = "auto"; }   // measure at its natural width, not squeezed against an edge
    var B = fBounds(), w = fNarrow() ? B.r - B.l : el.offsetWidth, p = fPos(a, w, el.offsetHeight, B);   // offset sizes ignore the show/hide transform
    el.style.left = p.x + "px"; el.style.right = "auto";
    el.style.top = a[0] === "t" ? B.t + (off || 0) + "px" : "auto";
    el.style.bottom = a[0] === "b" ? innerHeight - B.b + (off || 0) + "px" : "auto";
    if (fNarrow()) el.style.width = w + "px"; else if (el === popWrap) el.style.width = "";
    el.dataset.anchor = a;
  }
  function fReset(el) { ["left", "right", "top", "bottom", "width", "transition"].forEach(function (k) { el.style[k] = ""; }); delete el.dataset.anchor; }
  function fGuess(r) { return (r.top + r.height / 2 < innerHeight / 2 ? "t" : "b") + (r.left + r.width / 2 < innerWidth / 3 ? "l" : r.left + r.width / 2 > innerWidth * 2 / 3 ? "r" : "c"); }
  function fNearest(cx, cy, w, h) {
    var B = fBounds(), list = fNarrow() ? ["tc", "bc"] : ["tl", "tc", "tr", "bl", "bc", "br"], best = null, bd = Infinity;
    list.forEach(function (a) { var p = fPos(a, fNarrow() ? B.r - B.l : w, h, B), d = Math.hypot(p.x + w / 2 - cx, p.y + h / 2 - cy); if (d < bd) { bd = d; best = a; } });
    return best;
  }
  function fLayer(w, h) {
    var B = fBounds(), L = document.createElement("div"); L.className = "snap-layer";
    (fNarrow() ? ["tc", "bc"] : ["tl", "tc", "tr", "bl", "bc", "br"]).forEach(function (a) {
      var ww = fNarrow() ? B.r - B.l : w, p = fPos(a, ww, h, B), t = document.createElement("i"); t.className = "snap-t"; t.dataset.a = a;
      t.style.cssText = "left:" + p.x + "px;top:" + p.y + "px;width:" + ww + "px;height:" + h + "px"; L.appendChild(t);
    });
    document.body.appendChild(L); return L;
  }
  var toastHold = false;
  function fDraggable(el, kind) {
    if (el.dataset.drag) return; el.dataset.drag = "1";
    el.addEventListener("pointerdown", function (e) {
      // controls keep their own clicks; the "N new orders" card is itself a link, so it can be dragged (a plain click still opens Orders)
      var ctl = e.target.closest("a, button, input, select, textarea, label");
      if (e.button !== 0 || (ctl && !ctl.classList.contains("op-rest"))) return;
      var r0 = el.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, moved = false, layer = null, best = null;
      function mv(ev) {
        var dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        if (!moved) {
          moved = true; el.classList.add("dragging"); document.body.classList.add("float-drag");
          el.style.transition = "none"; el.style.left = r0.left + "px"; el.style.top = r0.top + "px"; el.style.right = "auto"; el.style.bottom = "auto";
          layer = fLayer(r0.width, r0.height); if (kind === "toast") { toastHold = true; clearTimeout(tT); }
        }
        ev.preventDefault();
        el.style.left = r0.left + dx + "px"; el.style.top = r0.top + dy + "px";
        best = fNearest(r0.left + dx + r0.width / 2, r0.top + dy + r0.height / 2, r0.width, r0.height);
        [].forEach.call(layer.children, function (t) { t.classList.toggle("on", t.dataset.a === best); });
      }
      function up() {
        document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
        if (!moved) return;
        el.classList.remove("dragging"); document.body.classList.remove("float-drag"); if (layer) layer.remove();
        write(FLOAT_KEY[kind], best);
        var B = fBounds(), w = fNarrow() ? B.r - B.l : r0.width, p = fPos(best, w, r0.height, B);
        el.style.transition = "left .3s cubic-bezier(.2,.8,.2,1), top .3s cubic-bezier(.2,.8,.2,1)"; el.style.left = p.x + "px"; el.style.top = p.y + "px";
        setTimeout(function () { el.style.transition = ""; fApply(el, best); if (kind === "toast") { toastHold = false; tT = setTimeout(function () { if (tEl) tEl.classList.remove("on"); }, 1800); } liftToasts(); }, 320);
        // the click that ends a drag shouldn't open anything
        function stop(ev) { ev.stopPropagation(); ev.preventDefault(); el.removeEventListener("click", stop, true); }
        el.addEventListener("click", stop, true); setTimeout(function () { el.removeEventListener("click", stop, true); }, 400);   // never swallow a later, real click
      }
      document.addEventListener("pointermove", mv, { passive: false }); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
    });
    el.addEventListener("dragstart", function (e) { if (e.target.closest && e.target.closest(".op-rest, img")) e.preventDefault(); });   // no native link/image drag ghost
    el.addEventListener("dblclick", function (e) { var c = e.target.closest("a, button"); if (c && !c.classList.contains("op-rest")) return; e.preventDefault(); try { localStorage.removeItem(FLOAT_KEY[kind]); } catch (x) {} fReset(el); liftToasts(); });
  }
  // keeps the order stack on its chosen spot and the toast clear of it (name kept for existing callers)
  function liftToasts() {
    document.documentElement.style.setProperty("--op-lift", "0px");
    var opOn = popWrap && popWrap.isConnected && popWrap.children.length && getComputedStyle(popWrap).opacity !== "0";
    if (popWrap && popWrap.isConnected) { var oa = fAnchor("op");
      // bottom-docked by default (compact toasts, the lone "N new orders" card): place it too, so it clears save bars
      if (!oa && (popWrap.classList.contains("mini") || popWrap.classList.contains("solo")) && document.querySelector(FLOAT_AVOID)) oa = fNarrow() ? "bc" : "br";
      if (oa) fApply(popWrap, oa); else if (popWrap.dataset.anchor) fReset(popWrap); fDraggable(popWrap, "op"); }
    if (!tEl) return;
    fDraggable(tEl, "toast");
    var mine = fAnchor("toast") || (fNarrow() ? "bc" : "br");
    tEl.style.transition = "none"; fApply(tEl, mine, 0);
    if (opOn) {
      var o = popWrap.getBoundingClientRect(), B = fBounds(), tl = parseFloat(tEl.style.left) || 0, tt = tEl.style.top !== "auto" ? parseFloat(tEl.style.top) : B.b - tEl.offsetHeight;
      var t = { left: tl, right: tl + tEl.offsetWidth, top: tt, bottom: tt + tEl.offsetHeight };
      var hit = !(t.right < o.left || t.left > o.right || t.bottom < o.top || t.top > o.bottom);
      if (hit) fApply(tEl, mine, mine[0] === "t" ? o.bottom - B.t + 10 : B.b - o.top + 10);
    }
    void tEl.offsetWidth; tEl.style.transition = "";
  }
  var popRz = 0; window.addEventListener("resize", function () { liftToasts(); clearTimeout(popRz); popRz = setTimeout(function () { if (popWrap) { popMore(); liftToasts(); } }, 200); });
  // …and when one of those bars appears, disappears or changes size (e.g. "Unsaved changes" sliding in), re-place the
  // alerts straight away. Also lifts the order stack out of the way when it sits at the bottom by default (phones).
  var fSig = "", fMoRaf = 0;
  function fAvoidSig() { return [].map.call(document.querySelectorAll(FLOAT_AVOID), function (x) { if (x.hidden || x.closest(".op-stack")) return "-"; var r = x.getBoundingClientRect(); return r.height ? Math.round(r.top) + ":" + Math.round(r.height) : "-"; }).join("|"); }
  function fWatch(recs) {
    if ((recs && noise(recs)) || fMoRaf || !document.body || document.body.classList.contains("float-drag")) return;
    fMoRaf = setTimeout(function () { fMoRaf = 0; var sg = fAvoidSig(); if (sg !== fSig) { fSig = sg; liftToasts(); } setTimeout(function () { var s2 = fAvoidSig(); if (s2 !== fSig) { fSig = s2; liftToasts(); } }, 260); }, 30);   // once now, once after a bar's slide-in
  }
  if (window.MutationObserver) new MutationObserver(fWatch).observe(document.documentElement, { attributes: true, attributeFilter: ["hidden", "class", "style"], childList: true, subtree: true });
  // sticky bars move in and out of the bottom edge as the page scrolls, so bottom-placed alerts follow them
  var fScrollRaf = 0;
  window.addEventListener("scroll", function () { if (fScrollRaf || document.body.classList.contains("float-drag")) return; fScrollRaf = requestAnimationFrame(function () { fScrollRaf = 0; if ((fAnchor("op") || "")[0] === "b" || (fAnchor("toast") || "")[0] === "b" || (popWrap && (popWrap.dataset.anchor || "")[0] === "b")) liftToasts(); }); }, { passive: true });
  function popStack() { if (!popWrap) { popWrap = document.createElement("div"); popWrap.className = "op-stack"; popWrap.setAttribute("aria-live", "assertive"); document.body.appendChild(popWrap); } return popWrap; }
  function orderPop(o, opts) {
    opts = opts || {};
    popStack();
    if (popWrap.querySelector('.op[data-op="' + o.id + '"]:not(.out)') && !opts.test) return;
    var lines = (o.lines || []).filter(function (l) { return !l.unavailable; }), thumbs = lines.slice(0, 3).map(function (l) { var p = product(l.id); return '<span class="op-th">' + (p && p.src ? '<img src="' + esc(p.src) + '" alt="">' : "") + (l.qty > 1 ? "<i>" + l.qty + "×</i>" : "") + "</span>"; }).join("");
    var more = lines.length > 3 ? '<span class="op-more">+' + (lines.length - 3) + "</span>" : "", sched = isScheduled(o), sl = slotOf(o), SLA = slaMs(o);
    // Settings → Notifications → "How new orders appear": the full pop-up card, or a compact sticky toast
    var mini = settings().notify.orderStyle === "toast";
    popWrap.classList.toggle("mini", mini);
    var el = document.createElement("div"); el.className = "op" + (mini ? " mini" : ""); el.setAttribute("role", "alertdialog"); el.setAttribute("aria-label", "New order " + o.id); el.dataset.op = o.id; if (opts.test) el.dataset.test = "1";
    el.innerHTML = mini ?
      // compact toast: label + countdown, order number + amount, customer + estate; View on the right
      '<div class="op-m"><div class="op-mt"><span class="op-meb"><span class="k"><i class="op-pulse"></i>New order' + (opts.test ? '<em>Test</em>' : "") + '</span><span class="op-left"></span><span class="op-when" hidden>Just now</span></span>' +
        '<b><span class="id">' + esc(o.id) + '</span><span class="amt">' + naira(o.totals.subtotal) + "</span></b>" +
        '<small>' + esc(o.customer.name) + (isAll() && o.sid ? " · " + esc(branchLabel(o.sid)) : whereOf(o) ? " · " + esc(whereOf(o)) : "") + '</small></div>' +
        '<a class="op-mv" href="order.html?id=' + encodeURIComponent(o.id) + '" data-op-view>View</a><button type="button" class="op-x" data-op-x aria-label="Dismiss">' + icon("x") + '</button></div><div class="op-timer"><i></i></div>' :
      '<div class="op-h"><span class="op-eb"><i class="op-pulse"></i>New order' + (opts.test ? ' <em>Test</em>' : "") + '</span><span class="op-when">Just now</span><button type="button" class="op-x" data-op-x aria-label="Dismiss">' + icon("x") + "</button></div>" +
      '<div class="op-b"><div class="op-top"><div><b class="op-id">' + esc(o.id) + '</b><span class="op-who">' + esc(o.customer.name) + " · " + esc(whereOf(o)) + (isAll() && o.sid ? ' · <b class="op-br">' + esc(branchLabel(o.sid)) + " branch</b>" : "") + '</span></div><div class="op-amt"><b>' + naira(o.totals.subtotal) + "</b><small>" + o.totals.count + " item" + (o.totals.count === 1 ? "" : "s") + "</small></div></div>" +
        '<div class="op-items">' + thumbs + more + '<span class="op-tag' + (sched ? " sched" : "") + '">' + (isPickup(o) ? icon("store") + "Pickup" : icon(sched ? "clock" : "bolt") + (sl ? esc(sl.label) : "Swift delivery")) + "</span>" + (o.customer.relay ? '<span class="op-tag own">' + icon("store") + "Store delivery</span>" : "") + "</div></div>" +
      '<div class="op-timer"><i></i></div>' +
      '<div class="op-f"><span class="op-left">' + (SLA / 60000) + ':00 to respond</span><a class="btn btn-sm btn-outline" href="order.html?id=' + encodeURIComponent(o.id) + '" data-op-view>View</a><button type="button" class="btn btn-sm btn-outline" data-op-reject>Decline</button><button type="button" class="btn btn-sm btn-primary" data-op-accept>Accept</button></div>';
    if (opts.append) popWrap.insertBefore(el, popWrap.querySelector(".op-rest")); else popWrap.prepend(el);
    // at most 3 pop-ups; older ones fold into the "+N more" card
    [].slice.call(popWrap.querySelectorAll(".op:not(.out)"), popMax()).forEach(function (x) { if (x._close) x._close(true); else x.remove(); });
    if (opts.restore && !opts.append) el.classList.add("rs");
    void el.offsetWidth; el.classList.add("on"); setTimeout(liftToasts, 0);
    var t0 = opts.test ? Date.now() : o.at, bar = el.querySelector(".op-timer i"), left = el.querySelector(".op-left");
    function tick() {
      if (!el.isConnected) { clearInterval(iv); return; }
      var ms = SLA - (Date.now() - t0), f = Math.max(0, Math.min(1, ms / SLA));
      bar.style.transform = "scaleX(" + f + ")"; el.classList.toggle("warn", ms < 90000 && ms > 0); el.classList.toggle("late", ms <= 0);
      left.textContent = ms <= 0 ? "Overdue " + Math.ceil(-ms / 60000) + " min" : Math.floor(ms / 60000) + ":" + String(Math.floor(ms % 60000 / 1000)).padStart(2, "0") + " to respond";
      var mins = Math.floor((Date.now() - t0) / 60000); var ow = el.querySelector(".op-when"); if (ow) ow.textContent = mins < 1 ? "Just now" : mins + " min ago";
    }
    tick(); var iv = setInterval(tick, 1000);
    function close(keep) { clearInterval(iv); if (!keep && !opts.test) popDismiss(o.id); el.classList.remove("on", "rs"); el.classList.add("out"); popMore(); setTimeout(function () { el.remove(); popMore(); liftToasts(); }, 260); }
    el._close = close;
    el.addEventListener("click", function (e) {
      if (e.target.closest("[data-op-x]")) return close();
      if (e.target.closest("[data-op-accept]")) {
        if (opts.test) { toast("<b>Test alert</b> · this is how new orders will look"); return close(); }
        if (o.slot && o.slot.start && (o.slot.window || o.slot.end - o.slot.start > 6 * 3600000)) { location.href = "order.html?id=" + encodeURIComponent(o.id) + "&schedule=1"; return; }   // scheduled: pick the delivery time first
        updateOrder(o.id, { status: "accepted", prepMins: settings().prepMins, readyBy: Date.now() + settings().prepMins * 60000, note: "Accepted from the new-order alert" });
        toast("<b>" + esc(o.id) + " accepted</b> · ready in " + settings().prepMins + " min"); close(true); emit("m:orders"); return;
      }
      if (e.target.closest("[data-op-reject]")) { if (opts.test) return close(); el.classList.add("out"); location.href = "order.html?id=" + encodeURIComponent(o.id) + "&reject=1"; return; }
      if (e.target.closest("[data-op-view]") && opts.test) { e.preventDefault(); close(); }
    });
    if (opts.test && settings().notify.sound) chime();
    return el;
  }
  // A realistic preview built from this store's catalogue (nothing is saved)
  function testOrderPop() {
    var ps = products().slice(0, 4), lines = ps.map(function (p, i) { return { id: p.id, name: p.name, qty: i ? 1 : 2, price: p.price }; });
    var sub = lines.reduce(function (a, l) { return a + l.qty * l.price; }, 0);
    orderPop({ id: "VE-" + String(Math.floor(Math.random() * 9000) + 1000), at: Date.now(), customer: { name: "Tolu A.", estate: (settings().servedEstates || ["Parkview Estate"])[0] }, lines: lines, totals: { subtotal: sub, count: lines.reduce(function (a, l) { return a + l.qty; }, 0) } }, { test: true });
  }
  /* New order sounds (Settings → Notifications → Sound). Synthesised with Web Audio, so there are no files to load.
     chime() plays the merchant's pick (notify.tone, "bell" by default); chime("pop") plays a given one (previews). */
  var AC = null;
  // [key, name, what it sounds like, group]
  var TONES = [["bell", "Bell", "Soft three-note bell", "gentle"], ["chime", "Chime", "Gentle ding-dong", "gentle"], ["marimba", "Marimba", "Quick wooden ripple", "gentle"],
    ["pop", "Bubble", "Short and playful", "gentle"], ["classic", "Classic", "The original single beep", "gentle"],
    ["alert", "Alert", "Bright repeating tones", "loud"], ["ring", "Ring", "Like a phone ringing", "loud"], ["beacon", "Beacon", "Sharp high-pitched beeps", "loud"],
    ["buzzer", "Buzzer", "A strong buzz", "loud"], ["siren", "Siren", "Rises and falls, hard to miss", "loud"]];
  function chime(tone) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var a = AC; if (a.state === "suspended") a.resume();
      tone = tone || (settings().notify || {}).tone || "bell";
      var now = a.currentTime + .02, out = a.createGain(), comp = a.createDynamicsCompressor(), made = [out, comp];
      setTimeout(function () { made.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }, 3500);   // the longest sound is ~2 s; free its nodes
      var LOUD = { alert: 1, ring: 1, beacon: 1, buzzer: 1, siren: 1 };
      out.gain.value = LOUD[tone] ? .32 : .22; out.connect(comp); comp.connect(a.destination);
      function echo(time, amount) {   // a soft room echo
        var dl = a.createDelay(), fb = a.createGain(), lp = a.createBiquadFilter(), wet = a.createGain(); made.push(dl, fb, lp, wet);
        dl.delayTime.value = time; fb.gain.value = .22; lp.type = "lowpass"; lp.frequency.value = 2400; wet.gain.value = amount;
        out.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(comp);
      }
      // one note: partials [ratio, level, wave]; quick attack, exponential fade; optional pitch glide (bubble)
      function note(f, t, len, parts, glide) {
        parts.forEach(function (p) {
          var o = a.createOscillator(), g = a.createGain();
          o.type = p[2] || "sine"; o.frequency.setValueAtTime(f * p[0], t);
          if (glide) o.frequency.exponentialRampToValueAtTime(f * p[0] * glide, t + len * .6);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p[1], t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len * (p[0] > 1 ? .55 : 1));
          o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .05);
        });
      }
      var BELL = [[1, 1], [2, .18, "triangle"], [2.76, .07]];
      if (tone === "chime") { echo(.2, .3); note(1318.5, now, 1.1, BELL); note(1046.5, now + .32, 1.4, BELL); }
      else if (tone === "marimba") { echo(.12, .2); [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { note(f, now + i * .075, .42, [[1, 1], [4, .12], [10, .03]]); }); }
      else if (tone === "pop") { note(520, now, .16, [[1, .9]], 1.9); note(700, now + .13, .2, [[1, .8]], 1.8); }
      else if (tone === "alert") { [0, .26, .52].forEach(function (d) { note(988, now + d, .2, [[1, .7, "square"], [2, .15]]); note(1319, now + d + .1, .16, [[1, .55, "square"]]); }); }
      else if (tone === "classic") { note(880, now, .5, [[1, .6]]); }
      else if (tone === "ring") {   // two bursts of a fast two-tone trill, like a desk phone
        [0, .55].forEach(function (b) { for (var k = 0; k < 10; k++) note(k % 2 ? 1320 : 1660, now + b + k * .04, .05, [[1, .5, "triangle"], [2, .12]]); });
      }
      else if (tone === "beacon") { [0, .16, .32, .7, .86, 1.02].forEach(function (d) { note(2350, now + d, .1, [[1, .55, "square"], [.5, .25]]); }); }
      else if (tone === "buzzer") {   // low, gritty buzz in three pulses
        [0, .3, .6].forEach(function (d) { var o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = 196; lp.type = "lowpass"; lp.frequency.value = 1800;
          g.gain.setValueAtTime(0, now + d); g.gain.linearRampToValueAtTime(.55, now + d + .01); g.gain.setValueAtTime(.55, now + d + .2); g.gain.linearRampToValueAtTime(0, now + d + .23);
          o.connect(lp); lp.connect(g); g.connect(out); o.start(now + d); o.stop(now + d + .25); });
      }
      else if (tone === "siren") {   // up and down sweep, twice
        var o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter(); o.type = "sawtooth"; lp.type = "lowpass"; lp.frequency.value = 2600;
        o.connect(g); g.connect(lp); lp.connect(out);
        o.frequency.setValueAtTime(700, now); o.frequency.linearRampToValueAtTime(1500, now + .45); o.frequency.linearRampToValueAtTime(700, now + .9); o.frequency.linearRampToValueAtTime(1500, now + 1.35); o.frequency.linearRampToValueAtTime(700, now + 1.8);
        g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.38, now + .05); g.gain.setValueAtTime(.38, now + 1.7); g.gain.linearRampToValueAtTime(0, now + 1.85);
        o.start(now); o.stop(now + 1.9);
      }
      else { echo(.16, .35); [[783.99, 0, .7], [987.77, .11, .7], [1174.66, .22, 1.2]].forEach(function (n) { note(n[0], now + n[1], n[2], BELL); }); }
    } catch (e) {}
  }

  /* ---------- UI: toast + modal ---------- */
  var tEl, tT;
  function toast(html, ms) {
    if (!tEl) { tEl = document.createElement("div"); tEl.className = "m-toast"; tEl.setAttribute("role", "status"); document.body.appendChild(tEl); }
    liftToasts();
    // Icon + one text span (so inline <b> doesn't break the flex row); a trailing action link/button stays separate
    var m = /^([\s\S]*?)\s*(<(a|button)\b[\s\S]*<\/\3>)\s*$/.exec(html), body = m ? m[1] : html;
    body = body.replace(/^<span>([\s\S]*)<\/span>$/, "$1");
    var plain = body.replace(/<[^>]+>/g, "");
    var err = /fail|not added|not saved|not uploaded|isn.t valid|invalid|over the .* limit|error/i.test(plain);
    var warn = !err && /couldn|can.t|nothing to|^check |too large|storage is full|overdue|first\b|try again|doesn.t match|must be|enter a/i.test(plain);
    ms = ms || (err ? 4200 : 2600);
    tEl.className = "m-toast" + (err ? " err" : warn ? " warn" : "");
    tEl.style.setProperty("--t-ms", ms + "ms");
    tEl.innerHTML = '<span class="t-ic">' + icon(err ? "x" : warn ? "alert" : "check") + '</span><span class="t-tx">' + body + "</span>" + (m ? m[2] : "");
    liftToasts();
    void tEl.offsetWidth; tEl.classList.add("on"); clearTimeout(tT); tT = setTimeout(function () { if (!toastHold) tEl.classList.remove("on"); }, ms);
  }
  function modal(html, cls) {
    var s = document.createElement("div");
    s.className = "m-scrim";
    s.innerHTML = '<div class="m-modal ' + (cls || "") + '" role="dialog" aria-modal="true">' + html + "</div>";
    document.body.appendChild(s);
    var back = document.activeElement, shut = false, h2 = s.querySelector("h2");
    if (h2) { h2.id = h2.id || "mh" + Date.now().toString(36); s.firstChild.setAttribute("aria-labelledby", h2.id); }
    // close() is the base; callers may wrap s.close (timers, promises), so Esc / scrim / [data-close] go through s.close
    function close() {
      if (shut) return; shut = true; s.remove(); document.removeEventListener("keydown", onKey);
      if (back && back.focus && document.contains(back)) try { back.focus({ preventScroll: true }); } catch (e) {}
    }
    function top() { var all = document.querySelectorAll(".m-scrim"); return all[all.length - 1] === s; }
    function onKey(e) {
      if (!top() || e.defaultPrevented) return;
      if (e.key === "Escape") { e.preventDefault(); s.close(); return; }
      if (e.key === "Tab") {   // keep focus inside the dialog
        var f = [].filter.call(s.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"])'), function (x) { return x.offsetParent; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    }
    s.addEventListener("click", function (e) { if (e.target === s || e.target.closest("[data-close]")) s.close(); });
    document.addEventListener("keydown", onKey);
    s.close = close;
    setTimeout(function () {
      /* focus the first visible text field (never a hidden date input or a read-only field such as a link to copy), so the modal doesn't open scrolled */
      var f = [].slice.call(s.querySelectorAll("input, textarea, select")).filter(function (x) {
        return !x.classList.contains("dp-native") && !x.readOnly && x.tabIndex !== -1 && !/^(hidden|checkbox|radio|file)$/.test(x.type) && x.offsetParent;
      })[0];
      if (f) f.focus({ preventScroll: true });
    }, 50);
    return s;
  }
  /* ---------- finish one go-live item in a pop-up ----------
     Every "Complete now" / "Next" link to onboarding.html?complete=<item> opens that step in an iframe here
     (onboarding.html's embed mode), so the merchant never leaves the page. The step posts back "close" or "done". */
  var CM_TITLE = { cac: "CAC registration", identity: "Identity verification", licence: "PCN premises licence", bank: "Bank account", agreement: "Merchant Agreement", coverage: "Coverage" };
  /* ---------- leaving with unsaved work ----------
     A page registers VM.guard({ state, save, publish }). state() → "unsaved" | "unpublished" | null.
     Links, back buttons and the store switcher ask first; closing the tab gets the browser's own warning. */
  var GUARD = null, leaving = false;
  function guard(g) { GUARD = g; }
  function guardState() { try { return GUARD && GUARD.state ? GUARD.state() : null; } catch (e) { return null; } }
  function leaveCheck(go) {
    var st = guardState(); if (!st || leaving) return go();
    var unpub = st === "unpublished";
    var m = modal('<div class="m-modal-h"><div><span class="lv-ic">' + icon(unpub ? "eye" : "alert") + '</span><h2>' + (unpub ? "Your changes aren’t live yet" : "You have unsaved changes") + "</h2><p>" +
      (unpub ? "They’re saved as a draft, but residents won’t see them until you publish." : "If you leave now, the changes on this page will be lost.") + "</p></div>" +
      '<button class="m-x" type="button" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      '<div class="m-modal-f lv-f"><button type="button" class="btn btn-text lv-leave" data-lv="leave">' + (unpub ? "Leave, keep draft" : "Leave without saving") + '</button><span class="sp"></span><button type="button" class="btn btn-outline" data-close>Stay</button>' +
      '<button type="button" class="btn btn-primary" data-lv="save">' + (unpub ? "Publish now" : "Save and leave") + "</button></div>", "lv-modal");
    m.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lv]"); if (!b) return;
      if (b.dataset.lv === "leave") { m.close(); leaving = true; if (unpub && GUARD.keep) GUARD.keep(); go(); return; }
      m.close();
      if (unpub) { if (GUARD.publish) GUARD.publish(); return; }   // publishing has its own confirm step; they stay to finish it
      Promise.resolve(GUARD.save ? GUARD.save() : false).then(function (ok) { if (ok && guardState() !== "unsaved") { leaving = true; go(); } });   // saved (a Storefront draft can still wait to be published)
    });
  }
  document.addEventListener("click", function (e) {   // any link that leaves the page
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]"); if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    var href = a.getAttribute("href"); if (!href || href.charAt(0) === "#" || /^(mailto|tel|javascript):/i.test(href)) return;
    var url = new URL(a.href, location.href); if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search) return;   // same page, another tab or section
    if (!guardState()) return;
    e.preventDefault(); e.stopPropagation(); leaveCheck(function () { location.href = a.href; });
  }, true);
  window.addEventListener("beforeunload", function (e) { if (!leaving && guardState() === "unsaved") { e.preventDefault(); e.returnValue = ""; } });
  function completeModal(key) {
    var m = modal('<button class="m-x cm-x" type="button" data-close aria-label="Close (Esc)">' + icon("x") + "</button>" +
      '<div class="cm-load" aria-hidden="true"><span></span></div>' +
      '<iframe class="cm-frame" src="onboarding.html?complete=' + encodeURIComponent(key) + '&embed=1" title="' + esc(CM_TITLE[key] || "Finish setup") + '"></iframe>', "cm");
    var fr = m.querySelector("iframe");
    fr.addEventListener("load", function () { m.classList.add("cm-ready"); try { fr.contentWindow.focus(); } catch (e) {} });
    function onMsg(e) {
      if (!m.isConnected) { window.removeEventListener("message", onMsg); return; }
      if (e.source !== fr.contentWindow || !e.data || !e.data.vmComplete) return;
      if (e.data.type === "close") m.close(); if (e.data.type === "size" && e.data.h > 0) { var box = m.querySelector(".m-modal") || m; box.style.height = Math.min(e.data.h, window.innerHeight - 40) + "px"; }   /* fit the form */
      if (e.data.type === "done") {
        m.close();
        var bar = document.querySelector(".vbar"); if (bar) { var v = verify(), t = document.createElement("div"); t.innerHTML = verifyBanner(v); bar.replaceWith(t.firstChild); }
        if (e.data.toast) toast(e.data.toast);
        document.dispatchEvent(new CustomEvent("vm:kyc"));
        if (e.data.sent) setTimeout(function () { location.reload(); }, 1600);
      }
    }
    window.addEventListener("message", onMsg);
    var close0 = m.close; m.close = function () { window.removeEventListener("message", onMsg); close0(); };
    return m;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="onboarding.html?complete="]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || /onboarding\.html$/.test(location.pathname)) return;
    e.preventDefault();
    var open = a.closest(".m-scrim"); if (open && open.close) open.close();
    completeModal(new URLSearchParams(a.getAttribute("href").split("?")[1]).get("complete"));
  });
  /* ---------- Add product in a pop-up ----------
     Every "+ Add product" link (product.html?new=1) opens the product editor in a large pop-up over the current page.
     The editor runs in embed mode and posts back "close" or "done". Editing an existing product stays a full page. */
  function productModal(id) {
    var m = modal('<div class="cm-load" aria-hidden="true"><span></span></div>' +
      '<iframe class="cm-frame" src="' + (id ? "product.html?id=" + encodeURIComponent(id) + "&embed=1" : "product.html?new=1&embed=1") + '" title="' + (id ? "Edit product" : "Add product") + '"></iframe>', "cm pm");
    var fr = m.querySelector("iframe");
    fr.addEventListener("load", function () { m.classList.add("cm-ready"); try { fr.contentWindow.focus(); } catch (e) {} });
    function onMsg(e) {
      if (!m.isConnected) { window.removeEventListener("message", onMsg); return; }
      if (e.source !== fr.contentWindow || !e.data || !e.data.vmProduct) return;
      if (e.data.type === "close") m.close();
      if (e.data.type === "done") {
        if (e.data.another) { toast(e.data.toast, 2600); return; }   // the editor reloads itself, empty, for the next product
        m.close();
        // lists on this page were drawn before the product existed: reload them, and show the toast after
        if (/(products|inventory|dashboard|reports)\.html$/.test(location.pathname)) { try { sessionStorage.setItem("venco:m:flash", e.data.toast); } catch (x) {} location.reload(); return; }
        toast(e.data.toast, 3600); paintCounts(); emit("catalog:change");
      }
    }
    window.addEventListener("message", onMsg);
    var close0 = m.close; m.close = function () { window.removeEventListener("message", onMsg); close0(); };
    return m;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="product.html?new=1"], a[href^="product.html?id="]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || EMBED || /product\.html$/.test(location.pathname)) return;
    e.preventDefault();
    var open = a.closest(".m-scrim"); if (open && open.close) open.close();
    var m = /[?&]id=([^&#]+)/.exec(a.getAttribute("href"));
    productModal(m ? decodeURIComponent(m[1]) : null);
  });
  /* ---------- step-up check for sensitive changes ----------
     Bank accounts, owner contact details, team access and store deletion ask the owner to prove it's them: a 4-digit
     code sent by SMS to the owner's phone (offered as an autofill chip when it "arrives"), or the account password.
     A pass is remembered for 5 minutes in this tab so a run of changes doesn't ask every time. Resolves true / false. */
  var STEP_KEY = "venco:m:stepup", STEP_MS = 5 * 60000;
  function ownerPhone() { var st = settings(mainOf()), a = st.account || {}; return a.phone || st.phone || "0803 555 0142"; }
  function maskPhone(p) { var d = String(p).replace(/\D/g, ""); return d.length >= 7 ? d.slice(0, 4) + " ••• " + d.slice(-4) : p; }
  function stepUp(reason, opts) {
    opts = opts || {};
    try { var t = +sessionStorage.getItem(STEP_KEY + ":" + sid()) || 0; if (!opts.always && Date.now() - t < STEP_MS) return Promise.resolve(true); } catch (e) {}
    return new Promise(function (res) {
      var N = 4, code = String(1000 + Math.floor(Math.random() * 9000)), me = isOwner(), ph = maskPhone(ownerPhone()), done = false, left = 30, timers = [];
      var boxes = [0, 1, 2, 3].map(function (i) { return '<input class="su-d" inputmode="numeric" pattern="[0-9]*" maxlength="1" placeholder=" " autocomplete="one-time-code" aria-label="Digit ' + (i + 1) + ' of 4">'; }).join("");
      var m = modal('<div class="m-modal-h"><div><span class="su-ic">' + icon("shield") + '</span><h2>Confirm it’s you</h2><p>' + esc(reason || "This is a sensitive change") + ". " +
        '<span data-su-how>' + (me ? "Enter the 4-digit code we sent to <b>" : "Enter the 4-digit code we sent to the store owner’s phone <b>") + esc(ph) + "</b>.</span></p></div>" +
        '<button class="m-x" type="button" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
        '<form class="stack su" novalidate><div data-su-code><div class="su-row" role="group" aria-label="Verification code">' + boxes + '</div>' +
        '<button type="button" class="su-sms" data-su-sms hidden>' + icon("phone") + '<span>From Messages</span><b>' + code + "</b><span>· Tap to fill</span></button>" +
        '<div class="su-links"><button type="button" class="btn-text" data-su-resend disabled>Resend code in 30s</button>' + (me ? '<button type="button" class="btn-text" data-su-pw>Use password instead</button>' : "") + "</div></div>" +
        '<div data-su-pwbox hidden><div class="field"><label for="suPw">Your password</label><input class="input" id="suPw" type="password" autocomplete="current-password" placeholder="Enter your password"></div><button type="button" class="btn-text" data-su-back>Use a code instead</button></div>' +
        '<p class="f-err su-err" hidden></p>' +
        '<div class="m-modal-f"><button type="button" class="btn btn-outline" data-close>Cancel</button><button type="submit" class="btn btn-primary">Confirm</button></div></form>', "su-modal");
      var f = m.querySelector("form"), ins = [].slice.call(m.querySelectorAll(".su-d")), er = m.querySelector(".su-err"), sms = m.querySelector("[data-su-sms]"), rs = m.querySelector("[data-su-resend]"), mode = "code";
      var closeM = m.close; m.close = function () { timers.forEach(clearTimeout); timers.forEach(clearInterval); closeM(); if (!done) res(false); };
      // the message sits right under what needs fixing: the code boxes, or the password field
      function bad(msg) { var at = mode === "pw" ? m.querySelector("#suPw") : m.querySelector(".su-row"); if (at && at.nextElementSibling !== er) at.after(er); er.textContent = msg; er.hidden = false; }
      function pass() {
        done = true; try { sessionStorage.setItem(STEP_KEY + ":" + sid(), String(Date.now())); } catch (e) {}
        logActivity("security", "Confirmed identity", reason || "", "settings.html#security"); m.close(); res(true);
      }
      ins.forEach(function (inp, i) {
        inp.addEventListener("input", function () {
          var v = inp.value.replace(/\D/g, ""); er.hidden = true; ins.forEach(function (x) { x.classList.remove("bad"); });
          if (v.length > 1) { v.split("").slice(0, N - i).forEach(function (ch, k) { ins[i + k].value = ch; }); ins[Math.min(N - 1, i + v.length)].focus(); } else { inp.value = v; if (v && ins[i + 1]) ins[i + 1].focus(); }
          if (ins.every(function (x) { return x.value; })) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit", { cancelable: true }));
        });
        inp.addEventListener("keydown", function (e) { if (e.key === "Backspace" && !inp.value && ins[i - 1]) ins[i - 1].focus(); });
      });
      setTimeout(function () { ins[0].focus(); }, 60);
      if (me && DEMO) timers.push(setTimeout(function () { sms.hidden = false; }, 1600));   // demo: the code "arrives" on the owner's phone and can be tapped in
      if (!DEMO) console.info("[Venco] step-up code (no SMS service connected):", code);
      sms.addEventListener("click", function () { code.split("").forEach(function (ch, k) { ins[k].value = ch; }); sms.hidden = true; pass(); });
      timers.push(setInterval(function () { left--; if (left > 0) rs.textContent = "Resend code in " + left + "s"; else { rs.textContent = "Resend code"; rs.disabled = false; } }, 1000));
      rs.addEventListener("click", function () { if (rs.disabled) return; left = 30; rs.disabled = true; rs.textContent = "Resend code in 30s"; toast("New code sent to <b>" + esc(ph) + "</b>"); if (me && DEMO) { sms.hidden = true; timers.push(setTimeout(function () { sms.hidden = false; }, 1600)); } });
      var pw = m.querySelector("[data-su-pw]"), pwBox = m.querySelector("[data-su-pwbox]"), codeBox = m.querySelector("[data-su-code]");
      var how = m.querySelector("[data-su-how]"), howCode = how.innerHTML;   // the line under the title follows the method
      if (pw) pw.addEventListener("click", function () { mode = "pw"; codeBox.hidden = true; pwBox.hidden = false; er.hidden = true; how.textContent = "Enter your account password."; m.querySelector("#suPw").focus(); });
      m.querySelector("[data-su-back]").addEventListener("click", function () { mode = "code"; codeBox.hidden = false; pwBox.hidden = true; er.hidden = true; how.innerHTML = howCode; ins[0].focus(); });
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        if (mode === "pw") { var v = m.querySelector("#suPw").value; if (!v) return bad("Enter your password"); if (v.length < 8) return bad("That password isn’t right. Try again."); return pass(); }
        var c = ins.map(function (x) { return x.value; }).join("");
        if (c.length < N) { ins.forEach(function (x) { x.classList.toggle("bad", !x.value); }); return bad("Enter all " + N + " digits"); }
        if (c !== code) { ins.forEach(function (x) { x.classList.add("bad"); x.value = ""; }); bad("That code isn’t right. Try again."); ins[0].focus(); return; }
        pass();
      });
    });
  }
  function confirmBox(title, text, okLabel, danger) {
    return new Promise(function (res) {
      var m = modal('<div class="m-modal-h"><div><h2>' + esc(title) + "</h2><p>" + esc(text) + '</p></div></div><div class="m-modal-f"><button class="btn btn-outline" data-close>Cancel</button><button class="btn ' + (danger ? "btn-danger" : "btn-primary") + '" data-ok>' + esc(okLabel || "Confirm") + "</button></div>");
      var done = false, base = m.close;
      m.close = function () { base(); if (!done) { done = true; res(false); } };   // Esc, scrim and Cancel all answer "no"
      m.addEventListener("click", function (e) { if (e.target.closest("[data-ok]")) { done = true; m.close(); res(true); } });
    });
  }

  /* ---------- UI: small renderers ---------- */
  // pill(status) or pill(status, order): with the order, pickup orders read "Ready for pickup" / "Picked up"
  function pill(status, o) { return '<span class="pill ' + status + '">' + (o ? statusLabel(o, status) : LABEL[status] || status) + "</span>"; }
  function thumb(src) { return '<span class="th"><img alt="" src="' + esc(src) + '"></span>'; }
  function barChart(series, key, fmt) {
    var max = Math.max.apply(null, series.map(function (d) { return d[key]; }).concat([1])), W = 700, H = 220, pad = 28, bw = (W - pad) / series.length;
    var bars = series.map(function (d, i) {
      var h = Math.max(2, (d[key] / max) * (H - 50)), x = pad + i * bw + bw * .18, w = bw * .64, y = H - 26 - h, dt = new Date(d.t);
      var lab = series.length <= 14 ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()] : (i % 5 === 0 ? dt.getDate() + " " + MONTHS[dt.getMonth()] : "");
      return '<g><rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="6" fill="' + (i === series.length - 1 ? "#1f5a52" : "#dde9e0") + '"><title>' + (fmt ? fmt(d[key]) : d[key]) + "</title></rect>" +
        '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#757575" font-family="Inter">' + lab + "</text></g>";
    }).join("");
    var grid = [0, .5, 1].map(function (f) { var y = H - 26 - f * (H - 50); return '<line x1="' + pad + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#eaecf0"/><text x="0" y="' + (y + 4) + '" font-size="10" fill="#9297a1" font-family="Inter">' + (fmt ? fmt(max * f).replace("₦", "") : Math.round(max * f)) + "</text>"; }).join("");
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="Chart">' + grid + bars + "</svg>";
  }
  // Smooth area chart (Mercury-style): one line, soft gradient fill, hover tooltip. opts: {h, fmt, dark, label}
  var acN = 0;
  function areaChart(series, key, opts) {
    opts = opts || {};
    if (!series || !series.length) return '<div class="ac-empty">No data for this period yet</div>';
    var W = 760, H = opts.h || 220, padT = 16, padB = 26, id = "acg" + (++acN);
    var vals = series.map(function (d) { return d[key]; }), max = Math.max.apply(null, vals.concat([1])) * 1.12;
    var step = series.length > 1 ? W / (series.length - 1) : W;
    var pts = vals.map(function (v, i) { return [i * step, padT + (H - padT - padB) * (1 - v / max)]; });
    // Monotone cubic (Fritsch–Carlson, like d3.curveMonotoneX): smooth, but never overshoots its points,
    // so a ₦0 day next to a big day stays on the baseline instead of dipping below zero.
    function path(p) {
      if (p.length < 2) return "M0," + (p[0] ? p[0][1] : H - padB);
      var n = p.length, dx = [], sl = [], tg = [], i;
      for (i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; sl[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
      tg[0] = sl[0]; tg[n - 1] = sl[n - 2];
      for (i = 1; i < n - 1; i++) tg[i] = sl[i - 1] * sl[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / sl[i - 1] + (dx[i] + 2 * dx[i - 1]) / sl[i]);
      var d = "M" + p[0][0].toFixed(1) + "," + p[0][1].toFixed(1);
      for (i = 0; i < n - 1; i++) {
        var h = dx[i] / 3;
        d += " C" + (p[i][0] + h).toFixed(1) + "," + (p[i][1] + tg[i] * h).toFixed(1) + " " + (p[i + 1][0] - h).toFixed(1) + "," + (p[i + 1][1] - tg[i + 1] * h).toFixed(1) + " " + p[i + 1][0].toFixed(1) + "," + p[i + 1][1].toFixed(1);
      }
      return d;
    }
    // The last day is still in progress when it's today: draw it as a dashed "so far" segment
    // so an early-morning ₦0 doesn't read as a crash.
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var live = opts.partial !== false && pts.length > 2 && series[series.length - 1].t >= t0.getTime();
    var solid = live ? path(pts.slice(0, -1)) : null, a = pts[pts.length - 2], b = pts[pts.length - 1];
    var tail = live ? "M" + a[0].toFixed(1) + "," + a[1].toFixed(1) + " C" + (a[0] + step * .45).toFixed(1) + "," + a[1].toFixed(1) + " " + (b[0] - step * .45).toFixed(1) + "," + b[1].toFixed(1) + " " + b[0].toFixed(1) + "," + b[1].toFixed(1) : "";
    var line = live ? solid + tail.replace(/^M[^ ]+/, "") : path(pts), stroke = opts.stroke || (opts.dark ? "#c1f16d" : "#1f5a52"), fill = opts.fill || (opts.dark ? "#c1f16d" : "#8fcf3c");   // opts.stroke/fill: Venco Admin draws in navy + sky
    var grid = [0, .5, 1].map(function (f) { var y = padT + (H - padT - padB) * f; return '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="' + (opts.dark ? "rgba(255,255,255,.08)" : "#ededea") + '" stroke-dasharray="' + (f === 1 ? "0" : "3 5") + '"/>'; }).join("");
    // axis labels live in HTML (not SVG text) so they don't stretch with the chart width.
    // Evenly spaced; the last day is always shown and its neighbour dropped if it would collide.
    var n = series.length, every = n <= 8 ? 1 : Math.ceil(n / 6), keep = [];
    for (var li = 0; li < n; li += every) keep.push(li);
    if (keep[keep.length - 1] !== n - 1) { if (n - 1 - keep[keep.length - 1] < every * .75) keep.pop(); keep.push(n - 1); }
    var labels = '<div class="ac-x-labels">' + keep.map(function (i, k) {
      var d = series[i], dt = new Date(d.t), lab = n <= 8 ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()] : dt.getDate() + " " + MONTHS[dt.getMonth()];
      var left = (pts[i][0] / W * 100).toFixed(2), edge = i === 0 ? "0" : i === n - 1 ? "-100%" : "-50%";
      return '<span class="' + (k % 2 && i !== n - 1 ? "o" : "") + '" style="left:' + left + '%;transform:translateX(' + edge + ')">' + lab + "</span>";
    }).join("") + "</div>";
    var last = pts[pts.length - 1];
    function pc(p) { return "left:" + (p[0] / W * 100).toFixed(2) + "%;top:" + (p[1] / H * 100).toFixed(2) + "%"; }
    // rich (Insights): weekend bands, a daily-average line, the best day called out, value labels, a draw-in line
    var bands = "", over = "", rich = !!opts.rich && n > 8;
    if (rich) {
      if (opts.weekends !== false) series.forEach(function (d, i) { var wd = new Date(d.t).getDay(); if (wd === 6 || (wd === 0 && i === 0)) { var x0 = Math.max(0, (i - .5) * step), x1 = Math.min(W, (i + (wd === 6 ? 1.5 : .5)) * step); bands += '<rect x="' + x0.toFixed(1) + '" y="' + padT + '" width="' + (x1 - x0).toFixed(1) + '" height="' + (H - padT - padB) + '" fill="#1f5a52" opacity=".035"/>'; } });
      var done = live ? vals.slice(0, -1) : vals, avg = done.reduce(function (a, v) { return a + v; }, 0) / Math.max(1, done.length);
      var yf = opts.yfmt || opts.fmt || String, ay = padT + (H - padT - padB) * (1 - avg / max);
      if (avg > 0) bands += '<line x1="0" x2="' + W + '" y1="' + ay.toFixed(1) + '" y2="' + ay.toFixed(1) + '" stroke="#1f5a52" stroke-width="1.25" stroke-dasharray="2 4" opacity=".45" vector-effect="non-scaling-stroke"/>';
      // near the floor the label sits above its line, so it never lands on the date labels
      over += '<span class="ac-avg' + (ay > H - padB - 22 ? " up" : "") + '"' + (avg > 0 ? "" : " hidden") + ' style="top:' + (ay / H * 100).toFixed(2) + '%">Avg ' + yf(Math.round(avg)) + "/day</span>";
      [0, .5].forEach(function (f) { over += '<span class="ac-y" style="top:' + ((padT + (H - padT - padB) * f) / H * 100).toFixed(2) + '%">' + yf(Math.round(max * (1 - f))) + "</span>"; });
      var bi = 0; done.forEach(function (v, i) { if (v > done[bi]) bi = i; });
      if (done[bi] > 0) { var bd = new Date(series[bi].t); over += '<span class="ac-best' + (pts[bi][0] / W > .8 ? " r" : pts[bi][0] / W < .2 ? " l" : "") + '" style="' + pc(pts[bi]) + '"><i></i><em>Best day · ' + (key === "orders" && opts.fmt ? opts.fmt(done[bi]) : yf(done[bi])) + "<small>" + bd.getDate() + " " + MONTHS[bd.getMonth()] + "</small></em></span>"; }
    }
    var sg = stroke;   // solid line everywhere (no gradient strokes)
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" style="height:' + H + 'px" role="img" aria-label="' + esc(opts.label || "Chart") + '">' +
      '<defs><linearGradient id="' + id + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + fill + '" stop-opacity="' + (opts.dark ? .2 : .28) + '"/><stop offset="1" stop-color="' + fill + '" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="' + id + 's" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#1f5a52"/><stop offset="1" stop-color="#4c9a3a"/></linearGradient>' +
      (rich ? '<clipPath id="' + id + 'c"><rect class="ac-reveal" x="-4" y="-4" width="' + (W + 8) + '" height="' + (H + 8) + '"/></clipPath>' : "") + "</defs>" +
      bands + grid + '<path class="ac-area" d="' + line + " L" + W + "," + (H - padB) + " L0," + (H - padB) + ' Z" fill="url(#' + id + ')"/>' +
      '<g' + (rich ? ' clip-path="url(#' + id + 'c)"' : "") + '><path class="ac-line" d="' + (live ? solid : line) + '" fill="none" stroke="' + sg + '" stroke-width="' + (rich ? 2.5 : 2.25) + '" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
      (live ? '<path d="' + tail + '" fill="none" stroke="' + stroke + '" stroke-width="2" stroke-dasharray="4 5" stroke-linecap="round" opacity=".75" vector-effect="non-scaling-stroke"/>' : "") + "</g>" +
      '<line class="ac-x" x1="0" x2="0" y1="' + padT + '" y2="' + (H - padB) + '" stroke="' + (opts.dark ? "rgba(193,241,109,.5)" : "rgba(31,90,82,.3)") + '" vector-effect="non-scaling-stroke" opacity="0"/>' +
      "</svg>";
    var dotEl = '<span class="ac-dot' + (live ? " live" : "") + '" style="' + pc(last) + '"></span>';
    var wrap = '<div class="ac' + (opts.dark ? " dark" : "") + (rich ? " rich" : "") + '" data-ac="' + id + '" style="--ac-h:' + H + 'px">' + svg + '<div class="ac-ov">' + over + dotEl + "</div>" + labels + '<div class="ac-tip"></div></div>';
    setTimeout(function () {
      var el = document.querySelector('[data-ac="' + id + '"]'); if (!el) return;
      var sv = el.querySelector("svg"), tip = el.querySelector(".ac-tip"), x = el.querySelector(".ac-x"), dot = el.querySelector(".ac-dot");
      function at(e) {
        var r = sv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, i = Math.max(0, Math.min(series.length - 1, Math.round(fx * (series.length - 1))));
        var p = pts[i], d = series[i], dt = new Date(d.t);
        x.setAttribute("x1", p[0]); x.setAttribute("x2", p[0]); x.setAttribute("opacity", 1);
        dot.style.left = (p[0] / W * 100) + "%"; dot.style.top = (p[1] / H * 100) + "%";
        tip.innerHTML = "<b>" + (opts.fmt ? opts.fmt(d[key]) : d[key]) + "</b>" + (live && i === series.length - 1 ? "Today so far" : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()] + ", " + dt.getDate() + " " + MONTHS[dt.getMonth()]) + (d.orders != null && key !== "orders" ? " · " + d.orders + " orders" : "");
        // keep the tooltip inside the chart: clamp horizontally, flip below the point near the top
        var px = p[0] / W * r.width, py = p[1] / H * r.height, tw = tip.offsetWidth, th = tip.offsetHeight;
        var cx = Math.max(tw / 2 + 4, Math.min(r.width - tw / 2 - 4, px)), below = py - th - 12 < 0;
        tip.style.left = cx + "px"; tip.style.top = py + "px"; tip.classList.toggle("below", below);
        el.classList.add("on");
      }
      sv.addEventListener("mousemove", at);
      sv.addEventListener("mouseleave", function () { el.classList.remove("on"); x.setAttribute("opacity", 0); dot.style.left = (last[0] / W * 100) + "%"; dot.style.top = (last[1] / H * 100) + "%"; });
    }, 0);
    return wrap;
  }
  function sparkline(vals, opts) {
    opts = opts || {};
    var W = 120, H = 34, max = Math.max.apply(null, vals.concat([1])), min = Math.min.apply(null, vals.concat([0]));
    var pts = vals.map(function (v, i) { return (i / Math.max(1, vals.length - 1) * W).toFixed(1) + "," + (H - 3 - (v - min) / (max - min || 1) * (H - 6)).toFixed(1); });
    var c = opts.color || "#1f5a52";
    return '<svg class="spark" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts.join(" ") + '" fill="none" stroke="' + c + '" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
  }
  // any upload that takes an image: images up to 1 MB; PDFs (documents only) up to 5 MB. Returns an error or ""
  function fileErr(f) {
    if (!f) return "";
    if (/^image\//.test(f.type) && f.size > 1048576) return "That image is " + (f.size / 1048576).toFixed(1) + " MB. Images can be up to 1 MB.";
    if (f.size > 5 * 1048576) return "That file is over 5 MB. Choose a smaller one.";
    return "";
  }
  /* ---------- image specifications (what we ask merchants to upload) ----------
     ratio = width / height; min = smallest accepted long side (below it we warn); rec = recommended size; mb = file size limit */
  var IMG_SPEC = {
    product: { label: "Product photo", ratio: 1, rec: [1000, 1000], min: [500, 500], mb: 1, formats: "JPG, PNG or WebP", tip: "Square, product centred on a white or plain background, filling about 80% of the frame" },
    logo: { label: "Store logo", ratio: 1, rec: [512, 512], min: [200, 200], mb: 1, formats: "PNG or JPG", tip: "Square, with space around the mark; it’s shown in a circle" },
    cover: { label: "Cover photo", ratio: 2.25, rec: [1600, 712], min: [800, 356], mb: 1, formats: "JPG, PNG or WebP", tip: "Wide (9 : 4), with the key subject in the middle; the edges can be cropped on phones" }
  };
  function imgSpecText(kind) { var x = IMG_SPEC[kind]; return x.rec[0] + " × " + x.rec[1] + "px recommended · at least " + x.min[0] + " × " + x.min[1] + "px · " + x.formats + " · up to " + x.mb + " MB"; }
  // problems with an uploaded image: err blocks it (too big a file), warn is advice (small or wrong shape)
  function imgCheck(kind, file, ow, oh) {
    var x = IMG_SPEC[kind], out = { err: "", warn: "" };
    if (file && file.size > x.mb * 1048576) {
      // enough decimals that the size never reads as equal to the limit ("1.04 MB", not "1.0 MB")
      var mb = file.size / 1048576, d = 1; while (d < 3 && +mb.toFixed(d) <= x.mb) d++;
      out.err = "It’s " + mb.toFixed(d) + " MB, over the " + x.mb + " MB limit. Choose a smaller or compressed image."; out.short = "Over " + x.mb + " MB (" + mb.toFixed(d) + " MB)"; return out;
    }
    if (ow && oh) {
      var r = ow / oh, small = ow < x.min[0] || oh < x.min[1];
      if (small) out.warn = "Low resolution (" + ow + " × " + oh + "px). Use at least " + x.min[0] + " × " + x.min[1] + "px so it looks sharp.";
      else if (Math.abs(r - x.ratio) / x.ratio > .12) out.warn = (x.ratio === 1 ? "Not square" : "Not 9 : 4") + " (" + ow + " × " + oh + "px), so it may look cropped. " + x.rec[0] + " × " + x.rec[1] + "px works best.";
    }
    return out;
  }
  // Table pagination. pager(total, page, size, noun) → "1–25 of 149 orders" + ‹ 1 … 4 5 6 … 12 › (buttons carry data-page).
  // pageClamp keeps a page in range after a filter shrinks the list; onPage wires the clicks on a container.
  var PAGE_SIZE = 25;
  function pageClamp(page, total, size) { return Math.max(1, Math.min(page || 1, Math.ceil(total / (size || PAGE_SIZE)) || 1)); }
  function pageSlice(list, page, size) { size = size || PAGE_SIZE; var p = pageClamp(page, list.length, size); return list.slice((p - 1) * size, p * size); }
  function pager(total, page, size, noun, many, extra) {
    size = size || PAGE_SIZE; if (!total) return "";
    var pages = Math.ceil(total / size), p = pageClamp(page, total, size), from = (p - 1) * size + 1, to = Math.min(total, p * size);
    var note = '<span class="pg-note">' + (pages > 1 ? from + "–" + to + " of " + pl(total, noun, many) : "Showing all " + pl(total, noun, many)) + (extra ? " · " + extra : "") + "</span>";
    if (pages < 2) return '<div class="pager">' + note + "</div>";
    var nums = [1], lo = Math.max(2, p - 1), hi = Math.min(pages - 1, p + 1);
    if (p <= 3) hi = Math.min(pages - 1, 4); if (p >= pages - 2) lo = Math.max(2, pages - 3);
    if (lo > 2) nums.push("…"); for (var i = lo; i <= hi; i++) nums.push(i); if (hi < pages - 1) nums.push("…"); nums.push(pages);
    var chev = function (d) { return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    return '<div class="pager">' + note + '<nav class="pg-btns" aria-label="Pages">' +
      '<button type="button" class="pg pg-arrow" data-page="' + (p - 1) + '"' + (p === 1 ? " disabled" : "") + ' aria-label="Previous page">' + chev("m15 6-6 6 6 6") + "</button>" +
      nums.map(function (n) { return n === "…" ? '<span class="pg-gap">…</span>' : '<button type="button" class="pg' + (n === p ? " on" : "") + '" data-page="' + n + '"' + (n === p ? ' aria-current="page"' : "") + ">" + n + "</button>"; }).join("") +
      '<button type="button" class="pg pg-arrow" data-page="' + (p + 1) + '"' + (p === pages ? " disabled" : "") + ' aria-label="Next page">' + chev("m9 6 6 6-6 6") + "</button></nav></div>";
  }
  function onPage(el, fn) {
    if (!el || el._pg) return; el._pg = true;
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-page]"); if (!b || b.disabled || !el.contains(b)) return;
      fn(+b.dataset.page);
      var top = el.closest(".card, section, .tbl-card") || el; var r = top.getBoundingClientRect(); if (r.top < 0) window.scrollBy({ top: r.top - 90, behavior: "smooth" });
    });
  }
  function pl(n, word, many) { return (typeof n === "number" ? n.toLocaleString("en-NG") : n) + " " + (n === 1 ? word : many || word + "s"); }   // "1 order", "1,260 orders"   // "1 order", "3 orders"
  // compact money that never misleads: ₦1.5k, ₦2.3k, ₦3.8k, ₦12.5k, ₦125k, ₦1.25m (exact below ₦1,000)
  function short(n) { var a = Math.abs(n), sg = n < 0 ? "−" : "", t = function (v, d) { return v.toFixed(d).replace(/\.?0+$/, ""); };
    return a >= 1e6 ? sg + "₦" + t(a / 1e6, 2) + "m" : a >= 1e5 ? sg + "₦" + Math.round(a / 1e3) + "k" : a >= 1e3 ? sg + "₦" + t(a / 1e3, 1) + "k" : naira(n); }

  /* ---------- filter dropdowns (.fsel): mark the ones set to anything but their first "All …" option ----------
     Pages also change these values from script (clear filters, URL params), which fires no event, so re-check now and then. */
  function markFilters() { document.querySelectorAll("select.fsel").forEach(function (s) { s.classList.toggle("is-set", s.selectedIndex > 0); }); }
  document.addEventListener("change", function (e) { if (e.target && e.target.matches && e.target.matches("select.fsel")) markFilters(); });
  document.addEventListener("click", function () { setTimeout(markFilters, 0); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", markFilters); else markFilters();
  setInterval(markFilters, 600);

  /* ---------- tooltips for icon-only controls ---------- */
  // Any button / link / [role=button] with no visible text gets a tooltip from aria-label, title or data-tip.
  // Native titles are moved to data-tip so the browser's own delayed tooltip doesn't double up.
  var tipEl, tipFor, tipT;
  function isIconOnly(el) {
    if (!el || el.closest(".m-tip")) return false;
    var txt = (el.innerText || el.textContent || "").replace(/\s+/g, "").replace(/^\d+$/, "");
    return !txt && !!el.querySelector("svg, img, .ico, i") || el.hasAttribute("data-tip");
  }
  function label(el) {
    var t = el.getAttribute("data-tip") || el.getAttribute("aria-label") || el.getAttribute("title") || "";
    if (el.hasAttribute("title")) { el.setAttribute("data-tip", t); el.removeAttribute("title"); }
    return t;
  }
  // ⓘ info tips: <span class="info-tip" data-tip="…"></span> in markup, or VM.info("…") in templates
  function info(text) { return '<span class="info-tip" tabindex="0" role="img" aria-label="' + esc(text) + '" data-tip="' + esc(text) + '">' + icon("info") + "</span>"; }
  function fillInfo(root) {
    (root || document).querySelectorAll(".info-tip:not([data-ready])").forEach(function (el) {
      el.setAttribute("data-ready", ""); if (!el.querySelector("svg")) el.innerHTML = icon("info");
      el.tabIndex = 0; el.setAttribute("role", "img"); if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", el.getAttribute("data-tip") || "More info");
    });
  }
  function markIconOnly(root) {
    fillInfo(root); enhanceDates(root); enhanceTimes(root);
    (root || document).querySelectorAll("button, a[href], [role=button], [role=switch]").forEach(function (el) {
      if (el.hasAttribute("data-icon-only") || el.classList.contains("toggle")) return;
      if (isIconOnly(el) && label(el)) el.setAttribute("data-icon-only", "");
    });
  }
  function showTip(el) {
    var t = label(el); if (!t) return;
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "m-tip"; tipEl.setAttribute("role", "tooltip"); tipEl.id = "m-tip"; document.body.appendChild(tipEl); }
    tipEl.textContent = t; tipEl.classList.remove("on"); tipFor = el;
    tipEl.classList.toggle("long", t.length > 38 || el.classList.contains("info-tip"));
    el.setAttribute("aria-describedby", "m-tip");
    var r = el.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight, gap = 8;
    var top = r.top - h - gap, side = "top";
    // data-tip-side="bottom": open below (e.g. the money tiles, so the bubble never covers the fields above them)
    if (top < 8 || (el.dataset.tipSide === "bottom" && r.bottom + gap + h < window.innerHeight - 8)) { top = r.bottom + gap; side = "bottom"; }
    var left = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
    tipEl.style.top = top + "px"; tipEl.style.left = left + "px"; tipEl.dataset.side = side;
    tipEl.style.setProperty("--ax", (r.left + r.width / 2 - left) + "px");
    void tipEl.offsetWidth; tipEl.classList.add("on");   // reflow instead of rAF so the fade-in always runs
  }
  function hideTip() { clearTimeout(tipT); if (tipEl) tipEl.classList.remove("on"); if (tipFor) tipFor.removeAttribute("aria-describedby"); tipFor = null; }
  function target(e) { var el = e.target.closest && e.target.closest("[data-icon-only], [data-tip]"); return el && label(el) ? el : null; }
  document.addEventListener("mouseover", function (e) { var el = target(e); if (el === tipFor) return; hideTip(); if (el) { clearTimeout(tipT); tipT = setTimeout(function () { showTip(el); }, 250); } });
  document.addEventListener("mouseout", function (e) { if (tipFor && !tipFor.contains(e.relatedTarget)) hideTip(); else if (!tipFor) clearTimeout(tipT); });
  document.addEventListener("focusin", function (e) { var el = target(e); if (el && el.matches(":focus-visible")) showTip(el); });
  document.addEventListener("focusout", hideTip);
  document.addEventListener("scroll", hideTip, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hideTip(); });
  // tapping an ⓘ shows its tip (and never triggers the row/label/link it sits in)
  document.addEventListener("click", function (e) {
    var it = e.target.closest && e.target.closest(".info-tip"); if (!it) return;
    e.preventDefault(); e.stopPropagation();
    if (tipFor === it) { hideTip(); return; }
    showTip(it); clearTimeout(tipT); tipT = setTimeout(hideTip, 4000);
  }, true);
  var press; // touch: long-press shows the name without triggering the action
  document.addEventListener("touchstart", function (e) { var el = target(e); if (!el) return; press = setTimeout(function () { showTip(el); press = "shown"; setTimeout(hideTip, 1600); }, 450); }, { passive: true });
  document.addEventListener("touchend", function (e) { if (press === "shown") { e.preventDefault(); } clearTimeout(press); press = null; });
  // Pages render after load and re-render on events, so keep marking new icon buttons.
  /* ---------- Venco date picker ----------
     Replaces every <input type="date|datetime-local"> with a branded calendar. The native input stays in the DOM
     (hidden) and keeps the value, so page code that reads .value or listens for input/change keeps working. */
  var DP_MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DP_DOW = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], dpEl = null, dpFor = null;
  var nativeVal = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function parseYmd(v) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function dpTime(v) { var m = /T(\d{2}):(\d{2})/.exec(v || ""); return m ? [+m[1], +m[2]] : null; }
  function fmt12(h, m) { return ((h % 12) || 12) + ":" + String(m).padStart(2, "0") + (h < 12 ? "am" : "pm"); }
  function dpLabel(inp) {
    var v = nativeVal.get.call(inp), d = parseYmd(v);
    if (!d) return "";
    var t = inp.type === "datetime-local" && dpTime(v);
    var yr = innerWidth < 560 && d.getFullYear() === new Date().getFullYear() ? "" : " " + d.getFullYear();
    return d.getDate() + " " + DP_MON[d.getMonth()].slice(0, 3) + yr + (t ? ", " + fmt12(t[0], t[1]) : "");
  }
  // from/to pairs (fFrom/fTo, cFrom/cTo, d-start/d-end, starts/ends) shade the days between them
  function dpPartner(inp) {
    var id = inp.id || "", nm = inp.name || "", root = inp.closest(".m-modal, form, .filters, .card, section") || document;
    var rules = [[/From$/, "To", true], [/To$/, "From", false], [/-start$/, "-end", true], [/-end$/, "-start", false]];
    for (var i = 0; i < rules.length; i++) if (rules[i][0].test(id)) { var el = root.querySelector("#" + CSS.escape(id.replace(rules[i][0], rules[i][1]))); if (el) return { el: el, start: rules[i][2] }; }
    if (nm === "starts" || nm === "ends") { var o = root.querySelector('input[name="' + (nm === "starts" ? "ends" : "starts") + '"]'); if (o) return { el: o, start: nm === "starts" }; }
    return null;
  }
  function enhanceDates(root) {
    (root || document).querySelectorAll('input[type="date"]:not([data-dp]), input[type="datetime-local"]:not([data-dp])').forEach(function (inp) {
      inp.setAttribute("data-dp", "");
      var b = document.createElement("button");
      b.type = "button"; b.className = (inp.className || "input") + " dp-field";
      if (inp.getAttribute("style")) b.setAttribute("style", inp.getAttribute("style"));
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-label", (inp.getAttribute("aria-label") || (inp.id && document.querySelector('label[for="' + inp.id + '"]') || {}).textContent || "Date").trim());
      b.innerHTML = '<span class="dp-v"></span>' + icon("calendar");
      inp.after(b); inp.classList.add("dp-native"); inp.tabIndex = -1; inp._dpBtn = b; b._dpInp = inp;
      // keep the button in sync when page code sets .value directly
      Object.defineProperty(inp, "value", { configurable: true, get: function () { return nativeVal.get.call(this); }, set: function (v) { nativeVal.set.call(this, v); dpPaintField(this); } });
      inp.addEventListener("focus", function () { b.focus(); });
      dpPaintField(inp);
      b.addEventListener("click", function () { dpFor === inp ? dpClose() : dpOpen(inp); });
    });
  }
  function dpPaintField(inp) {
    var b = inp._dpBtn; if (!b) return; var l = dpLabel(inp);
    b.querySelector(".dp-v").textContent = l || (inp.getAttribute("placeholder") || (inp.type === "datetime-local" ? "Pick date & time" : "Select date"));
    b.classList.toggle("dp-empty", !l); b.disabled = inp.disabled;
  }
  function dpSet(inp, v) {
    nativeVal.set.call(inp, v); dpPaintField(inp);
    inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function dpOpen(inp) {
    dpClose();
    var cur = parseYmd(nativeVal.get.call(inp)), pr = dpPartner(inp), min = parseYmd(inp.min), max = parseYmd(inp.max);
    if (pr && pr.start === false) { var ps = parseYmd(nativeVal.get.call(pr.el)); if (ps && (!min || ps > min)) min = ps; }
    var view = new Date((cur || new Date()).getFullYear(), (cur || new Date()).getMonth(), 1), focusD = cur || new Date(), t = dpTime(nativeVal.get.call(inp)) || [18, 0];
    var isDT = inp.type === "datetime-local", title = (inp._dpBtn.getAttribute("aria-label") || "Select date");
    dpEl = document.createElement("div"); dpEl.className = "dp"; dpEl.setAttribute("role", "dialog"); dpEl.setAttribute("aria-label", title);
    document.body.appendChild(dpEl); dpFor = inp; inp._dpBtn.setAttribute("aria-expanded", "true");
    function inRange(d) {
      if (!pr) return false; var o = parseYmd(nativeVal.get.call(pr.el)), a = cur; if (!o || !a) return false;
      var lo = pr.start ? a : o, hi = pr.start ? o : a; return d > lo && d < hi;
    }
    function paint() {
      var y = view.getFullYear(), mo = view.getMonth(), first = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate(), today = ymd(new Date());
      var sel = cur ? ymd(cur) : "", other = pr ? nativeVal.get.call(pr.el).slice(0, 10) : "", cells = "";
      for (var i = 0; i < first; i++) cells += "<span></span>";
      for (var d = 1; d <= days; d++) {
        var dt = new Date(y, mo, d), k = ymd(dt), off = (min && dt < min) || (max && dt > max);
        cells += '<button type="button" class="dp-d' + (k === sel ? " sel" : "") + (k === today ? " today" : "") + (k === other ? " end" : "") + (inRange(dt) ? " rng" : "") + '" data-d="' + k + '"' + (off ? " disabled" : "") + ' tabindex="' + (k === ymd(focusD) ? 0 : -1) + '" aria-label="' + d + " " + DP_MON[mo] + " " + y + '"' + (k === sel ? ' aria-pressed="true"' : "") + ">" + d + "</button>";
      }
      var big = cur ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][cur.getDay()] + ", " + cur.getDate() + " " + DP_MON[cur.getMonth()].slice(0, 3) : "No date yet";
      var hrs = "", mins = "";
      if (isDT) { for (var h = 0; h < 24; h++) hrs += '<option value="' + h + '"' + (h === t[0] ? " selected" : "") + ">" + ((h % 12) || 12) + (h < 12 ? " am" : " pm") + "</option>"; [0, 15, 30, 45].forEach(function (m) { mins += '<option value="' + m + '"' + (m === t[1] ? " selected" : "") + ">:" + String(m).padStart(2, "0") + "</option>"; }); }
      dpEl.innerHTML =
        '<div class="dp-h"><span class="dp-eb">' + esc(title) + '</span><b>' + big + (isDT && cur ? '<small>' + fmt12(t[0], t[1]) + "</small>" : "") + "</b></div>" +
        '<div class="dp-nav"><button type="button" class="dp-nb" data-m="-1" aria-label="Previous month">' + icon("chevl") + '</button><span>' + DP_MON[mo] + " " + y + '</span><button type="button" class="dp-nb" data-m="1" aria-label="Next month">' + icon("chev") + "</button></div>" +
        '<div class="dp-w">' + DP_DOW.map(function (w) { return "<span>" + w + "</span>"; }).join("") + '</div><div class="dp-g">' + cells + "</div>" +
        (isDT ? '<div class="dp-t"><span>Time</span><select class="select" data-t="h" aria-label="Hour">' + hrs + '</select><select class="select" data-t="m" aria-label="Minutes">' + mins + "</select></div>" : "") +
        '<div class="dp-f"><button type="button" class="btn-text" data-a="clear">Clear</button><button type="button" class="btn-text" data-a="today">Today</button>' + (isDT ? '<button type="button" class="btn btn-sm btn-primary" data-a="done">Done</button>' : "") + "</div>";
      place();
    }
    function commit() {
      if (!cur) return;
      var v = ymd(cur) + (isDT ? "T" + String(t[0]).padStart(2, "0") + ":" + String(t[1]).padStart(2, "0") : "");
      dpSet(inp, v);
    }
    function place() {
      var r = inp._dpBtn.getBoundingClientRect(), w = dpEl.offsetWidth, h = dpEl.offsetHeight;
      if (innerWidth < 560) { dpEl.classList.add("sheet"); dpEl.style.left = dpEl.style.top = ""; return; }
      var top = r.bottom + 8; if (top + h > innerHeight - 8 && r.top - h - 8 > 8) top = r.top - h - 8;
      if (top + h > innerHeight - 8) top = innerHeight - h - 8;   // never spill off-screen
      dpEl.style.top = Math.max(8, top) + "px"; dpEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + "px";
    }
    dpEl.addEventListener("click", function (e) {
      e.stopPropagation();
      var d = e.target.closest("[data-d]"), n = e.target.closest("[data-m]"), a = e.target.closest("[data-a]");
      if (d && !d.disabled) { cur = focusD = parseYmd(d.dataset.d); commit(); if (isDT) { paint(); dpEl.querySelector(".dp-d.sel").focus(); } else dpClose(true); }
      else if (n) { view.setMonth(view.getMonth() + +n.dataset.m); paint(); }
      else if (a) {
        if (a.dataset.a === "clear") { dpSet(inp, ""); dpClose(true); }
        if (a.dataset.a === "today") { var td = new Date(); if ((!min || td >= min) && (!max || td <= max)) { cur = focusD = new Date(td.getFullYear(), td.getMonth(), td.getDate()); view = new Date(cur.getFullYear(), cur.getMonth(), 1); commit(); isDT ? paint() : dpClose(true); } }
        if (a.dataset.a === "done") { if (!cur) { cur = new Date(); cur.setHours(0, 0, 0, 0); } commit(); dpClose(true); }
      }
    });
    dpEl.addEventListener("change", function (e) { var s = e.target.closest("[data-t]"); if (!s) return; t[s.dataset.t === "h" ? 0 : 1] = +s.value; if (cur) commit(); paint(); });
    dpEl.addEventListener("keydown", function (e) {
      var k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (e.key === "Escape") { e.preventDefault(); dpClose(true); return; }
      if (!k || !e.target.classList.contains("dp-d")) return;
      e.preventDefault(); focusD = new Date(focusD.getFullYear(), focusD.getMonth(), focusD.getDate() + k);
      if (focusD.getMonth() !== view.getMonth() || focusD.getFullYear() !== view.getFullYear()) view = new Date(focusD.getFullYear(), focusD.getMonth(), 1);
      paint(); var f = dpEl.querySelector('[data-d="' + ymd(focusD) + '"]'); if (f) f.focus();
    });
    paint();
    void dpEl.offsetWidth; dpEl.classList.add("on");
    var f0 = dpEl.querySelector(".dp-d.sel") || dpEl.querySelector('.dp-d[tabindex="0"]'); if (f0) f0.focus({ preventScroll: true });
  }
  function dpClose(refocus) {
    if (!dpEl) return; var inp = dpFor; dpEl.remove(); dpEl = null; dpFor = null;
    if (inp && inp._dpBtn) { inp._dpBtn.setAttribute("aria-expanded", "false"); if (refocus) inp._dpBtn.focus(); }
  }
  /* ---------- Venco time picker (input[type=time]) — same idea: hidden native input, branded list ---------- */
  function tpLabel(v) { var m = /^(\d{2}):(\d{2})/.exec(v || ""); return m ? fmt12(+m[1], +m[2]) : ""; }
  function enhanceTimes(root) {
    (root || document).querySelectorAll('input[type="time"]:not([data-dp])').forEach(function (inp) {
      inp.setAttribute("data-dp", "");
      var b = document.createElement("button");
      b.type = "button"; b.className = (inp.className || "input") + " dp-field tp-field";
      if (inp.getAttribute("style")) b.setAttribute("style", inp.getAttribute("style"));
      b.setAttribute("aria-haspopup", "listbox"); b.setAttribute("aria-label", inp.getAttribute("aria-label") || "Time");
      b.innerHTML = '<span class="dp-v"></span>' + icon("clock");
      inp.after(b); inp.classList.add("dp-native"); inp.tabIndex = -1; inp._dpBtn = b;
      Object.defineProperty(inp, "value", { configurable: true, get: function () { return nativeVal.get.call(this); }, set: function (v) { nativeVal.set.call(this, v); tpPaint(this); } });
      inp.addEventListener("focus", function () { b.focus(); });
      tpPaint(inp);
      b.addEventListener("click", function () { dpFor === inp ? dpClose() : tpOpen(inp); });
    });
  }
  function tpPaint(inp) { var b = inp._dpBtn, l = tpLabel(nativeVal.get.call(inp)); b.querySelector(".dp-v").textContent = l || "Select time"; b.classList.toggle("dp-empty", !l); b.disabled = inp.disabled; }
  function tpOpen(inp) {
    dpClose();
    var cur = nativeVal.get.call(inp).slice(0, 5), opts = "";
    for (var m = 0; m < 24 * 60; m += 30) { var v = String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); opts += '<button type="button" role="option" class="tp-o' + (v === cur ? " sel" : "") + '" data-t="' + v + '"' + (v === cur ? ' aria-selected="true"' : "") + ">" + fmt12(Math.floor(m / 60), m % 60) + "</button>"; }
    if (cur && opts.indexOf('data-t="' + cur + '"') < 0) opts = '<button type="button" role="option" class="tp-o sel" data-t="' + cur + '" aria-selected="true">' + tpLabel(cur) + "</button>" + opts;
    dpEl = document.createElement("div"); dpEl.className = "dp tp"; dpEl.setAttribute("role", "listbox"); dpEl.setAttribute("aria-label", inp._dpBtn.getAttribute("aria-label"));
    dpEl.innerHTML = '<div class="tp-l">' + opts + "</div>";
    document.body.appendChild(dpEl); dpFor = inp; inp._dpBtn.setAttribute("aria-expanded", "true");
    var r = inp._dpBtn.getBoundingClientRect(), w = Math.max(r.width, 150);
    dpEl.style.width = w + "px";
    if (innerWidth < 560) dpEl.classList.add("sheet");
    else { var h = dpEl.offsetHeight, top = r.bottom + 6; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6); dpEl.style.top = top + "px"; dpEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + "px"; }
    var sel = dpEl.querySelector(".tp-o.sel") || dpEl.querySelector('[data-t="09:00"]'), list = dpEl.querySelector(".tp-l");
    if (sel) list.scrollTop = sel.offsetTop - list.clientHeight / 2 + sel.offsetHeight / 2;
    void dpEl.offsetWidth; dpEl.classList.add("on"); if (sel) sel.focus({ preventScroll: true });
    dpEl.addEventListener("click", function (e) { e.stopPropagation(); var o = e.target.closest("[data-t]"); if (!o) return; dpSet(inp, o.dataset.t); tpPaint(inp); dpClose(true); });
    dpEl.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); dpClose(true); return; }
      var k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k || !e.target.classList.contains("tp-o")) return;
      e.preventDefault(); var n = k > 0 ? e.target.nextElementSibling : e.target.previousElementSibling; if (n) n.focus();
    });
  }
  document.addEventListener("click", function (e) { if (dpEl && !e.target.closest(".dp, .dp-field")) dpClose(); });
  window.addEventListener("resize", function () { dpClose(); });
  document.addEventListener("scroll", function (e) { if (dpEl && !dpEl.contains(e.target) && innerWidth >= 560) dpClose(); }, true);

  var markQ; new MutationObserver(function (recs) { if (markQ || noise(recs)) return; markQ = requestAnimationFrame(function () { markQ = 0; markIconOnly(); }); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", function () { markIconOnly(); });

  function startTour(fresh) {
    var go = function () { if (window.VMTour) window.VMTour.start(fresh); };
    if (window.VMTour) return go();
    var sc = document.createElement("script"); sc.src = "js/tour.js"; sc.onload = go; document.head.appendChild(sc);
  }
  // restock alerts: residents waiting for an out-of-stock product (RES-011 / merchant side)
  function waitingCount(id) { var h = 0, k = String(id); for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; var p = product(id); var base = p && p.stock <= 0 ? 2 + h % 6 : 0; return base + ((read("venco:r:restock", {}) || {})[id] ? 1 : 0); }
  // residents who asked to hear when it's back are told automatically, the moment stock goes from 0 to above 0
  function notifyRestock(id, n) { var all = read("venco:m:restocked", {}) || {}; all[id] = Date.now(); write("venco:m:restocked", all); var p = product(id); n = n || waitingCount(id); logActivity("stock", "Told " + n + " waiting resident" + (n === 1 ? "" : "s") + " that " + (p ? p.name : "a product") + " is back", "Sent automatically when stock came back", "product.html?id=" + id, ["Venco", "System"]); }
  window.VM = {
    DEMO: DEMO,
    // FRD alignment helpers
    preview: preview, released: function (k) { return !!RELEASED[k]; }, restricted: restricted, ACCESS: ACCESS, ACCESS_DEFAULT: ACCESS_DEFAULT, roleAccess: roleAccess, accessFor: accessFor, can: can, meMember: meMember, kyc: kyc, saveKyc: saveKyc, kycItems: kycItems, readyItems: readyItems, isPharmacy: isPharmacy, kycPct: kycPct, kycDone: kycDone, canGoLive: canGoLive, showChecklist: showChecklist, ID_NAMES: ID_NAMES,
    verifiedInfo: verifiedInfo, confetti: confetti, burst: burst, VERIFIED_RULES: VERIFIED_RULES, isFragile: isFragile, gateOf: gateOf, telOf: telOf, hasBank: hasBank, commissionFor: commissionFor, commissionRate: COMMISSION,   /* the signed-in store's rate (store → category → default) */ commissionRate: COMMISSION, vencoHold: vencoHold, startTour: startTour, completeModal: completeModal, PAUSES: PAUSES, pauseTime: pauseTime, localDT: localDT, chime: chime, TONES: TONES, guard: guard, leaveCheck: leaveCheck, costOf: costOf, setCost: setCost, margin: margin, COMMISSION: COMMISSION, ratePct: function () { return Math.round(COMMISSION * 100) + "%"; }, NAV: NAV, stepUp: stepUp,
    waitingCount: waitingCount, notifyRestock: notifyRestock, lastTold: function () { var t = lastTold; lastTold = null; return t; }, isOwnDelivery: isOwnDelivery, dlvKeep: dlvKeep, keepOf: keepOf, whereOf: whereOf, appealModal: appealModal, FLOW: FLOW,
    // data
    sid: sid, store: store, signedIn: signedIn, signIn: signIn, signOut: signOut, user: user, role: role, isOwner: isOwner, setRole: setRole, ROLES: ROLES,
    products: products, product: product, saveProduct: saveProduct, addProduct: addProduct, deleteProduct: deleteProduct,
    orders: orders, order: order, relayTel: relayTel, residentTel: residentTel, updateOrder: updateOrder, assignRider: assignRider, dispatchOwn: dispatchOwn, exportPdf: exportPdf, info: info, backTarget: backTarget, replyModal: replyModal, reviewModal: reviewModal, reviewItems: reviewItems, residentContact: residentContact, residentMessage: residentMessage, riderContact: riderContact, canContactRider: canContactRider, until: until, isScheduled: isScheduled, slaMs: slaMs, slotOf: slotOf, packBy: packBy, deliveryTag: deliveryTag, PARTNERS: PARTNERS, partner: partner, partnerFor: partnerFor, orderPop: orderPop, testOrderPop: testOrderPop, demoOrder: demoOrder, storeStatus: storeStatus, ownRiders: ownRiders, deliveryMode: deliveryMode, relayCall: relayCall, maskName: maskName, PAID: PAID, FLOW: FLOW, LABEL: LABEL, PFLOW: PFLOW, LABEL_PICK: LABEL_PICK, isPickup: isPickup, statusLabel: statusLabel, pickupReadyBy: pickupReadyBy, pointLabel: pointLabel, branchPoint: branchPoint,
    stats: stats, pct: pct, reviews: reviews, replyReview: replyReview,
    activity: activity, logActivity: logActivity, ACT_AREAS: ACT_AREAS,
    wallet: wallet, requestPayout: requestPayout, promos: promos, savePromo: savePromo, deletePromo: deletePromo,
    verify: verify, isLive: isLive, isFresh: isFresh, setVerify: setVerify, createStore: createStore, placeShort: placeShort, inTown: inTown, townNeedsCac: townNeedsCac, emailOk: emailOk, V_LABEL: V_LABEL,
    pl: pl, catKeyOf: catKeyOf, branchPrices: branchPrices, productModal: productModal, EMBED: EMBED, IMG_SPEC: IMG_SPEC, imgSpecText: imgSpecText, imgCheck: imgCheck, fileErr: fileErr, settings: settings, saveSettings: saveSettings, notifications: notifications, markRead: markRead, STORE_CATS: STORE_CATS, STORE_CATS_SOON: STORE_CATS_SOON, TAB_MAX: TAB_MAX, TAB_LEN: TAB_LEN, storeTabs: storeTabs, tabError: tabError, addStoreTab: addStoreTab, markSeen: markSeen, hasHistory: hasHistory, notifRow: notifRow, ordersSummary: ordersSummary, shortAgo: shortAgo, signInAs: signInAs, saveSettingsOf: saveSettingsOf, payoutBank: payoutBank, setBranchStock: setBranchStock, payoutMode: payoutMode, branchMoney: branchMoney, allowedFor: allowedFor, sessionBranches: sessionBranches, BUSINESSES: BUSINESSES, branchIds: branchIds, allBranches: allBranches, branchRec: branchRec, branchStatus: branchStatus, mainOf: mainOf, mainBranch: mainBranch, addBranch: addBranch, updateBranch: updateBranch, closeBranch: closeBranch, reopenBranch: reopenBranch, approveBranch: approveBranch, setMainBranch: setMainBranch, deleteBranch: deleteBranch, openOrdersOf: openOrdersOf, biz: biz, slugify: slugify, multiBranch: multiBranch, branchLabel: branchLabel, scope: scope, isAll: isAll, setScope: setScope, bizName: bizName, scopeName: scopeName, branchTag: branchTag, findOrder: findOrder, BUSINESS_KEYS: BUSINESS_KEYS, invFor: invFor, rawOrdersOf: function (s) { return rawOrders(s).map(protect); }, rawOrdersAdmin: function (s) { return rawOrders(s).map(function (o) { var p = protect(o); p.customer = Object.assign({}, p.customer, { name: (o.customer || {}).name || p.customer.name, phone: (o.customer || {}).phone || "", unit: (o.customer || {}).unit || (o.address && o.address.title) || "" }); p.address = o.address || p.address; return p; }); },   /* Venco Admin: same records, resident details unmasked */ stores: STORES, customers: CUSTOMERS,
    // ui
    mount: mount, icon: icon, toast: toast, modal: modal, confirm: confirmBox, pill: pill, thumb: thumb, barChart: barChart, areaChart: areaChart, period: period, periodBar: periodBar, PERIODS: PERIODS, rangeText: rangeText, report: report, changeText: changeText, prevLabel: prevLabel, deliveryBy: deliveryBy, stageAt: stageAt, dayKey: dayKey, pager: pager, pageSlice: pageSlice, pageClamp: pageClamp, onPage: onPage, PAGE_SIZE: PAGE_SIZE, sparkline: sparkline, paintCounts: paintCounts,
    naira: naira, short: short, esc: esc, fmtDate: fmtDate, fmtTime: fmtTime, fmtWhen: fmtWhen, fmtSpan: fmtSpan, ago: ago, initials: initials, FIG: FIG, ROOT: ROOT, logoImg: logoImg
  };
})();
