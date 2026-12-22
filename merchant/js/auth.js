// Venco Merchant Portal · accounts, one-time codes, onboarding session and team invites (window.VAUTH)
// Loads after js/merchant.js (and js/account.js where a page uses ACC). Used by index.html (sign in),
// onboarding.html (create your account), invite.html (accept an invite) and settings.html (password, invites).
//
// venco:m:accounts   { [emailLower]: { email, phone, name, sid, role, pw, verified: {email, phone}, emailAsk?, createdAt, seeded? } }
//                    Sign-up (onboarding step 1) verifies the phone (SMS code) and then the email (email code) and only
//                    then creates the account, with a password and verified: { email: true, phone: true }.
//                    Sign-in is email or phone + password; a one-time code is the fallback and the forgot-password path,
//                    and an account without a password (older / seeded) signs in with a code once, then creates one.
//                    pw = SHA-256 hex of "<emailLower>|<password>" (crypto.subtle), or null for accounts that sign in
//                    with a one-time code (the seeded owners and team). sid is set as soon as sign-up finishes (the store
//                    exists in limited mode); older draft accounts may still have sid null.
// venco:m:obsession  { email, at }  the draft application this browser is working on (onboarding.html)
// venco:m:draft:<e>  the draft application itself, saved as the owner goes (never holds the password)
// venco:m:invites    { [token]: { sid, store, email, name, role, branches, access, by, at, exp, usedAt } }
// venco:m:lock       { [emailLower]: { fails, until } }  5 wrong passwords lock the account for a minute
(function () {
  var VM = window.VM;
  var KEY = "venco:m:accounts", OB = "venco:m:obsession", INV = "venco:m:invites", LOCK = "venco:m:lock";
  var DAY = 86400000, INVITE_DAYS = 7, LOCK_MS = 60000, MAX_FAILS = 5;
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(s) { return VM.esc(s); }
  function lower(e) { return String(e || "").trim().toLowerCase(); }
  function normPhone(p) { var d = String(p || "").replace(/\D/g, ""); if (d.length === 13 && d.indexOf("234") === 0) d = "0" + d.slice(3); if (d.length === 10 && d[0] !== "0") d = "0" + d; return d; }
  function fmtPhone(p) { var d = normPhone(p); return d.length === 11 ? d.slice(0, 4) + " " + d.slice(4, 7) + " " + d.slice(7) : String(p || ""); }
  function maskPhone(p) { var d = normPhone(p); return d.length >= 7 ? d.slice(0, 4) + " ••• " + d.slice(-4) : String(p || ""); }
  function maskEmail(e) { var m = /^([^@]+)@(.+)$/.exec(String(e || "")); if (!m) return e; return m[1].slice(0, 2) + "•••@" + m[2]; }

  /* ---------- seeded accounts (existing stores keep working) ---------- */
  // Owner phones for the existing stores, so "Email or phone" and one-time codes work for every seeded owner.
  var SEED_PHONES = { unilever: "0803 555 0142", medplus: "0803 555 0143", nestle: "0803 555 0144", cashncarry: "0803 555 0145", westcoast: "0803 555 0146", cway: "0803 555 0147", reckitt: "0803 555 0148" };
  var SEED_TEAM = [["tobi@venco.shop", "Tobi Martins", "Manager", "0802 311 4470", "unilever"], ["grace@venco.shop", "Grace Etim", "Staff", "0813 902 6621", "unilever"]];
  // Demo sign-in: every seeded account (store owners + the Unilever team) signs in with this password, on any device.
  // Stored as the marker "demo" so it survives without Web Crypto; a password the user sets replaces it.
  var DEMO_PW = "Venco2026";
  // the Unilever demo owner moved from adaeze@venco.shop to merchant-test@venco.co: carry older browsers over once
  var MOVED = { "adaeze@venco.shop": ["merchant-test@venco.co", "unilever"] };
  function migrate(list) {
    var changed = false;
    Object.keys(MOVED).forEach(function (old) {
      var to = MOVED[old][0], sk = "venco:m:settings:" + MOVED[old][1], set = read(sk, null);
      if (set) { var hit = false; (set.staff || []).forEach(function (m) { if (lower(m.email) === old) { m.email = to; hit = true; } }); if (set.account && lower(set.account.email) === old) { set.account.email = to; hit = true; } if (hit) write(sk, set); }
      if (list[old] && list[old].seeded && !list[to]) { list[to] = Object.assign({}, list[old], { email: to }); delete list[old]; changed = true; }
      var ses = read("venco:m:session", null); if (ses && lower(ses.acct) === old) { ses.acct = to; write("venco:m:session", ses); }
    });
    return changed;
  }
  function seed(list) {
    var changed = migrate(list);
    function add(r) { var k = lower(r.email); if (!k) return; if (list[k]) { if (list[k].seeded && !list[k].pw) { list[k].pw = "demo"; changed = true; } return; } list[k] = r; changed = true; }
    Object.keys(VM.stores).forEach(function (s) {
      var st = VM.stores[s]; if (!st || st.branchOnly) return;
      var set = VM.settings(s), own = (set.staff || [])[0] || {}, acc = set.account || {}, email = acc.email || own.email;
      if (!email) return;
      add({ email: email, phone: acc.phone || SEED_PHONES[s] || set.phone || "", name: acc.name || own.name || st.short || st.name, sid: s, role: "Owner", pw: "demo", verified: { email: true, phone: true }, createdAt: Date.now(), seeded: true });
    });
    SEED_TEAM.forEach(function (t) { add({ email: t[0], name: t[1], role: t[2], phone: t[3], sid: t[4], pw: "demo", verified: { email: true, phone: true }, createdAt: Date.now(), seeded: true }); });
    return changed;
  }
  function all() { var l = read(KEY, null) || {}; if (seed(l) || !read(KEY, null)) write(KEY, l); return l; }
  function list() { var l = all(); return Object.keys(l).map(function (k) { return l[k]; }); }
  function byEmail(e) { return all()[lower(e)] || null; }
  function byPhone(p) { var d = normPhone(p); if (d.length < 10) return null; return list().filter(function (a) { return normPhone(a.phone) === d; })[0] || null; }
  // "Email or phone" → the account, or null
  function find(id) { id = String(id || "").trim(); if (!id) return null; return id.indexOf("@") > -1 ? byEmail(id) : byPhone(id); }
  function save(acc) { var l = all(); l[lower(acc.email)] = acc; write(KEY, l); return acc; }
  function update(email, patch) { var l = all(), k = lower(email); if (!l[k]) return null; l[k] = Object.assign({}, l[k], patch); write(KEY, l); return l[k]; }
  function remove(email) { var l = all(); delete l[lower(email)]; write(KEY, l); del("venco:m:draft:" + lower(email)); }
  // an account's email changes (Settings → Account): the record moves to its new key
  function rekey(oldEmail, newEmail, patch) {
    var l = all(), a = l[lower(oldEmail)]; if (!a) return null;
    delete l[lower(oldEmail)]; a = Object.assign({}, a, patch || {}, { email: newEmail });
    if (lower(oldEmail) !== lower(newEmail)) a.pw = null;   // the password hash is salted with the email; sign in with a code until a new one is set
    l[lower(newEmail)] = a; write(KEY, l); return a;
  }

  /* ---------- passwords ---------- */
  function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function hash(email, pw) {
    var txt = lower(email) + "|" + pw;
    if (window.crypto && crypto.subtle && window.TextEncoder) return crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)).then(hex);
    var h = 2166136261; for (var i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }   // no Web Crypto (insecure origin)
    return Promise.resolve("fnv" + (h >>> 0).toString(16));
  }
  function checkPw(acc, pw) { if (!acc || !acc.pw) return Promise.resolve(false); if (acc.pw === "demo") return Promise.resolve(pw === DEMO_PW); return hash(acc.email, pw).then(function (h) { return h === acc.pw; }); }
  function setPassword(email, pw) { return hash(email, pw).then(function (h) { return update(email, { pw: h, pwAt: Date.now() }); }); }
  // 0 empty · 1 too short · 2 okay · 3 good · 4 strong
  function strength(p) {
    p = String(p || ""); if (!p) return 0; if (p.length < 8) return 1;
    var s = 2; if (/[a-z]/i.test(p) && /\d/.test(p)) s++; if ((/[A-Z]/.test(p) && /[a-z]/.test(p) && /[^A-Za-z0-9]/.test(p)) || p.length >= 14) s++;
    return Math.min(4, s);
  }
  // The three rules a new password must meet, shown as a live checklist under the field
  function pwRules(p) {
    p = String(p || "");
    return [["len", "At least 8 characters", p.length >= 8], ["letter", "A letter", /[a-z]/i.test(p)], ["num", "A number", /\d/.test(p)]];
  }
  // What's still missing, in plain words: "Your password needs a number", "… needs 3 more characters and a letter"
  function pwMissing(p) {
    p = String(p || ""); if (!p) return "Create a password";
    var r = pwRules(p), need = [];
    if (!r[0][2]) { var n = 8 - p.length; need.push(n + " more character" + (n === 1 ? "" : "s")); }
    if (!r[1][2]) need.push("a letter");
    if (!r[2][2]) need.push("a number");
    return need.length ? "Your password needs " + need.join(need.length > 2 ? ", " : " and ").replace(/, ([^,]*)$/, " and $1") : "";
  }
  var STRENGTH = ["", "", "", "Good password", "Strong password"];
  function meterHtml(id) {
    return '<div class="va-meter" id="' + id + '" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<ul class="va-rules" id="' + id + 'Rules" aria-label="Password needs">' + pwRules("").map(function (r) { return '<li data-r="' + r[0] + '">' + RULE_IC + r[1] + "</li>"; }).join("") +
      '<li class="va-st" id="' + id + 'Txt" aria-live="polite"></li></ul>';
  }
  var RULE_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="ok" d="m6 12.5 4 4 8-9"/><circle class="no" cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/></svg>';
  function paintMeter(id, pw) {
    var m = document.getElementById(id), t = document.getElementById(id + "Txt"), ul = document.getElementById(id + "Rules"), s = strength(pw);
    if (m) m.className = "va-meter s" + s;
    if (ul) pwRules(pw).forEach(function (r) { var li = ul.querySelector('[data-r="' + r[0] + '"]'); if (li) { li.classList.toggle("met", r[2]); li.setAttribute("aria-label", r[1] + (r[2] ? ", done" : ", missing")); } });
    if (t) t.textContent = STRENGTH[s];
  }
  function pwField(id, label, auto) {
    return '<div class="va-pw"><input class="input" id="' + id + '" type="password" autocomplete="' + (auto || "current-password") + '" placeholder="' + esc(label || "Enter password") + '"><button type="button" data-pw-toggle="' + id + '" aria-label="Show password">Show</button></div>';
  }
  function wirePw(root) {
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pw-toggle]"); if (!b) return;
      var p = document.getElementById(b.dataset.pwToggle); if (!p) return;
      p.type = p.type === "password" ? "text" : "password"; b.textContent = p.type === "password" ? "Show" : "Hide"; b.setAttribute("aria-label", p.type === "password" ? "Show password" : "Hide password");
    });
  }

  /* ---------- wrong-password lock ---------- */
  function lockOf(email) { var l = read(LOCK, {}) || {}, x = l[lower(email)] || { fails: 0 }; if (x.until && x.until <= Date.now()) { x = { fails: 0 }; l[lower(email)] = x; write(LOCK, l); } return x; }
  function lockedFor(email) { var x = lockOf(email); return x.until ? Math.max(0, x.until - Date.now()) : 0; }
  function fail(email) { var l = read(LOCK, {}) || {}, x = lockOf(email); x.fails = (x.fails || 0) + 1; if (x.fails >= MAX_FAILS) { x.until = Date.now() + LOCK_MS; x.fails = 0; } l[lower(email)] = x; write(LOCK, l); return x; }
  function clearFails(email) { var l = read(LOCK, {}) || {}; delete l[lower(email)]; write(LOCK, l); }

  /* ---------- signing in ---------- */
  function member(acc) { if (!acc || !acc.sid || !VM.stores[acc.sid]) return null; return (VM.settings(acc.sid).staff || []).filter(function (m) { return lower(m.email) === lower(acc.email); })[0] || null; }
  // "" when the account can sign in; otherwise the reason (drafts sign in to their application instead)
  function blocked(acc) {
    if (!acc) return "none";
    if (!acc.sid) return "";
    if (!VM.stores[acc.sid]) return "We can’t find the store for this account. Contact Venco Support.";
    if (acc.role === "Owner") return "";
    var m = member(acc);
    if (!m) return "You’re no longer on this store’s team. Ask the owner for a new invite.";
    if (m.active === false) return "Your access to this store is switched off. Ask the store owner to turn it back on.";
    return "";
  }
  function safeNext(next, fallback) { return next && /^[a-z-]+\.html(\?[^#]*)?(#[\w-]*)?$/.test(next) ? next : fallback || "dashboard.html"; }
  // signs the account in to its store with its role; returns where to go next
  function signIn(acc, keep, next) {
    clearFails(acc.email);
    if (!acc.sid) { write(OB, { email: acc.email, at: Date.now() }); update(acc.email, { lastIn: Date.now() }); return "onboarding.html"; }
    if (acc.role === "Owner") VM.signIn(acc.sid, acc.name);
    else { var m = member(acc) || {}; VM.signInAs({ name: m.name || acc.name, email: acc.email, role: m.role || acc.role, branches: m.branches || [] }, acc.sid); }
    var ses = read("venco:m:session", {}) || {};
    ses.email = acc.email; ses.acct = lower(acc.email); ses.keep = keep !== false; ses.exp = Date.now() + (keep !== false ? 30 * DAY : 12 * 3600000);
    write("venco:m:session", ses);
    update(acc.email, { lastIn: Date.now() });
    // an owner whose setup isn't finished yet: onboarding.html picks it up again (the draft is saved as they go)
    if (acc.role === "Owner" && read(draftKey(acc.email), null) && VM.verify(acc.sid).status === "limited") write(OB, { email: acc.email, at: Date.now() });
    return safeNext(next);
  }
  // the account behind the current portal session
  function current() { var ses = read("venco:m:session", null); if (!ses) return null; if (ses.acct) return byEmail(ses.acct); var s = VM.sid(), own = (VM.settings(s).staff || [])[0]; return own ? byEmail(own.email) : null; }

  /* ---------- onboarding session (a draft application) ---------- */
  function obEmail() { var o = read(OB, null); return o && o.email ? o.email : ""; }
  function setOb(email) { write(OB, { email: email, at: Date.now() }); }
  function clearOb() { del(OB); }
  function draftKey(email) { return "venco:m:draft:" + lower(email); }

  /* ---------- one-time codes ----------
     A 4-digit code "sent" by SMS or email. When it arrives it is offered as a chip ("From Messages · 1234 · Tap to fill"),
     the same pattern as VM.stepUp. codeBox(el, {channel, onDone}) renders into el and returns { check(), destroy() }. */
  // Sign-in, sign-up, invite and step-up codes are 4 digits
  var CODE_LEN = 4;
  function newCode() { return String(1000 + Math.floor(Math.random() * 9000)); }
  function codeBox(el, opts) {
    opts = opts || {};
    var N = CODE_LEN, code = newCode(), left = 30, timers = [], dead = false, mail = opts.channel === "email";
    var boxes = Array.apply(null, Array(N)).map(function (_, i) { return '<input class="su-d" inputmode="numeric" pattern="[0-9]*" maxlength="1" placeholder=" " autocomplete="one-time-code" aria-label="Digit ' + (i + 1) + " of " + N + '">'; }).join("");
    el.innerHTML = '<div class="va-code"><div class="su-row" role="group" aria-label="' + N + '-digit code">' + boxes + "</div>" +
      '<button type="button" class="su-sms" data-va-chip hidden>' + (mail ? ACCI("mail") : VM.icon("phone")) + "<span>" + (mail ? "From Mail" : "From Messages") + "</span><b>" + code + "</b><span>· Tap to fill</span></button>" +
      '<p class="f-err va-err" hidden></p>' +
      '<div class="su-links"><span class="su-rs">Didn’t get it? <button type="button" class="btn-text" data-va-resend disabled>Resend in 0:30</button></span>' + (opts.extra || "") + "</div></div>";
    var ins = [].slice.call(el.querySelectorAll(".su-d")), chip = el.querySelector("[data-va-chip]"), rs = el.querySelector("[data-va-resend]"), er = el.querySelector(".va-err");
    // the boxes that need fixing turn red: the empty ones for "Enter all 4 digits", all of them for a wrong code
    function bad(msg, all) { er.textContent = msg; er.hidden = false; ins.forEach(function (x) { x.classList.toggle("bad", !!all || !x.value); x.setAttribute("aria-invalid", !!all || !x.value); }); }
    function ok() { ins.forEach(function (x) { x.classList.remove("bad"); x.removeAttribute("aria-invalid"); }); }
    function value() { return ins.map(function (x) { return x.value; }).join(""); }
    function check() {
      if (dead) return true;
      var c = value(); er.hidden = true;
      if (c.length < N) { bad("Enter all " + N + " digits"); return false; }
      if (c !== code) { bad("That code isn’t right. Try again.", true); ins.forEach(function (x) { x.value = ""; }); ins[0].focus(); return false; }
      dead = true; destroy(); if (opts.onDone) opts.onDone(); return true;
    }
    ins.forEach(function (inp, i) {
      inp.addEventListener("input", function () {
        var v = inp.value.replace(/\D/g, ""); er.hidden = true; ok();
        if (v.length > 1) { v.split("").slice(0, N - i).forEach(function (ch, k) { ins[i + k].value = ch; }); ins[Math.min(N - 1, i + v.length)].focus(); } else { inp.value = v; if (v && ins[i + 1]) ins[i + 1].focus(); }
        if (ins.every(function (x) { return x.value; })) check();
      });
      inp.addEventListener("keydown", function (e) { if (e.key === "Backspace" && !inp.value && ins[i - 1]) ins[i - 1].focus(); if (e.key === "Enter") { e.preventDefault(); check(); } });
    });
    // demo: the code "arrives" as a tap-to-fill chip; real build (VENCO_DEMO off): an SMS/email service sends it
    function arrive() { if (window.VENCO_DEMO === false) { console.info("[Venco] code (no SMS/email service connected):", code); return; } timers.push(setTimeout(function () { if (!dead) chip.hidden = false; }, opts.delay != null ? opts.delay : 1600)); }
    chip.addEventListener("click", function () { code.split("").forEach(function (ch, k) { ins[k].value = ch; }); chip.hidden = true; check(); });
    timers.push(setInterval(function () { left--; if (left > 0) rs.textContent = "Resend in 0:" + (left < 10 ? "0" : "") + left; else { rs.textContent = "Resend code"; rs.disabled = false; } }, 1000));
    rs.addEventListener("click", function () {
      if (rs.disabled) return; code = newCode(); chip.querySelector("b").textContent = code;
      left = 30; rs.disabled = true; rs.textContent = "Resend in 0:30"; chip.hidden = true; arrive();
      VM.toast("New code sent to <b>" + esc(opts.to || "you") + "</b>");
    });
    function destroy() { timers.forEach(clearTimeout); timers.forEach(clearInterval); timers = []; }
    arrive();
    if (opts.focus !== false) setTimeout(function () { if (ins[0] && innerWidth > 900) ins[0].focus(); }, 60);
    return { check: check, destroy: destroy, peek: function () { return code; } };
  }
  function ACCI(n) { return window.ACC ? ACC.icon(n) : VM.icon(n === "mail" ? "send" : n); }

  /* ---------- team invites ---------- */
  function token() { var s = ""; for (var i = 0; i < 3; i++) s += Math.random().toString(36).slice(2, 9); return s.slice(0, 20); }
  function invites() { return read(INV, {}) || {}; }
  function newInvite(r) {
    var all = invites(), t = token();
    all[t] = { sid: r.sid, store: r.store, email: r.email, name: r.name, role: r.role, branches: (r.branches || []).slice(), access: r.access || null, by: r.by || "", at: Date.now(), exp: Date.now() + INVITE_DAYS * DAY, usedAt: null };
    write(INV, all); return t;
  }
  function invite(t) { return invites()[t] || null; }
  function saveInvite(t, patch) { var all = invites(); if (!all[t]) return null; all[t] = Object.assign({}, all[t], patch); write(INV, all); return all[t]; }
  function dropInvite(t) { var all = invites(); delete all[t]; write(INV, all); }
  // "ok" | "expired" | "used" | "revoked" | "missing"
  function inviteState(t) {
    var r = invite(t); if (!r) return "missing";
    if (r.usedAt) return "used";
    var st = VM.stores[r.sid] ? VM.settings(r.sid).staff || [] : [], m = st.filter(function (x) { return lower(x.email) === lower(r.email); })[0];
    if (!m || m.token !== t) return "revoked";
    if (r.exp <= Date.now()) return "expired";
    return "ok";
  }
  // The prototype keeps invites in this browser's storage, so the link also carries the invite itself (d=…): opened in
  // another browser or on the invitee's phone, invite.html imports it and the join works there too. A real backend
  // would only need the token.
  function b64e(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function b64d(s) { try { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return JSON.parse(decodeURIComponent(escape(atob(s)))); } catch (e) { return null; } }
  function invitePack(t) {
    var r = invite(t); if (!r) return null;
    var set = VM.settings(r.sid) || {}, member = (set.staff || []).filter(function (x) { return x.token === t; })[0] || null;
    var ns = (read("venco:m:newstores", {}) || {})[r.sid], store = ns ? { name: ns.name, short: ns.short, cat: ns.cat, brand: ns.brand, logo: ns.logo, logoBg: ns.logoBg, time: ns.time, rating: ns.rating } : null;
    return { t: t, r: r, m: member, s: store, n: set.name || null, sh: set.short || null };
  }
  function inviteLink(t) { var p = invitePack(t); return location.href.replace(/[^/]*$/, "") + "invite.html?t=" + encodeURIComponent(t) + (p ? "&d=" + b64e(p) : ""); }
  // invite.html: an invite this browser doesn't know yet, carried in the link → store it (and its store) here
  function importInvite(t, d) {
    var p = b64d(d); if (!p || p.t !== t || !p.r || !p.r.sid || !p.r.email || invite(t)) return false;
    var all = invites(); all[t] = p.r; write(INV, all);
    if (p.s && !VM.stores[p.r.sid]) { var ns = read("venco:m:newstores", {}) || {}; ns[p.r.sid] = Object.assign({ fresh: true }, p.s); write("venco:m:newstores", ns); }
    var key = "venco:m:settings:" + p.r.sid, set = read(key, {}) || {}, staffL = (set.staff || (VM.settings(p.r.sid) || {}).staff || []).slice();
    if (p.m && !staffL.some(function (x) { return lower(x.email) === lower(p.m.email); })) staffL.push(p.m);
    set.staff = staffL; if (p.n && !set.name) set.name = p.n; if (p.sh && !set.short) set.short = p.sh;
    write(key, set);
    return true;
  }
  function copy(text) {
    function fallback() { var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;left:-9999px;top:0"; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} ta.remove(); return ok; }
    try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); }); } catch (e) {}
    return Promise.resolve(fallback());
  }

  /* ---------- Terms and Privacy (short, structured) ---------- */
  var LEGAL = {
    terms: ["Venco Terms of Use", "The basics of using Venco as a merchant.", [
      ["Your account", "Keep your details accurate and your password to yourself. You’re responsible for what happens on your account and your team’s."],
      ["Selling on Venco", "Your store goes live once Venco approves it. The Merchant Agreement sets the rules for orders, pricing, fees and disputes."],
      ["Fees", "Venco takes a commission on the item total of delivered orders. The rate depends on your store’s category (3–9%). Settlements go to your bank the next day."],
      ["Fair use", "No counterfeit, expired or prohibited products, and no misleading prices or listings."],
      ["Changes", "If these terms change, we’ll tell you by email before the change applies."]]],
    privacy: ["Venco Privacy Policy", "What we collect from merchants and why.", [
      ["What we collect", "Your name, contact details, business details, ID and documents, bank details and how you use the portal."],
      ["Why", "To create your account, verify your business, pay your settlements, keep Venco safe and meet the law."],
      ["Verification", "We check your ID, business registration and bank details with trusted verification providers. Venco’s team also reviews every application."],
      ["Sharing", "Only with the providers who help us run Venco, and with authorities when the law requires it. We never sell your data."],
      ["Your choices", "You can see, correct or delete your data. Write to privacy@venco.africa."]]]
  };
  function legal(kind) {
    var x = LEGAL[kind] || LEGAL.terms;
    return VM.modal('<div class="m-modal-h"><div><h2>' + x[0] + "</h2><p>" + x[1] + '</p></div><button class="m-x" type="button" data-close aria-label="Close (Esc)">' + VM.icon("x") + "</button></div>" +
      '<ul class="va-legal">' + x[2].map(function (r) { return "<li><b>" + esc(r[0]) + "</b><span>" + esc(r[1]) + "</span></li>"; }).join("") + "</ul>" +
      '<div class="m-modal-f"><button class="btn btn-primary" type="button" data-close>Done</button></div>');
  }

  /* ---------- styles shared by the sign-in, onboarding and invite pages ---------- */
  var css = [
    ".va-pw{position:relative}.va-pw .input{padding-right:64px;width:100%}",
    ".va-pw button{position:absolute;right:8px;top:50%;transform:translateY(-50%);height:28px;padding:0 9px;border-radius:6px;font:600 12px var(--m-ui);color:var(--v-green);background:none;border:0;cursor:pointer}",
    ".va-pw button:hover{background:var(--m-soft)}",
    ".va-meter{display:flex;gap:4px;margin-top:2px}.va-meter i{flex:1;height:4px;border-radius:4px;background:var(--m-soft)}",
    ".va-rules{list-style:none;display:flex;flex-wrap:wrap;gap:6px 16px;margin:8px 0 0;padding:0;font:500 12.5px/1.3 var(--m-ui);color:var(--m-muted)}",
    ".va-rules li{display:inline-flex;align-items:center;gap:6px}.va-rules svg{width:14px;height:14px;flex:none;color:var(--m-faint)}.va-rules svg .ok{display:none}",
    ".va-rules li.met{color:var(--m-ink-2)}.va-rules li.met svg{color:var(--m-success)}.va-rules li.met svg .ok{display:inline}.va-rules li.met svg .no{display:none}",
    ".va-rules .va-st{margin-left:auto;font-weight:600;color:var(--m-success)}.va-rules .va-st:empty{display:none}",
    ".field.bad .va-rules li:not(.met),.field:has(.va-pw .bad) .va-rules li:not(.met),.field:has(.va-pw .input.bad) .va-rules li:not(.met){color:var(--m-danger)}",
    ".field.bad .va-rules li:not(.met) svg,.field:has(.va-pw .input.bad) .va-rules li:not(.met) svg{color:var(--m-danger)}",
    ".va-meter.s1 i:nth-child(-n+1){background:var(--m-danger)}.va-meter.s2 i:nth-child(-n+2){background:var(--m-warn)}.va-meter.s3 i:nth-child(-n+3){background:var(--m-success)}.va-meter.s4 i{background:var(--m-success)}",
    ".va-code{max-width:400px}.va-err{margin:10px 0 0}",
    ".su-d.bad{border-color:var(--m-danger)!important;background:#fffaf9!important;box-shadow:0 0 0 3px rgba(214,51,28,.14)!important}",
    ".va-to{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:8px;background:var(--m-sunk);border:1px solid var(--m-line);font-size:13.5px;margin-bottom:16px}",
    ".va-to svg{width:17px;height:17px;flex:none;color:var(--m-ink-2)}.va-to b{font-weight:600;color:var(--m-ink)}.va-to .btn-text{margin-left:auto;font-size:12.5px;padding:0}",
    ".va-legal{list-style:none;padding:0;margin:0;display:grid;gap:2px}",
    ".va-legal li{padding:10px 0;border-bottom:1px solid var(--m-line);font-size:13.5px;line-height:1.5}.va-legal li:last-child{border-bottom:0}",
    ".va-legal b{display:block;font-weight:600;color:var(--m-ink)}.va-legal span{color:var(--m-ink-2)}",
    ".va-note{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:8px;font-size:12.5px;line-height:1.45;background:var(--m-sunk);border:1px solid var(--m-line);color:var(--m-ink-2)}",
    ".va-note svg{width:15px;height:15px;flex:none;margin-top:1px}.va-note.warn{background:var(--m-warn-bg);border-color:transparent;color:#8a3a06}.va-note.bad{background:var(--m-danger-bg);border-color:transparent;color:var(--m-danger)}",
    ".va-note .btn-text{padding:0;font-size:12.5px}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  window.VAUTH = {
    all: all, list: list, find: find, byEmail: byEmail, byPhone: byPhone, save: save, update: update, remove: remove, rekey: rekey,
    hash: hash, checkPw: checkPw, setPassword: setPassword, strength: strength, pwRules: pwRules, pwMissing: pwMissing, meterHtml: meterHtml, paintMeter: paintMeter, pwField: pwField, wirePw: wirePw,
    lockedFor: lockedFor, fail: fail, clearFails: clearFails, MAX_FAILS: MAX_FAILS,
    member: member, blocked: blocked, signIn: signIn, safeNext: safeNext, current: current,
    obEmail: obEmail, setOb: setOb, clearOb: clearOb, draftKey: draftKey,
    codeBox: codeBox, newInvite: newInvite, invite: invite, saveInvite: saveInvite, dropInvite: dropInvite, inviteState: inviteState, inviteLink: inviteLink, importInvite: importInvite, copy: copy, INVITE_DAYS: INVITE_DAYS,
    legal: legal, lower: lower, normPhone: normPhone, fmtPhone: fmtPhone, maskPhone: maskPhone, maskEmail: maskEmail
  };
})();
