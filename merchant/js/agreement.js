// Venco Merchant Portal · the Merchant Agreement (FRD MER-006, referenced by MER-018)
// One document, used two ways: the modal opened from onboarding ("Read the Merchant Agreement") and the
// standalone page merchant/agreement.html. Exposes window.VAgree = { VERSION, CRITERIA, SECTIONS, html(opts), toc(), acceptBox(), open(opts), accept(), submitIfDone(s) }.
// open({ checked, onChange(bool) }) shows the full document with an accept checkbox at the bottom; the
// caller keeps that checkbox and its own one (next to the link) in sync through onChange.
// Layout: a dark key-terms strip, then numbered sections: a one-line summary, a two-column term list,
// and timelines for the dispute and suspension steps, plus a criteria grid for Venco Verified.
(function () {
  var VM = window.VM;
  var RATE = VM.ratePct ? VM.ratePct() : "8%";   // the store's category commission
  var VERSION = "Version 2026.09 · effective 17 September 2026";
  // [label, target, how it's measured]
  var CRITERIA = [
    ["Identity approved", "Approved", "CAC or personal ID passed review"],
    ["Completed orders", "50+", "Delivered, not cancelled"],
    ["Resident rating", "4.8★", "Across at least 20 reviews"],
    ["Performance score", "90+", "On-time, accurate and responsive"],
    ["Cancellations", "< 3%", "Over the last 90 days"],
    ["Time trading", "90 days", "Continuous trading on Venco"]
  ];
  var SECTIONS = [
    { id: "fulfilment", title: "Fulfilment", short: "Answer fast, pack exactly what was ordered, and hand over only with the right code.",
      items: [["Respond promptly", "Accept or decline every new order. Orders left unanswered are declined for you."],
        ["Pack it right", "Exactly what was ordered, in good condition, with fragile items marked."],
        ["Hand over with the code", "Read the pickup code to the rider. Only hand over to a rider who confirms it."],
        ["Keep the promise", "Swift 15–30 min for Single Estate, 30–45 min for Multiple Estates, Scheduled 24–48 hr for Citywide."],
        ["Cancel only when you must", "Only when an item is genuinely unavailable. Tell Venco straight away."]] },
    { id: "pricing", title: "Pricing and stock", short: "The price in the app is the price residents pay, and your stock stays accurate.",
      items: [["One price", "No extra charges at the door beyond what the app shows."],
        ["Live stock", "Mark items out of stock as soon as they run out."],
        ["Genuine products", "Genuine, in-date products that match their photos."],
        ["Licensed where required", "Regulated items, such as pharmacy products, need the right licences."]] },
    { id: "fees", title: "Fees and settlement", short: RATE + " commission on delivered orders (your category’s rate). Everything else settles to your bank the next day.",
      items: [["Commission", RATE + " of the item total on delivered orders, the rate for your store’s category. Nothing on cancelled or declined orders."],
        ["Delivery fees", "Paid by residents. They never come out of your earnings. If your own riders deliver, you keep the delivery fee you set."],
        ["Settlement", "Automatic, the day after delivery, to your verified bank account."],
        ["No bank yet", "Earnings are held until you add one, then paid in full."],
        ["Refunds", "Refunds agreed in a dispute come off your next settlement."]] },
    { id: "disputes", title: "Disputes", short: "A clear, time-boxed process when a resident reports a problem.",
      steps: [["Resident reports", "Within 48 hours of delivery"], ["You respond", "Within 2 business days"], ["Venco decides", "Refund, part refund or replacement"], ["One more look", "You can appeal once, in writing"]] },
    { id: "verified", title: "Venco Verified", short: "A free badge you earn automatically. It can’t be bought and you don’t apply.",
      verified: true,
      after: "If you stop meeting a criterion, the badge is removed until you meet it again." },
    { id: "suspension", title: "Suspension and termination", short: "The few things that can pause a store, and how Venco handles it fairly.",
      grounds: ["Counterfeit, expired, unsafe or prohibited products", "False identity, residency or business documents", "Repeated declines, cancellations or missed delivery times",
        "Charging more than the app shows", "Misusing residents’ details, or abusing residents, riders or staff", "Fraud, or taking payment outside Venco"],
      steps: [["Notice", "Venco tells you first, except in serious cases"], ["Your side", "You respond before any decision"], ["Decision", "Confirmed to you in writing"]],
      after: "Either side can end this agreement with 14 days’ notice. Earned settlements are always paid, minus agreed refunds." },
    { id: "privacy", title: "Privacy", short: "Residents’ details are only for fulfilling their order.",
      items: [["Order use only", "Use a resident’s name, address and phone only for their order."], ["No outside marketing", "Don’t store, share or market to residents outside Venco."]] }
  ];
  var KEY = [[RATE, "Commission on delivered orders"], ["Next day", "Automatic settlement to your bank"], ["48 hr", "For residents to report an issue"], ["14 days", "Notice to end the agreement"]];

  var css = [
    ".agr{color:#4a5055;font-size:14px;line-height:1.6}",
    /* key terms */
    ".agr-key{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-radius:12px;background:#15191b;color:#fff;overflow:hidden;margin:0 0 6px}",
    ".agr-key div{padding:18px 20px;position:relative}",
    ".agr-key div+div::before{content:'';position:absolute;left:0;top:18px;bottom:18px;width:1px;background:rgba(255,255,255,.1)}",
    ".agr-key b{display:block;font:600 22px/1.1 var(--m-display);letter-spacing:-.6px}",
    ".agr-key span{display:block;margin-top:6px;font-size:12px;line-height:1.4;color:rgba(255,255,255,.6)}",
    ".agr-key div:first-child b::after{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:#8fd14f;margin-left:8px;vertical-align:4px}",
    /* sections */
    ".agr-sec{padding:34px 0 0;margin-top:34px;border-top:1px solid #eef0f1;scroll-margin-top:24px}",
    ".agr-sec:first-of-type{border-top:0;margin-top:10px}",
    ".agr-no{display:block;font:600 11.5px var(--m-display);letter-spacing:.08em;color:#9aa1a6}",
    ".agr-sec h3{font:600 20px/1.2 var(--m-display);letter-spacing:-.5px;color:#15191b;margin:6px 0 0}",
    ".agr-short{margin:8px 0 0;font-size:15px;line-height:1.55;color:#3f4549;max-width:600px}",
    /* term list */
    ".agr-dl{margin:18px 0 0;border-top:1px solid #f0f1f2}",
    ".agr-dl div{display:grid;grid-template-columns:190px minmax(0,1fr);gap:16px;padding:12px 0;border-bottom:1px solid #f0f1f2}",
    ".agr-dl div:last-child{border-bottom:0}",
    ".agr-dl dt{font-weight:600;color:#15191b;font-size:13.5px}",
    ".agr-dl dd{margin:0;font-size:13.5px;color:#5b6166}",
    /* timeline */
    ".agr-tl{list-style:none;padding:0;margin:20px 0 0;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:12px}",
    ".agr-tl li{position:relative;padding-top:22px}",
    ".agr-tl li::before{content:'';position:absolute;top:4px;left:0;width:10px;height:10px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 2px #15191b}",
    ".agr-tl li:not(:last-child)::after{content:'';position:absolute;top:8.5px;left:16px;right:-6px;height:1px;background:#dfe2e4}",
    ".agr-tl b{display:block;font-size:13.5px;color:#15191b;font-weight:600}",
    ".agr-tl span{display:block;margin-top:2px;font-size:12.5px;line-height:1.45;color:#737a7f}",
    /* verified criteria */
    ".agr-crit{margin:18px 0 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:#eceef0;border-radius:12px;overflow:hidden;box-shadow:0 0 0 1px #eceef0}",
    ".agr-crit div{padding:16px 18px;background:#fff}",
    ".agr-crit b{display:block;font:600 20px/1.1 var(--m-display);letter-spacing:-.5px;color:#15191b}",
    ".agr-crit span{display:block;margin-top:6px;font-weight:600;font-size:12.5px;color:#15191b}",
    ".agr-crit small{display:block;margin-top:2px;font-size:12px;line-height:1.45;color:#8a9096}",
    /* grounds */
    ".agr-sub{margin:20px 0 0;font:600 11px var(--m-ui);letter-spacing:.1em;text-transform:uppercase;color:#9aa1a6}",
    ".agr-dots{list-style:none;padding:0;margin:10px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:8px 24px}",
    ".agr-dots li{position:relative;padding-left:16px;font-size:13.5px;color:#3f4549;line-height:1.5}",
    ".agr-dots li::before{content:'';position:absolute;left:0;top:8px;width:6px;height:6px;border-radius:50%;background:#d8664a}",
    ".agr-after{margin:18px 0 0;padding:12px 14px;border-radius:8px;background:#f6f7f7;font-size:13px;color:#5b6166}",
    /* accept */
    ".agr-accept{display:flex;gap:12px;align-items:center;margin-top:32px;padding:16px 18px;border-radius:10px;background:#fff;box-shadow:inset 0 0 0 1px #e3e6e8;cursor:pointer;font-size:14px;line-height:1.5;color:#15191b;transition:box-shadow .15s}",
    ".agr-accept:hover{box-shadow:inset 0 0 0 1px #c9ced1}",
    ".agr-accept input{width:18px;height:18px;flex:none;accent-color:#15191b}",
    ".agr-accept:has(input:checked){box-shadow:inset 0 0 0 1.5px #15191b}",
    ".agr-accept:has(input:checked)::after{content:'Accepted';margin-left:auto;font:600 11.5px var(--m-ui);color:#2f6a12;background:#eef7e4;padding:3px 9px;border-radius:99px}",
    /* modal: contents chips + meta */
    ".agr-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 0 16px;padding-bottom:2px}.agr-chips::-webkit-scrollbar{display:none}",
    ".agr-chips a{flex:none;padding:6px 12px;border-radius:99px;background:#f4f5f6;font:500 12.5px var(--m-ui);color:#3f4549;text-decoration:none;white-space:nowrap;transition:background .15s}",
    ".agr-chips a:hover{background:#e9ebec;color:#15191b}",
    ".agr-meta{font:500 12px var(--m-ui);color:#8a9096;margin:0 0 14px}",
    "@media (max-width:760px){.agr-key{grid-template-columns:1fr 1fr}.agr-key div:nth-child(3)::before{display:none}.agr-key div:nth-child(n+3){border-top:1px solid rgba(255,255,255,.1)}.agr-crit{grid-template-columns:1fr 1fr}.agr-dots{grid-template-columns:1fr}}",
    "@media (max-width:560px){.agr-dl div{grid-template-columns:1fr;gap:2px}.agr-tl{grid-auto-flow:row;gap:14px}.agr-tl li{padding:0 0 0 22px}.agr-tl li::before{top:5px}.agr-tl li:not(:last-child)::after{top:19px;left:4.5px;right:auto;width:1px;height:calc(100% - 6px)}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function esc(s) { return VM.esc(s); }
  function num(i) { return String(i + 1).padStart(2, "0"); }
  function tl(list) { return '<ol class="agr-tl">' + list.map(function (x) { return "<li><b>" + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></li>"; }).join("") + "</ol>"; }
  function section(s, i) {
    var h = '<section class="agr-sec" id="agr-' + s.id + '" data-agr-sec="' + s.id + '"><span class="agr-no">' + num(i) + "</span><h3>" + esc(s.title) + '</h3><p class="agr-short">' + esc(s.short) + "</p>";
    if (s.items) h += '<dl class="agr-dl">' + s.items.map(function (x) { return "<div><dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl>";
    if (s.verified) h += '<div class="agr-crit">' + CRITERIA.map(function (c) { return "<div><b>" + esc(c[1]) + "</b><span>" + esc(c[0]) + "</span><small>" + esc(c[2]) + "</small></div>"; }).join("") + "</div>";
    if (s.grounds) h += '<p class="agr-sub">What can pause a store</p><ul class="agr-dots">' + s.grounds.map(function (g) { return "<li>" + esc(g) + "</li>"; }).join("") + "</ul>" + '<p class="agr-sub">How it’s handled</p>';
    if (s.steps) h += tl(s.steps);
    if (s.after) h += '<p class="agr-after">' + esc(s.after) + "</p>";
    return h + "</section>";
  }
  function key() { return '<div class="agr-key">' + KEY.map(function (k) { return "<div><b>" + esc(k[0]) + "</b><span>" + esc(k[1]) + "</span></div>"; }).join("") + "</div>"; }
  // opts.chips: compact section links at the top (modal)
  function html(opts) {
    opts = opts || {};
    return '<div class="agr">' + (opts.chips ? '<div class="agr-chips" aria-label="Sections">' + SECTIONS.map(function (s) { return '<a href="#agr-' + s.id + '" data-agr-go="' + s.id + '">' + esc(s.title) + "</a>"; }).join("") + "</div>" : "") +
      (opts.meta !== false ? '<p class="agr-meta">' + esc(VERSION) + " · About 4 min read</p>" : "") +
      key() + SECTIONS.map(section).join("") + "</div>";
  }
  function toc() {
    return '<nav class="agr-toc" aria-label="Contents"><span class="agr-toc-h">Contents</span>' + SECTIONS.map(function (s, i) { return '<a href="#agr-' + s.id + '" data-agr-go="' + s.id + '"><i>' + num(i) + "</i>" + esc(s.title) + "</a>"; }).join("") + "</nav>";
  }
  function acceptBox(checked, id) {
    return '<label class="agr-accept"><input type="checkbox" data-agree' + (id ? ' id="' + id + '"' : "") + (checked ? " checked" : "") + "><span>I have read and agree to the Venco Merchant Agreement.</span></label>";
  }
  // smooth in-document jumps (works inside the modal's own scroll box too)
  function wireJumps(root) {
    root.addEventListener("click", function (e) {
      var a = e.target.closest("[data-agr-go]"); if (!a) return;
      var t = root.querySelector("#agr-" + a.dataset.agrGo) || document.getElementById("agr-" + a.dataset.agrGo); if (!t) return;
      e.preventDefault(); t.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
  function open(opts) {
    opts = opts || {};
    var m = VM.modal('<div class="m-modal-h"><div><h2>Venco Merchant Agreement</h2><p>' + esc(VERSION) + '</p></div><button class="m-x" type="button" data-close aria-label="Close (Esc)">' + VM.icon("x") + "</button></div>" +
      html({ chips: true, meta: false }) + acceptBox(!!opts.checked) +
      '<div class="m-modal-f"><a class="btn btn-outline" href="agreement.html" target="_blank" rel="noopener">Open as a page</a><button class="btn btn-primary" type="button" data-close>Done</button></div>', "wide");
    wireJumps(m);
    var cb = m.querySelector("[data-agree]");
    cb.addEventListener("change", function () { if (opts.onChange) opts.onChange(cb.checked); });
    // no auto-focus into the checkbox: start at the top of the document
    setTimeout(function () { if (document.activeElement === cb) cb.blur(); var md = m.querySelector(".m-modal"); if (md) md.scrollTop = 0; }, 60);
    return m;
  }
  // MER-008: once identity, bank and agreement are all in, a limited store's application goes to Venco's review
  // queue (Submitted). Returns true when it flipped. Shared by onboarding's completion mode and agreement.html.
  function submitIfDone(s) {
    var v = VM.verify(s);
    if (v.status !== "limited" || !VM.kycDone(s)) return false;
    var k = VM.kyc(s), ch = Object.assign({}, v.checks, { business: "ok", bank: "ok" });
    if (k.identity) ch[k.identity.type !== "cac" ? "id" : "cac"] = ch[k.identity.type !== "cac" ? "id" : "cac"] || "checking";
    if (k.business) ch.cac = ch.cac || "checking";
    if (k.licence) ch.licence = ch.licence || "checking";
    if (k.residency && k.residency.estate) ch.address = "checking";
    VM.setVerify({ status: "pending", ref: v.ref || "VM-APP-" + String(Date.now()).slice(-6), submittedAt: Date.now(), checks: ch, note: "" }, s);
    VM.logActivity("verify", "Submitted the application", "Identity, bank account and agreement complete" + (k.licence ? " · PCN licence added" : ""), "dashboard.html");
    return true;
  }
  function accept() {
    VM.saveKyc({ agreement: { at: Date.now(), version: VERSION } });
    VM.logActivity("verify", "Accepted the Merchant Agreement", VERSION, "agreement.html");
    return submitIfDone();
  }
  window.VAgree = { VERSION: VERSION, CRITERIA: CRITERIA, SECTIONS: SECTIONS, html: html, toc: toc, acceptBox: acceptBox, open: open, accept: accept, submitIfDone: submitIfDone, wireJumps: wireJumps };
})();
