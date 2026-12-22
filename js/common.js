// Shared chrome for every screen: fills <div class="status-bar"></div> with the
// Figma "Status Bar" instance (dark variant) so each page only places the slot.
(function () {
  var A = document.currentScript.src.replace(/js\/common\.js.*$/, "assets/figma/");
  var bar =
    '<div class="sb-time"><img alt="9:41" src="' + A + '2bebf8efc44a6982f41b0353dcda984bd4cc44ca.svg" width="34.584" height="15.72"></div>' +
    '<div class="sb-icons">' +
      '<img alt="" src="' + A + '325785e96676eb26f07f2f562d32e0d6f3066f4d.svg" width="20.96" height="14.672">' +
      '<img alt="" src="' + A + 'dc9fbc01c78351bb9ecae4eb00a428f83510dbc5.svg" width="16.768" height="14.672">' +
      '<img alt="" src="' + A + 'a8445e4e6676cc7fbf289fec82e4e63feab420a9.svg" width="26.2" height="12.576">' +
    '</div>' +
    '<img class="sb-indicator" alt="" src="' + A + '98116a9e50f567ed6cf60b6eeeec15738e86388c.svg" width="6.288" height="6.288">';
  document.querySelectorAll(".status-bar:empty").forEach(function (el) {
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = bar;
  });
})();

/* Venco Admin → Platform settings → Resident App notice (venco:a:settings.maintenance): when it's on, the Resident App
   home shows the message as a banner under the header. Nothing shows when it's off or empty. */
(function () {
  var home = document.querySelector("main.screen.home"); if (!home) return;
  var m; try { m = (JSON.parse(localStorage.getItem("venco:a:settings")) || {}).maintenance; } catch (e) { m = null; }
  if (!m || !m.on || !m.message) return;
  var warn = m.tone === "warn", b = document.createElement("div");
  b.setAttribute("role", "status");
  b.style.cssText = "display:flex;gap:8px;align-items:flex-start;margin:8px 16px 0;padding:10px 12px;border-radius:12px;font:500 12.5px/1.4 Inter,system-ui,sans-serif;" + (warn ? "background:#fff2e6;color:#cc5208" : "background:#e8f1fd;color:#1a60b8");
  b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="flex:none;margin-top:1px" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><span></span>';
  b.querySelector("span").textContent = m.message;
  var top = home.querySelector("header.top"); if (top) top.insertAdjacentElement("afterend", b); else home.insertBefore(b, home.firstChild);
})();
