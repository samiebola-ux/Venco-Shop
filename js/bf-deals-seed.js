/* Black Friday deals (Figma 5572:8649 / 5098:7885 / 5572:8909, 29 Nov 2026).
   The campaign is a merchant item sale ("discount" kind) in each store's promotions list, so js/store.js prices it
   like any other sale: while it is live the cart charges the deal price and keeps the normal price as dealWas.
   Load this BEFORE js/store.js (screens/bf-deals.html, store-profile.html). It only adds or refreshes the
   "sale-black-friday" entry and never touches the store's other promotions. A store with no saved list yet gets
   the same starting offers the merchant portal seeds (merchant/js/merchant.js promos()), so checkout codes and
   automatic discounts stay as they were.
   Window: ends 14:32:10 after the resident first opens it; once it has ended the next visit starts a new one. */
(function () {
  // Black Friday is local-only for now (29 Nov 2026): not on the public Vercel link. There we only remove a campaign an
  // earlier visit seeded, so no Black Friday prices, chips or rows linger in that viewer's data.
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    window.VENCO_BF = null;
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var k = localStorage.key(i); if (!/^venco:m:promos:/.test(k)) continue;
        var l = JSON.parse(localStorage.getItem(k));
        if (Array.isArray(l) && l.some(function (p) { return p && p.id === "sale-black-friday"; })) localStorage.setItem(k, JSON.stringify(l.filter(function (p) { return !p || p.id !== "sale-black-friday"; })));
      }
    } catch (e) {}
    return;
  }
  var ID = "sale-black-friday", NAME = "Black Friday", AT = "venco:r:bf:at", RUN = 14 * 36e5 + 32 * 6e4 + 10e3;
  // real catalogue items (store id → item id → % off); none of them is in VENCO_FLASH or a live demo sale
  var DEALS = {
    unilever:  { peps: 20, rexm: 20, vas: 20, "j-unilever-6": 10 },                        // PricePally
    medplus:   { "j-pharmacy-1": 25, "j-pharmacy-5": 20, tegr: 15, "j-beauty-5": 10 },      // Medplus Pharmacy
    nestle:    { "j-nestle-4": 20, "j-nestle-3": 15, "j-nestle-1": 10 },                    // Feegor
    westcoast: { "j-westcoast-5": 12, "j-westcoast-3": 10, "j-westcoast-1": 8 }             // Techobra
  };
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var now = Date.now(), at = +read(AT, 0) || 0;
  if (!at || now >= at + RUN) { at = now; write(AT, at); }
  var starts = at - 60 * 6e4, ends = at + RUN;
  Object.keys(DEALS).forEach(function (sid) {
    var key = "venco:m:promos:" + sid, list = read(key, null);
    if (!Array.isArray(list)) list = [
      { id: "pr1", type: "code", name: "WELCOME10", title: "10% off first order", value: 10, kind: "percent", min: 3000, uses: 42, limit: 200, active: true, ends: now + 20 * 864e5 },
      { id: "pr2", type: "discount", name: "Weekend Toiletries", title: "₦300 off toiletries", value: 300, kind: "amount", min: 0, uses: 18, limit: 0, active: true, ends: now + 3 * 864e5 },
      { id: "pr3", type: "ad", name: "Home banner · Doorstep", title: "Sponsored banner on the Resident App home", budget: 25000, spent: 16450, impressions: 12840, clicks: 611, active: true, ends: now + 9 * 864e5 },
      { id: "pr4", type: "code", name: "PARKVIEW5", title: "5% off for Parkview residents", value: 5, kind: "percent", min: 0, uses: 96, limit: 100, active: false, ends: now - 2 * 864e5 }
    ];
    var cur = list.filter(function (p) { return p && p.id === ID; })[0];
    if (cur && cur.ends === ends) return;   // this window is already there (a merchant pause or edit in the portal stands)
    var items = Object.keys(DEALS[sid]).map(function (id) { return { id: id, mode: "percent", value: DEALS[sid][id], qty: 0, sold: 0 }; });
    var sale = { id: ID, type: "sale", kind: "discount", name: NAME, active: true, starts: starts, ends: ends, campaign: "black-friday", items: items };
    if (cur) list[list.indexOf(cur)] = sale; else list.push(sale);
    write(key, list);
  });
  window.VENCO_BF = { id: ID, name: NAME, starts: starts, ends: ends, deals: DEALS };
})();
