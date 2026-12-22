// Venco Support sheet (Figma 18:5775 over Help & Support, 25:6164 over the dark variant).
// "Send to support" files a ticket the Venco team sees in the Admin portal's Support inbox (admin/support.html):
// it goes straight into venco:a:tickets when the inbox exists, else waits in venco:r:support-pending until Admin opens.
(function () {
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function file(text) {
    var o = (window.VencoStore && VencoStore.orders && VencoStore.orders()) || [], live = o.filter(function (x) { return ["new", "accepted", "packed", "rider_assigned", "on_the_way"].indexOf(x.status) > -1; })[0];
    var t = { id: "TCK-" + (8900 + Math.floor(Math.random() * 99)), from: "resident", name: (live && live.customer && live.customer.name) || "Samuel Okafor",
      subject: text.length > 60 ? text.slice(0, 57).trim() + "…" : text, text: text, status: "open", priority: "normal", at: Date.now(), assignee: null, thread: [],
      order: live ? live.id : null, source: "Resident App" };
    var inbox = read("venco:a:tickets", null);
    if (inbox) { inbox.unshift(t); write("venco:a:tickets", inbox); }
    else { var p = read("venco:r:support-pending", []); p.unshift(t); write("venco:r:support-pending", p); }
    return t;
  }
  document.querySelectorAll(".sheet-sp form").forEach(function (form) {
    var sheet = form.closest(".sheet-sp"), field = form.querySelector("textarea"), sent = form.querySelector(".sent");
    field.addEventListener("input", function () { sheet.classList.remove("is-sent"); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = field.value.trim(); if (!v) { field.focus(); return; }
      var t = file(v); field.value = "";
      if (sent) sent.textContent = "Thanks, we got it (" + t.id + "). We’ll reply within 24 hours.";
      sheet.classList.add("is-sent");
    });
  });
  // in-page sheet on Help & Support: [data-open-support] opens it, the scrim / Esc close it
  var wrap = document.querySelector(".sp-sheet");
  if (wrap) {
    var main = document.querySelector("main.screen"), base = main.getAttribute("data-node-id");
    function open(e) { if (e) e.preventDefault(); wrap.hidden = false; main.setAttribute("data-node-id", "18:5775"); setTimeout(function () { wrap.querySelector("textarea").focus(); }, 60); }
    function close() { wrap.hidden = true; main.setAttribute("data-node-id", base); wrap.querySelector(".sheet-sp").classList.remove("is-sent"); }
    document.querySelectorAll("[data-open-support]").forEach(function (b) { b.addEventListener("click", open); });
    wrap.querySelector(".dim").addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !wrap.hidden) close(); });
    if (/[?&]chat=1/.test(location.search)) open();
  }
})();
