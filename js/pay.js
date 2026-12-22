// Payments (FRD RES-015, RES-016, RES-020): Venco Wallet, Debit Card (brand detection, OTP, saved cards)
// and Bank Transfer (one-time account, 15-minute window, expired state), plus the wallet top-up flow.
// Sheets follow the checkout bottom sheets (css/checkout.css .sheet): 24px top radius, handle, Sora 20 title,
// round grey close button, 353px column, dark-green CTA. Styles are injected so wallet.html (orders.css) can use them.
//
//   VencoPay.card({amount, purpose, onDone(label), onCancel})
//   VencoPay.transfer({amount, purpose, onDone(label), onCancel})
//   VencoPay.topup({need, onDone(amount)})           wallet top-up sheet (amount + Debit Card / Bank Transfer)
//   VencoPay.fund(amount, "card"|"bank", onDone)      runs the method, then credits the wallet (never places an order)
//   VencoPay.checkout(cfg)                            binds a checkout page (payment options, promo, summary, Place Order)
//
// The card OTP is always 123456 (offered as an SMS autofill chip). ?ttl=<seconds> shortens the transfer window (default 15 minutes).
// Load after js/store.js; before js/checkout.js on the checkout screens.
(function () {
  var S = window.VencoStore; if (!S) return;
  var A = (document.currentScript && document.currentScript.src || "").replace(/js\/pay\.js.*$/, "assets/figma/");
  var OTP = "123456", CARDS = "venco:r:cards";
  var TTL = (Math.max(5, +new URLSearchParams(location.search).get("ttl") || 900)) * 1000;
  var naira = S.naira;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- Card brand ---------- */
  var BRANDS = {
    visa: { label: "Visa", len: [16] },
    mastercard: { label: "Mastercard", len: [16] },
    verve: { label: "Verve", len: [16, 18, 19] }
  };
  function brand(num) {
    var n = String(num || "").replace(/\D/g, "");
    if (/^(506(0|1)|507(8|9)|6500)/.test(n)) return "verve";
    if (/^4/.test(n)) return "visa";
    if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(n)) return "mastercard";
    return null;
  }
  function brandMark(b) {
    if (b === "visa") return '<span class="vp-mark vp-visa">VISA</span>';
    if (b === "mastercard") return '<span class="vp-mark vp-mc" aria-label="Mastercard"><i></i><i></i></span>';
    if (b === "verve") return '<span class="vp-mark vp-verve">Verve</span>';
    return "";
  }
  function cards() { return read(CARDS, []) || []; }
  function cardLabel(c) { return (BRANDS[c.brand] || { label: "Card" }).label + " •••• " + c.last4; }

  /* ---------- Styles ---------- */
  var css = document.createElement("style");
  css.textContent = [
    ".vp-layer{position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:var(--screen-w,393px);max-width:100%;z-index:70}",
    ".vp-scrim{position:absolute;inset:0;background:rgba(0,0,0,.8);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px)}",
    ".vp-sheet{position:absolute;left:0;right:0;bottom:0;max-height:94%;overflow:auto;background:#fff;border-radius:24px 24px 0 0;padding:32px 0 34px;animation:vp-up .28s cubic-bezier(.2,.8,.2,1)}",
    "@keyframes vp-up{from{transform:translateY(100%)}}",
    ".vp-handle{position:absolute;left:calc(50% - .5px);top:11px;transform:translateX(-50%);width:40px;height:5px;border-radius:100px;background:#e2e3e5}",
    ".vp-in{width:353px;max-width:calc(100% - 40px);margin:0 auto;display:flex;flex-direction:column;gap:20px;font-family:var(--font-inter)}",
    ".vp-head{display:flex;align-items:center;justify-content:space-between;gap:12px}",
    ".vp-head h2{font:600 20px/32px var(--font-sora);letter-spacing:-.4px;color:var(--ink);white-space:nowrap}",
    ".vp-x{width:32px;height:32px;border-radius:100px;background:var(--chip-bg);display:grid;place-items:center;flex-shrink:0}.vp-x img{width:20px;height:20px}",
    ".vp-p{font:400 14px/21px var(--font-inter);color:#5c6360}.vp-p b{color:var(--ink);font-weight:600}",
    ".vp-amt{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-radius:12px;background:#f7f8f7;font:500 14px/20px var(--font-inter);color:#474747}",
    ".vp-amt b{font:600 18px/24px var(--font-sora);color:var(--ink)}",
    ".vp-f{display:flex;flex-direction:column;gap:8px}.vp-f>label,.vp-lbl{font:500 13px/18px var(--font-inter);color:#3c3c3c}",
    ".vp-box{position:relative;display:flex;align-items:center}",
    ".vp-in input.vp-i{width:100%;height:52px;padding:0 16px;border:1px solid #e1e1e1;border-radius:12px;background:#fff;outline:none;font:500 15px/20px var(--font-inter);letter-spacing:.2px;color:var(--ink)}",
    ".vp-in input.vp-i::placeholder{color:#9297a1;font-weight:400}",
    ".vp-in input.vp-i:focus{border-color:var(--green-500)}",
    ".vp-in input.vp-i.bad{border-color:#e42a2a}",
    ".vp-box .vp-mark{position:absolute;right:12px}",
    ".vp-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}",
    ".vp-mark{display:inline-flex;align-items:center;justify-content:center;height:24px;min-width:38px;padding:0 6px;border-radius:5px;border:1px solid #e3e8ec;background:#fff;flex-shrink:0}",
    ".vp-visa{font:italic 800 12px/1 var(--font-inter);color:#1a1f71;letter-spacing:.3px}",
    ".vp-verve{font:700 11px/1 var(--font-inter);color:#fff;background:#00425f;border-color:#00425f}",
    ".vp-mc i{width:13px;height:13px;border-radius:50%;background:#eb001b}.vp-mc i+i{background:#f79e1b;margin-left:-5px;mix-blend-mode:multiply}",
    ".vp-check{display:flex;align-items:center;gap:10px;font:400 13px/18px var(--font-inter);color:#3c3c3c;cursor:pointer}",
    ".vp-check input{width:18px;height:18px;accent-color:var(--green-500);margin:0}",
    ".vp-err{font:500 13px/18px var(--font-inter);color:#e42a2a;margin-top:-8px}.vp-err:empty{display:none}",
    ".vp-btn{width:100%;height:56px;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:8px;font:600 16px/1 var(--font-sora);background:var(--lime);color:var(--green-500);cursor:pointer}",
    ".vp-btn[disabled]{opacity:.5;cursor:not-allowed}",
    ".vp-btn.soft{background:#eff1f6;color:var(--green-500)}",
    ".vp-btn.dk{background:var(--green-500);color:var(--lime)}",   // the bank-transfer sheet keeps the dark button (Figma 3806:6823)
    ".vp-link{align-self:center;font:600 14px/20px var(--font-sora);color:var(--green-500);cursor:pointer}",
    ".vp-link[disabled]{color:#9297a1;cursor:default}",
    ".vp-foot{display:flex;align-items:center;justify-content:center;gap:6px;font:400 12px/16px var(--font-inter);color:#6e7073;text-align:center}",
    ".vp-foot svg{width:13px;height:13px;flex:none;color:var(--green-500)}",
    ".vp-hint[hidden]{display:none}",
    ".vp-hint{align-self:center;border:0;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:100px;background:#edf9d9;font:500 13px/16px var(--font-inter);color:var(--ink)}",
    ".vp-hint b{font-weight:700;letter-spacing:1px}",
    ".vp-otp{display:flex;justify-content:space-between;gap:8px}",
    ".vp-otp input{width:48px;height:56px;border:1px solid #e1e1e1;border-radius:12px;text-align:center;font:600 22px/1 var(--font-sora);color:var(--ink);outline:none;background:#fff}",
    ".vp-otp input:focus{border-color:var(--green-500);box-shadow:0 0 0 3px var(--lime)}",
    ".vp-otp.bad input{border-color:#e42a2a}",
    ".vp-opts{display:flex;flex-direction:column;gap:12px}",
    ".vp-opt{width:100%;min-height:64px;padding:12px 15px;background:#fff;border:1px solid #e3e8ec;border-radius:12px;display:flex;align-items:center;gap:12px;text-align:left;cursor:pointer}",
    ".vp-opt[aria-checked=true]{border-color:var(--green-500);box-shadow:0 0 0 3px #e4ffb4}",
    ".vp-opt .t{display:block;font:600 14px/20px var(--font-inter);color:var(--ink)}.vp-opt .s{display:block;margin-top:2px;font:400 12px/16px var(--font-inter);color:#757575}",
    ".vp-opt>span:nth-child(2){flex:1;min-width:0}",
    ".vp-tile{position:relative;flex-shrink:0;width:32px;height:32px;border-radius:6.194px;background:#efeff1;display:grid;place-items:center}.vp-tile img{width:20px;height:20px}",
    ".vp-rad{flex-shrink:0;width:20px;height:20px;border-radius:50%;border:1.2px solid #c9cacd;display:grid;place-items:center}",
    ".vp-opt[aria-checked=true] .vp-rad{border-color:#5fb200}.vp-opt[aria-checked=true] .vp-rad::after{content:'';width:12px;height:12px;border-radius:50%;background:#5fb200}",
    ".vp-bigamt{display:block;width:100%;height:79px;padding:0 16px;background:#f7f8f7;border:1px solid #e3e8ec;border-radius:12px;outline:none;text-align:center;font:600 32px/24px var(--font-inter);color:var(--ink)}",
    ".vp-bigamt:focus{border-color:var(--green-500)}",
    ".vp-chips{display:flex;gap:8px;flex-wrap:wrap}.vp-chips button{padding:8px 12px;border:1px solid #e0e1e4;border-radius:100px;font:500 13px/16px var(--font-inter);color:var(--ink)}",
    ".vp-chips button[aria-pressed=true]{background:var(--lime);border-color:var(--lime)}",
    ".vp-acct{border:1px solid #e3e8ec;border-radius:12px;overflow:clip}",
    ".vp-acct>div{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px}.vp-acct>div+div{border-top:1px solid #eff1f6}",
    ".vp-acct small{display:block;font:400 12px/16px var(--font-inter);color:#757575}.vp-acct b{display:block;margin-top:4px;font:600 15px/20px var(--font-inter);color:var(--ink)}",
    ".vp-acct b.big{font:600 22px/28px var(--font-sora);letter-spacing:.5px}",
    ".vp-copy{flex-shrink:0;padding:8px 12px;border-radius:100px;border:1px solid #e5e5e5;font:500 13px/16px var(--font-inter);color:var(--green-500)}",
    ".vp-timer{display:flex;flex-direction:column;gap:8px;padding:12px 16px;border-radius:12px;background:#edf9d9}",
    ".vp-timer p{display:flex;justify-content:space-between;font:400 13px/18px var(--font-inter);color:var(--ink)}.vp-timer p b{font:600 14px/18px var(--font-sora);font-variant-numeric:tabular-nums}",
    ".vp-timer i{display:block;height:4px;border-radius:4px;background:rgba(17,48,45,.12);overflow:hidden}.vp-timer i>i{height:100%;background:var(--green-500);border-radius:4px;transition:width 1s linear}",
    ".vp-timer.low{background:#fff5f1}.vp-timer.low p b{color:#d6331c}.vp-timer.low i>i{background:#f0451f}",
    ".vp-state{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;padding:12px 0 4px}",
    ".vp-state h3{font:600 18px/26px var(--font-sora);color:var(--ink)}",
    ".vp-disc{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:var(--lime);color:var(--green-500)}.vp-disc svg{width:30px;height:30px}",
    ".vp-disc.red{background:#ffe4da;color:#d6331c}",
    ".vp-spin{width:44px;height:44px;border-radius:50%;border:4px solid #e3e8ec;border-top-color:var(--green-500);animation:vp-rot .9s linear infinite}@keyframes vp-rot{to{transform:rotate(360deg)}}",
    /* checkout extras: promo field, gate note, fee rows */
    ".vp-promo{display:flex;flex-direction:column;gap:12px}",
    ".vp-promo-row{display:flex;gap:10px}",
    ".vp-promo-row input{flex:1;min-width:0;height:52px;padding:0 16px;border:1px solid #e1e1e1;border-radius:12px;background:#fff;outline:none;font:500 14px/18px var(--font-inter);letter-spacing:.4px;text-transform:uppercase;color:var(--ink)}",
    ".vp-promo-row input::placeholder{text-transform:none;letter-spacing:-.28px;color:#757575;font-weight:400}",
    ".vp-promo-row input:focus{border-color:var(--green-500)}.vp-promo-row input.bad{border-color:#e42a2a}",
    ".vp-promo-row button{flex-shrink:0;height:52px;padding:0 20px;border-radius:12px;background:#eff1f6;font:600 14px/1 var(--font-sora);color:var(--green-500)}",
    ".vp-promo-ok{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-radius:12px;background:#edf9d9;font:500 14px/20px var(--font-inter);color:var(--ink)}",
    ".vp-promo-ok span{display:flex;align-items:center;gap:8px;min-width:0}.vp-promo-ok span span{display:block}.vp-promo-ok svg{width:18px;height:18px;flex:none;color:#679a0f}",
    ".vp-promo-ok button{flex-shrink:0;font:600 13px/18px var(--font-inter);color:#e43d1c;text-decoration:underline}",
    ".vp-promo-err{font:500 13px/18px var(--font-inter);color:#e42a2a;margin-top:-4px}",
    ".vp-promo-auto{display:flex;align-items:flex-start;gap:8px;margin-top:10px;font:500 13px/18px var(--font-inter);color:#3f6a10}",
    ".vp-promo-auto svg{width:16px;height:16px;flex:none;margin-top:1px}",
    ".vp-gate{display:flex;align-items:flex-start;gap:8px;font:400 12px/17px var(--font-inter);color:#6e7073;margin-top:-4px}",
    ".vp-gate svg{width:14px;height:14px;flex:none;margin-top:1px;color:var(--green-500)}",
    ".vp-was{font-weight:400;color:#9a9a9a;text-decoration:line-through;margin-right:6px}",
    ".vp-free{color:#679a0f}",
    "[data-sum-row][hidden],[data-sum-rule][hidden]{display:none!important}"
  ].join("");
  document.head.appendChild(css);

  var ICON = {
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>'
  };
  var CLOSE = '<button type="button" class="vp-x" data-vp-x aria-label="Close"><img alt="" src="' + A + '61dbd4e635afcf909a4d59368b36c3edf7987ab1.svg" width="20" height="20"></button>';

  /* ---------- Sheet shell ---------- */
  var layer = null, timers = [];
  function clearTimers() { timers.forEach(function (t) { clearInterval(t); clearTimeout(t); }); timers = []; }
  function open(label, onCancel) {
    close(true);
    if (window.VencoCheckoutSheet) window.VencoCheckoutSheet.close();
    layer = document.createElement("div"); layer.className = "vp-layer"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true"); layer.setAttribute("aria-label", label);
    layer.innerHTML = '<div class="vp-scrim" data-vp-x></div><section class="vp-sheet"><i class="vp-handle"></i><div class="vp-in"></div></section>';
    layer._cancel = onCancel;
    (document.querySelector("main") || document.body).appendChild(layer);
    document.documentElement.classList.add("sheet-open");
    layer.addEventListener("click", function (e) { if (e.target.closest("[data-vp-x]")) { var c = layer && layer._cancel; close(); if (c) c(); } });
    return layer.querySelector(".vp-in");
  }
  function close(silent) {
    clearTimers();
    if (layer) layer.remove(); layer = null;
    if (!document.querySelector(".sheet-layer")) document.documentElement.classList.remove("sheet-open");
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && layer) { var c = layer._cancel; close(); if (c) c(); } });
  function head(title) { return '<div class="vp-head"><h2>' + esc(title) + "</h2>" + CLOSE + "</div>"; }
  function doneState(box, title, sub, next) {
    box.innerHTML = '<div class="vp-state"><span class="vp-disc">' + ICON.check + "</span><h3>" + esc(title) + '</h3><p class="vp-p">' + sub + "</p></div>";
    timers.push(setTimeout(function () { close(); next(); }, 1100));
  }

  /* ---------- Debit card ---------- */
  function fmtNum(d) { return d.replace(/(\d{4})(?=\d)/g, "$1 "); }
  function card(o) {
    o = o || {};
    var amount = Math.round(o.amount || 0), saved = cards(), use = saved.length ? saved[0].id : "new";
    var box = open("Pay with card", o.onCancel);
    function form() {
      var h = head(o.purpose === "topup" ? "Top up with card" : "Pay with card") +
        '<div class="vp-amt"><span>' + (o.purpose === "topup" ? "Top-up amount" : "Amount to pay") + "</span><b>" + naira(amount) + "</b></div>";
      if (saved.length) {
        h += '<div class="vp-f"><span class="vp-lbl">Saved cards</span><div class="vp-opts" role="radiogroup" aria-label="Card">' +
          saved.map(function (c) { return '<button type="button" class="vp-opt" role="radio" data-card="' + c.id + '" aria-checked="' + (use === c.id) + '">' + brandMark(c.brand) + '<span><span class="t">' + esc(cardLabel(c)) + '</span><span class="s">Expires ' + esc(c.exp) + '</span></span><span class="vp-rad"></span></button>'; }).join("") +
          '<button type="button" class="vp-opt" role="radio" data-card="new" aria-checked="' + (use === "new") + '"><span class="vp-tile"><img alt="" src="' + A + 'a63398b120d1bde338f11656d6e866855a863f29.svg"></span><span><span class="t">Use a new card</span><span class="s">Visa, Mastercard or Verve</span></span><span class="vp-rad"></span></button></div></div>';
      }
      if (use === "new") {
        h += '<div class="vp-f"><label for="vpNum">Card number</label><div class="vp-box"><input class="vp-i" id="vpNum" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="23"><span data-brand></span></div></div>' +
          '<div class="vp-2"><div class="vp-f"><label for="vpExp">Expiry date</label><input class="vp-i" id="vpExp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5"></div>' +
          '<div class="vp-f"><label for="vpCvv">CVV</label><input class="vp-i" id="vpCvv" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="3" type="password"></div></div>' +
          '<label class="vp-check"><input type="checkbox" id="vpSave" checked> Save this card for next time</label>';
      } else {
        h += '<div class="vp-f"><label for="vpCvv">CVV for ' + esc(cardLabel(saved.filter(function (c) { return c.id === use; })[0])) + '</label><input class="vp-i" id="vpCvv" inputmode="numeric" autocomplete="cc-csc" placeholder="3 digits on the back" maxlength="3" type="password"></div>';
      }
      h += '<p class="vp-err" data-err></p><button type="button" class="vp-btn" data-go>' + (o.purpose === "topup" ? "Continue" : "Pay " + naira(amount)) + "</button>" +
        '<p class="vp-foot">' + ICON.lock + "<span>Secured by our payment partner. We never keep your CVV.</span></p>";
      box.innerHTML = h;
      var num = box.querySelector("#vpNum"), exp = box.querySelector("#vpExp"), cvv = box.querySelector("#vpCvv"), err = box.querySelector("[data-err]");
      if (num) {
        num.addEventListener("input", function () {
          var d = num.value.replace(/\D/g, "").slice(0, 19); num.value = fmtNum(d); num.classList.remove("bad");
          box.querySelector("[data-brand]").innerHTML = brandMark(brand(d));
        });
        exp.addEventListener("input", function () {
          var d = exp.value.replace(/\D/g, "").slice(0, 4); if (d.length === 1 && +d > 1) d = "0" + d;
          exp.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d; exp.classList.remove("bad");
        });
        setTimeout(function () { num.focus(); }, 300);
      } else setTimeout(function () { cvv.focus(); }, 300);
      cvv.addEventListener("input", function () { cvv.value = cvv.value.replace(/\D/g, "").slice(0, 3); cvv.classList.remove("bad"); });
      box.querySelectorAll("[data-card]").forEach(function (b) { b.addEventListener("click", function () { use = b.dataset.card; form(); }); });
      box.querySelector("[data-go]").addEventListener("click", function () {
        err.textContent = "";
        if (num) {
          var d = num.value.replace(/\D/g, ""), b = brand(d);
          if (!b) { num.classList.add("bad"); err.textContent = "Enter a Visa, Mastercard or Verve card number"; return; }
          if (BRANDS[b].len.indexOf(d.length) < 0) { num.classList.add("bad"); err.textContent = "That card number looks too short"; return; }
          var m = /^(\d{2})\/(\d{2})$/.exec(exp.value), now = new Date();
          if (!m || +m[1] < 1 || +m[1] > 12) { exp.classList.add("bad"); err.textContent = "Enter the expiry date as MM/YY"; return; }
          var ey = 2000 + +m[2], em = +m[1];
          if (ey < now.getFullYear() || (ey === now.getFullYear() && em < now.getMonth() + 1)) { exp.classList.add("bad"); err.textContent = "This card has expired"; return; }
          if (cvv.value.length !== 3) { cvv.classList.add("bad"); err.textContent = "Enter the 3-digit CVV"; return; }
          var c = { id: "card-" + Date.now().toString(36), brand: b, last4: d.slice(-4), exp: exp.value };
          otp(c, box.querySelector("#vpSave").checked);
        } else {
          if (cvv.value.length !== 3) { cvv.classList.add("bad"); err.textContent = "Enter the 3-digit CVV"; return; }
          otp(saved.filter(function (c) { return c.id === use; })[0], false);
        }
      });
    }
    function otp(c, save) {
      var left = 30;
      box.innerHTML = head("Enter OTP") +
        '<p class="vp-p">We sent a 6-digit code to <b>0803 *** 0142</b> to confirm <b>' + naira(amount) + "</b> on your " + esc(cardLabel(c)) + ".</p>" +
        '<div class="vp-otp" role="group" aria-label="One-time code">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<input inputmode="numeric" maxlength="1" autocomplete="one-time-code" aria-label="Digit ' + (i + 1) + '">'; }).join("") + "</div>" +
        '<button type="button" class="vp-hint" data-sms hidden><span>From Messages</span><b>' + OTP + "</b><span>· Tap to fill</span></button>" +
        '<p class="vp-err" data-err></p><button type="button" class="vp-btn" data-go>' + (o.purpose === "topup" ? "Verify and top up" : "Verify and pay") + "</button>" +
        '<button type="button" class="vp-link" data-resend disabled>Resend code in 30s</button>';
      var ins = [].slice.call(box.querySelectorAll(".vp-otp input")), err = box.querySelector("[data-err]"), grp = box.querySelector(".vp-otp");
      ins.forEach(function (inp, i) {
        inp.addEventListener("input", function () {
          var v = inp.value.replace(/\D/g, ""); grp.classList.remove("bad"); err.textContent = "";
          if (v.length > 1) { v.split("").slice(0, 6 - i).forEach(function (ch, k) { ins[i + k].value = ch; }); (ins[Math.min(5, i + v.length)]).focus(); if (ins.every(function (x) { return x.value; })) verify(); return; }
          inp.value = v; if (v && ins[i + 1]) ins[i + 1].focus();
          if (ins.every(function (x) { return x.value; })) verify();
        });
        inp.addEventListener("keydown", function (e) { if (e.key === "Backspace" && !inp.value && ins[i - 1]) ins[i - 1].focus(); if (e.key === "Enter") verify(); });
      });
      setTimeout(function () { ins[0].focus(); }, 250);
      var rs = box.querySelector("[data-resend]");
      timers.push(setInterval(function () { left--; if (left > 0) rs.textContent = "Resend code in " + left + "s"; else { rs.textContent = "Resend code"; rs.disabled = false; } }, 1000));
      rs.addEventListener("click", function () { if (rs.disabled) return; S.toast("New code sent to 0803 *** 0142"); sms.hidden = true; setTimeout(function () { sms.hidden = false; }, 1800); left = 30; rs.disabled = true; rs.textContent = "Resend code in 30s"; });
      // the code arrives by SMS a moment later and the keyboard offers it, like iOS / Android one-time-code autofill
      var sms = box.querySelector("[data-sms]"); timers.push(setTimeout(function () { sms.hidden = false; }, 1800));
      sms.addEventListener("click", function () { OTP.split("").forEach(function (ch, k) { ins[k].value = ch; }); sms.hidden = true; verify(); });
      box.querySelector("[data-go]").addEventListener("click", verify);
      function verify() {
        var code = ins.map(function (x) { return x.value; }).join("");
        if (code.length < 6) { grp.classList.add("bad"); err.textContent = "Enter all 6 digits"; return; }
        if (code !== OTP) { grp.classList.add("bad"); err.textContent = "That code isn’t right. Try again."; ins.forEach(function (x) { x.value = ""; }); ins[0].focus(); return; }
        if (save) { var all = cards().filter(function (x) { return !(x.last4 === c.last4 && x.brand === c.brand); }); all.unshift(c); write(CARDS, all.slice(0, 3)); }
        clearTimers();
        doneState(box, o.purpose === "topup" ? "Card verified" : "Payment successful", naira(amount) + " paid with your " + esc(cardLabel(c)) + (save ? ". Card saved for next time." : "."), function () { if (o.onDone) o.onDone("Debit Card · " + cardLabel(c)); });
      }
    }
    form();
  }

  /* ---------- Bank transfer ---------- */
  function transfer(o) {
    o = o || {};
    var amount = Math.round(o.amount || 0), box = open("Pay by bank transfer", o.onCancel), acct, ends;
    function newAcct() {
      var d = "78" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0");
      acct = { bank: "Wema Bank", number: d, name: "Venco Pay · Samuel Okafor" }; ends = Date.now() + TTL;
    }
    function copy(text, what) { try { navigator.clipboard.writeText(text); } catch (e) {} S.toast(what + " copied"); }
    function show() {
      clearTimers();
      box.innerHTML = head(o.purpose === "topup" ? "Top up by transfer" : "Pay by bank transfer") +
        '<p class="vp-p">Transfer exactly <b>' + naira(amount) + "</b> to this account from your bank app. It’s for this payment only.</p>" +
        '<div class="vp-acct"><div><span><small>Bank</small><b>' + esc(acct.bank) + "</b></span></div>" +
        '<div><span><small>Account number</small><b class="big">' + acct.number.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3") + '</b></span><button type="button" class="vp-copy" data-copy="num">Copy</button></div>' +
        '<div><span><small>Account name</small><b>' + esc(acct.name) + "</b></span></div>" +
        '<div><span><small>Amount</small><b>' + naira(amount) + '</b></span><button type="button" class="vp-copy" data-copy="amt">Copy</button></div></div>' +
        '<div class="vp-timer" data-timer><p><span>This account expires in</span><b data-left>15:00</b></p><i><i data-bar style="width:100%"></i></i></div>' +
        '<button type="button" class="vp-btn dk" data-sent>I’ve sent the transfer</button>' +
        '<p class="vp-foot">' + ICON.lock + "<span>Transfers usually reflect in 1 to 5 minutes.</span></p>";
      box.querySelector('[data-copy="num"]').addEventListener("click", function () { copy(acct.number, "Account number"); });
      box.querySelector('[data-copy="amt"]').addEventListener("click", function () { copy(String(amount), "Amount"); });
      box.querySelector("[data-sent]").addEventListener("click", checking);
      tick(); timers.push(setInterval(tick, 1000));
    }
    function tick() {
      var ms = Math.max(0, ends - Date.now()), s = Math.ceil(ms / 1000);
      var l = box.querySelector("[data-left]"), bar = box.querySelector("[data-bar]"), t = box.querySelector("[data-timer]");
      if (l) l.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
      if (bar) bar.style.width = (ms / TTL * 100).toFixed(2) + "%";
      if (t) t.classList.toggle("low", ms < Math.min(120000, TTL / 3));
      if (ms <= 0) expired();
    }
    function expired() {
      clearTimers();
      box.innerHTML = head("Account expired") +
        '<div class="vp-state"><span class="vp-disc red">' + ICON.clock + '</span><h3>This account has expired</h3><p class="vp-p">The 15-minute window has passed, so don’t send money to <b>' + acct.number.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3") + "</b>. If you already did, it will be refunded to your wallet.</p></div>" +
        '<button type="button" class="vp-btn dk" data-again>Get a new account number</button><button type="button" class="vp-link" data-vp-x>Choose another way to pay</button>';
      box.querySelector("[data-again]").addEventListener("click", function () { newAcct(); show(); });
    }
    function checking() {
      if (Date.now() >= ends) { expired(); return; }
      clearTimers();
      box.innerHTML = head("Confirming transfer") + '<div class="vp-state"><span class="vp-spin" aria-hidden="true"></span><h3>Checking for your transfer</h3><p class="vp-p">We’re confirming <b>' + naira(amount) + "</b> into " + esc(acct.bank) + " " + acct.number.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3") + ". This takes a few seconds.</p></div>";
      timers.push(setTimeout(function () {
        doneState(box, "Transfer received", naira(amount) + " received. Thank you!", function () { if (o.onDone) o.onDone("Bank Transfer"); });
      }, 2200));
    }
    newAcct(); show();
  }

  /* ---------- Wallet top-up ---------- */
  function fund(amount, method, onDone) {
    amount = Math.round(+amount || 0);
    var fin = function (label) {
      var via = method === "bank" ? "Bank transfer" : label.replace(/^Debit Card · /, "Debit card ");
      S.walletCredit(amount, "Wallet top-up · " + via);
      S.toast("Wallet funded · " + naira(amount));
      if (onDone) onDone(amount);
    };
    if (method === "bank") transfer({ amount: amount, purpose: "topup", onDone: fin });
    else card({ amount: amount, purpose: "topup", onDone: fin });
  }
  function topup(o) {
    o = o || {};
    var need = Math.max(0, Math.round(o.need || 0)), start = need ? Math.ceil(need / 100) * 100 : 5000, method = "card";
    var box = open("Fund Your Wallet");
    var OPT = function (v, ico, t, s, lm) { return '<button type="button" class="vp-opt" role="radio" data-m="' + v + '" aria-checked="' + (method === v) + '"><span class="vp-tile"><img alt="" src="' + A + ico + '"></span><span><span class="t">' + t + '</span><span class="s">' + s + '</span></span><span class="vp-rad"></span></button>'; };
    box.innerHTML = head("Fund Your Wallet") +
      (need ? '<p class="vp-p">You need <b>' + naira(need) + "</b> more to pay for this order.</p>" : '<p class="vp-p">Balance: <b>' + naira(S.wallet().balance) + "</b></p>") +
      '<div class="vp-f"><label for="vpAmt">Amount to top-up</label><input class="vp-bigamt" id="vpAmt" inputmode="numeric" autocomplete="off" value="' + naira(start) + '"></div>' +
      '<div class="vp-chips">' + [2000, 5000, 10000, 20000].map(function (v) { return '<button type="button" data-v="' + v + '" aria-pressed="' + (v === start) + '">' + naira(v) + "</button>"; }).join("") + "</div>" +
      '<div class="vp-f"><span class="vp-lbl">Fund with</span><div class="vp-opts" role="radiogroup">' +
      OPT("card", "a63398b120d1bde338f11656d6e866855a863f29.svg", "Debit Card", "Instant") +
      OPT("bank", "771a3278beb582c4dffc3f2b6818c7b7616cc5e6.svg", "Bank Transfer", "Reflects in 1-5 minutes") + "</div></div>" +
      '<p class="vp-err" data-err></p><button type="button" class="vp-btn" data-go>Fund Wallet</button>';
    var inp = box.querySelector("#vpAmt"), err = box.querySelector("[data-err]");
    function val() { return +inp.value.replace(/\D/g, "") || 0; }
    inp.addEventListener("input", function () { var d = inp.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 7); inp.value = d ? naira(+d) : ""; err.textContent = ""; box.querySelectorAll("[data-v]").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.v === val())); }); });
    box.querySelectorAll("[data-v]").forEach(function (b) { b.addEventListener("click", function () { inp.value = naira(+b.dataset.v); inp.dispatchEvent(new Event("input")); }); });
    box.querySelectorAll("[data-m]").forEach(function (b) { b.addEventListener("click", function () { method = b.dataset.m; box.querySelectorAll("[data-m]").forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); }); }); });
    box.querySelector("[data-go]").addEventListener("click", function () {
      var a = val(), e = amountError(a, need); if (e) { err.textContent = e; return; }
      fund(a, method, o.onDone);
    });
  }
  function amountError(a, need) {
    if (a < 100) return "Enter at least ₦100";
    if (a > 1000000) return "You can add up to ₦1,000,000 at a time";
    if (need && a < need) return "Add at least " + naira(need) + " to cover this order";
    return "";
  }

  /* ---------- Checkout binding ----------
     Markup hooks (both checkout layouts): [data-pay-opt=wallet|card|bank] options (.is-on or aria-checked=true),
     [data-pay-sub] subtitle inside each, [data-promo-slot], [data-sum=delivery|discount|total], [data-sum-row] on the
     discount row (+ [data-sum-rule] after it), [data-place] CTA with [data-cta-place]/[data-cta-fund] labels or [data-cta-label]. */
  function checkout(cfg) {
    cfg = cfg || {};
    var place = document.querySelector("[data-place]"); if (!place) return;
    var promoSlot = document.querySelector("[data-promo-slot]"), promoErr = "", busy = false;
    var hcls = promoSlot && promoSlot.dataset.promoSlot || "vp-lbl";
    function method() { var on = document.querySelector("[data-pay-opt].is-on, [data-pay-opt][aria-checked=true]"); return on ? on.dataset.payOpt : null; }
    function short() { var t = S.totals(), w = S.wallet(); return Math.max(0, t.total - w.balance); }
    function paint() {
      var t = S.totals(), w = S.wallet(), lack = t.count && w.balance < t.total, m = method(), c = cards()[0];
      document.querySelectorAll('[data-pay-opt="wallet"] [data-pay-sub]').forEach(function (el) {
        el.textContent = lack ? "Insufficient balance: " + naira(w.balance) + " · Fund wallet" : "Balance: " + naira(w.balance);
        el.classList.toggle("err", !!lack);
      });
      document.querySelectorAll('[data-pay-opt="card"] [data-pay-sub]').forEach(function (el) { el.textContent = c ? cardLabel(c) + " · saved" : "Secure gateway checkout"; });
      document.querySelectorAll('[data-pay-opt="bank"] [data-pay-sub]').forEach(function (el) { el.textContent = "Secure gateway checkout"; });
      // delivery fee: ₦0 with the original ₦1,800 struck through once free (RES-013 / FREEDEL)
      document.querySelectorAll("[data-sum=delivery]").forEach(function (el) {
        el.innerHTML = t.pickup && t.count ? naira(0) : t.freeDelivery && t.count ? '<span class="vp-was">' + naira(t.deliveryWas) + '</span><span class="vp-free">' + naira(0) + "</span>" : naira(t.deliveryWas);
        var lab = el.parentNode.firstElementChild;                              // "Delivery fee" reads "Delivery fee · pickup" when nothing is delivered
        if (lab && lab !== el) { if (!lab.dataset.lbl) lab.dataset.lbl = lab.textContent; lab.textContent = t.pickup && t.count ? "Delivery fee · pickup" : lab.dataset.lbl; }
      });
      // discount row only while a percentage promo applies
      document.querySelectorAll("[data-sum=discount]").forEach(function (el) { el.textContent = "– " + naira(t.discount); });
      document.querySelectorAll("[data-sum-row=discount], [data-sum-rule=discount]").forEach(function (el) { el.hidden = !(t.discount > 0); });
      document.querySelectorAll("[data-sum=total], [data-cta-amount], [data-total]").forEach(function (el) { el.textContent = naira(t.total); });
      var fundMode = m === "wallet" && lack;
      var pl = place.querySelector("[data-cta-place]"), fd = place.querySelector("[data-cta-fund]"), lb = place.querySelector("[data-cta-label]");
      if (pl && fd) { pl.hidden = fundMode; fd.hidden = !fundMode; }
      if (lb) lb.textContent = fundMode ? "Fund wallet & Pay" : "Place Order";
      paintPromo(t);
    }
    // a store's automatic discount applies without a code: say so under the promo field
    function autoNote(t) { return t.auto && t.auto.amount ? '<p class="vp-promo-auto">' + ICON.tag + "<span><b>" + esc(t.auto.name) + "</b> · " + esc(t.auto.label) + " applied automatically" + (/%/.test(t.auto.label) ? " (– " + naira(t.auto.amount) + ")" : "") + "</span></p>" : ""; }
    function paintPromo(t) {
      if (!promoSlot) return;
      var p = t.promo, keep = promoSlot.querySelector("input"), typed = keep ? keep.value : "";
      if (p) {
        var what = p.type === "freedel" ? "Free delivery applied" : (p.label || p.value + "% off") + " applied", cd = t.codeDiscount != null ? t.codeDiscount : t.discount;
        promoSlot.innerHTML = '<h2 class="' + hcls + '">Promo Code</h2><div class="vp-promo-ok" role="status"><span>' + ICON.tag + "<span><b>" + esc(p.code) + "</b> · " + what + (cd ? " (– " + naira(cd) + ")" : "") + '</span></span><button type="button" data-promo-remove>Remove</button></div>' + autoNote(t);
      } else {
        promoSlot.innerHTML = '<h2 class="' + hcls + '"><label for="vpPromo">Promo Code</label></h2><div class="vp-promo-row"><input id="vpPromo" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Enter a promo code" class="' + (promoErr ? "bad" : "") + '" value="' + esc(typed) + '"><button type="button" data-promo-apply>Apply</button></div>' +
          (promoErr ? '<p class="vp-promo-err" role="alert">' + esc(promoErr) + "</p>" : "") + autoNote(t);
      }
    }
    if (promoSlot) {
      promoSlot.classList.add("vp-promo");
      promoSlot.addEventListener("click", function (e) {
        if (e.target.closest("[data-promo-remove]")) { promoErr = ""; S.clearPromo(); S.toast("Promo code removed"); return; }
        if (e.target.closest("[data-promo-apply]")) apply();
      });
      promoSlot.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); apply(); } });
      promoSlot.addEventListener("input", function (e) { if (promoErr && e.target.matches("input")) { promoErr = ""; e.target.classList.remove("bad"); var er = promoSlot.querySelector(".vp-promo-err"); if (er) er.remove(); } });
    }
    function apply() {
      var inp = promoSlot.querySelector("input"), r = S.applyPromo(inp ? inp.value : "");
      if (r.ok) { promoErr = ""; if (inp) inp.value = ""; paint(); }       // applyPromo already fired cart:change
      else { promoErr = r.error; paintPromo(S.totals()); var i2 = promoSlot.querySelector("input"); if (i2) i2.focus(); }
    }
    function blocked() {
      var t = S.totals();
      if (!t.count) { S.toast("Your cart is empty"); return true; }
      var pr = window.VencoBag ? window.VencoBag.problems() : { oos: [], stores: [] };
      if (pr.oos.length || pr.stores.length > 1) {
        var al = document.querySelector("[data-bag-alerts]"); if (al) { al.scrollIntoView({ behavior: "smooth", block: "center" }); al.classList.remove("vb-shake"); void al.offsetWidth; al.classList.add("vb-shake"); }
        S.toast(pr.oos.length ? "Remove out-of-stock items to continue" : "Choose one store to order from");
        return true;
      }
      if (S.orderingPaused && S.orderingPaused()) { S.toast("Ordering is paused on your account · contact Venco Support"); return true; }
      if (window.VencoDelivery && !window.VencoDelivery.ready()) return true;
      return false;
    }
    function done(o, via) {
      busy = false; if (!o) { S.toast("Something went wrong. Try again."); return; }
      // the success screen shows what Flash Deals / item sales saved on this order (js/checkout.js reads it back)
      try {
        var full = S.orders().filter(function (x) { return x.id === o.id; })[0] || o;   // placeOrder hands back ids + qty only
        var sv = Math.round((full.lines || []).reduce(function (n, l) { var w = +l.was || +((S.catalog[l.id] || {}).dealWas) || 0; return n + (w > l.price ? (w - l.price) * l.qty : 0); }, 0));
        var m = JSON.parse(sessionStorage.getItem("venco:r:order-saved") || "{}") || {}; m[o.id] = sv; sessionStorage.setItem("venco:r:order-saved", JSON.stringify(m));
      } catch (e) {}
      location.href = (via === "topup" ? cfg.successTopup || "checkout-success-2.html" : cfg.success || "checkout-success.html") + "?id=" + encodeURIComponent(o.id);
    }
    function payWallet(via) {
      var t = S.totals();
      if (S.wallet().balance < t.total) { S.toast("Still " + naira(t.total - S.wallet().balance) + " short"); paint(); return; }
      done(S.placeOrder("Venco Wallet"), via);
    }
    function topupThenPay() {
      var need = short(), cont = function () { paint(); payWallet("topup"); };
      if (cfg.openTopup) cfg.openTopup(need, cont); else topup({ need: need, onDone: cont });
    }
    place.addEventListener("click", function (e) {
      e.preventDefault(); if (busy || place.disabled) return;
      if (blocked()) return;
      var m = method(), t = S.totals();
      if (!m) { S.toast("Choose how you’d like to pay"); return; }
      if (m === "wallet") { if (S.wallet().balance >= t.total) payWallet(); else topupThenPay(); return; }
      if (m === "card") { card({ amount: t.total, onDone: function (label) { done(S.placeOrder(label), "card"); } }); return; }
      if (m === "bank") { transfer({ amount: t.total, onDone: function (label) { done(S.placeOrder(label), "bank"); } }); return; }
    }, true);
    document.addEventListener("cart:change", paint);
    document.addEventListener("wallet:change", paint);
    document.addEventListener("click", function (e) { if (e.target.closest("[data-pay-opt]")) setTimeout(paint, 0); });
    window.addEventListener("pageshow", paint);
    paint();
    return { paint: paint, short: short, method: method, payWallet: payWallet };
  }

  window.VencoPay = { brand: brand, cards: cards, card: card, transfer: transfer, topup: topup, fund: fund, amountError: amountError, checkout: checkout, close: close, OTP: OTP };
})();

