// Venco Merchant Portal — shared logic for the account area
// (settlements, reports, notifications, settings, support, onboarding).
// Loads after js/merchant.js. Exposes window.ACC. Never edits shared VM data except through VM.* APIs.
(function () {
  var VM = window.VM;

  /* ---------- storage (area-owned keys: venco:m:acc:*) ---------- */
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function key(name) { return "venco:m:acc:" + name + ":" + VM.sid(); }

  /* ---------- extra icons (same 24 grid, stroke 1.7 as VM.icon) ---------- */
  var P = {
    chat: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 7 8.5-7"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2.5"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
    file: '<path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z"/><path d="M14 3v4h4M9 13h6M9 17h4"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/>',
    bank: '<path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    sound: '<path d="M4 9.5v5h4l5 4v-13l-5 4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
    device: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    mobile: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m20.5 16-5-5-9 8.5"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h3"/>'
  };
  function icon(n, cls) {
    if (!P[n]) return VM.icon(n, cls);
    return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + "</svg>";
  }

  /* ---------- shared styles for this area (portal.css stays untouched) ---------- */
  var css = [
    /* layout: portal.css already hides [hidden] and lays out #page — only the min-width guard is added here */
    "#m-content > #page:not([hidden]){min-width:0}",
    /* validation */
    /* error state: red outline + faint red fill on the control, red label, and a message with an alert icon right under it */
    ".input.bad,.select.bad,.textarea.bad{border-color:var(--m-danger)!important;background-color:#fffaf9!important;box-shadow:0 0 0 3px rgba(214,51,28,.14)!important}",
    ".input.bad::placeholder,.textarea.bad::placeholder{color:#c98a80}",
    ".field:has(.bad) > label,.field:has(.bad) > .lbl{color:var(--m-danger)!important}",
    /* tick-box sentence ("I have read and agree…"): text keeps its colour, the box is outlined, the message lines up with the text */
    ".field:has(.bad) > label.terms{color:inherit!important}.terms input.bad{outline:2px solid var(--m-danger);outline-offset:1px;border-radius:3px}",
    ".terms + .f-err{margin:4px 0 0;padding-left:26px}",   /* tick box: the message lines up with the sentence (16px box + 10px gap) */
    ".f-err{display:block;margin-top:6px;color:var(--m-danger);font:500 12.5px/1.4 var(--m-ui)}",   /* plain red text, no icon */
    ".f-err:empty{display:none}",
    ".bad-group .opt-m:not([aria-checked=true]),.bad-group .dm:not(.on),.bad-group .pk-opt:not(.on){border-color:var(--m-danger)!important;box-shadow:0 0 0 3px rgba(214,51,28,.1)!important}",
    ".bad-group .chip-m:not([aria-pressed=true]){border-color:#f0b7ab!important}",
    ".ob-sec.bad-group,#pinBox.bad-group,#pinSec.bad-group{border-color:var(--m-danger)!important;box-shadow:inset 0 0 0 1.5px var(--m-danger),0 0 0 3px rgba(214,51,28,.1)!important}",
    ".demo-note svg{width:14px;height:14px;flex:none}",
    /* bank name lookup */
    ".acc-resolve{display:flex;align-items:center;gap:10px;min-height:42px;padding:10px 13px;border-radius:var(--m-r-sm);background:var(--m-success-bg);color:var(--m-success);font:600 13px var(--m-ui)}",
    ".acc-resolve svg{width:17px;height:17px;flex:none}",
    ".acc-resolve.err{background:var(--m-danger-bg);color:var(--m-danger)}",
    ".acc-resolve.wait{background:var(--m-sunk);color:var(--m-muted);font-weight:500;box-shadow:inset 0 0 0 1px var(--m-line)}",
    ".acc-spin{width:16px;height:16px;border-radius:50%;border:2px solid var(--m-line-2);border-top-color:var(--m-accent);animation:acc-spin .7s linear infinite;flex:none}",
    "@keyframes acc-spin{to{transform:rotate(360deg)}}",
    /* success state (onboarding) */
    ".acc-success{text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px 0}",
    ".acc-success .art{width:64px;height:64px;border-radius:12px;background:var(--v-lime);color:var(--v-green);display:grid;place-items:center;margin-bottom:6px;box-shadow:0 0 0 6px rgba(193,241,109,.25)}",
    ".acc-success .art svg{width:30px;height:30px;stroke-width:2.2}",
    ".acc-success h2{font:600 20px/1.3 var(--m-display);letter-spacing:-.5px}",
    ".acc-success p{color:var(--m-muted);max-width:360px}",
    /* key/value rows */
    ".acc-kv{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:11px 0;border-bottom:1px solid var(--m-line);font-size:13.5px}",
    ".acc-kv:last-child{border-bottom:0}.acc-kv span{color:var(--m-muted)}.acc-kv b{font-weight:600;text-align:right;color:var(--m-ink)}",
    /* file picker (never uploaded) */
    ".acc-upload{position:relative;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:8px;border:1px dashed var(--m-line-2);background:var(--m-sunk);cursor:pointer;transition:border-color .15s,background .15s}",
    ".acc-upload:hover{border-color:var(--m-accent);background:var(--m-surface)}",
    ".acc-upload input{position:absolute;inset:0;opacity:0;cursor:pointer}",
    ".acc-upload .ic{width:40px;height:40px;border-radius:var(--m-r-sm);background:var(--m-surface);border:1px solid var(--m-line);display:grid;place-items:center;flex:none;overflow:hidden;color:var(--v-green)}",
    ".acc-upload .ic svg{width:18px;height:18px}.acc-upload .ic img{width:100%;height:100%;object-fit:cover}",
    ".acc-upload b{display:block;font-weight:600;font-size:13.5px;line-height:18px;word-break:break-all}.acc-upload small{display:block;margin-top:4px;color:var(--m-muted);font-size:12px;line-height:16px}",   /* title and its subtext: 4px apart */
    ".acc-upload.done{border-style:solid;border-color:var(--m-line-2);background:var(--m-surface);box-shadow:var(--m-shadow)}",
    ".acc-upload.done .ic{border-color:transparent;background:var(--m-success-bg);color:var(--m-success)}",
    ".acc-upload.bad{border-color:var(--m-danger);background:var(--m-danger-bg)}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  /* ---------- form validation helpers ---------- */
  // Mark a control invalid: the message goes right under the control (or its wrapper: password, ₦ group, upload…),
  // before any rules or hints, and screen readers get aria-invalid + aria-describedby.
  var errN = 0;
  function err(el, msg) {
    if (!el) return false;
    el.classList.add("bad");
    var f = el.closest(".field") || el.parentNode, e = f.querySelector(".f-err");
    if (!e) {
      e = document.createElement("span"); e.className = "f-err"; e.id = "ferr" + (++errN);
      var anchor = el.closest(".va-pw, .input-group, .size-in, .acc-upload, .va-code, .seg, .terms") || el;   // a tick box: the message goes under the whole sentence
      if (f.contains(anchor) && anchor !== f) anchor.after(e); else f.appendChild(e);
    }
    e.textContent = msg;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", e.id); }
    return false;
  }
  function clear(root) {
    if (!root) return;
    root.querySelectorAll(".bad").forEach(function (el) { el.classList.remove("bad"); el.removeAttribute("aria-invalid"); });
    root.querySelectorAll(".f-err").forEach(function (el) { el.remove(); });
  }
  function liveClear(root) {
    function off(e) {
      var el = e.target; if (!el.classList || !el.classList.contains("bad")) return;
      el.classList.remove("bad"); el.removeAttribute("aria-invalid"); var f = el.closest(".field"), x = f && f.querySelector(".f-err"); if (x) x.remove();
    }
    root.addEventListener("input", off); root.addEventListener("change", off);   // selects and date pickers fire change
  }
  function validEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s).trim()); }
  function validPhone(s) { var d = String(s).replace(/[\s-]/g, ""); return /^(\+234|0)[789][01]\d{8}$/.test(d); }

  /* ---------- banks ---------- */
  var BANKS = ["Access Bank", "Citibank", "Ecobank", "Fidelity Bank", "First Bank", "FCMB", "Globus Bank", "GTBank", "Jaiz Bank",
    "Keystone Bank", "Kuda MFB", "Moniepoint MFB", "OPay", "PalmPay", "Parallex Bank", "Polaris Bank", "Providus Bank",
    "Stanbic IBTC", "Standard Chartered", "Sterling Bank", "SunTrust Bank", "Titan Trust Bank", "Union Bank", "UBA", "Unity Bank", "Wema Bank", "Zenith Bank"];
  function bankLabel(name, number) { return name + " •••• " + String(number).slice(-4); }
  // Account-name lookup (a real build calls the bank's name-enquiry API). Numbers ending 0000 fail (error path);
  // numbers starting 99 belong to a different person (name-mismatch path).
  function resolveName(bank, number, hint) {
    return new Promise(function (res, rej) {
      setTimeout(function () {
        if (!/^\d{10}$/.test(number)) return rej("Enter a 10-digit NUBAN account number");
        if (/0000$/.test(number)) return rej("We couldn’t verify this account with " + bank + ". Check the number and try again.");
        if (/^99/.test(number)) return res(["OLUWASEUN BADMUS", "IBRAHIM MUSA", "CHIOMA OBI"][+number[9] % 3]);   // someone else's account: shows the name-mismatch path
        var base = String(hint || VM.store().name || "Venco Store").replace(/,.*$/, "").replace(/[^A-Za-z0-9 &]/g, "").trim().toUpperCase();
        var sfx = ["LTD", "ENTERPRISES", "VENTURES", "NIG LTD"][+number[9] % 4];
        res(base + " " + sfx);
      }, 900);
    });
  }
  // Bank-number field wiring shared by the modal and onboarding: returns { get(): {name, number, holder} | null }
  function wireBank(root, opts) {
    var sel = root.querySelector("[data-bank]"), num = root.querySelector("[data-acct]"), out = root.querySelector("[data-resolve]"), state = { holder: null }, seq = 0;
    function run() {
      num.value = num.value.replace(/\D/g, "").slice(0, 10);
      state.holder = null; if (opts && opts.onChange) opts.onChange(null);
      if (num.value.length < 10 || !sel.value) { out.hidden = true; return; }
      var my = ++seq; out.hidden = false; out.className = "acc-resolve wait"; out.innerHTML = '<span class="acc-spin"></span>Verifying account with ' + VM.esc(sel.value) + "…";
      resolveName(sel.value, num.value, opts && opts.hint && opts.hint()).then(function (name) {
        if (my !== seq) return; state.holder = name; out.className = "acc-resolve"; out.innerHTML = icon("check") + "<span>" + VM.esc(name) + "</span>";
        if (opts && opts.onChange) opts.onChange(name);
      }, function (msg) { if (my !== seq) return; out.className = "acc-resolve err"; out.innerHTML = icon("alert") + "<span>" + VM.esc(msg) + "</span>"; });
    }
    num.addEventListener("input", run); sel.addEventListener("change", run);
    if (num.value.length === 10 && sel.value) run();
    return { get: function () { return state.holder ? { name: sel.value, number: num.value, holder: state.holder, label: bankLabel(sel.value, num.value) } : null; }, run: run };
  }
  var bfN = 0;
  function bankFields(cur) {
    cur = cur || {}; var n = ++bfN;
    return '<div class="field"><label for="bfBank' + n + '">Bank</label><select class="select" id="bfBank' + n + '" data-bank><option value="">Select bank</option>' +
      BANKS.map(function (b) { return "<option" + (b === cur.name ? " selected" : "") + ">" + b + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label for="bfAcct' + n + '">Account number</label><input class="input" id="bfAcct' + n + '" data-acct inputmode="numeric" autocomplete="off" maxlength="10" placeholder="10-digit NUBAN" value="' + VM.esc(cur.number || "") + '"><span class="hint">We’ll confirm the account name before saving.</span></div>' +
      '<div class="acc-resolve wait" data-resolve hidden></div>';
  }
  /* ---------- settlement bank accounts (FRD MER-007, MER-021) ----------
     settings.bank = the merchant's one settlement account {name, number, holder, label}; every next-day settlement goes here.
     A merchant has exactly one account (user decision, 10 Oct 2026): "Change account" replaces it, there's no second
     account and no remove. Older data may still carry settings.banks (extra accounts); it's ignored and cleared on change.
     With no account on file (VM.hasBank() false) settlements are on hold. The team and bank live on the
     business's home store (VM.mainOf()). */
  function bankStore() { return VM.mainOf ? VM.mainOf() : VM.sid(); }
  function saveBanks(patch) { var t = bankStore(); if (t === VM.sid()) VM.saveSettings(patch); else VM.saveSettingsOf(t, patch); }
  function validBank(b) { return !!(b && /^\d{10}$/.test(String(b.number || "")) && b.name && !b.none); }
  function banks() { return { primary: VM.hasBank() ? VM.settings(bankStore()).bank : null, extras: [] }; }   // one account only
  function sameBank(a, b) { return !!(a && b && a.name === b.name && String(a.number) === String(b.number)); }
  // add the account (none yet) or change it (replaces the one on file)
  // branch: change the account one branch is paid to (per-branch payouts, Branches preview only)
  // Every bank change asks the owner to confirm it's them first (VM.stepUp: SMS code or password).
  function bankModal(onSave, branch, opts) {
    var o = opts || {}, have = branch ? !!VM.payoutBank(branch) : VM.hasBank();
    var why = have ? "Changing where your settlements are paid" : "Adding the account your settlements are paid to";
    VM.stepUp(why, { always: true }).then(function (ok) { if (ok) bankModal0(onSave, branch, opts); });
  }
  function bankModal0(onSave, branch, opts) {
    opts = opts || {};
    var have = branch ? !!VM.payoutBank(branch) : VM.hasBank(), cur = branch ? VM.payoutBank(branch) || {} : (have ? VM.settings(bankStore()).bank || {} : {});
    var title = have ? "Change account" : "Add bank details";
    var sub = have ? "This replaces your current account. Next-day settlements go to the new one from tomorrow’s settlement. It must be in your business or owner’s name." :
      "Every delivered order settles to this account automatically the next day. Until you add one, settlements are on hold.";
    var m = VM.modal('<div class="m-modal-h"><div><h2>' + title + "</h2><p>" + sub + '</p></div><button class="m-x" data-close aria-label="Close (Esc)">' + icon("x") + "</button></div>" +
      '<form class="stack" style="gap:16px" novalidate>' + bankFields({ name: cur.name }) +
      '<p class="demo-note">' + icon("lock") + " We confirm the account name with your bank before saving.</p>" +
      '<div class="m-modal-f" style="margin-top:6px"><button type="button" class="btn btn-outline" data-close>Cancel</button><button type="submit" class="btn btn-primary" data-save disabled>Save bank account</button></div></form>');
    var form = m.querySelector("form"), save = m.querySelector("[data-save]");
    // the business account is in the business's name; a branch's own account in that branch's
    var hint = function () { return branch && branch !== bankStore() ? ((VM.stores && VM.stores[branch]) || {}).name || VM.bizName() : VM.bizName ? VM.bizName() : VM.store().name; };
    var w = wireBank(form, { onChange: function (n) { save.disabled = !n; }, hint: hint });
    liveClear(form);
    form.addEventListener("submit", function (e) {
      e.preventDefault(); clear(form);
      var sel = form.querySelector("[data-bank]"), num = form.querySelector("[data-acct]");
      if (!sel.value) return err(sel, "Choose your bank");
      if (!/^\d{10}$/.test(num.value)) return err(num, "Account number must be exactly 10 digits");
      var b = w.get(); if (!b) return;
      if (branch) { VM.saveSettingsOf(branch, { bank: b }); m.close(); VM.toast("<b>Bank account updated</b> · " + VM.esc(VM.branchLabel(branch)) + " is paid to " + VM.esc(b.label)); if (onSave) onSave(b); return; }
      var all = banks();
      if (all.primary && sameBank(all.primary, b)) return err(num, "This is already your settlement account");
      saveBanks({ bank: b, banks: [] }); m.close();
      VM.toast(have ? "<b>Account changed</b> · settlements now go to " + VM.esc(b.label) : "<b>Bank details added</b> · settlements to " + VM.esc(b.label) + " start with tomorrow’s settlement");
      if (onSave) onSave(b);
    });
    return m;
  }
  // The account card used on Settlements and Settings → Payout: the one account on file, or the on-hold notice.
  var bcss = document.createElement("style"); bcss.textContent = [
    ".bm{display:flex;flex-direction:column;gap:12px}",
    ".bm-list{border:1px solid var(--m-line);border-radius:10px;overflow:hidden;background:var(--m-surface)}",
    ".bm-row{display:grid;grid-template-columns:36px minmax(0,1fr) auto;align-items:center;column-gap:12px;padding:14px 16px;transition:background .12s}",
    ".bm-hint{font-size:12.5px;color:var(--m-muted);margin:-4px 0 0}",
    ".bm-row + .bm-row{border-top:1px solid var(--m-line)}",
    ".bm-row.primary{background:linear-gradient(90deg,rgba(193,241,109,.13),rgba(193,241,109,0) 70%)}",
    ".bm-row .ic{width:36px;height:36px;border-radius:8px;background:var(--m-sunk);box-shadow:inset 0 0 0 1px var(--m-line);color:var(--m-ink-2);display:grid;place-items:center}",
    ".bm-row.primary .ic{background:var(--v-green);box-shadow:none;color:var(--v-lime)}",
    ".bm-row .ic svg{width:17px;height:17px}",
    ".bm-row .t{min-width:0}",
    ".bm-row .l1{display:flex;align-items:baseline;gap:8px;min-width:0;white-space:nowrap}",
    ".bm-row .l1 b{font:600 14px/1.3 var(--m-ui);color:var(--m-ink);overflow:hidden;text-overflow:ellipsis}",
    ".bm-row .l1 .no{font:500 13px/1.3 var(--m-ui);color:var(--m-muted);font-variant-numeric:tabular-nums;letter-spacing:.02em;flex:none}",
    ".bm-row small{display:block;color:var(--m-muted);font-size:12.5px;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".bm-tag{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:99px;background:#eef9d8;color:#3f6a10;font:600 11.5px/1 var(--m-ui);white-space:nowrap}",
    ".bm-tag::before{content:'';width:6px;height:6px;border-radius:50%;background:#6fa843}",
    ".bm-row .a{display:flex;align-items:center;gap:2px}",
    ".bm-row .a .btn-text{height:30px;padding:0 10px;border-radius:6px;font-size:12.5px;font-weight:600;color:var(--m-ink-2)}",
    ".bm-row .a .btn-text:hover{background:var(--m-soft);color:var(--m-ink)}",
    ".bm-row .a .btn-text.rm{color:var(--m-muted)}.bm-row .a .btn-text.rm:hover{color:var(--m-danger);background:var(--m-danger-bg)}",
    ".bm-acts{display:grid;grid-template-columns:1fr;gap:8px}",
    ".bm-acts .btn{justify-content:center;width:100%}",
    ".bm-acts .btn:only-child{grid-column:1 / -1}",
    // narrow cards (e.g. the Settlements side column): actions drop under the details
    ".bm{container-type:inline-size}",
    "@container (max-width:340px){.bm-row .ic{display:none}.bm-row{grid-template-columns:18px minmax(0,1fr) auto}}",
    ".bm-none{display:flex;gap:12px;align-items:flex-start;padding:14px;border-radius:8px;background:var(--m-warn-bg);color:var(--m-warn)}",
    ".bm-none svg{width:18px;height:18px;flex:none;margin-top:1px}.bm-none b{display:block;font-weight:600;color:var(--m-warn)}.bm-none span{font-size:13px;color:var(--m-ink-2)}",
    ".bm-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}",
    "@media (max-width:560px){.bm-acts{grid-template-columns:1fr}}"
  ].join("\n"); document.head.appendChild(bcss);
  // "UNILEVER STORE NIG LTD" → "Unilever Store Nig Ltd" (bank name enquiries come back in capitals)
  function nice(n) { return String(n || "").toLowerCase().replace(/\b([a-z])/g, function (c) { return c.toUpperCase(); }); }
  // multi-branch businesses: the combined account is the business's; with per-branch payouts each branch shows its own
  function multiBiz() { return !!(VM.biz && VM.biz()) && VM.allBranches().length > 1; }
  function perBranch() { return multiBiz() && VM.payoutMode && VM.payoutMode() === "branch"; }
  // [[branch or null (= business account), bank or null]]
  function cardAccounts() {
    if (!perBranch()) return [[null, banks().primary]];
    var ids = VM.isAll && VM.isAll() ? VM.branchIds() : [VM.sid()];
    return ids.map(function (b) { return [b, VM.hasBank(b) ? VM.payoutBank(b) : null]; });
  }
  function bankRow(b, br) {
    var last4 = String(b.number || "").slice(-4) || String(b.label || "").slice(-4);
    var who = !multiBiz() ? nice(b.holder) : br ? VM.branchLabel(br) + " branch" + (br === bankStore() ? " · business account" : read("venco:m:settings:" + br, {}).bank ? "" : " · uses the business account") : VM.bizName() + " · all branches";
    return '<div class="bm-row primary"><span class="ic">' + icon("bank") + '</span><span class="t"><span class="l1"><b>' + VM.esc(b.name || String(b.label || "").split(" ")[0]) + '</b><span class="no">•••• ' + VM.esc(last4) + "</span></span>" +
      '<small title="' + VM.esc(nice(b.holder)) + '">' + VM.esc(who) + "</small></span>" +
      (br && cardAccounts().length > 1 && VM.isOwner() ? '<span class="a"><button type="button" class="btn btn-text" data-bm-change data-bm-branch="' + VM.esc(br) + '">Change</button></span>' : "") + "</div>";
  }
  function bankList(opts) {
    opts = opts || {}; var accs = cardAccounts(), many = accs.length > 1, owner = VM.isOwner(), ro = !!opts.readOnly || !owner;
    var have = accs.filter(function (a) { return a[1]; }), one = accs[0], br = one[0];
    var list = have.length ? '<div class="bm-list" aria-label="Settlement account' + (many ? "s" : "") + '">' + have.map(function (a) { return bankRow(a[1], a[0]); }).join("") + "</div>"
      : '<div class="bm-none" role="status">' + icon("alert") + "<div><b>No bank account yet, settlements are on hold</b><span>" + (owner ? "Add your bank details and everything you’ve earned is paid out with the next daily settlement." : "The owner adds the account. Everything you’ve earned is paid out once they do.") + "</span></div></div>";
    var acts = many ? "" : '<div class="bm-acts">' + (one[1] ? '<button type="button" class="btn btn-outline' + (opts.small ? " btn-sm" : "") + '" data-bm-change' + (br ? ' data-bm-branch="' + VM.esc(br) + '"' : "") + '>Change account</button>'
      : '<button type="button" class="btn btn-primary' + (opts.small ? " btn-sm" : "") + '" data-bm-change' + (br ? ' data-bm-branch="' + VM.esc(br) + '"' : "") + '>Add bank details</button>') + "</div>";
    var note = !opts.readOnly && !owner && have.length ? '<p class="bm-hint">Only the owner can change this account.</p>' : "";
    return '<div class="bm">' + list + (ro ? note : acts) + "</div>";
  }
  // render the list into el and wire its buttons; onChange runs after any change (and re-renders)
  function mountBanks(el, onChange, opts) {
    function paint() { el.innerHTML = bankList(opts); }
    function changed() { paint(); if (onChange) onChange(); }
    paint();
    el.addEventListener("click", function (e) {
      var c = e.target.closest("[data-bm-change]");
      if (c) { if (!VM.isOwner()) return; if (opts && opts.guard && opts.guard() === false) return; var br = c.getAttribute("data-bm-branch"); bankModal(changed, br && br !== bankStore() ? br : undefined); }
    });
    document.addEventListener("m:settings", paint);
    return { paint: paint };
  }

  /* ---------- CSV download ---------- */
  function csv(filename, rows) {
    var text = rows.map(function (r) { return r.map(function (c) { var s = c == null ? "" : String(c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(","); }).join("\r\n");
    var blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }), url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function isoDay(t) { var d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

  /* ---------- dates ---------- */
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  /* ---------- sound ---------- */
  function chime(tone) {
    if (window.VM && VM.chime) return VM.chime(tone);   // the portal's shared order sound
    try {
      var a = new (window.AudioContext || window.webkitAudioContext)();
      [880, 1175].forEach(function (f, i) {
        var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * .18;
        o.connect(g); g.connect(a.destination); o.frequency.value = f;
        g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.0001, t + .45); o.start(t); o.stop(t + .45);
      });
    } catch (e) {}
  }

  /* ---------- file preview (never uploaded) ---------- */
  function wireUpload(box, onFile) {
    var inp = box.querySelector("input[type=file]"), ic = box.querySelector(".ic"), b = box.querySelector("b"), sm = box.querySelector("small"), orig = [ic.innerHTML, b.textContent, sm.textContent];
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0];
      box.classList.remove("bad");
      if (!f) { box.classList.remove("done"); ic.innerHTML = orig[0]; b.textContent = orig[1]; sm.textContent = orig[2]; if (onFile) onFile(null); return; }
      var tooBig = /^image\//.test(f.type) ? (f.size > 1048576 ? "That image is " + (f.size / 1048576).toFixed(1) + " MB. Images can be up to 1 MB." : "") : (f.size > 5 * 1048576 ? "That file is over 5 MB. Choose a smaller one." : "");
      if (tooBig) { inp.value = ""; box.classList.add("bad"); sm.textContent = tooBig; if (onFile) onFile(null); return; }
      box.classList.add("done"); b.textContent = f.name; sm.textContent = Math.max(1, Math.round(f.size / 1024)) + " KB · tap to replace";
      if (/^image\//.test(f.type)) { var r = new FileReader(); r.onload = function () { ic.innerHTML = '<img alt="" src="' + r.result + '">'; if (onFile) onFile({ name: f.name, size: f.size, type: f.type, preview: r.result }); }; r.readAsDataURL(f); }
      else { ic.innerHTML = icon("doc"); if (onFile) onFile({ name: f.name, size: f.size, type: f.type }); }
    });
  }

  window.ACC = {
    read: read, write: write, key: key, icon: icon,
    err: err, clear: clear, liveClear: liveClear, validEmail: validEmail, validPhone: validPhone,
    BANKS: BANKS, bankLabel: bankLabel, resolveName: resolveName, wireBank: wireBank, bankFields: bankFields, bankModal: bankModal,
    banks: banks, bankList: bankList, mountBanks: mountBanks,
    csv: csv, isoDay: isoDay, DAYS: DAYS, chime: chime, wireUpload: wireUpload
  };
})();
