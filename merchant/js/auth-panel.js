// Venco Merchant · shared photo panel (sign-in and onboarding). Renders into <aside class="auth-art" data-panel>:
// four vendor photos that crossfade every 6 s, each with its own copy and a couple of floating portal cards
// (sample data). Dots jump to a photo; auto-play is off for reduced motion. Styles: css/auth-panel.css.
// A page can pin its own copy (onboarding's completion/reapply modes) by setting window.OB_FIXED_COPY = true.
(function () {
  var host = document.querySelector(".auth-art[data-panel]"); if (!host) return;
  var PHOTOS = [["ob-market.jpg", "50% 30%"], ["ob-pharmacist.jpg", "45% 50%"], ["ob-shop.jpg", "50% 40%"], ["ob-fashion.jpg", "50% 35%"]];
  host.innerHTML = '<div class="ob-card"><a class="ob-brand" href="index.html" aria-label="Venco Merchant"><img src="../assets/new/venco-logo.png" alt="Venco"><span>Merchant</span></a>' + PHOTOS.map(function (p, k) { return '<img class="ob-slide' + (k ? "" : " on") + '" src="../assets/new/' + p[0] + '" alt=""' + (k ? ' loading="lazy"' : "") + ' style="object-position:' + p[1] + '">'; }).join("") +
    '<div class="ob-ui" aria-hidden="true"></div><div class="ob-copy"><span class="eyebrow"></span><h2></h2><p></p><div class="ob-dots" aria-label="Photos"></div></div></div>';

  var sl = [].slice.call(document.querySelectorAll(".ob-slide")), box = document.querySelector(".ob-dots"), i = 0, t;
  var I = function (n) { return window.VM ? VM.icon(n) : ""; };
  // one set of portal cards per photo (sample data, for illustration)
  var COPY = [
    ["Venco for merchants", "Open your store to every <em>estate</em> in Lagos.", "New orders pop up the moment residents check out."],
    ["Next-day payouts", "Get paid the day <em>after</em> every sale.", "Settlements land in your bank automatically. Nothing to withdraw."],
    ["Stock and reviews", "Know what’s running <em>low</em>, early.", "Restock alerts and resident reviews, all in one place."],
    ["Insights", "Watch your store <em>grow</em>.", "Sales, best sellers and busy hours at a glance."]
  ];
  var cp = document.querySelector(".ob-copy"), ey = cp.querySelector(".eyebrow"), h2 = cp.querySelector("h2"), pp = cp.querySelector("p");
  ey.textContent = COPY[0][0]; h2.innerHTML = COPY[0][1]; pp.textContent = COPY[0][2];
  function copy(n) {
    if (window.OB_FIXED_COPY || !COPY[n]) return;
    cp.classList.add("swap");
    setTimeout(function () { ey.textContent = COPY[n][0]; h2.innerHTML = COPY[n][1]; pp.textContent = COPY[n][2]; cp.classList.remove("swap"); fit(); }, 220);
  }
  // one tidy stack per photo: cards share a width, left/right edges and a 12px gap, anchored clear of faces
  var POS = ["top:96px;right:22px;width:248px", "top:96px;left:24px;width:262px", "top:96px;left:22px;width:210px", "top:52%;right:22px;width:240px"];
  var UI = [
    '<div class="ob-w"><div class="hd"><i class="dot"></i>New order<span class="tm">Just now</span></div><div class="row"><span class="ic">' + I("orders") + '</span><span><b>VE-02143</b><small>4 items</small></span><span class="amt">₦12,800</span></div><div class="acts"><span>Decline</span><span class="pr">Accept</span></div></div>' +
      '<div class="ob-w sm"><div class="row"><span class="ic">' + I("bike") + '</span><span><b>Swift delivery</b><small>Rider on the way</small></span></div></div>',
    '<div class="ob-w st"><div class="st-h"><span>Next settlement</span><span class="st-when">' + I("clock") + 'Tomorrow, 9am</span></div>' +
      '<div class="st-amt">₦84,249</div><div class="st-sub">After Venco’s commission</div>' +
      '<div class="st-bank"><span class="st-logo">GT</span><span class="st-acct"><b>GTBank</b><small>•••• 4821</small></span><span class="st-auto">' + I("check") + 'Auto-paid</span></div></div>',
    '<div class="ob-w"><div class="hd">Low stock</div><div class="row"><span class="ic">' + I("box") + '</span><span><b>Peak Milk 400g</b><small>2 left · 5 waiting</small></span></div><div class="acts"><span class="pr">Restock</span></div></div>' +
      '<div class="ob-w sm"><div class="row"><span class="ic"><span class="star">★</span></span><span><b>4.8 rating</b><small>128 reviews</small></span></div></div>',
    '<div class="ob-w"><div class="hd">Today’s sales</div><span class="big">₦418,795<span class="up">↑ 32%</span></span><div class="bars"><i style="height:38%"></i><i style="height:52%"></i><i style="height:44%"></i><i style="height:70%"></i><i style="height:58%"></i><i style="height:86%"></i><i class="hi" style="height:100%"></i></div></div>'
  ];
  var ui = document.querySelector(".ob-ui");
  ui.innerHTML = sl.map(function (x, k) { return '<div class="ob-g' + (k ? "" : " on") + '"><div class="ob-stack" style="' + (POS[k] || "") + '">' + (UI[k] || "") + "</div></div>"; }).join("");
  var groups = [].slice.call(ui.children);
  // keep every card clear of the headline block at any window size: lift a card that would run into it
  function fit() {
    var card = host.querySelector(".ob-card").getBoundingClientRect(), copyTop = cp.getBoundingClientRect().top - card.top, floor = copyTop - 18;
    [].forEach.call(ui.querySelectorAll(".ob-stack"), function (w) {
      w.style.marginTop = "0px";
      var top = w.offsetTop, h = w.getBoundingClientRect().height;   // scaled height (the stack is scaled down at 1180px and below)
      if (top + h > floor) w.style.marginTop = Math.max(84 - top, floor - h - top) + "px";
    });
  }
  window.OB_FIT = fit;   // a page that rewrites the copy (onboarding's fixed copy) calls this afterwards
  window.addEventListener("resize", fit); setTimeout(fit, 60); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  box.innerHTML = sl.map(function (x, k) { return '<button type="button"' + (k ? "" : ' class="on"') + ' aria-label="Photo ' + (k + 1) + '"></button>'; }).join("");
  var dots = [].slice.call(box.querySelectorAll("button"));
  function show(n) { i = n; sl.forEach(function (x, k) { x.classList.toggle("on", k === n); }); dots.forEach(function (d, k) { d.classList.toggle("on", k === n); }); groups.forEach(function (g, k) { g.classList.toggle("on", k === n); }); copy(n); }
  function go() { clearInterval(t); if (!matchMedia("(prefers-reduced-motion: reduce)").matches) t = setInterval(function () { if (host.offsetParent !== null) show((i + 1) % sl.length); }, 6000); }
  dots.forEach(function (d, k) { d.addEventListener("click", function () { show(k); go(); }); });
  go();
})();
