// Search group behaviour: search field, on-screen keyboard, filter bottom sheets, and the search itself
// (FRD RES-008): vendors by name + items grouped by product name, each listing every store that sells it,
// cheapest first. Only stores that deliver to the resident's estate are searched (RES-002).
// Shared by every screens/search-*.html page. Needs js/store.js + js/browse.js.
(function () {
  var A = document.currentScript.src.replace(/js\/search\.js.*$/, "assets/figma/");
  var N = A.replace(/figma\/$/, "new/");
  var main = document.querySelector("main.srch");
  var input = document.getElementById("q");
  var params = new URLSearchParams(location.search);
  var rbody = document.querySelector(".rbody"), promoRail = rbody && rbody.querySelector(".promo-rail");

  // ---- Back buttons: history.back() with the href as fallback ----
  document.querySelectorAll("[data-back]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (history.length > 1 && document.referrer) { e.preventDefault(); history.back(); }
    });
  });

  // ---- Search field ----
  var RECENT = "venco:r:recent";
  function recents() { try { var r = JSON.parse(localStorage.getItem(RECENT)); return Array.isArray(r) ? r : null; } catch (e) { return null; } }
  function remember(q) {
    var r = (recents() || []).filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); });
    r.unshift(q); try { localStorage.setItem(RECENT, JSON.stringify(r.slice(0, 8))); } catch (e) {}
  }
  function go(q) {
    q = (q || "").trim();
    if (!q) return;
    remember(q);
    if (rbody) { input.value = q; input.blur(); run(); return; }
    location.href = "search-results.html?q=" + encodeURIComponent(q);
  }
  if (input) {
    if (params.has("q")) input.value = params.get("q");
    else if (rbody) input.value = "";          // the Figma results frames: browse every store
    var clear = document.querySelector(".field .clear");
    var syncClear = function () { if (clear && clear.hasAttribute("data-auto")) clear.hidden = !input.value; };
    syncClear();
    input.addEventListener("input", syncClear);
    if (rbody) { var tmr; input.addEventListener("input", function () { clearTimeout(tmr); tmr = setTimeout(run, 250); }); }
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(input.value); } });
    if (clear) clear.addEventListener("click", function () { input.value = ""; syncClear(); input.focus(); if (rbody) run(); });
    document.querySelectorAll("[data-q-echo]").forEach(function (el) { el.textContent = input.value; });
    if (main && main.hasAttribute("data-autofocus")) input.focus({ preventScroll: true });
  }

  // ---- Recently searched (kept per resident) + idle suggestions for an empty query ----
  var B = window.VencoBrowse, S = window.VencoStore, esc = B.esc;
  var SUGGEST = ["Rice", "Maggi", "Toothpaste", "Vitamin C", "Dettol", "Water dispenser", "Phones"];
  function chip(t) { return '<button class="chip" type="button" data-q="' + esc(t) + '"><span class="trim">' + esc(t) + '</span></button>'; }
  var recentBox = document.querySelector(".recent");
  if (recentBox) {
    var saved = recents();
    if (saved) { recentBox.querySelector(".chips").innerHTML = saved.map(chip).join(""); recentBox.classList.toggle("cleared", !saved.length); recentBox.hidden = !saved.length; }
    else recentBox.querySelectorAll(".chip").forEach(function (c) { c.dataset.q = c.textContent.trim(); });
    // 3645:4385 / 31:7182: a full-bleed band, then the Categories rail (photo discs; Services is coming soon)
    var CA = window.VencoCatArt;
    if (CA) recentBox.insertAdjacentHTML("afterend", '<div class="s-band" aria-hidden="true"></div><section class="recent s-cats"><div class="recent-head"><h2 class="trim">Categories</h2></div><div class="rail s-cat-rail">' +
      CA.LIST.map(function (k) {
        var soon = CA.soon(k);
        return (soon ? '<span class="s-cat soon" aria-disabled="true" aria-label="' + esc(CA.NAMES[k]) + ', coming soon">' : '<a class="s-cat" href="category.html?c=' + k + '">') + CA.disc(k) + '<span class="l">' + esc(CA.NAMES[k]) + "</span>" + (soon ? "</span>" : "</a>");
      }).join("") + "</div></section>");
    else recentBox.insertAdjacentHTML("afterend", '<section class="recent suggest"><div class="recent-head"><h2 class="trim">Try searching for</h2></div><div class="chips">' + SUGGEST.map(chip).join("") + '</div></section>');
  }
  document.addEventListener("click", function (e) { var c = e.target.closest("button.chip[data-q]"); if (c) go(c.dataset.q); });
  var clearAll = document.querySelector("[data-clear-recent]");
  if (clearAll) clearAll.addEventListener("click", function () { try { localStorage.setItem(RECENT, "[]"); } catch (e) {} var r = clearAll.closest(".recent"); r.classList.add("cleared"); r.hidden = true; });

  // ---- On-screen keyboard (AlphabeticKeyboard 1:248), typed into #q ----
  var kbd = document.querySelector(".kbd:empty");
  if (kbd) {
    var rows = [
      ["QWERTYUIOP", ["0", "10%+1.3px", "20%+.6px", "30%+1.9px", "40%+2.2px", "50%+3.5px", "60%+3.8px", "70%+4.1px", "80%+5.4px", "90%+4.7px"],
                     ["90%+4.7px", "80%+5.4px", "70%+4.1px", "60%+3.8px", "50%+2.5px", "40%+2.2px", "30%+1.9px", "20%+.6px", "10%+1.3px", "0"]],
      ["ASDFGHJKL", ["0", "11.11%+1.22px", "22.22%+1.44px", "33.33%+1.67px", "44.44%+2.89px", "55.56%+3.11px", "66.67%+4.33px", "77.78%+4.56px", "88.89%+4.78px"],
                    ["88.89%+4.78px", "77.78%+4.56px", "66.67%+4.33px", "55.56%+3.11px", "44.44%+2.89px", "33.33%+1.67px", "22.22%+1.44px", "11.11%+1.22px", "0"]],
      ["ZXCVBNM", ["0", "14.29%+1.29px", "28.57%+.57px", "42.86%+1.86px", "57.14%+4.14px", "71.43%+4.43px", "85.71%+4.71px"],
                  ["85.71%+4.71px", "71.43%+5.43px", "57.14%+4.14px", "42.86%+1.86px", "28.57%+1.57px", "14.29%+1.29px", "0"]]
    ];
    var c = function (v) { return v === "0" ? "0" : "calc(" + v.replace("+", " + ") + ")"; };
    var keys = function (r) {
      return rows[r][0].split("").map(function (ch, i) {
        return '<span class="key" data-k="' + ch + '" style="left:' + c(rows[r][1][i]) + ";right:" + c(rows[r][2][i]) + '">' + ch + "</span>";
      }).join("");
    };
    kbd.setAttribute("aria-hidden", "true");
    kbd.innerHTML =
      '<div class="keys">' +
        '<div class="row">' + keys(0) + "</div>" +
        '<div class="row" style="left:19px;right:19px;top:54px">' + keys(1) + "</div>" +
        '<div class="row" style="top:108px">' +
          '<div class="row" style="left:58px;right:58px">' + keys(2) + "</div>" +
          '<span class="img-key" data-k="shift" style="left:0"><img alt="" src="' + A + '625de482ba53273134309597f538465e79b0d268.svg" width="42" height="43"></span>' +
          '<span class="img-key" data-k="del" style="right:0"><img alt="" src="' + A + '1985f04f964cfa5432c2b80bd4641aab8a831ce0.svg" width="42" height="43"></span>' +
        "</div>" +
      "</div>" +
      '<div class="bottom"><span class="wide mod">123</span><span class="wide space" data-k=" ">space</span><span class="wide mod" data-k="return">return</span></div>' +
      '<div class="emo"><img alt="" src="' + A + 'b6a84304fbb5ee6e8c8ce9761f119da26136ba7c.svg" width="27" height="27"><img alt="" src="' + A + '48343b3606b8d3687e8f2771470ed630bd35461b.svg" width="19" height="28"></div>' +
      '<div class="hi"></div>' +
      '<div class="suggest">' +
        '<span data-w="Ios" style="left:16.67%">“Ios”</span><i style="left:calc(33.33% - .5px)"></i>' +
        '<span data-w="iOS" style="left:50%">iOS</span><i style="left:calc(66.67% + .5px)"></i>' +
        '<span data-w="Ions" style="left:calc(83.33% + 1.5px)">Ions</span>' +
      "</div>";
    var shift = false;
    kbd.addEventListener("mousedown", function (e) { e.preventDefault(); });
    kbd.addEventListener("click", function (e) {
      if (!input) return;
      var t = e.target.closest("[data-k],[data-w]");
      if (!t) return;
      var k = t.getAttribute("data-k"), w = t.getAttribute("data-w");
      if (w) input.value = input.value.replace(/\S*$/, w + " ");
      else if (k === "shift") { shift = !shift; return; }
      else if (k === "del") input.value = input.value.slice(0, -1);
      else if (k === "return") { go(input.value); return; }
      else { input.value += shift ? k : k.toLowerCase(); shift = false; }
      input.dispatchEvent(new Event("input"));
      input.focus({ preventScroll: true });
    });
  }

  // ---- Filters + bottom sheets (73:11389, 73:11761, 73:12486) ----
  var state = { speed: "any", category: "all" };
  var overlay = document.querySelector(".overlay");
  // Category view (category.html, 3752:5497): the category comes from ?c=, the speed from the chips under the title
  var catView = !!(main && main.hasAttribute("data-cat-view"));
  if (catView) {
    var CA0 = window.VencoCatArt, B0 = window.VencoBrowse;
    state.category = params.get("c") || main.dataset.cat || "groceries";
    if (state.category === "others") state.category = "other";
    state.speed = { quick: "quick", swift: "quick", scheduled: "scheduled", sched: "scheduled" }[params.get("speed")] || "any";
    var nm = (B0 && B0.CATS[state.category]) || (CA0 && CA0.NAMES[state.category]) || "Category";
    document.querySelectorAll("[data-title]").forEach(function (h) { h.textContent = nm; });
    document.title = nm + " — Venco Shop";
    var paintChips = function () {
      document.querySelectorAll("[data-speed-chip]").forEach(function (c) { var on = c.dataset.speedChip === state.speed; c.classList.toggle("is-on", on); c.setAttribute("aria-checked", on); });
    };
    paintChips();
    document.querySelectorAll("[data-speed-chip]").forEach(function (c) {
      c.addEventListener("click", function () { state.speed = c.dataset.speedChip; paintChips(); run(); });
    });
  }
  if (overlay && main) {
    state = { speed: main.dataset.speed || "any", category: main.dataset.cat || "all" };
    // Lime 14px pill icons exist in the design only for Scheduled and Groceries (73:12822 / 73:12831).
    // 73:12486: an applied filter is a lime pill with dark-green text and icon (117:18876 gauge / calendar)
    var pillIcon = {
      scheduled: '<img alt="" src="' + A + 'b6e4eba7bf22d4a8d0a5dff70abb2468781f50dd.svg" width="14" height="14" style="left:0;top:0;width:14px;height:14px">',
      quick: '<img alt="" src="' + A + 'f16e6b98a0338518272856d6cf24e63b682e9624.svg" width="14" height="14" style="left:0;top:0;width:14px;height:14px">'
    };
    var def = { speed: ["any", "Delivery"], category: ["all", "All categories"] };
    // Sheet redesign: option tiles (speed: 3 across with a time caption; category: 2-column grid), dark-green selected tile, close button
    var SHEET = {
      speed: { sub: "", opts: { any: ["Any speed", "All stores"], quick: ["Swift", "15–45 min"], scheduled: ["Scheduled", "24–48 hrs"] } },
      category: { sub: "Narrow results to one kind of store.", opts: { all: ["All categories", "Everything near you"], groceries: ["Groceries", "Food, drinks and household"], pharmacy: ["Pharmacy", "Medicines and health"], electronics: ["Electronics", "Phones, gadgets and accessories"], fashion: ["Fashion", "Clothing, shoes and bags"], home: ["Home & living", "Furniture, kitchen and decor"], other: ["Others", "Anything else stores sell"] } }
    };
    var IC = function (d) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
    var CATS = [
      ["all", "All categories", '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'],
      ["groceries", "Groceries", '<path d="M4 9h16l-1.6 9.2a2 2 0 0 1-2 1.8H7.6a2 2 0 0 1-2-1.8z"/><path d="m9 9 3-5 3 5"/>'],
      ["pharmacy", "Pharmacy", '<rect x="3.5" y="9" width="17" height="6.5" rx="3.25" transform="rotate(-45 12 12.25)"/><path d="m9.6 9.6 4.8 4.8"/>'],
      ["beauty", "Health & Beauty", '<path d="M12 3.5l1.6 4.4L18 9.5l-4.4 1.6L12 15.5l-1.6-4.4L6 9.5l4.4-1.6z"/><path d="M18.5 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>'],
      ["bakery", "Bakery", '<path d="M4 15a8 8 0 0 1 16 0z"/><path d="M4 15h16v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><path d="M9.5 10.5 11 13M14.5 10.5 13 13"/>'],
      ["drinks", "Drinks", '<path d="M6 7h12l-1.4 12.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z"/><path d="M13 7l1.5-4H17"/><path d="M6.6 12h10.8"/>'],
      ["electronics", "Electronics", '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>'],
      ["gas", "Gas", '<path d="M12 21a6 6 0 0 0 6-6c0-4.5-6-11-6-11S6 10.5 6 15a6 6 0 0 0 6 6z"/><path d="M12 21a2.5 2.5 0 0 0 2.5-2.5c0-1.9-2.5-4.5-2.5-4.5s-2.5 2.6-2.5 4.5A2.5 2.5 0 0 0 12 21z"/>'],
      ["fashion", "Fashion", '<path d="M9 3.5 4 6v4.5l3-.8V20.5h10V9.7l3 .8V6l-5-2.5a3 3 0 0 1-6 0z"/>'],
      ["home", "Home & living", '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9.5h12V10"/><path d="M10 19.5V15h4v4.5"/>'],
      ["other", "Others", '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>']
    ];
    var catSheet = overlay.querySelector('.sheet[data-sheet="category"] .opts');
    if (catSheet && !catSheet.dataset.full) {
      catSheet.dataset.full = "1";
      // 3960:4613: All categories across the top, then two columns of photo-icon tiles
      var CA2 = window.VencoCatArt, ORDER = ["all"].concat(CA2 ? CA2.LIST.filter(function (k) { return k !== "services"; }) : ["groceries", "electronics", "pharmacy", "baby", "drinks", "beauty", "gadgets", "home", "gas", "fashion", "other"]);   // Venco's live categories, then coming soon
      CATS = ORDER.map(function (k) { var c = CATS.filter(function (x) { return x[0] === k; })[0]; return c || [k, CA2 ? CA2.NAMES[k] : k, '<rect x="5" y="7" width="14" height="10" rx="2"/>']; });
      CATS.forEach(function (c) { if (c[0] === "home") c[1] = "Home & Living"; });
      catSheet.innerHTML = CATS.map(function (c) {
        var ic = c[0] === "all" ? '<span class="oi all"><img alt="" src="' + A + '66ff6d3b84d2d755bb59c7ad5d5f1af7f098e7dc.svg" width="20" height="20"></span>' : CA2 ? CA2.small(c[0]).replace('class="ca-sm"', 'class="oi ca-sm"') : '<span class="oi">' + IC(c[2]) + "</span>";
        var soon = CA2 && c[0] !== "all" && CA2.soon(c[0]);   // coming-soon categories are listed but can't be picked
        return '<button class="opt' + (soon ? " soon" : "") + '" type="button" role="radio" data-v="' + c[0] + '"' + (soon ? ' disabled aria-disabled="true"' : "") + ">" + ic + '<span class="ol">' + c[1] + "</span>" + (soon ? '<span class="o-soon">Soon</span>' : "") + "</button>";
      }).join("");
      CATS.forEach(function (c) { SHEET.category.opts[c[0]] = [c[1], ""]; if (!pillIcon[c[0]] && c[0] !== "all") pillIcon[c[0]] = IC(c[2]).replace('width="20" height="20"', 'width="14" height="14"'); });
    }
    var CLOSE_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    overlay.querySelectorAll(".sheet[data-sheet]").forEach(function (sh) {
      var k = sh.getAttribute("data-sheet"), cfg = SHEET[k]; if (!cfg) return;
      var h2 = sh.querySelector("h2"), rule = sh.querySelector(".rule");
      if (h2 && !sh.querySelector(".sh-head")) {
        var head = document.createElement("div"); head.className = "sh-head";
        h2.parentNode.insertBefore(head, h2); head.appendChild(h2);
        head.insertAdjacentHTML("beforeend", '<button type="button" class="sh-x" aria-label="Close">' + CLOSE_X + "</button>");
        if (rule) rule.remove();
      }
      sh.querySelectorAll(".opt").forEach(function (o) {
        var t = cfg.opts[o.getAttribute("data-v")]; if (!t || o.querySelector(".otx")) return;
        var ol = o.querySelector(".ol"); ol.textContent = t[0]; ol.classList.remove("trim");
        var tx = document.createElement("span"); tx.className = "otx"; o.insertBefore(tx, ol); tx.appendChild(ol);
        if (k === "speed") tx.insertAdjacentHTML("beforeend", '<span class="od">' + t[1] + "</span>");
        // "Any speed" gets a clock (any time), next to Swift's speedometer and Scheduled's calendar; the grid read as "all categories"
        if (k === "speed" && o.getAttribute("data-v") === "any") o.querySelector(".oi").innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
      });
    });

    var render = function () {
      ["speed", "category"].forEach(function (kind) {
        var pill = document.querySelector('.pill[data-open="' + kind + '"]');
        var val = state[kind], on = val !== def[kind][0];
        var opt = overlay.querySelector('.sheet[data-sheet="' + kind + '"] .opt[data-v="' + val + '"]');
        pill.classList.toggle("on", on);
        pill.querySelector(".t").textContent = on ? opt.querySelector(".ol").textContent.trim() : def[kind][1];
        var ic = pill.querySelector(".picon");
        ic.innerHTML = on && pillIcon[val] ? pillIcon[val] : "";
        ic.hidden = !ic.innerHTML;
        overlay.querySelectorAll('.sheet[data-sheet="' + kind + '"] .opt').forEach(function (o) {
          o.classList.toggle("sel", o.getAttribute("data-v") === val);
          o.setAttribute("aria-checked", o.getAttribute("data-v") === val);
        });
      });
    };
    var open = function (kind, instant) {
      overlay.classList.toggle("instant", !!instant);
      overlay.querySelectorAll(".sheet").forEach(function (s) { s.classList.toggle("open", s.getAttribute("data-sheet") === kind); });
      overlay.classList.add("open");
      overlay.setAttribute("aria-hidden", "false");
      if (instant) requestAnimationFrame(function () { requestAnimationFrame(function () { overlay.classList.remove("instant"); }); });
    };
    var close = function () {
      overlay.classList.remove("open");
      overlay.setAttribute("aria-hidden", "true");
      overlay.querySelectorAll(".sheet").forEach(function (s) { s.classList.remove("open"); });
    };
    document.querySelectorAll(".pill[data-open]").forEach(function (p) {
      p.addEventListener("click", function () { open(p.getAttribute("data-open")); });
    });
    overlay.querySelector(".backdrop").addEventListener("click", close);
    overlay.querySelectorAll(".sh-x").forEach(function (b) { b.addEventListener("click", close); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    overlay.querySelectorAll(".opt").forEach(function (o) {
      o.addEventListener("click", function () {
        state[o.closest(".sheet").getAttribute("data-sheet")] = o.getAttribute("data-v");
        render();
        close();
        run();
      });
    });
    render();
    if (main.dataset.open) open(main.dataset.open, true);
  }

  // ---- The search (RES-008) ----
  var A2 = B.A, PLUS_SM = A2 + "535642143b51a0400279849d865dc4e586a5c5d1.svg", CLOCK = A2 + "2416faf619862e9fa0a1efb23750d81ab59c4470.svg",
      STAR = A2 + "4f0a977c554dd9239da801180d1f0acdf7507ad2.svg", CHEV = A2 + "f65e9151dbc674b53ce23efc090aa85b22b10334.svg",
      PIN = A2 + "22a9b205b3f3af4ac64c468d959af9b11b654324.svg", RULE = '<span class="rule"><img alt="" src="' + A2 + '59ba75949a10e5a3f1332f80ce424d9879264ae6.svg" width="353" height="1"></span>';
  var STORES = B.stores, C = S.catalog;
  function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[‘’'`]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function words(q) { return norm(q).split(" ").filter(Boolean); }
  function hit(text, ws) { var t = " " + norm(text) + " "; return ws.every(function (w) { return t.indexOf(" " + w) > -1; }); }
  function speedOk(sid) { var sp = B.speed(sid); return state.speed === "quick" ? !!sp.swift : state.speed === "scheduled" ? !!sp.sched : true; }
  function catOk(p) { var CA = window.VencoCatArt; return state.category === "all" || (state.category === "other" ? !MAIN_CATS[p.cat] : CA && CA.KW[state.category] ? CA.match(state.category, p) : p.cat === state.category); }
  // store category labels ("Health & Beauty", "Home & living") as filter keys; a store matches on its main category,
  // any extra categories it picked in the merchant portal, or a product in that category
  var MAIN_CATS = { groceries: 1, pharmacy: 1, beauty: 1, bakery: 1, drinks: 1, electronics: 1, gas: 1, fashion: 1, home: 1, baby: 1, gadgets: 1 };
  // anything outside the main categories (a store's own category such as "Pet supplies", or "Other") counts as Others
  function catKeyOf(label) { var l = String(label || "").toLowerCase().trim(); l = { "health & beauty": "beauty", "home & living": "home", "baby & kids": "baby" }[l] || l; return MAIN_CATS[l] ? l : "other"; }
  function storeCats(sid) { var st = {}; try { st = JSON.parse(localStorage.getItem("venco:m:settings:" + sid)) || {}; } catch (e) {} return [STORES[sid].cat].concat(st.cats || []).map(catKeyOf); }
  function storeCatOk(sid) { return state.category === "all" || storeCats(sid).indexOf(state.category) > -1 || B.ids(function (p) { return p.sid === sid && catOk(p); }).length > 0; }
  function sla(sid) { var sp = B.speed(sid); return state.speed === "scheduled" ? sp.sched : (sp.swift || sp.sched || STORES[sid].time); }
  function rate(sid) { return (+STORES[sid].rating || 0).toFixed(1); }
  function logo(sid) { var L = B.LOGO[sid] || {}, st = STORES[sid]; return '<span class="slogo' + (L.b1 ? " b1" : "") + '"' + (st.logoBg && st.logoBg !== "#fff" ? ' style="background:' + st.logoBg + '"' : "") + '>' + B.logoImg(sid, 48) + '</span>'; }
  // Vendor row: rating, SLA and distance (search-results .srow 73:12144)
  function vendorRow(sid) {
    var st = STORES[sid], km = B.km(sid);
    return '<a class="srow" href="store-profile.html?s=' + sid + '" data-sid="' + sid + '">' + logo(sid) +
      '<span class="sinfo"><span class="stitle g8"><span class="sname trim">' + esc(st.name) + '</span>' +
      (S.isVerified(sid) ? '<span class="verified"><img alt="Verified" src="' + B.VERIFIED + '" width="18" height="18"></span>' : "") + '</span>' +
      '<span class="smeta"><span><span class="ic clock"><img alt="" src="' + CLOCK + '" width="10" height="10"></span><span class="trim">' + esc(sla(sid)) + '</span></span>' +
      (km ? '<i></i><span class="trim">' + km + '</span>' : "") +
      '<i></i><span class="rt"><span class="ic star"><img alt="" src="' + STAR + '"></span><span class="trim">' + rate(sid) + '</span></span></span></span>' +
      '<span class="schev"><img alt="" src="' + CHEV + '" width="7.5" height="13.5"></span></a>';
  }
  // Product card (search-results .pcard) for the browse view
  function pimg(id, max) {
    var p = C[id];
    if (p.box) { var k = Math.min(1, max / Math.max(p.box[0], p.box[1])); return '<span class="pimg" style="width:' + (p.box[0] * k).toFixed(2) + 'px;height:' + (p.box[1] * k).toFixed(2) + 'px;left:50%;top:50%"><img alt="" src="' + S.src(p) + '" style="' + p.crop + '"></span>'; }
    return '<span class="pimg jm" style="width:' + max + 'px;height:' + max + 'px;left:50%;top:50%"><img alt="" loading="lazy" src="' + S.src(p) + '"></span>';
  }
  function addBtn(id) { return '<span class="add sm" role="button" aria-label="Add ' + esc(C[id].name) + ' to cart" style="right:4.91px"><img alt="" src="' + PLUS_SM + '" width="16.1538" height="16.1538"></span>'; }
  function pcard(id) {
    var p = C[id], out = S.stockOf(id) === "out", low = S.stockOf(id) === "low";
    return '<a class="pcard' + (out ? " vb-out" : "") + '" href="' + (out ? "product-out-of-stock.html?p=" : "product.html?p=") + encodeURIComponent(id) + '" data-product="' + esc(id) + '">' +
      '<span class="ppic">' + pimg(id, 112) + (out ? B.notifyBtn(id, "sm") : addBtn(id)) + (low ? '<span class="pgone">ALMOST GONE</span>' : "") + '</span>' +
      '<span class="ptext"><span class="pname"><span>' + esc(p.name) + '</span></span><span class="pprice trim">' + (S.priceRange && S.priceRange(id) ? "From " + S.naira(S.priceRange(id).lo) : S.naira(p.price)) + (!(S.priceRange && S.priceRange(id)) && p.saleId && p.dealWas > p.price ? ' <s style="color:#9a9a9a;font-weight:500">' + S.naira(p.dealWas) + "</s>" : "") + '</span></span></a>';
  }
  // Item group: one product name, every store selling it, cheapest first (rating, price, distance)
  function itemGroup(g) {
    var first = g.ids[0], n = g.ids.length;
    function lo(id) { var r = S.priceRange && S.priceRange(id); return r ? r.lo : C[id].price; }   // variants at different prices: the cheapest one
    return '<section class="igroup"><div class="ihead"><span class="ithumb">' + pimg(first, 44) + '</span>' +
      '<span class="itxt"><b>' + esc(C[first].name) + '</b><small>' + n + (n === 1 ? " store" : " stores") + ' · from ' + S.naira(Math.min.apply(null, g.ids.map(lo))) + '</small></span></div>' +
      '<div class="ioffers">' + g.ids.map(function (id, i) {
        var p = C[id], sid = p.sid, out = S.stockOf(id) === "out", low = S.stockOf(id) === "low";
        return '<a class="ioffer' + (out ? " vb-out" : "") + '" href="' + (out ? "product-out-of-stock.html?p=" : "product.html?p=") + encodeURIComponent(id) + '" data-product="' + esc(id) + '">' + logo(sid) +
          '<span class="oinfo"><span class="oname trim">' + esc(STORES[sid].name) + '</span>' +
          '<span class="smeta"><span class="rt"><span class="ic star"><img alt="" src="' + STAR + '"></span><span class="trim">' + rate(sid) + '</span></span>' +
          '<i></i><span><span class="ic clock"><img alt="" src="' + CLOCK + '" width="10" height="10"></span><span class="trim">' + esc(sla(sid)) + '</span></span>' +
          '</span></span>' +
          '<span class="ocol"><span class="oprice trim">' + (S.priceRange && S.priceRange(id) ? "From " + S.naira(lo(id)) : S.naira(p.price)) + '</span>' + (i === 0 && n > 1 && !out && p.price < C[g.ids[1]].price ? '<em class="best">Best price</em>' : "") + (low ? '<span class="olow">Almost gone</span>' : "") + '</span>' + (out ? B.notifyBtn(id, "inline") : '<span class="add sm oadd" role="button" aria-label="Add ' + esc(p.name) + ' from ' + esc(STORES[sid].short) + '"><img alt="" src="' + PLUS_SM + '" width="16.1538" height="16.1538"></span>') + '</a>';
      }).join("") + '</div></section>';
  }
  function heading(t, n) { return '<div class="ghead"><h2 class="trim">' + esc(t) + '</h2><span class="trim">' + n + '</span></div>'; }
  var CATLINKS = [["groceries", "Groceries"], ["pharmacy", "Pharmacy"], ["electronics", "Electronics"]];
  function noResult(q) {
    // 31:8518: lime tile with a plain magnifier; no category shortcuts in the frame
    return '<div class="noresult inline" role="status"><div class="nr-badge" aria-hidden="true"><span class="wave"><img alt="" src="' + A2 + 'd1ed17bb62939482ae3b0e901e258487522d6f25.svg" width="86.5304" height="102.649"></span>' +
      '<span class="disc"><img class="mag" alt="" src="' + A2 + 'b1c56a55f3c800872dc9957fcb720dab68fecfaf.svg" width="20" height="20"></span></div>' +
      '<div class="nr-copy"><h1 class="trim">No result for “' + esc(q) + '”</h1><p class="trim">Check the spelling, or try a broader word.</p></div></div>';
  }
  function run() {
    if (!rbody) return;
    var q = (input && input.value || "").trim(), ws = words(q), html = "";
    try { history.replaceState(null, "", location.pathname + (catView ? "?c=" + state.category + (state.speed !== "any" ? "&speed=" + state.speed : "") : q ? "?q=" + encodeURIComponent(q) : "")); } catch (e) {}
    document.querySelectorAll("[data-q-echo]").forEach(function (el) { el.textContent = q; });
    var sids = B.visibleStores(function (st, k) { return speedOk(k); }), note = B.emptyEstate() || B.cityNote();
    var dist = function (k) { var d = S.storeDistance(k); return d == null ? 99 : d; };
    if (!ws.length) {
      // No query (the Figma results frames): every store that delivers here, with a few of its products
      sids = sids.filter(storeCatOk).sort(function (a, b) { return dist(a) - dist(b); });
      if (catView) sids = sids.filter(function (k) { return B.ids(function (p) { return p.sid === k && catOk(p); }).length > 0; });   // a category page lists stores with products in it
      var groups = catView ? sids : sids.slice(0, 3), rest = catView ? [] : sids.slice(3);
      html = groups.map(function (k) {
        var its = B.ids(function (p) { return p.sid === k && catOk(p); }).slice(0, catView ? 8 : 3);
        return (catView && groups.indexOf(k) === 3 && promoRail ? "<!--ads-->" : "") + '<section class="rgroup">' + vendorRow(k) + (its.length ? '<div class="rail prail">' + its.map(pcard).join("") + '</div>' : "") + '</section>';
      }).join("") + (promoRail && !(catView && groups.length > 3) ? "<!--ads-->" : "") + (rest.length ? '<section class="slist">' + rest.map(function (k) { return RULE + vendorRow(k); }).join("") + '</section>' : "");
      if (!sids.length) html = '<p class="vb-none"><b>No stores match</b>Try another delivery speed or category.</p>';
      if (catView && window.VencoCatArt && VencoCatArt.soon(state.category)) html = '<p class="vb-none"><b>Coming soon</b>' + esc((B.CATS[state.category] || VencoCatArt.NAMES[state.category] || "This category")) + ' isn’t on Venco yet. Explore the other categories for now.</p>';   // not one of Venco's live categories
    } else {
      var vend = sids.filter(function (k) { return storeCatOk(k) && (hit(STORES[k].name, ws) || hit(STORES[k].short, ws)); }).sort(function (a, b) { return dist(a) - dist(b); });
      var byName = {}, order = [];
      B.ids(function (p) { return sids.indexOf(p.sid) > -1 && catOk(p) && hit(p.name, ws); }).forEach(function (id) {
        var k = norm(C[id].name); if (!byName[k]) { byName[k] = { ids: [] }; order.push(k); } byName[k].ids.push(id);
      });
      var items = order.map(function (k) {
        var g = byName[k]; g.ids.sort(function (a, b) { return (S.stockOf(a) === "out") - (S.stockOf(b) === "out") || C[a].price - C[b].price || dist(C[a].sid) - dist(C[b].sid); }); return g;
      }).sort(function (a, b) { return b.ids.length - a.ids.length; });
      if (vend.length) html += '<section class="rgroup vgroup">' + heading("Stores", vend.length) + '<div class="slist">' + vend.map(function (k, i) { return (i ? RULE : "") + vendorRow(k); }).join("") + '</div></section>';
      if (items.length) html += '<section class="rgroup">' + heading("Items", items.length) + items.map(itemGroup).join("") + '</section>';
      if (!vend.length && !items.length) {
        // 3653:5468: the word matches something nearby, just not with these filters → "No stores match"
        var anyHit = B.visibleStores().some(function (k) { return hit(STORES[k].name, ws); }) || B.ids(function (p) { return B.visible(p.sid) && hit(p.name, ws); }).length > 0;
        html = anyHit ? '<p class="vb-none"><b>No stores match</b>Try another delivery speed or category.</p>' : noResult(q);
      }
      else if (promoRail) html += "<!--ads-->";
    }
    rbody.innerHTML = (note ? note : "") + html;
    var slot = [].filter.call(rbody.childNodes, function (n) { return n.nodeType === 8 && n.nodeValue === "ads"; })[0];
    if (slot && promoRail) rbody.replaceChild(promoRail, slot);
    if (document.readyState !== "loading") B.redecorate();   // closed stores (js/store.js)
  }
  if (rbody) {
    run();
    document.addEventListener("estate:change", run);
    document.addEventListener("closed:change", function () { setTimeout(run, 0); });
  }
})();
