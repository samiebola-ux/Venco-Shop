// Venco Merchant Portal · sign-up and onboarding (PRD 5.2, FRD MER-001 → MER-008)
// Seven steps. Steps 1 to 3 are required (MER-001; the store address and the kind of business are required from 21 Oct 2026): business details and a password, then ONE code: by SMS, or by email if
// the SMS doesn't arrive (and back). Once it's verified the account AND the store are created, in limited mode, so the dashboard works straight away
// (MER-002). Every step after the kind of business has "Skip for now" and "Save & exit"; what's needed to go live is finished from the setup
// checklist (MER-009).
//   1 Get started              business name, owner, email, phone, password → one code (SMS or email) → account + store
//                              → straight on to step 2 (the store's location)
//   2 Where's your store?      inside an estate (estate + property unit, or "Estate not listed?") or a retail outlet
//                              (city, area, street, building) · pickup point and map pin · what you sell
//   3 Who can order from you?  coverage only (delivery is set later, from the dashboard / Storefront). Estate store: "Only my estate" (Single Estate) by default;
//                              "Deliver to more estates?" → Registered with CAC? → Multiple Estates / Citywide.
//                              In-town store: Nearby estates (10 km of the area) or Citywide; Registered with CAC?
//                              (VencoStore.INTOWN_NEEDS_CAC: without CAC it saves but can't go live).
//                              Delivery isn't asked here: it's chosen later from the dashboard / Storefront.
//   4 Verification             owner's ID (NIMC) · RC/BN + certificate (CAC register) · PCN licence · proof of address
//   5 Payout                   bank + live name enquiry + name-match check
//   6 Merchant Agreement       (MER-006, checkbox here and in the document)
//   7 Review & submit          MER-008: identity + bank + agreement (+ PCN) → submitted for review, else limited
// Modes on the same page:
//   onboarding.html?complete=<item>  finish one checklist item for the signed-in store:
//                                    identity | cac | licence | bank | agreement | coverage
//                                    (cac: a starter adds a CAC registration later, to deliver beyond its estate)
//   onboarding.html?reapply=1        a NEW application for a rejected store (distinct from VM.appealModal)
// Drafts: before the account exists → venco:m:onboarding (contact details only, never the password). After → venco:m:draft:<email>
// (VAUTH.draftKey). venco:m:obsession marks the setup this browser is on, so onboarding.html resumes it.
(function () {
  var VS = window.VencoStore, wiz = document.getElementById("wiz");
  var I = function (n) { return ACC.icon(n); }, esc = VM.esc;
  var q = new URLSearchParams(location.search), COMPLETE = q.get("complete"), REAPPLY = q.has("reapply") && !COMPLETE;
  var CMODES = ["identity", "cac", "licence", "bank", "agreement", "coverage"];
  if (COMPLETE && CMODES.indexOf(COMPLETE) < 0) COMPLETE = "identity";
  // ?embed=1: one completion step shown inside a pop-up on the portal (VM.completeModal); talks to it via postMessage
  var EMBED = !!COMPLETE && q.has("embed") && window.parent !== window;
  function toHost(m) { try { window.parent.postMessage(Object.assign({ vmComplete: true }, m), location.origin); } catch (e) {} }
  if (EMBED) {
    document.documentElement.classList.add("ob-embed");
    try { if (window.parent.VM && window.parent.VM.toast) VM.toast = function (h) { window.parent.VM.toast(h); }; } catch (e) {}
    document.addEventListener("click", function (e) { var a = e.target.closest('a[href="dashboard.html"]'); if (a) { e.preventDefault(); toHost({ type: "close" }); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !document.querySelector(".m-scrim")) toHost({ type: "close" }); });
    // tell the pop-up how tall the form is, so it fits the content instead of a fixed 780px
    var lastH = 0, sizeIt = function () { var w = document.querySelector(".wiz"); if (!w) return; var h = Math.ceil(w.getBoundingClientRect().height + 8); if (Math.abs(h - lastH) > 2) { lastH = h; toHost({ type: "size", h: h }); } };
    if (window.ResizeObserver) new ResizeObserver(sizeIt).observe(document.body); window.addEventListener("load", sizeIt); setTimeout(sizeIt, 50);
  }
  if ((COMPLETE || REAPPLY) && !VM.signedIn()) { location.replace("index.html?next=" + encodeURIComponent("onboarding.html" + location.search)); return; }
  // finishing setup (owner's ID, CAC papers, licence, bank, agreement) or re-applying is the owner's job:
  // team members can't open these steps, upload anything here or see what the owner entered
  if ((COMPLETE || REAPPLY) && !VM.isOwner()) {
    if (EMBED) { toHost({ type: "close" }); }
    wiz.innerHTML = '<div class="card" style="max-width:480px;margin:48px auto"><div class="empty" style="padding:48px 20px"><span class="art">' + VM.icon("lock") + "</span>" +
      "<h3>Only the store owner can do this</h3><p>The owner’s ID, business documents and bank details are private to the store owner. Ask them to finish this step.</p>" +
      '<div class="row" style="justify-content:center;margin-top:10px"><a class="btn btn-primary" href="dashboard.html">Back to overview</a></div></div></div>';
    return;
  }

  var ESTATES = VS.ESTATES.map(function (e) { return e.name; }), AREAS = VS.AREAS.map(function (a) { return a.name; }), RADIUS = VS.RADIUS_KM;
  var CATS = VM.STORE_CATS.concat(["Other"]), SOON = VM.STORE_CATS_SOON || [];   // live categories (+ your own wording); coming soon ones shown disabled
  var HOURS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(function (x) { return [x, "08:00", "21:00", true]; });
  var AREA_LGA = { Lekki: "Eti-Osa", "Victoria Island": "Eti-Osa", Ikoyi: "Eti-Osa", Ajah: "Eti-Osa", Ikeja: "Ikeja", Yaba: "Lagos Mainland", Surulere: "Surulere", Maryland: "Kosofe", Gbagada: "Kosofe", Magodo: "Kosofe", Ikorodu: "Ikorodu" };
  function lgaFor(place) { var e = place && VS.estateOf(place); return e ? (AREA_LGA[e.area] || "") : ""; }
  var LGAS = ["Agege", "Ajeromi-Ifelodun", "Alimosho", "Amuwo-Odofin", "Apapa", "Badagry", "Epe", "Eti-Osa", "Ibeju-Lekki", "Ifako-Ijaiye", "Ikeja", "Ikorodu", "Kosofe", "Lagos Island", "Lagos Mainland", "Mushin", "Ojo", "Oshodi-Isolo", "Shomolu", "Surulere"];
  var ID_TYPES = [
    ["nin", "11-digit NIN", "12345678901", /^\d{11}$/, "Enter the 11-digit NIN"],
    ["voter", "The VIN on the card", "90F5B1E2A4C7D9123", /^[A-Z0-9]{9,19}$/i, "Enter the VIN printed on your Voter’s Card"],
    ["driver", "Licence number on the card", "ABC12345AA12", /^[A-Z0-9]{8,15}$/i, "Enter the licence number on your Driver’s License"],
    ["passport", "Passport number", "A12345678", /^[A-Z]\d{8}$/i, "Use the format A12345678"]
  ];
  var PROOFS = [["bill", "Shop utility bill"], ["lease", "Tenancy or lease"], ["photo", "Storefront photo"]];
  var RC_RE = /^(RC|BN)\d{5,8}$/i, PCN_RE = /^(?=.*\d)[A-Z0-9\/]{6,24}$/i;
  var STEPS = [["account", "Get started"], ["location", "Where’s your store?"], ["coverage", "Who can order from you?"], ["verify", "Verification"], ["payout", "Payout"], ["agreement", "Merchant Agreement"], ["review", "Review & submit"]];
  var REVIEW = STEPS.length - 1, S_LOC = 1, S_COV = 2, S_VER = 3, S_PAY = 4, S_AGR = 5;
  function tag(i) { return i === 0 || i === S_LOC || i === S_COV ? "Required" : i === REVIEW ? "Check and send" : "Needed to go live"; }

  /* ---------- whose application this is ---------- */
  var PW = "";   // the password typed on step 1, only until the account is created
  var ACCT = null, SETUP = false, SID = COMPLETE || REAPPLY ? VM.sid() : null;
  if (REAPPLY) ACCT = VAUTH.current();
  else if (!COMPLETE) {
    var obe = VAUTH.obEmail(); ACCT = obe ? VAUTH.byEmail(obe) : null;
    var obStore = ACCT && ACCT.sid && VM.stores[ACCT.sid] ? ACCT.sid : null;
    if (obe && (!ACCT || (ACCT.sid && (!obStore || VM.verify(obStore).status !== "limited")))) { VAUTH.clearOb(); ACCT = null; }   // submitted, or gone: start fresh
    else if (ACCT) {
      SETUP = true;
      if (!ACCT.sid) ACCT = makeStore(ACCT);                                                        // an older draft account: its store is created now
      SID = ACCT.sid;
      var ses = ACC.read("venco:m:session", null);
      if (!ses || VAUTH.lower(ses.acct) !== VAUTH.lower(ACCT.email) || VM.sid() !== SID) VAUTH.signIn(ACCT, true);
    }
  }
  var SNAME = SID ? VM.store().short : "";

  /* ---------- state ---------- */
  function blank() {
    return { v: 4, step: 0, name: "", owner: "", email: "", phone: "",
      where: "", estate: "", unit: "", unlisted: false, reqName: "", reqArea: "", street: "", townArea: "", landmark: "", pin: null,
      cat: "", cats: [], catOther: "", city: "Lagos", chain: false, chainCities: [],
      bnum: "", bname: "", suite: "", estStreet: "", gate: "", lga: "", pphone: "", pinfo: "", propUnit: "", manualAddr: false, pickSame: true, pickAddr: "",
      wide: false, biz: "", tier: "", serve: [], swift: false,
      idType: "nin", idNum: "", rc: "", pcn: "", proof: "bill", files: {}, checks: {},
      bank: "", acct: "", holder: "", ownAck: false, agree: false };
  }
  var DK = COMPLETE ? null : REAPPLY ? "venco:m:onboarding:re:" + SID : ACCT ? VAUTH.draftKey(ACCT.email) : "venco:m:onboarding";
  var old = REAPPLY ? VM.verify(SID) : null;
  function fromStore() {
    var k = VM.kyc(SID), st = VM.settings(SID), cov = VS.coverageOf(SID) || {}, res = k.residency || {}, pl = st.place || {}, x = { files: {}, checks: {} };
    var owner = (st.staff || []).filter(function (m) { return m.role === "Owner"; })[0] || {}, a = st.account || {};
    x.name = SNAME || ""; x.owner = a.name || owner.name || VM.user(); x.email = a.email || owner.email || st.email || ""; x.phone = a.phone || st.phone || "";
    var cat = st.cat || VM.store().cat || "Groceries"; if (VM.STORE_CATS.indexOf(cat) > -1) x.cat = cat; else { x.cat = "Other"; x.catOther = cat; }
    var personal = k.identity && k.identity.type !== "cac" ? k.identity : null, bizRec = k.business || (k.identity && k.identity.type === "cac" ? k.identity : null);
    x.biz = k.bizType || (bizRec ? "cac" : cov.tier && cov.tier !== "single" && !cov.inTown ? "cac" : "");
    if (personal) { x.idType = personal.type; x.idNum = personal.number || ""; if (personal.file) x.files.id = personal.file; }
    if (bizRec) { x.rc = String(bizRec.number || "").replace(/\s/g, ""); if (bizRec.file) x.files.cac = bizRec.file; }
    if (k.licence) { x.pcn = k.licence.number || ""; if (k.licence.file) x.files.pcn = k.licence.file; }
    if (res.bill) x.files.bill = res.bill; if (res.proof) x.proof = res.proof;
    var placed = !!st.coverage || !VM.isFresh(SID) || (st.servedEstates || []).length > 0;
    if (placed && cov.inTown) { x.where = "town"; x.townArea = cov.home; }
    else if (placed && ESTATES.indexOf(cov.home) > -1) { x.where = "estate"; x.estate = cov.home; }
    x.unit = pl.unit || res.unit || ""; x.street = pl.street || st.street || (x.where === "town" ? res.street || "" : ""); x.landmark = pl.landmark || st.landmark || ""; x.pin = pl.pin || st.pin || null;
    x.tier = cov.tier || ""; x.wide = x.where === "estate" && !!cov.tier && cov.tier !== "single";
    x.serve = (cov.estates || []).filter(function (e) { return e !== cov.home; }); x.swift = cov.tier === "city" && !!cov.swift;
    if (VM.hasBank(SID)) { var b = VM.payoutBank(SID); x.bank = b.name || ""; x.acct = b.number || ""; x.holder = b.holder || ""; x.ownAck = b.nameCheck === "mismatch" ? !!b.ownAck : false; }
    x.agree = !!k.agreement;
    return x;
  }
  var draft = DK ? ACC.read(DK, {}) : {};
  if (draft.v !== 4) { draft = { name: draft.name, owner: draft.owner, email: draft.email, phone: draft.phone, step: draft.step ? 1 : 0 }; Object.keys(draft).forEach(function (x) { if (draft[x] == null) delete draft[x]; }); }  // older drafts: keep the contact details only
  var d = Object.assign(blank(), COMPLETE || REAPPLY || SETUP ? fromStore() : {}, draft, { v: 4 });
  if (ACCT && !REAPPLY) { d.email = ACCT.email; d.phone = ACCT.phone; if (!d.owner) d.owner = ACCT.name; if (!d.name) d.name = ACCT.business || ""; }
  if (!d.files || typeof d.files !== "object") d.files = {};
  if (!d.checks || typeof d.checks !== "object") d.checks = {};
  if (!Array.isArray(d.serve)) d.serve = [];
  d.serve = d.serve.filter(function (e) { return ESTATES.indexOf(e) > -1; });
  if (d.estate && ESTATES.indexOf(d.estate) < 0) d.estate = "";
  if (d.townArea && AREAS.indexOf(d.townArea) < 0) d.townArea = "";
  if (d.cat && VM.STORE_CATS.indexOf(d.cat) < 0 && d.cat !== "Other") d.cat = "Groceries";
  if (!Array.isArray(d.cats)) d.cats = d.cat ? [d.cat] : [];   // several categories; the first is the main one
  d.cats = d.cats.filter(function (c) { return CATS.indexOf(c) > -1; }); if (d.cats.length) d.cat = d.cats[0];
  d.chain = false;   // onboarding sets up one store; more branches are added after go-live (Store → Branches)
  if (!d.city) d.city = "Lagos"; if (!Array.isArray(d.chainCities)) d.chainCities = [];
  ["bnum", "bname", "suite", "estStreet", "gate", "lga", "pphone", "pinfo"].forEach(function (k) { if (d[k] == null) d[k] = ""; });
  if (!(d.step >= 0 && d.step <= REVIEW)) d.step = 0;
  if (!ACCT && !REAPPLY) d.step = 0;                   // no account yet: always start at step 1
  if ((REAPPLY || SETUP) && d.step === 0) d.step = 1;             // the account is done: pick up at "Where's your store?"
  // COMPLETE / REAPPLY: the checks a stored record already passed count for the same numbers
  if (COMPLETE || REAPPLY || SETUP) {
    var kk = VM.kyc(SID), per = kk.identity && kk.identity.type !== "cac" ? kk.identity : null, br = kk.business || (kk.identity && kk.identity.type === "cac" ? kk.identity : null);
    if (per && per.check && !d.checks.id) d.checks.id = { key: checkKey("id"), result: per.check, at: per.checkedAt };
    if (br && br.check && !d.checks.cac) d.checks.cac = { key: checkKey("cac"), result: br.check, at: br.checkedAt };
  }
  var RESUMED = SETUP && draft.v === 4 && draft.step > 0;
  var ASKBIZ = false;                                 // Verification asks "Registered with CAC?" when it wasn't answered yet
  var s1 = "form", code = null, bankW = null, checking = {}, editing = false, locating = false, cSub = "";
  function save() { if (DK) ACC.write(DK, Object.assign({}, d)); }

  /* ---------- rules ---------- */
  function norm(s) { return String(s || "").replace(/[\s-]/g, "").toUpperCase(); }
  function idT(t) { return ID_TYPES.filter(function (x) { return x[0] === (t || d.idType); })[0] || ID_TYPES[0]; }
  function catText() { return d.cat === "Other" ? (d.catOther.trim() || "Groceries") : d.cat || "Groceries"; }
  function isCac() { return d.biz === "cac"; }
  function isStarter() { return d.where === "estate" && d.biz === "individual"; }   // estate-only, no CAC: owner’s ID + utility bill + address check
  function isTown() { return d.where === "town"; }
  function townCac() { return isTown() && !!VS.INTOWN_NEEDS_CAC; }   // in town: can't go live without RC or BN
  function needCac() { return isCac() || townCac() || COMPLETE === "cac"; }
  function isPharm() { return d.cats.indexOf("Pharmacy") > -1 || catText() === "Pharmacy"; }
  function catsText() { return d.cats.map(function (c) { return c === "Other" ? (d.catOther.trim() || "Other") : c; }); }
  // Venco is live in Lagos; outlets elsewhere can sign up and are told when their city opens
  var CITIES = ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Other"], LIVE_CITIES = { Lagos: 1 };
  function checkKey(kind) { return kind === "cac" ? "cac:" + norm(d.rc) : (d.idType || "nin") + ":" + norm(d.idNum); }
  function numOk(kind) { return kind === "cac" ? RC_RE.test(norm(d.rc)) : idT()[3].test(norm(d.idNum)); }
  function checked(kind) { var c = d.checks[kind]; return !!(c && c.key === checkKey(kind)); }
  function idPhoto() { return !isStarter() || d.idType !== "nin"; }   // a starter's NIN checks on its own; other IDs need a photo
  function personalDone() { return numOk("id") && (!idPhoto() || !!d.files.id) && checked("id"); }
  function addrDone() { return !isStarter() || !!(d.addrCheck && d.addrCheck.ok); }
  function cacDone() { return numOk("cac") && !!d.files.cac && checked("cac"); }
  function identityDone() { return personalDone() && (!needCac() || cacDone()); }
  function pcnOk() { return PCN_RE.test(norm(d.pcn)); }
  function licenceDone() { return pcnOk() && !!d.files.pcn; }
  function listedEstate() { return d.where === "estate" && !d.unlisted && ESTATES.indexOf(d.estate) > -1 ? d.estate : ""; }
  function home() { return isTown() ? (AREAS.indexOf(d.townArea) > -1 ? d.townArea : "") : listedEstate(); }
  function locationDone() {
    var pinned = !!(d.pin && d.pin.lat);
    if (d.where === "estate") return !!((d.unlisted ? d.reqName.trim() && d.reqArea : listedEstate()) && d.bnum.trim() && d.estStreet.trim() && pinned);
    if (isTown()) return !!(d.bnum.trim() && d.street.trim().length >= 3 && (LIVE_CITIES[d.city] ? home() && pinned : d.city));
    return false;
  }
  // the tier the answers add up to ("" = not chosen yet)
  function tier() {
    var t = d.tier === "multi" || d.tier === "city" ? d.tier : "";
    if (isTown()) return t;
    if (!d.where) return "";
    return d.wide && isCac() ? t : "single";
  }
  function near(h) { return VS.nearEstates(h).map(function (e) { return [e.name, e.km]; }); }
  function served() { var ok = near(home()).map(function (x) { return x[0]; }); return d.serve.filter(function (e) { return ok.indexOf(e) > -1; }); }
  function pickDone() { return tier() !== "multi" || served().length > 0 || !near(home()).length; }
  function coverageChoiceDone() {
    if (!home()) return false;
    if (isTown()) return !!tier() && !!d.biz && pickDone();
    if (!d.wide) return !!d.biz;   // starter or registered has to be picked
    return !!d.biz && (d.biz === "individual" || (!!tier() && pickDone()));
  }
  function coverageDone() { return coverageChoiceDone(); }   // delivery is chosen later, in the dashboard / Storefront
  function coverageRec() {
    var h = home(); if (!h) return null;
    var t = tier() || (isTown() ? "multi" : "single");
    return { tier: t, home: h, inTown: isTown(), estates: t === "multi" ? (isTown() ? [] : [h]).concat(served()) : t === "single" ? [h] : [], swift: t === "city" ? !!d.swift : true };
  }
  // proof of address (15 Oct 2026): estate stores registered with CAC need no utility bill (the CAC papers cover it);
  // estate stores without CAC must upload one. In town → shop bill, lease or storefront photo, always.
  function billNeed() { return isStarter() ? "required" : "none"; }   // starter: utility bill; registered businesses (incl. retail outlets): CAC instead
  function billDone() { return billNeed() !== "required" || !!d.files.bill; }
  function verifyDone() { return identityDone() && (!isPharm() || licenceDone()) && billDone() && addrDone(); }
  function verifyEmpty() { return !d.idNum.trim() && !d.files.id && !d.rc.trim() && !d.files.cac && !d.pcn.trim() && !d.files.pcn && !d.files.bill && !(d.addrCheck && d.addrCheck.ok); }
  function bankDone() { return !!(d.holder && d.bank && /^\d{10}$/.test(d.acct)); }
  // name enquiry vs the owner and business names: any shared word counts (company suffixes ignored)
  var STOP = { ltd: 1, limited: 1, nig: 1, nigeria: 1, enterprise: 1, enterprises: 1, ventures: 1, venture: 1, store: 1, stores: 1, shop: 1, the: 1, and: 1, company: 1, global: 1, services: 1, plc: 1, international: 1, int: 1, mfb: 1 };
  function words(s) { return String(s || "").toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 3 && !STOP[w]; }); }
  function nameMatch() { var mine = words(d.owner).concat(words(d.name)); return words(d.holder).some(function (w) { return mine.indexOf(w) > -1; }); }
  function bankOk() { return bankDone() && (nameMatch() || d.ownAck); }
  function accountDone() { return !!ACCT || REAPPLY; }
  function stepDone(i) { return [accountDone(), locationDone(), coverageDone(), verifyDone(), bankOk(), d.agree][i]; }
  function goLive() {   // what Venco needs before the store can go live (FRD: identity, bank, agreement; + PCN for pharmacies)
    var l = [["identity", "Identity", identityDone() && (!isStarter() || (billDone() && addrDone())), S_VER, isStarter() ? "Owner’s ID, utility bill and address check" : needCac() ? "Owner’s ID, RC or BN number and CAC certificate" : "Owner’s personal ID"]];
    if (isPharm()) l.push(["licence", "PCN premises licence", licenceDone(), S_VER, "Licence number and a copy of the licence"]);
    l.push(["bank", "Bank account", bankOk(), S_PAY, "Where next-day settlements go"], ["agreement", "Merchant Agreement", d.agree, S_AGR, "Read and accept"]);
    return l;
  }
  function allIn() { return goLive().every(function (x) { return x[2]; }); }
  function tierLabel(t) { return VS.tierName(t, isTown()); }
  function placeName() { return isTown() ? home() : d.unlisted ? d.reqName.trim() : d.estate; }
  function addressText() {
    if (isTown()) return [[d.suite.trim(), d.bname.trim()].filter(Boolean).join(", "), [d.bnum.trim(), d.street.trim()].filter(Boolean).join(" "), home(), d.lga || lgaFor(d.townArea), d.city].filter(Boolean).join(", ");
    if (d.where === "estate") return [d.unit.trim(), [d.bnum.trim(), d.estStreet.trim()].filter(Boolean).join(" "), d.unlisted ? d.reqName.trim() : d.estate, d.unlisted ? d.reqArea : lgaFor(d.estate), "Lagos"].filter(Boolean).join(", ");
    return "";
  }
  function emailOk() { var a = ACCT && VAUTH.byEmail(ACCT.email); return !a || !a.verified || a.verified.email !== false; }

  /* ---------- automated checks (simulated verification provider) ----------
     NIMC for the owner's ID, the CAC register for RC/BN numbers. Numbers ending 000 don't match: they're flagged for
     Venco's manual review, never rejected (MER-003). */
  function checkName(kind) { return "VerifyMe"; }   // NIN, ID and CAC checks all run through VerifyMe
  function runCheck(kind, done) {
    if (!numOk(kind)) return;
    if (checked(kind)) { if (done) done(); return; }
    var key = checkKey(kind);
    if (checking[kind] && checking[kind].key === key) { if (done) checking[kind].cbs.push(done); return; }
    // a newer number replaces the check in flight: its callbacks carry over, so a waiting Continue always hears back
    var carry = checking[kind] ? checking[kind].cbs : [];
    checking[kind] = { key: key, cbs: carry.concat(done ? [done] : []) }; paintCheck(kind);
    setTimeout(function () {
      var c = checking[kind]; if (!c || c.key !== key) return; checking[kind] = null;
      if (checkKey(kind) === key) { d.checks[kind] = { key: key, result: /000$/.test(norm(kind === "cac" ? d.rc : d.idNum)) ? "review" : "match", at: Date.now() }; save(); }
      paintCheck(kind);
      c.cbs.forEach(function (f) { f(); });
    }, 1100);
  }
  function checkBox(kind) {
    var c = d.checks[kind];
    if (checking[kind] && checking[kind].key === checkKey(kind)) return '<div class="acc-resolve wait"><span class="acc-spin"></span>Checking with ' + checkName(kind) + "…</div>";
    if (checked(kind) && c.result === "match") return '<div class="acc-resolve">' + I("check") + "<span>Matched on " + checkName(kind) + (kind === "id" ? " · " + esc(VM.ID_NAMES[d.idType]) : "") + "</span></div>";
    if (checked(kind)) return '<div class="acc-resolve idc-review">' + I("alert") + "<span><b>No automatic match with " + checkName(kind) + ".</b> Venco will check it by hand. Check for typos.</span></div>";
    return "";
  }
  function paintCheck(kind) { var b = document.getElementById("chk-" + kind); if (b) b.innerHTML = checkBox(kind); }
  function waitingChecks() { var k = []; if (numOk("id") && !checked("id")) k.push("id"); if (needCac() && numOk("cac") && !checked("cac")) k.push("cac"); return k; }

  /* ---------- small builders ---------- */
  function v(x) { return esc(x || ""); }
  function req() { return ' <span class="req" aria-hidden="true">*</span>'; }
  function optl() { return ' <span class="opt">optional</span>'; }
  function radio(attr, val, on, inner) {
    return '<button type="button" class="opt-m" role="radio" aria-checked="' + !!on + '" data-' + attr + '="' + val + '">' + inner + '<span class="rd"></span></button>';
  }
  function check(attr, val, on, inner) { return '<button type="button" class="opt-m" role="checkbox" aria-checked="' + on + '" data-' + attr + '="' + v(val) + '">' + inner + '<span class="ck">' + VM.icon("check") + "</span></button>"; }
  function upBox(k, title, sub) {
    var f = d.files[k];
    return '<label class="acc-upload' + (f ? " done" : "") + '" data-up="' + k + '"><input type="file" accept="image/*,application/pdf"><span class="ic">' + (f ? I("doc") : I("upload")) + "</span><span><b>" + (f ? esc(f.name) : title) + "</b><small>" + (f ? Math.max(1, Math.round((f.size || 0) / 1024)) + " KB · tap to replace" : sub || "Images up to 1 MB, PDF up to 5 MB") + "</small></span></label>";
  }
  function toggleRow(attr, on, title, sub) { return '<div class="tg-row"><span><b>' + title + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + '</span><button type="button" class="toggle" role="switch" aria-checked="' + !!on + '" data-' + attr + ' aria-label="' + v(title) + '"></button></div>'; }
  // one calm card per group of fields (same look on every step)
  function obSec(title, sub, inner, id) { return '<section class="ob-sec"' + (id ? ' id="' + id + '"' : "") + '><div class="ob-sec-h"><h3>' + title + "</h3>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>" + inner + "</section>"; }
  function inp(id, key, label, ph, need, o) { o = o || {}; return '<div class="field' + (o.full ? " full" : "") + '"><label for="' + id + '">' + label + (need ? req() : o.noOpt ? "" : optl()) + '</label><input class="input" id="' + id + '" data-k="' + key + '" value="' + v(d[key]) + '" placeholder="' + ph + '"' + (o.attrs ? " " + o.attrs : "") + ">" + (o.hint ? '<span class="hint">' + o.hint + "</span>" : "") + "</div>"; }
  function note(html, tone, icon) { return '<div class="va-note ' + (tone || "") + '">' + I(icon || "info") + "<span>" + html + "</span></div>"; }
  // a choice that wasn't made (store type, categories, tier, pin…): the group gets a red outline and a message under it,
  // both cleared by the first pick inside it
  function errAfter(el, msg) {
    if (!el) return false;
    var e = el.nextElementSibling && el.nextElementSibling.classList.contains("f-err") ? el.nextElementSibling : document.createElement("span");
    e.className = "f-err"; e.textContent = msg; if (!e.parentNode) el.after(e);
    el.classList.add("bad-group");
    if (!el._badOff) { el._badOff = function () { el.classList.remove("bad-group"); var n = el.nextElementSibling; if (n && n.classList.contains("f-err")) n.remove(); }; el.addEventListener("click", function () { setTimeout(el._badOff, 0); }); el.addEventListener("input", el._badOff); el.addEventListener("change", el._badOff); }
    return false;
  }
  function errHtml(el, html) { ACC.err(el, "x"); var f = el.closest(".field") || el.parentNode, e = f.querySelector(".f-err"); if (e) e.innerHTML = html; return false; }
  function sel(id, key, opts, cur, ph) { return '<select class="select" id="' + id + '" data-k="' + key + '"><option value="">' + ph + "</option>" + opts.map(function (o) { var val = o[0], lab = o[1]; return '<option value="' + v(val) + '"' + (val === cur ? " selected" : "") + ">" + v(lab) + "</option>"; }).join("") + "</select>"; }
  /* Property units for a listed estate: in production these come from Venco's resident records for that estate
     (house or plot number, street, block/flat/shop and the gate riders use). Here they are sample units, stable per estate. */
  var UNIT_STREETS = ["Palm Avenue", "Adebayo Close", "Banana Road", "Ocean View Drive", "Crescent Road", "Admiralty Close", "Freedom Way", "Unity Street", "Harmony Avenue", "Royal Palm Drive", "Garden Close", "Lagoon Road"];
  function unitsFor(name) {
    var e = VS.estateOf(name); if (!e) return [];
    var h = 7; for (var i = 0; i < e.id.length; i++) h = (h * 31 + e.id.charCodeAt(i)) >>> 0;
    var rnd = function () { h = (h * 1103515245 + 12345) >>> 0; return h / 4294967296; };
    var st = [0, 1, 2].map(function (k) { return UNIT_STREETS[(h + k * 5) % UNIT_STREETS.length]; }), gates = ["Main gate", "Gate 2", "North gate"], out = [];
    for (var k = 0; k < 10; k++) {
      var kind = k % 3, n = 2 + Math.floor(rnd() * 38);
      out.push({ id: e.id + "-" + k, house: kind === 1 ? "Plot " + n : kind === 2 ? "No. " + n : "House " + n, street: st[k % 3],
        unit: kind === 1 ? "Block " + "ABCDE"[k % 5] + ", Flat " + (1 + Math.floor(rnd() * 8)) : kind === 2 ? "Shop " + (1 + Math.floor(rnd() * 12)) : "",
        gate: gates[k % 3], x: +(e.x + (rnd() - 0.5) * 0.5).toFixed(2), y: +(e.y + (rnd() - 0.5) * 0.5).toFixed(2) });
    }
    return out.sort(function (a, b) { return a.street < b.street ? -1 : a.street > b.street ? 1 : 0; });
  }
  function unitLabel(u) { return (u.unit ? u.unit + " · " : "") + u.house + ", " + u.street; }
  function unitOf() { return unitsFor(d.estate).filter(function (u) { return u.id === d.propUnit; })[0] || null; }
  function manualAddr() { return d.unlisted || d.manualAddr || d.propUnit === "__manual"; }
  function estateOpts() { return VS.ESTATES.map(function (e) { return [e.name, e.name + " · " + e.area]; }); }
  function areaOpts() { return VS.AREAS.map(function (a) { return [a.name, a.name]; }); }
  function yesNo(attr, cur, yes, no) { return '<div class="opt-list opts-2" id="' + attr + 'Field">' + radio(attr, "cac", cur === "cac", "<span><b>Yes</b><small>" + (yes || "RC or BN number") + "</small></span>") + radio(attr, "individual", cur === "individual", "<span><b>No</b><small>" + (no || "Not registered yet") + "</small></span>") + "</div>"; }
  // Starter (estate-only, no CAC) or Registered (CAC). A retail outlet can only be registered.
  function bizCards() {
    var town = isTown();
    var starter = town
      ? '<div class="opt-m is-off" aria-disabled="true"><span class="oi">' + I("home") + "</span><span><b>Starter business</b><small>For estate stores. Retail outlets need CAC.</small></span><span class=\"rd\"></span></div>"
      : radio("biz", "individual", d.biz === "individual", '<span class="oi">' + I("home") + "</span><span><b>Starter business</b><small>No CAC yet. You sell inside your estate.</small></span>");
    return '<div class="opt-list opts-2" id="bizField">' + starter +
      radio("biz", "cac", d.biz === "cac" || town, '<span class="oi">' + I("store") + "</span><span><b>Registered business</b><small>Has an RC or BN number. You can deliver beyond your estate.</small></span>") + "</div>";
  }
  function estList(h, withHome) {
    var nb = near(h);
    if (!nb.length) return '<p class="hint">No estates on Venco are within ' + RADIUS + " km of " + v(h) + " yet.</p>";
    return '<div class="opt-list">' + (withHome ? '<div class="opt-m is-home"><span><b>' + v(h) + '</b><small>Your estate · always included</small></span><span class="km">0 km</span></div>' : "") +
      nb.map(function (x) { return check("serve", x[0], d.serve.indexOf(x[0]) > -1, "<span><b>" + v(x[0]) + "</b><small>" + v((VS.estateOf(x[0]) || {}).area) + '</small></span><span class="km">' + x[1] + " km</span>"); }).join("") + "</div>" +
      '<span class="hint" id="serveHint">' + served().length + " selected</span>";
  }
  function cacNo(town) {
    return town ? note("<b>You can save this.</b> To go live you’ll need a CAC registration (RC or BN).", "warn", "alert")
      : note("You’ll sell in " + v(placeName() || "your estate") + " for now. Add CAC later to reach more estates.", "warn", "alert");
  }

  /* ---------- sections ---------- */
  var SEC = {
    account: {
      h: function () { return accountDone() ? "Get started" : s1 === "phone" ? "Verify your phone" : s1 === "email" ? "Verify your email" : "Get started"; },
      lead: function () {
        if (accountDone()) return "Just the basics for now. You can add the rest later.";
        if (s1 === "phone") return "We sent you a code to make sure this number is yours.";
        if (s1 === "email") return "We sent you a code to make sure this email is yours.";
        return "Just the basics for now. You can add the rest later.";
      },
      body: function () {
        if (accountDone()) {
          // coming back to step 1: the same form as before, filled in; email, phone and password are already set
          var a = ACCT || { email: d.email, phone: d.phone }, ok = function (t) { return '<span class="st-ok">' + VM.icon("check") + t + "</span>"; };
          var dot = '<span class="st-dot" aria-hidden="true">·</span>';
          var mailHint = emailOk() ? ok("Confirmed") : '<span class="st-unc">Not confirmed yet</span>' + dot + '<a href="settings.html#confirm-email">Confirm</a>';
          var phoneHint = !ACCT || !ACCT.verified || ACCT.verified.phone !== false ? ok("Verified") : '<span class="st-unc">Not verified yet</span>';
          return obSec("Your business details", "", '<div class="form-grid">' + inp("fName", "name", "Business name", "e.g. FreshMart", true, { attrs: 'autocomplete="organization"' }) + inp("fOwner", "owner", "Owner full name", "First and last name", true, { attrs: 'autocomplete="name"' }) +
            '<div class="field"><label for="fEmailRo">Email</label><input class="input" id="fEmailRo" value="' + v(a.email) + '" readonly><span class="hint st-line">' + mailHint + "</span></div>" +
            '<div class="field"><label for="fPhoneRo">Phone</label><input class="input" id="fPhoneRo" value="' + v(VAUTH.fmtPhone(a.phone)) + '" readonly><span class="hint st-line">' + phoneHint + "</span></div></div>" +
            '<div class="field"><label for="fPwRo">Password</label><input class="input" id="fPwRo" type="password" value="password" readonly><span class="hint st-line">' + ok("Set") + dot + "<span>You can change it in Settings</span></span></div>");
        }
        if (s1 === "phone" || s1 === "email") {
          var byMail = s1 === "email";
          return '<section class="ob-sec"><div class="vc-head"><span class="vc-ic">' + I(byMail ? "mail" : "phone") + '</span><div><b>Enter the 4-digit code</b><small>' + (byMail ? "We emailed it to " : "We texted it to ") +
            "<strong>" + v(byMail ? VAUTH.maskEmail(d.email.trim()) : VAUTH.maskPhone(d.phone)) + '</strong><button type="button" class="btn-text" data-s1="form">' + (byMail ? "Change email" : "Change number") + "</button></small></div></div>" +
            '<div id="code"></div></section>';
        }
        return obSec("Your business details", "", '<div class="form-grid">' + inp("fName", "name", "Business name", "e.g. FreshMart", true, { attrs: 'autocomplete="organization"' }) + inp("fOwner", "owner", "Owner full name", "First and last name", true, { attrs: 'autocomplete="name"' }) +
          inp("fEmail", "email", "Email", "you@business.com", true, { attrs: 'type="email" autocomplete="email"', hint: "We’ll email a code to confirm it" }) + inp("fPhone", "phone", "Phone", "0803 123 4567", true, { attrs: 'type="tel" autocomplete="tel"', hint: "We’ll text a code to this number" }) + "</div>" +
          '<div class="field"><label for="fPw">Create a password' + req() + "</label>" + VAUTH.pwField("fPw", "At least 8 characters", "new-password") + VAUTH.meterHtml("fPwM") + "</div>");
      },
      validate: function (f) {
        var ok = true, g = function (id) { return f.querySelector("#" + id); };
        if (d.name.trim().length < 2) ok = ACC.err(g("fName"), "Enter your business name");
        if (d.owner.trim().split(/\s+/).length < 2) ok = ACC.err(g("fOwner"), "Enter the owner’s first and last name");
        if (accountDone()) return ok;
        if (!ACC.validEmail(d.email)) ok = ACC.err(g("fEmail"), d.email.trim() ? "Enter a valid email address, e.g. you@business.com" : "Enter your email address");
        else if (VAUTH.byEmail(d.email)) ok = errHtml(g("fEmail"), 'You already have an account. <a href="index.html" data-signin="' + v(d.email.trim()) + '">Sign in</a>');
        if (!ACC.validPhone(d.phone)) ok = ACC.err(g("fPhone"), d.phone.trim() ? "Enter a valid Nigerian mobile number" : "Enter your phone number");
        else if (VAUTH.byPhone(d.phone)) ok = errHtml(g("fPhone"), 'You already have an account. <a href="index.html" data-signin="' + v(d.phone.trim()) + '">Sign in</a>');
        if (VAUTH.strength(PW) < 3) ok = ACC.err(g("fPw"), VAUTH.pwMissing(PW));
        return ok;
      }
    },
    location: {
      h: function () { return "Where’s your store?"; }, lead: function () { return "Riders pick up your orders here. Residents only see your area, never your full address."; },
      body: function () {
        // Three calm sections: address, pickup point, what you sell. Fields pair up only where they belong together.
        function fld(id, key, label, ph, need, extra) { return '<div class="field' + (extra && extra.full ? " full" : "") + '"><label for="' + id + '">' + label + (need ? req() : optl()) + '</label><input class="input" id="' + id + '" data-k="' + key + '" value="' + v(d[key]) + '" placeholder="' + ph + '"' + (extra && extra.attrs ? " " + extra.attrs : "") + ">" + (extra && extra.hint ? '<span class="hint">' + extra.hint + "</span>" : "") + "</div>"; }
        function secOpen(title, sub, id) { return '<section class="ob-sec"' + (id ? ' id="' + id + '"' : "") + '><div class="ob-sec-h"><h3>' + title + "</h3>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>"; }
        var h = '<div class="opt-list opts-2 where" id="whereField">' +
          radio("where", "estate", d.where === "estate", '<span class="oi">' + VM.icon("home") + "</span><span><b>Estate store</b><small>A home or shop inside a gated estate</small></span>") +
          radio("where", "town", d.where === "town", '<span class="oi">' + VM.icon("store") + "</span><span><b>Retail outlet</b><small>A shop, supermarket or showroom on a street, plaza, mall or market</small></span>") + "</div>";
        if (d.where === "estate") {
          var ea = d.estate && VS.estateOf(d.estate);
          h += secOpen("Address", "Your store’s address.");
          if (!d.unlisted) h += '<div class="form-grid"><div class="field full"><label for="fEstate">Estate' + req() + "</label>" + sel("fEstate", "estate", estateOpts(), d.estate, "Choose your estate") +
            '<div class="est-meta">' + (ea ? "<span>" + v(ea.area) + " · " + v(lgaFor(d.estate) || "Lagos") + " LGA · Lagos</span>" : "<span></span>") + '<button type="button" class="btn-text small" data-unlisted="1">Estate not listed?</button></div></div>';
          else h += '<div class="form-grid">' + fld("fReqName", "reqName", "Estate name", "e.g. Pinnock Beach Estate", true) +
            '<div class="field"><label for="fReqArea">LGA' + req() + "</label>" + sel("fReqArea", "reqArea", LGAS.map(function (x) { return [x, x]; }), d.reqArea, "Choose the LGA") + "</div>" +
            '<div class="full" id="reqNote">' + reqNote() + '</div><div class="full"><button type="button" class="btn-text small" data-unlisted="0">Choose from the list instead</button></div>';
          if (!d.unlisted && d.estate) {
            h += '<div class="field full"><label for="fProp">Property unit' + req() + "</label>" + sel("fProp", "propUnit", unitsFor(d.estate).map(function (u) { return [u.id, unitLabel(u)]; }).concat([["__manual", "My unit isn’t listed"]]), d.propUnit, "Choose your unit") +
              '<span class="hint">From Venco’s resident records for ' + v(d.estate) + ".</span></div>";
            var un = unitOf();
            if (un && !d.manualAddr) h += '<div class="full"><div class="unit-card"><span class="oi">' + VM.icon("home") + '</span><div class="uc-t"><b>' + v(d.bnum) + ", " + v(d.estStreet) + "</b><small>" + [d.unit, d.gate ? "Riders use " + d.gate : ""].filter(Boolean).map(v).join(" · ") +
              '</small></div><button type="button" class="btn-text small" data-manaddr>Edit details</button></div></div>';
          }
          if (manualAddr()) h += fld("fBnum", "bnum", "House or plot number", "e.g. House 12", true) + fld("fEstStreet", "estStreet", "Street", "e.g. Palm Avenue", true) +
            fld("fUnit", "unit", "Block, flat or shop", "e.g. Block C, Flat 4", false) + fld("fGate", "gate", "Gate riders should use", "e.g. Gate 2", false);
          h += "</div></section>";
        }
        if (d.where === "town") {
          var live = !!LIVE_CITIES[d.city], state = { Lagos: "Lagos", Abuja: "FCT", "Port Harcourt": "Rivers", Ibadan: "Oyo" }[d.city] || "";
          h += secOpen("Address", "Your store’s address.") + '<div class="form-grid">' +
            '<div class="field"><label for="fCity">City' + req() + "</label>" + sel("fCity", "city", CITIES.map(function (c) { return [c, c + (LIVE_CITIES[c] || c === "Other" ? "" : " · coming soon")]; }), d.city, "Choose the city") + (state && state !== d.city ? '<span class="hint">' + state + " State</span>" : "") + "</div>" +
            (live ? '<div class="field"><label for="fTown">Area' + req() + "</label>" + sel("fTown", "townArea", areaOpts(), d.townArea, "Choose the area") + ((d.lga || lgaFor(d.townArea)) ? '<span class="hint">' + v(d.lga || lgaFor(d.townArea)) + " LGA</span>" : "") + "</div>" : '<div class="field"></div>') +
            (live ? "" : '<div class="full">' + note("Venco is live in Lagos for now. We’ll let you know when " + (d.city === "Other" ? "your city" : v(d.city)) + " opens.", "", "clock") + "</div>") +
            fld("fBnum", "bnum", "Building or plot number", "e.g. 14", true) + fld("fStreet", "street", "Street", "e.g. Admiralty Way", true, { attrs: 'autocomplete="address-line1"' }) +
            fld("fBname", "bname", "Building, plaza or mall", "e.g. The Palms Mall", false) + fld("fSuite", "suite", "Shop, suite or floor", "e.g. Shop 24", false) +
            fld("fLand", "landmark", "Nearest landmark", "e.g. Opposite Mega Plaza", false, { full: true }) + "</div>" +

            "</section>";
        }
        if (d.where && (d.where === "estate" || LIVE_CITIES[d.city])) {
          // pickup point: the store address above by default; untick to give riders a different address and pin
          var addr = addressText(), same = d.pickSame !== false, havePin = !!(d.pin && d.pin.lat);
          h += secOpen("Pickup point" + req(), same ? "Where riders collect orders." : "Where riders should collect orders instead.", "pinSec") +
            '<label class="same-row"><input type="checkbox" id="fPickSame"' + (same ? " checked" : "") + '><span><b>Same as my store address</b><small>' + (addr ? v(addr) : "Add your address above first") + "</small></span></label>";
          if (same && havePin && !pickAdjust) h += '<div class="lf-map pick-prev" id="pickPrevEl" aria-hidden="true"></div><div class="pin-row"><span class="pin-ok">' + VM.icon("pin") + "<span>" + (d.where === "estate" && unitOf() ? "Pinned at your store" : "Pinned near <b>" + v(placeName() || d.pin.label) + "</b>") + " · " + d.pin.lat.toFixed(4) + "° N, " + d.pin.lng.toFixed(4) + '° E</span></span><button type="button" class="btn-text small" data-pickmove>Adjust the pin</button></div>';
          else {
            if (!same) h += '<div class="form-grid" style="margin-top:14px">' + fld("fPickAddr", "pickAddr", "Pickup address", "e.g. Back gate, 3 Glover Road, Ikoyi", true, { full: true }) + "</div>";
            h += '<div id="pinBox" style="margin-top:14px">' + pinHtml() + "</div>";
          }
          h += "</section>";
        }
        // what you sell: tap to add or remove; no "main" to manage
        h += secOpen("What you sell", "Pick everything that applies.", "catField") + '<div class="chips-m" data-cats>' +
          CATS.map(function (c) { var on = d.cats.indexOf(c) > -1; return '<button type="button" class="chip-m" data-cat="' + v(c) + '" aria-pressed="' + on + '">' + (on ? VM.icon("check") : "") + v(c) + "</button>"; }).join("") +
          SOON.filter(function (c) { return c !== "Others"; }).map(function (c) { return '<button type="button" class="chip-m soon" disabled aria-disabled="true" title="Coming soon">' + v(c) + '<span class="soon-t">Coming soon</span></button>'; }).join("") + "</div>" +
          '<div class="cat-other" id="catOtherWrap"' + (d.cats.indexOf("Other") > -1 ? "" : " hidden") + '><input class="input" id="fCatOther" data-k="catOther" maxlength="30" value="' + v(d.catOther) + '" placeholder="What else do you sell?" aria-label="What else you sell"></div>' +
          '<div id="pharmNote"' + (isPharm() ? "" : " hidden") + ' style="margin-top:12px">' + note("Pharmacies need a PCN premises licence. You’ll add it in Verification.", "", "shield") + "</div></section>";
        return h;
      },
      validate: function (f) {
        var ok = true, g = function (id) { return f.querySelector("#" + id); };
        if (!d.where) return errAfter(g("whereField"), "Choose where your store is to continue");
        if (d.where === "estate") {
          if (d.unlisted) { if (d.reqName.trim().length < 3) ok = ACC.err(g("fReqName"), "Enter your estate’s name"); if (!d.reqArea) ok = ACC.err(g("fReqArea"), "Choose the LGA"); }
          else if (!d.estate) ok = ACC.err(g("fEstate"), "Choose your estate, or tell us it isn’t listed");
          else if (!d.propUnit) ok = ACC.err(g("fProp"), "Choose your property unit, or pick “My unit isn’t listed”");
          if (manualAddr()) {
            if (!d.bnum.trim()) ok = ACC.err(g("fBnum"), "Enter the house or plot number");
            if (d.estStreet.trim().length < 3) ok = ACC.err(g("fEstStreet"), "Enter the street in the estate");
          }
        } else {
          if (!d.city) ok = ACC.err(g("fCity"), "Choose the city");
          if (!d.bnum.trim()) ok = ACC.err(g("fBnum"), "Enter the building number");
          if (d.street.trim().length < 3) ok = ACC.err(g("fStreet"), "Enter the street");
          if (LIVE_CITIES[d.city]) { if (!d.townArea) ok = ACC.err(g("fTown"), "Choose the area"); }
        }
        var pickOn = d.where === "estate" || !!LIVE_CITIES[d.city];   // the Pickup point section is only shown then
        if (pickOn && d.pickSame === false && d.pickAddr.trim().length < 5) ok = ACC.err(g("fPickAddr"), "Enter the pickup address");
        if (ok && pickOn && !(d.pin && d.pin.lat)) { var pb = g("pinBox") || g("pinSec"); ok = errAfter(pb, "Drop a pin so riders can find you"); }
        if (!d.cats.length) ok = errAfter(g("catField"), "Pick at least one thing you sell");
        return ok;
      }
    },
    coverage: {
      h: function () { return COMPLETE ? "Who can order from you?" : "What kind of business are you?"; },
      lead: function () { return "This sets how we verify you and how far you deliver. You can change it later."; },
      body: function () {
        var h = "", hm = home(), t = tier();
        if (!d.where || (!hm && !(d.where === "estate" && d.unlisted))) {
          return obSec("Add your store’s location first", "We work out delivery distances from your store.", '<button type="button" class="btn btn-outline btn-sm" data-goto="' + S_LOC + '">Add my location</button>');
        }
        if (d.where === "estate" && d.unlisted) return obSec(v(d.reqName.trim() || "Your estate") + " isn’t on Venco yet", "We’ll let you know when it is.", "");
        function tiers(multiLabel, multiSub, withSingle) {
          return '<div class="opt-list" id="tierField">' +
            (withSingle ? radio("tier", "single", t === "single", '<span class="oi">' + I("home") + "</span><span><b>Only my estate</b><small>" + v(hm) + " · Swift " + VS.TIER.single.swift + "</small></span>") : "") +
            radio("tier", "multi", t === "multi", '<span class="oi">' + I("bike") + "</span><span><b>" + multiLabel + "</b><small>" + multiSub + " · Swift " + VS.TIER.multi.swift + "</small></span>") +
            radio("tier", "city", t === "city", '<span class="oi">' + I("calendar") + "</span><span><b>Citywide</b><small>Every estate on Venco · Scheduled " + VS.TIER.city.sched + "</small></span>") + "</div>" +
            (t === "multi" ? '<div class="field est-pick" id="serveField"><span class="lbl">Pick the estates</span>' + estList(hm, !isTown()) + "</div>" : "") + (t === "city" ? '<div style="margin-top:14px">' + swiftRow() + "</div>" : "");
        }
        if (isTown() && d.biz !== "cac") { d.biz = "cac"; save(); }   // retail outlets register with CAC: registered is preselected
        h += obSec("Your business", "", bizCards());
        if (!isTown()) {
          if (d.biz === "individual") h += obSec("Who can order", "", '<div class="opt-list"><div class="opt-m cov-single on"><span class="oi">' + VM.icon("home") + "</span><span><b>Only my estate</b><small>" + v(hm) + " · Swift " + VS.TIER.single.swift + '</small></span><span class="ck on">' + VM.icon("check") + "</span></div></div>" +
            '<div style="margin-top:12px">' + cacNo(false) + "</div>");
          else if (d.biz === "cac") h += obSec("How far do you deliver?", "", tiers("Multiple Estates", "Estates within " + RADIUS + " km", true));
        } else {
          h += obSec("How far do you deliver?", "Measured from " + v(hm) + ".", tiers("Nearby estates", "Estates within " + RADIUS + " km", false));
        }
        return h;
      },
      validate: function (f) {
        var ok = true, t = tier(), hm = home(), g = function (id) { return f.querySelector("#" + id); };
        if (hm && !d.biz) ok = errAfter(g("bizField"), "Choose starter or registered");
        if (hm && isTown() && !t) ok = errAfter(g("tierField"), "Choose how far you deliver");
        if (hm && t === "multi" && near(hm).length && !served().length) { var fl = g("serveField"); if (fl) { var e2 = document.createElement("span"); e2.className = "f-err"; e2.textContent = "Pick at least one estate"; fl.appendChild(e2); } ok = false; }
        return ok;
      }
    },
    verify: {
      h: function () { return COMPLETE === "licence" ? "Add your PCN premises licence" : COMPLETE === "cac" ? "Add your CAC registration" : COMPLETE === "identity" ? "Verify your identity" : "Verification"; },
      lead: function () { return COMPLETE === "licence" ? "Every pharmacy on Venco needs one." : COMPLETE === "cac" ? "Needed to deliver beyond your estate. VerifyMe checks it automatically." : "We confirm who you are so residents can trust your store."; },
      body: function () {
        var parts = vParts(), h = "", t = idT();
        if (parts.id && (!d.biz || ASKBIZ)) { ASKBIZ = true; h += obSec("Your business", "", bizCards()); }
        if (parts.id) h += obSec("Owner’s ID", isCac() ? "The owner or a director. Pick the ID you have." : "Pick the ID you have. VerifyMe checks it.", '<div class="form-grid">' +
          '<div class="field"><label for="fIdType">ID type' + req() + '</label><select class="select" id="fIdType" data-k="idType">' + ID_TYPES.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === d.idType ? " selected" : "") + ">" + VM.ID_NAMES[x[0]] + "</option>"; }).join("") + "</select></div>" +
          '<div class="field"><label for="fIdNum">' + (d.idType === "nin" ? "NIN" : "ID number") + req() + '</label><input class="input" id="fIdNum" data-k="idNum" data-chk="id"' + (d.idType === "nin" ? ' inputmode="numeric"' : "") + ' value="' + v(d.idNum) + '" placeholder="' + t[2] + '" autocomplete="off"></div>' +
          (idPhoto() ? '<div class="field full">' + upBox("id", "Upload a photo of the ID", "PNG or JPG, up to 1 MB") + "</div>" : "") + '</div><div id="chk-id" class="id-check">' + checkBox("id") + "</div>");
        var cacMust = isCac() || COMPLETE === "cac";
        if (parts.cac) h += obSec("CAC registration" + (cacMust ? "" : ' <span class="opt">needed to go live</span>'), COMPLETE === "cac" ? "Your RC or BN number and certificate." : "", '<div class="form-grid">' +
          '<div class="field full"><label for="fRc">RC or BN number' + (cacMust ? req() : "") + '</label><input class="input" id="fRc" data-k="rc" data-chk="cac" value="' + v(d.rc) + '" placeholder="RC1234567 or BN1234567" autocomplete="off"></div>' +
          '<div class="field full">' + upBox("cac", "Upload your CAC certificate") + '</div></div><div id="chk-cac" class="id-check">' + checkBox("cac") + "</div>");
        if (parts.pcn) h += obSec("PCN premises licence", COMPLETE === "licence" ? "" : "Required for pharmacies.", '<div class="form-grid">' +
          '<div class="field full"><label for="fPcn">Licence number' + req() + '</label><input class="input" id="fPcn" data-k="pcn" value="' + v(d.pcn) + '" placeholder="e.g. PCN/PR/2024/01234" autocomplete="off"></div>' +
          '<div class="field full">' + upBox("pcn", "Upload your premises licence") + "</div></div>");
        if (parts.bill) h += obSec("Utility bill" + req(), "We match its address to your Venco account.", upBox("bill", "Upload a recent utility bill", "Last 3 months · image up to 1 MB, PDF up to 5 MB"));
        if (parts.addr) {
          var ac = d.addrCheck || {};
          h += obSec("Confirm your address" + req(), "Do this at your store with location on. VerifyMe checks you’re there.",
            ac.ok ? '<div class="acc-resolve">' + I("check") + "<span>Confirmed by VerifyMe · " + v(ac.label || addressText()) + "</span></div>"
              : ac.busy ? '<div class="acc-resolve wait"><span class="acc-spin"></span>Checking your location with VerifyMe…</div>'
              : '<button type="button" class="btn btn-outline btn-sm" data-addrchk id="fAddrChk">' + I("pin") + "Confirm my address</button>");
        }
        if (parts.id || parts.cac) h += '<p class="privacy-note">' + I("shield") + "<span>VerifyMe checks these automatically. If something doesn’t match, our team takes a look.</span></p>";
        return h;
      },
      validate: function (f) {
        if (!COMPLETE && verifyEmpty()) return true;            // nothing entered: same as skipping (MER-001)
        var ok = true, p = vParts(), g = function (id) { return f.querySelector("#" + id); };
        function up(k, msg) { ACC.err(f.querySelector('[data-up="' + k + '"]'), msg); ok = false; }
        var cacReq = p.cac && (isCac() || COMPLETE === "cac" || d.rc.trim() || d.files.cac);   // in town without CAC: optional here, but needed to go live
        if (p.id) { if (!numOk("id")) ok = ACC.err(g("fIdNum"), idT()[4]); if (idPhoto() && !d.files.id) up("id", "Add a photo of the ID to continue"); }
        if (cacReq) { if (!numOk("cac")) ok = ACC.err(g("fRc"), "Use the format RC1234567 or BN1234567"); if (!d.files.cac) up("cac", "Add your CAC certificate to continue"); }
        if (p.pcn) { if (!pcnOk()) ok = ACC.err(g("fPcn"), "Enter the licence number on your PCN certificate"); if (!d.files.pcn) up("pcn", "Add a copy of the licence to continue"); }
        if (p.bill && billNeed() === "required" && !d.files.bill && !COMPLETE) up("bill", "Upload a utility bill to continue");
        if (p.addr && !addrDone()) { var ab = g("fAddrChk"); if (ab) ok = errAfter(ab, "Confirm your address at your store"); else ok = false; }
        if (ok && waitingChecks().length) return "wait";
        return ok;
      }
    },
    payout: {
      h: function () { return COMPLETE ? "Add your bank account" : "Payout"; }, lead: function () { return "Where we pay your sales. Money arrives the day after each order, minus Venco’s commission for your category" + (window.VM && VM.ratePct ? " (" + VM.ratePct() + ")" : "") + "."; },
      body: function () {
        return obSec("Bank account", "", '<div class="stack" style="gap:16px" id="bankBox">' + ACC.bankFields({ name: d.bank, number: d.acct }) + '<div id="nameChk"></div></div>') +
          '<p class="privacy-note">' + I("lock") + "<span>Checked with your bank and kept encrypted." + (COMPLETE ? "" : " No account yet? Skip this for now.") + "</span></p>";
      },
      validate: function (f) {
        var s = f.querySelector("[data-bank]"), num = f.querySelector("[data-acct]");
        if (!COMPLETE && !s.value && !num.value) return true;
        var ok = true;
        if (!s.value) ok = ACC.err(s, "Choose your bank");
        if (!/^\d{10}$/.test(num.value)) ok = ACC.err(num, "Account number must be exactly 10 digits");
        else if (ok && !(bankW && bankW.get())) {
          if (f.querySelector("[data-resolve]").classList.contains("wait")) { VM.toast("Hold on, we’re still checking the account name"); return false; }
          ok = ACC.err(num, "We couldn’t verify this account. Check the number and try again.");
        }
        if (ok) { var b = bankW.get(); d.bank = b.name; d.acct = b.number; d.holder = b.holder; save(); }
        if (ok && !nameMatch() && !d.ownAck) ok = ACC.err(f.querySelector("#fOwnAck"), "Confirm the account is yours to continue");
        return ok;
      }
    },
    agreement: {
      h: function () { return COMPLETE ? "Accept the Merchant Agreement" : "Merchant Agreement"; }, lead: function () { return "The terms for selling on Venco, in plain language."; },
      body: function () {
        return obSec("Read and accept", "It covers orders, pricing, fees and disputes.",
          '<button type="button" class="btn btn-outline btn-sm" data-read>' + I("file") + "Read the agreement</button>" +
          '<div class="field agr-tick"><label class="terms"><input type="checkbox" id="fAgree"' + (d.agree ? " checked" : "") + '> <span>I have read and agree to the <a href="agreement.html" data-read>Venco Merchant Agreement</a></span></label></div>');
      },
      validate: function (f) { if (!d.agree) return ACC.err(f.querySelector("#fAgree"), "Tick the box to accept the agreement"); return true; }
    }
  };
  function swiftRow() {
    return toggleRow("swift", d.swift, "Also offer Swift nearby", "Swift " + VS.TIER.city.swift + " within " + RADIUS + " km. Scheduled everywhere else.");
  }
  // which parts Verification shows
  function vParts() {
    if (COMPLETE === "licence") return { pcn: true };
    if (COMPLETE === "cac") return { cac: true };
    var p = { id: true, cac: needCac(), pcn: isPharm() && COMPLETE !== "identity", bill: billNeed() !== "none", addr: isStarter() };
    if (COMPLETE === "identity") { p.bill = false; p.addr = false; }
    return p;
  }
  // A small map on the same km grid as VencoStore (estates as squares, areas as dots). Click or drag to place the pin;
  // it snaps its label to the nearest estate or area and stores coordinates for riders.
  var MAP = { x0: -11, x1: 23, y0: -5, y1: 18 }, LAT0 = 6.4536, LNG0 = 3.4432;   // (0,0) = Parkview Estate, Ikoyi
  function toPct(x, y) { return [((x - MAP.x0) / (MAP.x1 - MAP.x0) * 100).toFixed(2), ((MAP.y1 - y) / (MAP.y1 - MAP.y0) * 100).toFixed(2)]; }
  function placeXY() { var p = d.where === "estate" ? VS.estateOf(d.estate) : VS.estateOf(d.townArea); return p ? { x: p.x, y: p.y } : null; }
  function nearestLabel(x, y) {
    var all = VS.ESTATES.map(function (e) { return { n: e.name, x: e.x, y: e.y }; }).concat(VS.AREAS.map(function (a) { return { n: a.name, x: a.x, y: a.y }; }));
    all.sort(function (a, b) { return Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y); }); return all[0].n;
  }
  function setPin(x, y) { x = Math.max(MAP.x0, Math.min(MAP.x1, x)); y = Math.max(MAP.y0, Math.min(MAP.y1, y)); d.pin = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, lat: +(LAT0 + y / 110.6).toFixed(5), lng: +(LNG0 + x / 110.3).toFixed(5), label: nearestLabel(x, y), at: Date.now() }; save(); }
  /* Real street map (Leaflet + OpenStreetMap tiles; production should use a keyed tile provider). The pin still lives on the km grid (d.pin.x/y)
     so coverage maths is unchanged; llOf/xyOf convert. Without Leaflet (offline) the schematic grid below is used. */
  var lmap = null, lmini = null;
  function drop(m) { if (m) try { m.remove(); } catch (e) {} return null; }   // a Leaflet map whose element was repainted away
  function llOf(p) { return [LAT0 + p.y / 110.6, LNG0 + p.x / 110.3]; }
  function xyOf(ll) { return { x: (ll.lng - LNG0) * 110.3, y: (ll.lat - LAT0) * 110.6 }; }
  function tiles() { return L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors", className: "lf-tiles" }); }
  function pinIcon() { return L.divIcon({ className: "lf-pin", html: VM.icon("pin"), iconSize: [36, 36], iconAnchor: [18, 34] }); }
  function pinRowHtml() {
    var pin = d.pin && d.pin.lat;
    return (pin ? '<span class="pin-ok">' + VM.icon("pin") + "<span>Pinned near <b>" + v(d.pin.label) + "</b> · " + d.pin.lat.toFixed(4) + "° N, " + d.pin.lng.toFixed(4) + '° E</span></span><button type="button" class="btn-text small" data-unpin>Remove</button>' : "") +
      '<button type="button" class="btn btn-outline btn-sm loc-btn" data-locate>' + VM.icon("pin") + "Use my current location</button>";
  }
  function mountMap() {
    var el = document.getElementById("pinMapEl");
    lmap = drop(lmap); if (!el || !window.L) return;
    var has = d.pin && d.pin.lat, px = placeXY(), at = has ? [d.pin.lat, d.pin.lng] : px ? llOf(px) : [6.45, 3.47], mk = null;
    lmap = L.map(el, { scrollWheelZoom: false, attributionControl: true }).setView(at, has ? 17 : px ? 15 : 12);
    tiles().addTo(lmap); lmap.attributionControl.setPrefix(false);
    function put(ll) {
      var p = xyOf(ll); setPin(p.x, p.y);
      if (!mk) { mk = L.marker(ll, { draggable: true, icon: pinIcon() }).addTo(lmap); mk.on("dragend", function () { put(mk.getLatLng()); }); } else mk.setLatLng(ll);
      var hi = document.getElementById("pinHint"); if (hi) hi.remove();
      var row = document.getElementById("pinRow"); if (row) row.innerHTML = pinRowHtml();
      var box = document.getElementById("pinBox"); if (box) ACC.clear(box.closest(".field") || box.parentNode);
    }
    if (has) { mk = L.marker(at, { draggable: true, icon: pinIcon() }).addTo(lmap); mk.on("dragend", function () { put(mk.getLatLng()); }); }
    lmap.on("click", function (e) { put(e.latlng); });
    setTimeout(function () { if (lmap) lmap.invalidateSize(); }, 60);
  }
  var lprev = null, pickAdjust = false;   // pickAdjust: "Adjust the pin" opens the live map while keeping the same address
  function mountPrev() {
    var el = document.getElementById("pickPrevEl");
    lprev = drop(lprev); if (!el || !window.L || !(d.pin && d.pin.lat)) return;
    lprev = L.map(el, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, attributionControl: true }).setView([d.pin.lat, d.pin.lng], 17);
    tiles().addTo(lprev); lprev.attributionControl.setPrefix(false); L.marker([d.pin.lat, d.pin.lng], { icon: pinIcon(), interactive: false }).addTo(lprev);
    setTimeout(function () { if (lprev) lprev.invalidateSize(); }, 60);
  }
  function mountMini() {
    var el = document.getElementById("miniMapEl");
    lmini = drop(lmini); if (!el || !window.L || !(d.pin && d.pin.lat)) return;
    lmini = L.map(el, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, attributionControl: false }).setView([d.pin.lat, d.pin.lng], 16);
    tiles().addTo(lmini); L.marker([d.pin.lat, d.pin.lng], { icon: pinIcon(), interactive: false }).addTo(lmini);
    setTimeout(function () { if (lmini) lmini.invalidateSize(); }, 60);
  }
  function pinHtml() {
    if (locating) return '<div class="acc-resolve wait"><span class="acc-spin"></span>Finding your location…</div>';
    if (window.L) return '<div class="lf-wrap"><div class="lf-map" id="pinMapEl" aria-label="Map. Tap your store’s entrance to drop the pickup pin"></div>' +
      (d.pin && d.pin.lat ? "" : '<span class="lf-hint" id="pinHint">Tap your entrance to drop the pin</span>') + '</div><div class="pin-row" id="pinRow">' + pinRowHtml() + "</div>";
    var pts = VS.ESTATES.map(function (e) { var p = toPct(e.x, e.y); return '<i class="m-est" style="left:' + p[0] + "%;top:" + p[1] + '%" title="' + v(e.name) + '"></i>'; }).join("") +
      VS.AREAS.map(function (a) { var p = toPct(a.x, a.y); return '<i class="m-area" style="left:' + p[0] + "%;top:" + p[1] + '%"></i><span class="m-lbl" style="left:' + p[0] + "%;top:" + p[1] + '%">' + v(a.name) + "</span>"; }).join("");
    var pin = d.pin && d.pin.lat ? toPct(d.pin.x, d.pin.y) : null;
    return '<div class="pinmap" data-pinmap aria-label="Map. Click to place the pickup pin">' + pts + (pin ? '<span class="m-pin" style="left:' + pin[0] + "%;top:" + pin[1] + '%">' + VM.icon("pin") + "</span>" : '<span class="m-hint">Click the map to drop a pin</span>') + "</div>" +
      '<div class="pin-row">' + (pin ? '<span class="pin-ok">' + VM.icon("pin") + "<span>Pinned near <b>" + v(d.pin.label) + "</b> · " + d.pin.lat.toFixed(4) + "° N, " + d.pin.lng.toFixed(4) + '° E</span></span><button type="button" class="btn-text small" data-unpin>Remove</button>' : "") +
      '<button type="button" class="btn btn-outline btn-sm loc-btn" data-locate>' + VM.icon("pin") + "Use my current location</button></div>";
  }
  function reqNote() { var n = d.reqName.trim(); return n ? note("We’ll let you know when " + v(n) + " is on Venco.", "", "bell") : ""; }
  function paintNameChk() {
    var box = document.getElementById("nameChk"); if (!box) return;
    if (!d.holder) { box.innerHTML = ""; return; }
    box.innerHTML = nameMatch() ? '<p class="hint nm-ok">' + VM.icon("check") + "Name matches " + v(words(d.holder).some(function (w) { return words(d.owner).indexOf(w) > -1; }) ? d.owner : d.name) + "</p>"
      : note("<b>This name doesn’t match " + v(d.owner) + " or " + v(d.name) + ".</b> If it’s yours, confirm below.", "warn", "alert") +
        '<div class="field" style="margin-top:10px"><label class="terms"><input type="checkbox" id="fOwnAck"' + (d.ownAck ? " checked" : "") + "> <span>This account belongs to me or my business</span></label></div>";
  }

  /* ---------- side panel ---------- */
  function paintSide() {
    var s = d.step, list;
    if (COMPLETE) {
      var it = VM.kycItems();
      if (COMPLETE === "coverage") it = [["coverage", "Location & coverage", "", coverageDone()]].concat(it);
      list = it.map(function (x) { var cls = x[0] === COMPLETE ? "cur" : x[3] ? "done" : ""; return '<li class="' + cls + '"><span class="n">' + (x[3] && x[0] !== COMPLETE ? VM.icon("check") : VM.icon("dot")) + "</span><div><b>" + x[1] + "</b><small>" + (x[3] ? "Done" : "To do") + "</small></div></li>"; });
    } else list = STEPS.map(function (x, i) {
      var past = i < s || s > REVIEW, done = i < REVIEW && stepDone(i), cls = i === s ? "cur" : past ? (done ? "done" : i === REVIEW ? "done" : "skipped") : done ? "done" : "";
      var small = i === 0 ? (accountDone() ? "Done" : "Required") : ((i === S_LOC && !locationDone()) || (i === S_COV && !coverageDone())) && i !== s ? "Required" : cls === "skipped" ? "Skipped · add it later" : cls === "done" ? "Done" : tag(i);
      return '<li class="' + cls + '"><span class="n">' + (cls === "done" ? VM.icon("check") : i + 1) + "</span><div><b>" + x[1] + ((i === 0 && !accountDone()) || (i === S_LOC && !locationDone()) || (i === S_COV && !coverageDone()) ? ' <span class="req">*</span>' : "") + "</b><small>" + small + "</small></div></li>";
    });
    var el = document.getElementById("steps"); el.innerHTML = list.join("");
    // the segments are visual only; screen readers get the step as text
    el.setAttribute("role", "progressbar"); el.setAttribute("aria-valuemin", "0"); el.setAttribute("aria-valuemax", String(list.length));
    var nowN = COMPLETE ? list.filter(function (x) { return x.indexOf('class="done"') > -1; }).length : Math.min(s + 1, STEPS.length);
    el.setAttribute("aria-valuenow", String(nowN));
    el.setAttribute("aria-valuetext", COMPLETE ? nowN + " of " + list.length + " done" : s > REVIEW ? "All steps done" : "Step " + nowN + " of " + STEPS.length);
  }

  /* ---------- paint ---------- */
  var CKEY = { identity: "verify", cac: "verify", licence: "verify", bank: "payout", agreement: "agreement", coverage: "coverage" };
  function secKey() { if (COMPLETE) return COMPLETE === "coverage" && (cSub === "location" || !home()) ? "location" : CKEY[COMPLETE]; return STEPS[d.step][0]; }
  if (COMPLETE === "coverage" && !home()) cSub = "location";   // stay on Location while it is filled in (home() turns truthy mid-edit)
  var firstPaint = true;
  function paint(keep) {
    // the store address is required: a saved setup that skipped it (before 21 Oct 2026) goes back to it
    if (!COMPLETE && !editing && accountDone() && d.step > S_LOC && d.step <= REVIEW && !locationDone()) { d.step = S_LOC; save(); }
    else if (!COMPLETE && !editing && accountDone() && d.step > S_COV && d.step <= REVIEW && !coverageDone()) { d.step = S_COV; save(); }   // so is the kind of business
    paintSide();
    if (code) { code.destroy(); code = null; }
    var k = secKey(), y = window.scrollY, head = "", nav = "", after = "";
    if (COMPLETE) {
      var left = VM.kycItems().filter(function (x) { return !x[3]; }).length;
      head = '<a class="back-l" href="dashboard.html">' + VM.icon("chevl") + "Dashboard</a>" +
        '<div class="prog"><span>' + VM.kycPct() + "% complete · " + left + " left</span></div>";
      nav = '<a class="btn btn-outline btn-lg" href="dashboard.html">Cancel</a><button type="submit" class="btn btn-primary btn-lg" data-next>' + (k === "location" ? "Continue" : "Save") + "</button>";
    } else {
      var s = d.step;
      if (REAPPLY) head += '<div class="re-note"><span class="oi">' + I("file") + "</span><div><b>New application</b><span>You’re starting a fresh application for " + esc(SNAME) + (old && old.ref ? ". It replaces application " + esc(old.ref) + ", which wasn’t approved" : "") + '. To ask Venco to look again at that decision instead, <a href="dashboard.html">appeal it from your dashboard</a>.</span></div></div>';
      if (RESUMED && firstPaint) setTimeout(function () { VM.toast("<b>Welcome back, " + esc(d.owner.split(" ")[0]) + "</b> · pick up where you left off"); }, 400);
      var saveGo = accountDone() && s > 0 && s < REVIEW ? '<button type="button" class="btn-text save-go" data-savego>' + "Save &amp; exit</button>" : "";
      head += '<div class="prog"><span class="st">Step ' + (Math.min(s, REVIEW) + 1) + " of " + STEPS.length + "</span>" + saveGo + "</div>";
      var backBtn = '<button type="button" class="btn btn-outline btn-lg" data-back>Back</button>';
      if (s === 0 && !accountDone() && (s1 === "phone" || s1 === "email")) nav = '<button type="button" class="btn btn-outline btn-lg" data-s1="form">Back</button><button type="submit" class="btn btn-primary btn-lg" data-next>Verify</button>';
      else if (s === 0 && !accountDone()) {
        nav = '<a class="btn btn-outline btn-lg" href="index.html">Cancel</a><button type="submit" class="btn btn-primary btn-lg" data-next>Continue</button>';
        after = '<p class="consent">By continuing you agree to Venco’s <a href="#" data-legal="terms">Terms</a> and <a href="#" data-legal="privacy">Privacy Policy</a>.</p>';
      }
      else if (s === 0) nav = editing ? backBtn + '<button type="submit" class="btn btn-primary btn-lg" data-next>Back to review</button>'
        : '<button type="button" class="btn btn-outline btn-lg" data-savego>Save &amp; exit</button><button type="submit" class="btn btn-primary btn-lg" data-next>Continue</button>';
      else nav = (s === 1 && REAPPLY && !editing ? '<a class="btn btn-outline btn-lg" href="dashboard.html">Cancel</a>' : backBtn) +
        (s < REVIEW && s !== S_AGR && s !== S_LOC && s !== S_COV && !editing ? '<button type="button" class="btn-text skip" data-skip>Skip for now</button>' : "") +   /* the address, kind of business and agreement can't be skipped; Save & exit stays */
        '<button type="submit" class="btn btn-primary btn-lg" data-next>' + (s === REVIEW ? (!allIn() ? "Save application" : REAPPLY ? "Submit new application" : "Submit application") : editing ? "Back to review" : s === REVIEW - 1 ? "Review" : "Continue") + "</button>";
    }
    var body = k === "review" ? review() : "<h1>" + SEC[k].h() + '</h1><p class="lead">' + SEC[k].lead() + "</p>" + SEC[k].body();
    wiz.innerHTML = head + '<form id="stepForm" novalidate>' + body + '<div class="nav-f">' + nav + "</div>" + after + "</form>";
    firstPaint = false;
    wire(document.getElementById("stepForm"), k);
    window.scrollTo(0, keep ? y : 0);
    if (!keep) { var first = wiz.querySelector("#stepForm input:not([type=file]):not([type=checkbox]), #stepForm select"); if (first && innerWidth > 900 && !first.value) first.focus(); }
  }
  // Review & submit: a status card with progress and what happens next, what's still missing, then one card per section.
  function miniMap() {
    if (!(d.pin && d.pin.lat)) return "";
    if (window.L) return '<div class="lf-map mini" id="miniMapEl" aria-hidden="true"></div>';
    var pts = VS.AREAS.map(function (a) { var p = toPct(a.x, a.y); return '<i class="m-area" style="left:' + p[0] + "%;top:" + p[1] + '%"></i>'; }).join("") +
      VS.ESTATES.map(function (e) { var p = toPct(e.x, e.y); return '<i class="m-est" style="left:' + p[0] + "%;top:" + p[1] + '%"></i>'; }).join("");
    var pp = toPct(d.pin.x, d.pin.y);
    return '<div class="pinmap mini" aria-hidden="true">' + pts + '<span class="m-pin" style="left:' + pp[0] + "%;top:" + pp[1] + '%">' + VM.icon("pin") + "</span></div>";
  }
  function review() {
    var cov = coverageRec(), all = allIn(), gl = goLive(), todo = gl.filter(function (x) { return !x[2]; });
    var CK = VM.icon("check");
    // one row = label | value; empty values read "Not added" in grey
    function row(label, val, sub) { return '<div class="rv2-r"><dt>' + label + "</dt><dd>" + (val ? val : '<span class="rv2-no">Not added</span>') + (sub ? "<small>" + sub + "</small>" : "") + "</dd></div>"; }
    function ok(t) { return ' <span class="rv2-ok">' + CK + (t || "Verified") + "</span>"; }
    function flag() { return ' <span class="rv2-flag">Manual review</span>'; }
    function sec(n, step, title, state, rows, extra) {
      var done = state !== false;
      return '<section class="rv2-s' + (done ? " done" : "") + '"><header><span class="rv2-n">' + (done ? CK : n) + '</span><h3>' + title + "</h3>" +
        (done ? '<span class="rv2-st ok">Done</span>' : '<span class="rv2-st">To do</span>') +
        '<button type="button" class="' + (done ? "rv2-edit" : "btn btn-sm btn-primary rv2-add") + '" data-goto="' + step + '">' + (done ? I("edit") + "Edit" : "Add") + "</button></header>" +
        '<dl class="rv2-dl">' + rows.join("") + "</dl>" + (extra || "") + "</section>";
    }
    // summary
    var list = [true, locationDone(), coverageDone(), verifyDone(), bankOk(), !!d.agree], nDone = list.filter(Boolean).length;
    var R = 24, C = 2 * Math.PI * R;
    var ring = '<svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="' + R + '" class="bg"/><circle cx="29" cy="29" r="' + R + '" class="fg" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - nDone / list.length)).toFixed(1) + '"/></svg>';
    var tl = [["Submit", "Today"], ["Venco review", "Up to 3 business days"], ["Go live", "Start taking orders"]];
    var hero = '<div class="rvh' + (all ? " is-ready" : "") + '">' +
      '<div class="rvh-top"><span class="rvh-ring">' + ring + '<span><b>' + nDone + "</b>/" + list.length + "</span></span>" +
        '<div class="rvh-copy"><b>' + (all ? "Ready to submit" : "Almost there") + "</b><span>" + (all ? "You’ve added everything Venco needs to review your store." : "You can save now and finish the rest from your dashboard.") + "</span></div>" +
        "</div>" +
      '<ol class="rvh-tl">' + tl.map(function (x, n) { return "<li" + (n === 0 ? ' class="on"' : "") + '><i></i><b>' + x[0] + "</b><small>" + x[1] + "</small></li>"; }).join("") + "</ol>" +
      (todo.length ? '<div class="rvh-need"><span>Still needed to go live</span><div>' + todo.map(function (x) { return '<button type="button" data-goto="' + x[3] + '">' + VM.icon("plus") + x[1] + "</button>"; }).join("") + "</div></div>" : "") + "</div>";
    // sections
    var accR = [row("Business", v(d.name)), row("Owner", v(d.owner)), row("Phone", v(VAUTH.fmtPhone(d.phone)) + ok()), row("Email", v(d.email) + (emailOk() ? ok() : ""))];
    var typ = d.where === "estate" ? "Estate store" : isTown() ? "Retail outlet" + (d.chain ? " · with branches" : "") : "";
    var locR = [row("Type", typ), row("Address", v(addressText())), row("Pickup", d.where ? (d.pickSame !== false ? "Same as store address" : v(d.pickAddr)) : ""), row("Sells", d.cats.length ? catsText().map(v).join(", ") : "")];
    var covR = [row("Who can order", !cov ? "" : !coverageChoiceDone() && d.wide ? "Only my estate for now" : tierLabel(cov.tier) + (cov.tier === "multi" ? " · " + cov.estates.length + " estate" + (cov.estates.length === 1 ? "" : "s") : cov.tier === "single" ? " · " + v(cov.home) : "")),
      row("CAC registered", d.biz === "cac" ? "Yes" : d.biz === "individual" ? "No" : "")];
    var idR = [row("Owner’s ID", personalDone() ? v(VM.ID_NAMES[d.idType]) + (d.checks.id.result === "review" ? flag() : ok("Matched")) : "")];
    if (needCac()) idR.push(row("CAC", cacDone() ? v(norm(d.rc)) + (d.checks.cac.result === "review" ? flag() : ok("Matched")) : ""));
    if (isPharm()) idR.push(row("PCN licence", licenceDone() ? v(d.pcn.trim().toUpperCase()) : ""));
    if (billNeed() !== "none") idR.push(row("Utility bill", d.files.bill ? v(d.files.bill.name) : ""));
    if (isStarter()) idR.push(row("Address check", d.addrCheck && d.addrCheck.ok ? ok("Confirmed by VerifyMe") : ""));
    var payR = [row("Bank", bankDone() ? v(d.bank) + " •••• " + d.acct.slice(-4) : ""), row("Account name", bankDone() ? v(d.holder) + (nameMatch() ? ok("Matched") : flag()) : "")];
    var agrR = [row("Status", d.agree ? "Accepted" : "")];
    var map = miniMap(), mapBox = map ? '<div class="rv2-map">' + map + "</div>" : "";
    return "<h1>Review and submit</h1>" + hero +
      '<div class="rv2-list">' +
        sec(1, 0, "Account", true, accR) +
        sec(2, S_LOC, "Your store", locationDone(), locR, mapBox) +
        sec(3, S_COV, "Coverage", coverageDone(), covR) +
        sec(4, S_VER, "Verification", verifyDone(), idR) +
        sec(5, S_PAY, "Payout", bankOk(), payR) +
        sec(6, S_AGR, "Merchant Agreement", d.agree, agrR) +
      "</div>";
  }

  /* ---------- wiring ---------- */
  function wire(f, k) {
    ACC.liveClear(f); mountMap(); mountMini(); mountPrev();
    // step 1 password: kept in memory only (never in the draft), with the strength meter
    var pwEl = f.querySelector("#fPw");
    if (pwEl) {
      VAUTH.wirePw(f); pwEl.value = PW; VAUTH.paintMeter("fPwM", PW);
      pwEl.addEventListener("input", function () { PW = pwEl.value; VAUTH.paintMeter("fPwM", PW); });
    }
    f.addEventListener("input", function (e) {
      var t = e.target, key = t.dataset && t.dataset.k;
      if (!key) return;
      d[key] = t.value; save();
      if (t.dataset.chk) { paintCheck(t.dataset.chk); if (numOk(t.dataset.chk)) runCheck(t.dataset.chk); }
      if (key === "reqName") { var rn = document.getElementById("reqNote"); if (rn) rn.innerHTML = reqNote(); }
    });
    f.addEventListener("change", function (e) {
      var t = e.target, key = t.dataset && t.dataset.k;
      if (key) { d[key] = t.value; save(); ACC.clear(t.closest(".field")); }
      if (t.id === "fCity") paint(true);
      if (t.id === "fEstate") { d.propUnit = ""; d.manualAddr = false; d.bnum = d.estStreet = d.unit = d.gate = ""; pickAdjust = false; }
      if (t.id === "fProp") {   // a unit from the resident records fills the address and drops the pin at that unit
        var u0 = unitOf(); d.manualAddr = false; pickAdjust = false;
        if (u0) { d.bnum = u0.house; d.estStreet = u0.street; d.unit = u0.unit; d.gate = u0.gate; setPin(u0.x, u0.y); }
        else if (d.propUnit === "__manual") { d.bnum = d.estStreet = d.unit = d.gate = ""; }
        save(); paint(true);
      }
      if (t.id === "fTown" || t.id === "fEstate") {   // fill the LGA and start the pin at the chosen place; the vendor drags it to the door
        if (t.id === "fTown") d.lga = lgaFor(d.townArea) || d.lga;
        var at0 = placeXY(); if (at0) setPin(at0.x, at0.y);   // a new place moves the pin there
        save(); paint(true);
      }
      if (t.id === "fChain") { d.chain = t.checked; save(); paint(true); }
      if (t.id === "fPickSame") {   // back to "same": the pin returns to the store (its unit, or the estate / area)
        d.pickSame = t.checked; pickAdjust = false;
        if (t.checked) { var su = unitOf(), sp = su || placeXY(); if (sp) setPin(sp.x, sp.y); }
        save(); paint(true);
      }
      if (t.id === "fCatOther") f.querySelector("#pharmNote").hidden = !isPharm();
      if (t.id === "fTown" || t.id === "fEstate") { d.serve = []; if (t.id === "fTown" && d.pin && d.pin.label !== d.townArea) d.pin = null; save(); if (t.id === "fTown") { var pb = document.getElementById("pinBox"); if (pb) { pb.innerHTML = pinHtml(); mountMap(); } } }
      if (t.id === "fIdType") { d.idNum = ""; delete d.checks.id; delete d.files.id; save(); paint(true); var ni = document.getElementById("fIdNum"); if (ni) ni.focus(); }
      if (t.id === "fProof") paint(true);
      if (t.id === "fAgree") { d.agree = t.checked; save(); ACC.clear(t.closest(".field")); }
      if (t.id === "fOwnAck") { d.ownAck = t.checked; save(); ACC.clear(t.closest(".field")); }
    });
    f.querySelectorAll("[data-up]").forEach(function (box) {
      ACC.wireUpload(box, function (x) { if (x) d.files[box.dataset.up] = { name: x.name, size: x.size, type: x.type }; else delete d.files[box.dataset.up]; save(); });
    });
    if (k === "payout") {
      var num = f.querySelector("[data-acct]");
      var bankSel = f.querySelector("[data-bank]");
      bankW = ACC.wireBank(f, { hint: function () { return d.name; }, onChange: function (n) {
        if (!n && d.holder && num.value === d.acct && bankSel.value === d.bank) return;   // re-checking the same account: keep the name we have
        if ((n || "") !== d.holder) d.ownAck = false; d.holder = n || ""; save(); paintNameChk();
      } });
      f.querySelector("[data-bank]").addEventListener("change", function () { d.bank = this.value; save(); });
      num.addEventListener("input", function () { d.acct = num.value; save(); });
      paintNameChk();
    }
    if (k === "verify") ["id", "cac"].forEach(function (kind) { if (document.getElementById("chk-" + kind) && numOk(kind) && !checked(kind)) runCheck(kind); });
    // one code is enough: SMS first; if it doesn't arrive the merchant can switch to email, and back
    if (k === "account" && !accountDone() && s1 === "phone") code = VAUTH.codeBox(document.getElementById("code"), { channel: "sms", to: VAUTH.maskPhone(d.phone), onDone: codesOk,
      extra: '<button type="button" class="btn-text" data-s1="email" data-swap>' + I("mail") + "Send to my email instead</button>" });
    if (k === "account" && !accountDone() && s1 === "email") code = VAUTH.codeBox(document.getElementById("code"), { channel: "email", to: VAUTH.maskEmail(d.email.trim()), onDone: codesOk,
      extra: '<button type="button" class="btn-text" data-s1="phone" data-swap>' + I("phone") + "Send by SMS instead</button>" });
  }
  // a new account (password set, phone and email both verified) and its store (limited) are created together;
  // also used for an older draft account that has no store yet
  function makeStore(acc) {
    var ref = "VM-APP-" + String(Date.now()).slice(-6);
    var id = VM.createStore({ ref: ref, name: acc.business || acc.name, cat: "Groceries", owner: acc.name, phone: acc.phone, email: acc.email, address: "", estate: "", serve: [], hours: HOURS, deliv: ["quick"], rider: "", status: "limited" });
    VM.setVerify({ status: "limited", ref: ref, startedAt: Date.now(), submittedAt: null, checks: { business: "ok" }, flags: [], note: "" }, id);
    var sk = "venco:m:settings:" + id; ACC.write(sk, Object.assign(ACC.read(sk, {}), { account: { name: acc.name, email: acc.email, phone: acc.phone } }));
    ACC.write("venco:m:application", { ref: ref, at: Date.now(), store: acc.business, owner: acc.name, email: acc.email });
    return VAUTH.update(acc.email, { sid: id });
  }
  // the code is in (SMS or email): create the account and the store. The other channel can be confirmed later
  function codesOk() {
    var via = s1;
    busy(wiz.querySelector("#stepForm"), "Setting up your store…");
    setTimeout(function () {
      if (s1 !== via || accountDone()) return;   // they went back to change a detail meanwhile
      ACCT = VAUTH.save({ email: d.email.trim(), phone: VAUTH.fmtPhone(d.phone), name: d.owner.trim(), business: d.name.trim(), sid: null, role: "Owner", pw: null,
        verified: { email: via === "email", phone: via === "phone" }, emailAsk: via !== "email", createdAt: Date.now() });
      ACCT = makeStore(ACCT); SID = ACCT.sid; SETUP = true;
      if (PW) { VAUTH.setPassword(ACCT.email, PW); PW = ""; }
      VAUTH.setOb(ACCT.email); VAUTH.signIn(ACCT, true);
      try { localStorage.setItem("venco:m:scope", JSON.stringify("branch")); localStorage.removeItem(DK); localStorage.setItem("venco:m:tour-due", JSON.stringify(SID)); } catch (e) {}
      SNAME = VM.store().short;
      // straight on to step 2 (no "You're in" screen); "Save and go to dashboard" is on every later step
      DK = VAUTH.draftKey(ACCT.email); d.step = 1; s1 = "form"; save();
      paint(); paintFoot(); VM.toast("<b>Account created</b> · now tell us about your store");
    }, 500);
  }

  // pickup pin: click or drag on the map
  wiz.addEventListener("pointerdown", function (e) {
    var map = e.target.closest && e.target.closest("[data-pinmap]"); if (!map) return;
    e.preventDefault();
    function at(ev) { var r = map.getBoundingClientRect(), fx = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), fy = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
      setPin(MAP.x0 + fx * (MAP.x1 - MAP.x0), MAP.y1 - fy * (MAP.y1 - MAP.y0));
      var pin = map.querySelector(".m-pin"), p = toPct(d.pin.x, d.pin.y);
      if (!pin) { var hi = map.querySelector(".m-hint"); if (hi) hi.remove(); pin = document.createElement("span"); pin.className = "m-pin"; pin.innerHTML = VM.icon("pin"); map.appendChild(pin); }
      pin.style.left = p[0] + "%"; pin.style.top = p[1] + "%"; }
    at(e);
    function mv(ev) { at(ev); }
    function up() { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); var box = document.getElementById("pinBox"); if (box) { box.innerHTML = pinHtml(); ACC.clear(box.closest(".field") || box.parentNode); } }
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up);
  });
  wiz.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-legal]"))) { e.preventDefault(); VAUTH.legal(t.dataset.legal); return; }
    if ((t = e.target.closest("[data-signin]"))) { try { sessionStorage.setItem("venco:m:prefill", t.dataset.signin); } catch (x) {} return; }
    if ((t = e.target.closest("[data-s1]"))) {
      s1 = t.dataset.s1; paint();
      if (t.hasAttribute("data-swap")) VM.toast("Code sent to <b>" + esc(s1 === "email" ? VAUTH.maskEmail(d.email.trim()) : VAUTH.maskPhone(d.phone)) + "</b>");
      return;
    }
    if ((t = e.target.closest("[data-savego]"))) { saveAndGo(); return; }
    if ((t = e.target.closest("[data-back]"))) { d.step = editing ? REVIEW : d.step - 1; editing = false; pickAdjust = false; save(); paint(); return; }   // editing from Review: Back returns there
    if ((t = e.target.closest("[data-skip]"))) { d.step++; pickAdjust = false; save(); paint(); return; }
    if ((t = e.target.closest("[data-goto]"))) { pickAdjust = false; if (COMPLETE) { cSub = "location"; paint(); return; } editing = secKey() === "review"; d.step = +t.dataset.goto; save(); paint(); return; }
    if ((t = e.target.closest("[data-read]"))) {
      e.preventDefault();
      VAgree.open({ checked: d.agree, onChange: function (on) { d.agree = on; save(); var cb = document.getElementById("fAgree"); if (cb) { cb.checked = on; ACC.clear(cb.closest(".field")); } } });
      return;
    }
    if ((t = e.target.closest("[data-pinmap]"))) return;
    if ((t = e.target.closest("[data-cat]"))) { var c = t.dataset.cat, ci = d.cats.indexOf(c); if (ci > -1) d.cats.splice(ci, 1); else d.cats.push(c); d.cat = d.cats[0] || "Groceries"; save(); paint(true); return; }
    if ((t = e.target.closest("[data-ccity]"))) { var cc = t.dataset.ccity, k2 = d.chainCities.indexOf(cc); if (k2 > -1) d.chainCities.splice(k2, 1); else d.chainCities.push(cc); save(); t.setAttribute("aria-pressed", k2 === -1); return; }
    if ((t = e.target.closest("[data-where]"))) { if (d.where !== t.dataset.where) { d.where = t.dataset.where; d.serve = []; if (isTown() && d.tier === "single") d.tier = ""; d.pin = null; var at1 = placeXY(); if (at1) setPin(at1.x, at1.y); } save(); paint(true); return; }
    if ((t = e.target.closest("[data-biz]"))) { d.biz = t.dataset.biz; if (d.biz === "individual") { d.wide = false; d.tier = "single"; } else if (!isTown() && !d.tier) d.tier = "single"; save(); paint(true); return; }
    if ((t = e.target.closest("[data-addrchk]"))) {   // VerifyMe address check: done at the store with location on
      d.addrCheck = { busy: true }; save(); paint(true);
      setTimeout(function () { d.addrCheck = { ok: true, at: Date.now(), label: addressText() }; save(); if (secKey() === "verify") paint(true); }, 1400);
      return;
    }
    if ((t = e.target.closest("[data-wide]"))) { d.wide = !d.wide; save(); paint(true); return; }
    if ((t = e.target.closest("[data-pickmove]"))) { pickAdjust = true; paint(true); return; }
    if ((t = e.target.closest("[data-manaddr]"))) { d.manualAddr = true; save(); paint(true); var fb = document.getElementById("fBnum"); if (fb) fb.focus(); return; }
    if ((t = e.target.closest("[data-unlisted]"))) { d.unlisted = t.dataset.unlisted === "1"; if (d.unlisted) d.estate = ""; save(); paint(true); var fr = document.getElementById(d.unlisted ? "fReqName" : "fEstate"); if (fr) fr.focus(); return; }
    if ((t = e.target.closest("[data-locate]"))) {
      locating = true; document.getElementById("pinBox").innerHTML = pinHtml();
      // simulated device location: the nearest business area on the km grid is picked for the store
      setTimeout(function () { locating = false; if (secKey() !== "location") return; var at = placeXY() || { x: 5.4, y: -1.2 }; setPin(at.x + 0.18, at.y - 0.12); if (isTown() && !d.townArea) { d.townArea = VS.nearestArea(at.x, at.y).name; d.lga = d.lga || lgaFor(d.townArea); } paint(true); }, 900);
      return;
    }
    if ((t = e.target.closest("[data-unpin]"))) { d.pin = null; save(); document.getElementById("pinBox").innerHTML = pinHtml(); mountMap(); return; }
    if ((t = e.target.closest("[data-swift]"))) { d.swift = !d.swift; save(); t.setAttribute("aria-checked", d.swift); return; }
    if ((t = e.target.closest("[data-tier]"))) { d.tier = t.dataset.tier; if (!isTown()) d.wide = d.tier !== "single"; save(); paint(true); return; }
    if ((t = e.target.closest("[data-serve]"))) {
      var x = t.dataset.serve, i = d.serve.indexOf(x); if (i > -1) d.serve.splice(i, 1); else d.serve.push(x); save();
      t.setAttribute("aria-checked", i === -1);
      var fl = document.getElementById("serveField"); ACC.clear(fl); var hint = document.getElementById("serveHint"); if (hint) hint.textContent = served().length + " selected";
    }
  });

  wiz.addEventListener("submit", function (e) { e.preventDefault(); submitStep(e.target); });
  function submitStep(f) {
    var k = secKey();
    if (k === "review") { busy(f, allIn() ? "Submitting…" : "Saving…"); setTimeout(REAPPLY ? submitReapply : submitNew, 700); return; }
    if (k === "account" && !accountDone() && (s1 === "phone" || s1 === "email")) { if (code) code.check(); return; }
    ACC.clear(f);
    var ok = SEC[k].validate(f);
    if (ok === "wait") {
      // the ID / CAC checks are still running: wait for them with the nav locked, then validate again on the same step
      var kinds = waitingChecks(), n = kinds.length, step0 = d.step;
      busy(f, "Checking your documents…");
      kinds.forEach(function (kind) { runCheck(kind, function () {
        if (--n > 0 || secKey() !== k || d.step !== step0) return;
        var f2 = document.getElementById("stepForm"); if (!f2) return;
        unbusy(f2); submitStep(f2);
      }); });
      return;
    }
    if (!ok) { var first = f.querySelector(".bad, .f-err"); if (first) first.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    advance();
  }
  // busy: the main button spins and every other way off the step (Back, Skip, Cancel, Save & exit) is locked
  function navLock(f, on) {
    [].forEach.call(wiz.querySelectorAll(".nav-f button:not([data-next]), [data-savego]"), function (x) { x.disabled = on; });
    [].forEach.call(wiz.querySelectorAll(".nav-f a"), function (x) { if (on) x.setAttribute("aria-disabled", "true"); else x.removeAttribute("aria-disabled"); });
    var nf = f && f.querySelector(".nav-f"); if (nf) nf.classList.toggle("is-busy", on);
  }
  function busy(f, label) {
    var b = f && f.querySelector("[data-next]"); if (!b) return;
    if (!b.hasAttribute("data-label")) b.setAttribute("data-label", b.innerHTML);
    b.disabled = true; b.setAttribute("aria-busy", "true"); b.innerHTML = '<span class="acc-spin" style="border-color:rgba(193,241,109,.35);border-top-color:var(--v-lime)"></span>' + label;
    navLock(f, true);
  }
  function unbusy(f) {
    var b = f && f.querySelector("[data-next]"); if (!b) return;
    if (b.hasAttribute("data-label")) { b.innerHTML = b.getAttribute("data-label"); b.removeAttribute("data-label"); }
    b.disabled = false; b.removeAttribute("aria-busy"); navLock(f, false);
  }
  function advance() {
    var k = secKey(); pickAdjust = false;
    if (k === "verify" && cacDone() && d.biz !== "cac") { d.biz = "cac"; save(); }    // an RC or BN added here means the business is registered
    if (COMPLETE) {
      if (k === "location") {
        cSub = ""; saveEstateRequest(SID); save();
        if (!home()) return saveSection();   // estate not on Venco yet, or a city that isn't live: save the location and finish
        paint(); return;
      }
      return saveSection();
    }
    if (k === "account" && !accountDone()) {
      s1 = "phone"; paint(); VM.toast("Code sent to <b>" + esc(VAUTH.maskPhone(d.phone)) + "</b>"); return;
    }
    if (k === "account" && ACCT) VAUTH.update(ACCT.email, { name: d.owner.trim(), business: d.name.trim() });
    if (k === "location") saveEstateRequest(SID);
    d.step = editing ? REVIEW : d.step + 1; if (d.step === REVIEW) editing = false; save(); paint();
  }

  /* ---------- records ---------- */
  function fileRec(f) { return f ? { name: f.name, size: f.size } : null; }
  function personalRec() { if (!personalDone()) return null; return { type: d.idType, number: norm(d.idNum), file: fileRec(d.files.id), check: d.checks.id.result, checkedAt: d.checks.id.at || Date.now(), register: "NIMC" }; }
  function cacRec() { if (!needCac() || !cacDone()) return null; return { type: "cac", number: norm(d.rc), file: fileRec(d.files.cac), check: d.checks.cac.result, checkedAt: d.checks.cac.at || Date.now(), register: "CAC public register" }; }
  function licRec() { if (!isPharm() || !licenceDone()) return null; return { type: "pcn", number: d.pcn.trim().toUpperCase(), file: fileRec(d.files.pcn), check: "manual", at: Date.now() }; }
  function residencyRec() {
    if (!d.where && !d.files.bill) return null;
    return { type: d.where, street: d.street.trim(), area: isTown() ? home() : d.reqArea || ((VS.estateOf(d.estate) || {}).area || ""), estate: listedEstate(), requested: d.unlisted ? d.reqName.trim() : "", unit: d.unit.trim(), bill: fileRec(d.files.bill), proof: isTown() ? d.proof : "bill" };
  }
  function bankRec() { var mm = !nameMatch(); return { name: d.bank, number: d.acct, holder: d.holder, label: ACC.bankLabel(d.bank, d.acct), nameCheck: mm ? "mismatch" : "match", ownAck: mm ? !!d.ownAck : undefined, flagged: mm || undefined }; }
  function coverageSettings(cov) {
    var list = cov.tier === "city" ? ESTATES.slice() : cov.estates.slice();
    return { coverage: cov, estate: cov.home, servedEstates: list, estates: cov.tier === "city" ? ESTATES.slice() : (cov.inTown ? [] : [cov.home]).concat(near(cov.home).map(function (x) { return x[0]; })),
      quick: cov.tier !== "city" || cov.swift, scheduled: cov.tier === "city" };
  }
  function locationSettings() {
    if (!d.where) return {};
    var o = { storeType: d.where, place: { type: d.where, city: isTown() ? d.city : "Lagos", number: d.bnum.trim(), street: isTown() ? d.street.trim() : d.estStreet.trim(), unit: d.where === "estate" ? d.unit.trim() : d.suite.trim(),
      building: isTown() ? d.bname.trim() : "", estate: d.where === "estate" ? (d.unlisted ? d.reqName.trim() : d.estate) : "", gate: d.where === "estate" ? d.gate.trim() : "", area: isTown() ? d.townArea : "",
      lga: isTown() ? (d.lga || lgaFor(d.townArea)) : (d.unlisted ? d.reqArea : lgaFor(d.estate)), landmark: isTown() ? d.landmark.trim() : "", pin: d.pin && d.pin.lat ? d.pin : null,
      pickupPhone: d.phone.trim(),
      pickupSameAsStore: d.pickSame !== false, pickupAddress: d.pickSame !== false ? addressText() : d.pickAddr.trim() } };
    if (addressText()) o.address = addressText();
    return o;
  }
  function saveEstateRequest(sid) {
    if (!(d.where === "estate" && d.unlisted && d.reqName.trim())) return;
    var key = "venco:m:estateRequests", all = ACC.read(key, []), who = VAUTH.lower(d.email);
    all = all.filter(function (r) { return r.email !== who; });
    all.unshift({ estate: d.reqName.trim(), area: d.reqArea, email: who, store: sid || null, business: d.name.trim(), at: Date.now() });
    ACC.write(key, all.slice(0, 200));
  }
  function checksFor() {
    var c = { business: "ok" };
    if (locationDone()) c.address = "checking";
    if (bankDone() || VM.hasBank(SID)) c.bank = bankDone() && !nameMatch() ? "checking" : "ok";
    if (personalRec()) c.id = "checking";
    if (cacRec()) c.cac = "checking";
    if (licRec()) c.licence = "checking";
    return c;
  }
  function flagsFor() {   // things Venco's team checks by hand (never auto-rejected, MER-003)
    var f = [];
    if (personalRec() && d.checks.id.result === "review") f.push("Owner’s ID: no automatic match with NIMC");
    if (cacRec() && d.checks.cac.result === "review") f.push("RC or BN number: no automatic match with the CAC register");
    if (bankDone() && !nameMatch()) f.push("Bank account name doesn’t match the owner or business (owner confirmed it’s theirs)");
    return f;
  }
  function mergeSettings(sid, patch) { var key = "venco:m:settings:" + sid; ACC.write(key, Object.assign(ACC.read(key, {}), patch)); }
  function kycPatch() {
    var cov = coverageRec(), p = { bizType: d.biz || null }, per = personalRec(), br = cacRec(), lic = licRec(), res = residencyRec();
    if (cov) p.coverage = cov;
    if (per) p.identity = per; if (br) p.business = br; if (lic) p.licence = lic; if (res) p.residency = res;
    if (d.agree) p.agreement = VM.kyc(SID).agreement || { at: Date.now(), version: VAgree.VERSION };
    if (bankDone()) p.bankCheck = { result: nameMatch() ? "match" : "mismatch", ownAck: !!d.ownAck, at: Date.now() };
    return p;
  }
  // everything answered so far goes onto the store (used by "Save and go to dashboard" and by Submit)
  function applyToStore(sid) {
    var cov = coverageRec(), hm = home();
    var patch = Object.assign({}, locationSettings(), { cat: catText(), cats: catsText(), city: isTown() ? d.city : "Lagos", chain: isTown() && d.chain ? { cities: d.chainCities.slice() } : null, bizType: d.biz || null, account: { name: d.owner.trim(), email: d.email.trim(), phone: VAUTH.fmtPhone(d.phone) } });
    if (cov) Object.assign(patch, coverageSettings(cov));
    if (d.name.trim()) { patch.short = d.name.trim(); patch.name = d.name.trim() + (hm ? ", " + VM.placeShort(hm) : ""); }
    if (bankOk()) patch.bank = bankRec();
    mergeSettings(sid, patch);
    var own = ACC.read("venco:m:settings:" + sid, {}); if (own.staff && own.staff[0]) { own.staff[0] = Object.assign({}, own.staff[0], { name: d.owner.trim() }); ACC.write("venco:m:settings:" + sid, own); }
    saveEstateRequest(sid);
    VM.saveKyc(kycPatch(), sid);
    if (ACCT) VAUTH.update(ACCT.email, { name: d.owner.trim(), business: d.name.trim() });
  }
  function saveAndGo() {
    var b = wiz.querySelector("[data-savego]"); if (b) { b.disabled = true; b.textContent = "Saving…"; }
    save();
    if (!REAPPLY) { applyToStore(SID); VM.logActivity("verify", "Saved setup progress", "Step " + (d.step + 1) + " of " + STEPS.length, "onboarding.html"); }
    // the dashboard opens only once the Merchant Agreement is accepted: until then Save & exit signs out, and sign-in resumes the setup
    var agreed = d.agree || !!VM.kyc(SID).agreement;
    VM.toast(agreed ? "<b>Saved</b> · pick up where you left off any time" : "<b>Saved</b> · sign in any time to finish setting up");
    setTimeout(function () { if (agreed) location.href = "dashboard.html"; else { VM.signOut(); location.href = "index.html"; } }, 400);
  }

  /* ---------- submit: this store's application (MER-008) ---------- */
  function submitNew() {
    if (!d.agree) { d.step = S_AGR; save(); paint(); VM.toast("<b>Accept the Merchant Agreement</b> to open your dashboard"); return; }
    applyToStore(SID);
    var v0 = VM.verify(SID), ref = v0.ref || "VM-APP-" + String(Date.now()).slice(-6), all = allIn(), now = Date.now();
    VM.saveKyc({ submittedWith: { at: now, ref: ref } }, SID);
    VM.setVerify({ status: all ? "pending" : "limited", ref: ref, submittedAt: all ? now : null, checks: checksFor(), flags: flagsFor(), note: "" }, SID);
    VM.logActivity("verify", all ? "Submitted the application" : "Finished onboarding", "Ref " + ref + (all ? "" : " · setup to finish from the checklist"), "dashboard.html");
    VAUTH.clearOb(); try { localStorage.removeItem(DK); } catch (e) {} DK = null;
    success(all, ref, false);
  }

  /* ---------- submit: a new application for a rejected store (MER-008) ---------- */
  function submitReapply() {
    var sid = SID, ref = "VM-APP-" + String(Date.now()).slice(-6), cov = coverageRec(), hm = home();
    var patch = Object.assign({}, locationSettings(), { cat: catText(), cats: catsText(), city: isTown() ? d.city : "Lagos", chain: isTown() && d.chain ? { cities: d.chainCities.slice() } : null, bizType: d.biz || null });
    if (cov) Object.assign(patch, coverageSettings(cov));
    if (d.name.trim() && d.name.trim() !== SNAME) { patch.short = d.name.trim(); patch.name = d.name.trim() + (hm ? ", " + VM.placeShort(hm) : ""); }
    if (bankOk()) patch.bank = bankRec();
    mergeSettings(sid, patch);
    saveEstateRequest(sid);
    var kp = kycPatch(); ["identity", "business", "licence", "residency", "agreement"].forEach(function (x) { if (!kp[x]) kp[x] = null; });
    if (d.agree) kp.agreement = { at: Date.now(), version: VAgree.VERSION };
    VM.saveKyc(Object.assign(kp, { reapplied: { at: Date.now(), previousRef: old && old.ref || "" } }), sid);
    var all = !!(identityDone() && (bankOk() || VM.hasBank()) && d.agree && (!isPharm() || licenceDone())), now = Date.now();
    VM.setVerify({ status: all ? "pending" : "limited", ref: ref, previousRef: old && old.ref || "", reapplied: true, startedAt: now, submittedAt: all ? now : null, note: "", appeal: null, checks: checksFor(), flags: flagsFor() }, sid);
    VM.logActivity("verify", "Started a new application", "Ref " + ref + (old && old.ref ? " · replaces " + old.ref : ""), "dashboard.html");
    if (DK) try { localStorage.removeItem(DK); } catch (e) {}
    success(all, ref, true);
  }

  function success(all, ref, re) {
    d.step = REVIEW + 1; paintSide();
    var first = esc(d.owner.trim().split(/\s+/)[0] || ""), store = esc(d.name.trim()), mail = esc(d.email.trim()), left = VM.kycItems(SID).filter(function (x) { return !x[3]; });
    var CK = VM.icon("check");
    function step(state, title, body) { return '<li class="' + state + '"><span class="dn-dot">' + (state === "done" ? CK : "") + '</span><div><b>' + title + "</b>" + body + "</div></li>"; }
    var fin = all ? '<p>You’ve added everything Venco needs.</p>'
      : "<p>Add " + (left.length === 1 ? "this" : "these") + " so Venco can review your store.</p>" +
        '<div class="dn-todo">' + left.map(function (x) { return '<a href="onboarding.html?complete=' + x[0] + '"><span>' + x[1] + "</span><em>Add" + VM.icon("chev") + "</em></a>"; }).join("") + "</div>";
    wiz.innerHTML = '<div class="dn"><div class="dn-head"><span class="dn-art' + (all ? " is-done" : "") + '">' + VM.icon(all ? "check" : "store") + "</span>" +
        "<h2>" + (all ? (re ? "New application submitted" : "Application submitted") : store + " is registered") + "</h2>" +
        "<p>" + (all ? "Thanks, " + first + ". Venco is reviewing " + store + ". This takes up to 3 business days." : "Welcome, " + first + ". You can start adding products now. Finish the steps below so Venco can review your store.") + "</p>" +
        '<div class="dn-meta"><span>Ref <b>' + esc(ref) + "</b></span><span>" + (all ? "In review" : "Not live yet · " + VM.pl(left.length, "step") + " left") + "</span></div></div>" +
      (!re && !emailOk() ? '<p class="dn-mail">' + I("mail") + '<span>Confirm your email so we can send you updates about your store.</span><a href="settings.html#confirm-email">Confirm email</a></p>' : "") +
      '<ol class="dn-steps">' +
        step("done", re ? "Application started" : "Store registered", re ? "<p>Your new application is saved.</p>" : "<p>Your account is ready and you can add products.</p>") +
        step(all ? "done" : "cur", "Finish setup", fin) +
        step(all ? "cur" : "", "Venco review", "<p>Takes up to 3 business days. We’ll email you at " + mail + ".</p>") +
        step("", "Go live", "<p>Publish your store and start taking orders.</p>") +
      "</ol>" +
      '<a class="btn btn-primary btn-lg dn-go" href="dashboard.html" id="goDash">Go to my dashboard</a>' +
      '<p class="dn-foot">Residents can’t see your store until Venco approves it.</p></div>';
    window.scrollTo(0, 0);
  }

  /* ---------- completion mode: save one item ---------- */
  function saveSection() {
    var k = COMPLETE, what, flagged = false;
    if (k === "cac") {   // a starter adds CAC: it becomes a registered business and can deliver beyond its estate
      var cr = cacRec(); d.biz = "cac"; save();
      VM.saveKyc({ business: cr, bizType: "cac" }, SID); VM.saveSettingsOf(SID, { bizType: "cac" });
      flagged = !!(cr && cr.check === "review");
      VM.logActivity("verify", "Added a CAC registration", "CAC " + (cr ? cr.number : norm(d.rc)) + (flagged ? " · flagged for manual review" : " · matched automatically"), "store.html#areas");
      what = flagged ? "CAC registration saved" : "CAC registration saved · you can now deliver beyond your estate";
    }
    if (k === "identity") {
      var per = personalRec(), br = cacRec(), pp = { identity: per, bizType: d.biz || (br ? "cac" : "individual") };
      if (br) pp.business = br;
      VM.saveKyc(pp, SID);
      flagged = per.check === "review" || !!(br && br.check === "review");
      VM.logActivity("verify", "Added identity for verification", VM.ID_NAMES[per.type] + (br ? " · CAC " + br.number : "") + (flagged ? " · flagged for manual review" : " · matched automatically"), "dashboard.html");
      what = needCac() && !br ? "Owner’s ID saved" : "Identity saved";
    }
    if (k === "licence") { VM.saveKyc({ licence: licRec() || { type: "pcn", number: d.pcn.trim().toUpperCase(), file: fileRec(d.files.pcn), check: "manual", at: Date.now() } }, SID); VM.logActivity("verify", "Added the PCN premises licence", d.pcn.trim().toUpperCase(), "dashboard.html"); what = "Licence saved"; }
    if (k === "bank") { VM.saveSettingsOf(VM.mainOf(SID), { bank: bankRec() }); VM.saveKyc({ bankCheck: { result: nameMatch() ? "match" : "mismatch", ownAck: !!d.ownAck, at: Date.now() } }, SID); flagged = !nameMatch(); what = "Bank account saved"; }
    if (k === "agreement") { VM.saveKyc({ agreement: { at: Date.now(), version: VAgree.VERSION } }, SID); VM.logActivity("verify", "Accepted the Merchant Agreement", VAgree.VERSION, "agreement.html"); what = "Merchant Agreement accepted"; }
    if (k === "coverage") {
      var cov = coverageRec();
      VM.saveSettingsOf(SID, Object.assign({}, locationSettings(), cov ? coverageSettings(cov) : {}, { bizType: d.biz || null }));
      VM.saveKyc({ coverage: cov, bizType: d.biz || null, residency: residencyRec() }, SID); what = cov ? "Coverage saved" : "Location saved";
    }
    var sent = VAgree.submitIfDone(SID);
    if (EMBED) {
      var rest = VM.kycItems().filter(function (x) { return !x[3]; }).length;
      toHost({ type: "done", sent: sent, toast: sent ? "<b>Application submitted</b> · Venco reviews it within 3 business days" :
        "<b>" + what + "</b>" + (flagged ? " · Venco will check it by hand" : rest ? " · " + rest + " more to go" : "") });
      return;
    }
    if (sent) {
      VM.toast("<b>Application submitted</b> · Venco reviews applications within 3 business days");
      wiz.innerHTML = '<div class="done-wrap"><div class="acc-success"><span class="art">' + VM.icon("check") + "</span><h2>Application submitted</h2><p>You’ve added everything Venco needs. We’ll review your store within 3 business days" + (VM.verify(SID).ref ? " · Ref " + esc(VM.verify(SID).ref) : "") + '.</p><a class="btn btn-primary btn-lg" href="dashboard.html">Back to dashboard</a></div></div>';
      paintSide(); setTimeout(function () { location.href = "dashboard.html"; }, 1800); return;
    }
    var left = VM.kycItems().filter(function (x) { return !x[3]; }), next = left[0];
    VM.toast("<b>" + what + "</b>" + (flagged ? " · flagged for Venco’s manual review" : ""));
    paintSide();
    var townMsg = k === "identity" && townCac() && !cacDone() ? "Retail outlets need a CAC registration (RC or BN) to go live. " : "";
    wiz.innerHTML = '<div class="done-wrap"><div class="acc-success"><span class="art">' + VM.icon("check") + "</span><h2>" + what + "</h2>" +
      "<p>" + townMsg + (flagged ? (k === "bank" ? "The account name doesn’t match, so Venco will check it by hand. " : "We couldn’t match it automatically, so Venco will check it by hand. ") + "That doesn’t count against you. " : "") +
      (left.length ? VM.kycPct() + "% complete. " + left.length + " more to go before Venco can review your application." : VM.verify(SID).status === "limited" ? "" : "Your application is with Venco.") + "</p>" +
      (left.length ? '<ul class="left-list">' + left.map(function (x) { return '<li><span>' + VM.icon("dot") + x[1] + '</span><a class="btn-text" href="onboarding.html?complete=' + x[0] + '">Complete now</a></li>'; }).join("") + "</ul>" : "") +
      '<div class="row" style="gap:10px;justify-content:center;flex-wrap:wrap">' + (next ? '<a class="btn btn-primary btn-lg" href="onboarding.html?complete=' + next[0] + '">Next: ' + next[1] + '</a><a class="btn btn-outline btn-lg" href="dashboard.html">Back to dashboard</a>' : '<a class="btn btn-primary btn-lg" href="dashboard.html">Back to dashboard</a>') + "</div></div></div>";
    window.scrollTo(0, 0);
  }

  /* ---------- side copy per mode + the top bar's right side ---------- */
  var art = document.querySelector(".auth");
  function paintFoot() {
    var f = art.querySelector(".foot");
    if (COMPLETE) f.innerHTML = '<a class="ob-link" href="dashboard.html">Dashboard</a>';
    else if (REAPPLY) f.innerHTML = '<a class="ob-link" href="dashboard.html">Appeal instead</a>';
    else if (ACCT) f.innerHTML = "";
    else f.innerHTML = '<a class="ob-link" href="index.html">Sign in</a>';
  }
  if (COMPLETE || REAPPLY) window.OB_FIXED_COPY = true;
  if (COMPLETE) {
    art.querySelector(".eyebrow").textContent = "Finish setting up";
    art.querySelector(".ob-copy h2").innerHTML = "Almost <em>live</em>, " + esc(SNAME) + ".";
    art.querySelector(".ob-copy p").textContent = "Venco reviews it within 3 business days of it being complete.";
  } else if (REAPPLY) {
    art.querySelector(".eyebrow").textContent = "New application";
    art.querySelector(".ob-copy h2").innerHTML = "A fresh <em>start</em> for " + esc(SNAME) + ".";
    art.querySelector(".ob-copy p").textContent = "A new application, not an appeal.";
  }
  if ((COMPLETE || REAPPLY) && window.OB_FIT) window.OB_FIT();   // the panel's cards re-fit around the new copy
  paintFoot();
  paint();
})();