/* ---- Delivery instructions (checkout screens): quick-pick chips + a short note, saved as you go, no button ---- */
(function () {
  var box = document.querySelector("[data-di]"); if (!box) return;
  var KEY = "venco:r:ck-note", css = document.createElement("style");
  css.textContent = [
    ".di{display:flex;flex-direction:column;gap:12px}",
    ".di-head{display:flex;align-items:center;justify-content:space-between;gap:10px}",
    ".di-saved{display:inline-flex;align-items:center;gap:4px;font:500 12px/16px var(--font-inter);color:#6e7073;opacity:0;transition:opacity .2s ease}",
    ".di-saved.on{opacity:1}.di-saved svg{width:13px;height:13px;color:#4f8a10}",
    ".di-chips{display:flex;flex-wrap:wrap;gap:8px}",
    ".di-chip{height:32px;padding:0 12px;border-radius:100px;border:1px solid #e1e3e6;background:#fff;font:500 12.5px/1 var(--font-inter);color:#3d4442;white-space:nowrap;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease}",
    ".di-chip[aria-pressed=true]{background:var(--green-500);border-color:var(--green-500);color:#fff}",
    ".di-chip[aria-pressed=true]::before{content:'✓';margin-right:6px;font-weight:700;color:var(--lime)}",
    ".di-field{display:flex;align-items:flex-start;gap:10px;min-height:44px;padding:12px 14px;border-radius:12px;background:#f6f7f8;border:1px solid transparent;transition:border-color .15s ease,background .15s ease}",
    ".di-field:focus-within{background:#fff;border-color:var(--green-500)}",
    ".di-field svg{width:16px;height:16px;flex:none;margin-top:1px;color:#8a918e}",
    ".di-field textarea{flex:1;min-width:0;height:18px;max-height:90px;margin:0;padding:0;border:0;outline:0;resize:none;background:transparent;overflow:hidden;font:400 14px/18px var(--font-inter);letter-spacing:-.2px;color:var(--ink)}",
    ".di-field textarea::placeholder{color:#8a918e;opacity:1}",
    ".di .vp-gate{margin-top:0}"
  ].join("");
  document.head.appendChild(css);
  var ta = box.querySelector("textarea"), chips = [].slice.call(box.querySelectorAll(".di-chip")), saved = box.querySelector("[data-di-saved]"), t;
  var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  function grow() { if (!ta.closest(".di-field")) return;   // the Figma field (3862:3858) is a fixed 67px box
    ta.style.height = "18px"; ta.style.height = Math.min(ta.scrollHeight, 90) + "px"; ta.style.overflow = ta.scrollHeight > 90 ? "auto" : "hidden"; }
  function state() { return { picks: chips.filter(function (c) { return c.getAttribute("aria-pressed") === "true"; }).map(function (c) { return c.textContent; }), text: ta.value.trim() }; }
  function save() {
    var s = state(), any = s.picks.length || s.text;
    try { any ? sessionStorage.setItem(KEY, JSON.stringify(s)) : sessionStorage.removeItem(KEY); } catch (e) {}
    clearTimeout(t);
    t = setTimeout(function () { saved.innerHTML = any ? TICK + "Saved" : ""; saved.classList.toggle("on", !!any); }, 450);
  }
  try {
    var s = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (s) { ta.value = s.text || ""; chips.forEach(function (c) { c.setAttribute("aria-pressed", String((s.picks || []).indexOf(c.textContent) > -1)); }); saved.innerHTML = TICK + "Saved"; saved.classList.add("on"); }
  } catch (e) {}
  grow();
  chips.forEach(function (c) { c.addEventListener("click", function () { c.setAttribute("aria-pressed", String(c.getAttribute("aria-pressed") !== "true")); save(); }); });
  ta.addEventListener("input", function () { grow(); saved.classList.remove("on"); save(); });
})();
