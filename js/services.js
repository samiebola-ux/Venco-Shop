// Services on the marketplace (resident side only for now): Cleaning, Laundry, Fumigation, Gardening, Cooking, AC repair (last three added 1 Dec 2026).
// Providers, their services and prices live here; bookings are saved in localStorage "venco:bookings".
// Booking rules: book from tomorrow, pay upfront, Venco holds the money until the resident confirms the job is done
// (or 24 hrs after it ends), free cancel / reschedule until 24 hrs before the start, 20% fee after that.
// A gate pass for the pro is created with every booking (same idea as the order gate code).
// Load after js/store.js. Pages: services, service-provider, service-book, service-pay, booking (+ orders hub cards).
(function () {
  var S = window.VencoStore;
  var KEY = "venco:bookings", DRAFT = "venco:r:svc-draft";
  var FEE = 800;                 // Venco service fee per booking (same as orders)
  var FREE_HRS = 24, LATE_FEE = 0.2;

  /* ---------- categories ---------- */
  var CATS = {
    cleaning: { name: "Cleaning", bg: "#e1f6f3", blurb: "Regular, deep and move-out cleans",
      art: '<path d="M17 15h10v4H17z" fill="#0f6e64"/><path d="M19 9h9l3 3h-4v3h-8z" fill="#14897c"/><path d="M31 12l4-2M31 13.5h4.5M31 15l4 2" stroke="#14897c" stroke-width="1.8" stroke-linecap="round"/><path d="M15 23a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v14a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z" fill="#2bb3a3"/><rect x="17.5" y="26" width="9" height="7" rx="1.5" fill="#fff" opacity=".85"/><path d="M36 26l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9zM9.5 15l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="#f5b700"/>' },
    laundry: { name: "Laundry", bg: "#e3effb", blurb: "Picked up and brought back",
      art: '<rect x="11" y="8" width="26" height="32" rx="4" fill="#2f7fc1"/><rect x="11" y="8" width="26" height="7" rx="3" fill="#1d5a8f"/><circle cx="16" cy="11.5" r="1.4" fill="#9cc8ee"/><circle cx="20.5" cy="11.5" r="1.4" fill="#9cc8ee"/><circle cx="24" cy="27" r="9" fill="#cfe3f6"/><path d="M15.5 28.5c2.5-1.8 4.6 1.8 8.5 0s6-1.8 8.5 0a8.5 8.5 0 0 1-17 0z" fill="#5aa7e6"/><circle cx="24" cy="27" r="9" stroke="#fff" stroke-width="2"/>' },
    fumigation: { name: "Fumigation", bg: "#fdeedd", blurb: "Pests, termites and rodents",
      art: '<rect x="12" y="15" width="16" height="23" rx="5" fill="#e4821c"/><rect x="16" y="11" width="8" height="5" rx="1.5" fill="#a55a10"/><path d="M15 23h10" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".75"/><path d="M28 21c5 0 6-3 6-6" stroke="#a55a10" stroke-width="2.4" stroke-linecap="round"/><path d="M34 15l3-1.5" stroke="#a55a10" stroke-width="2.6" stroke-linecap="round"/><circle cx="40" cy="11" r="1.3" fill="#f2b56b"/><circle cx="41.5" cy="15" r="1.1" fill="#f2b56b"/><circle cx="39" cy="18" r="1" fill="#f2b56b"/>' }
,
    gardening: { name: "Gardening", bg: "#e6f5dc", blurb: "Lawns, hedges and planting",
      art: '<path d="M16 30h16l-2 10H18z" fill="#b8673a"/><rect x="14.5" y="27" width="19" height="4" rx="1.5" fill="#d17d4a"/><path d="M24 27V17" stroke="#3f8a2f" stroke-width="2.2" stroke-linecap="round"/><path d="M24 20c-6 0-9-4-9-9 6 0 9 4 9 9z" fill="#5fb341"/><path d="M24 17c5 0 8-3.5 8-8-5 0-8 3.5-8 8z" fill="#7cc95c"/><path d="M24 24c-4 0-6.5-2.5-6.5-6 4 0 6.5 2.5 6.5 6z" fill="#3f8a2f"/>' },
    cooking: { name: "Cooking", bg: "#fff2d6", blurb: "Home chefs and small events",
      art: '<path d="M13 24h22v9a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5z" fill="#d9572b"/><rect x="11" y="22" width="26" height="4" rx="2" fill="#a83f1c"/><path d="M8 27h5M35 27h5" stroke="#a83f1c" stroke-width="2.4" stroke-linecap="round"/><path d="M19 18c0-2 2-2 2-4M24 18c0-2 2-2 2-4M29 18c0-2 2-2 2-4" stroke="#f0a35e" stroke-width="2" stroke-linecap="round"/>' },
    ac: { name: "AC repair", bg: "#e4f1fb", blurb: "Servicing, gas and repairs",
      art: '<rect x="8" y="12" width="32" height="14" rx="3" fill="#ffffff" stroke="#2f7fc1" stroke-width="2"/><path d="M12 21h24" stroke="#9cc8ee" stroke-width="2" stroke-linecap="round"/><circle cx="34" cy="16.5" r="1.3" fill="#36b37e"/><path d="M17 30v8M24 30v10M31 30v8" stroke="#5aa7e6" stroke-width="2.2" stroke-linecap="round"/><path d="M24 33l-2.5-2M24 33l2.5-2M24 37l-2.5 2M24 37l2.5 2" stroke="#5aa7e6" stroke-width="1.6" stroke-linecap="round"/>' }
  };

  /* ---------- providers ---------- */
  var ADDONS_CLEAN = [
    { id: "fridge", name: "Inside the fridge", price: 5000 },
    { id: "oven", name: "Inside the oven", price: 5000 },
    { id: "windows", name: "Windows, inside", price: 8000 },
    { id: "balcony", name: "Balcony or terrace", price: 4000 }
  ];
  var EXPRESS = [{ id: "express", name: "Express, back in 24 hrs", pct: 50 }];
  var WASH_IRON = [
    { id: "shirt", name: "Shirt or blouse", price: 1200 }, { id: "trouser", name: "Trousers or skirt", price: 1200 },
    { id: "native", name: "Native wear", price: 2500 }, { id: "dress", name: "Dress", price: 2000 },
    { id: "sheets", name: "Bedsheet set", price: 3500 }, { id: "duvet", name: "Duvet", price: 7000 }
  ];
  var DRY = [
    { id: "suit", name: "Suit, 2 piece", price: 6000 }, { id: "agbada", name: "Agbada", price: 8000 },
    { id: "gown", name: "Evening dress", price: 4500 }, { id: "blazer", name: "Blazer", price: 4000 }
  ];
  function rooms(base, per) { return { type: "rooms", label: "Bedrooms", hint: "Living room, kitchen and bathrooms are included.", min: 1, max: 6, base: base, per: per, title: "Home size", unit: ["bedroom", "bedrooms"], extra: "extra bedroom" }; }
  // the same stepper pricing for other services: first unit at base, each extra at per
  function sized(o) { return Object.assign({ type: "rooms", min: 1, max: 6 }, o); }
  var GARDEN = function (base, per) { return sized({ label: "Garden size", hint: "1 is a small front garden. Add one for each extra plot or backyard.", title: "Garden size", unit: ["plot", "plots"], extra: "extra plot", base: base, per: per, max: 4 }); };
  var GUESTS = function (base, per, min, max) { return sized({ label: "People", hint: "Everyone the chef is cooking for, including you.", title: "How many people?", unit: ["person", "people"], extra: "extra person", base: base, per: per, min: min || 1, max: max || 12, firstAll: true }); };
  var AC_ITEMS = [
    { id: "split", name: "Split unit, servicing", price: 12000 }, { id: "window", name: "Window unit, servicing", price: 9000 },
    { id: "standing", name: "Standing unit, servicing", price: 18000 }, { id: "gas", name: "Gas top-up (R410a)", price: 25000 }
  ];
  var ADDONS_GARDEN = [{ id: "waste", name: "Take away garden waste", price: 5000 }, { id: "weed", name: "Weed the paths and paving", price: 4000 }];
  var ADDONS_COOK = [{ id: "shop", name: "Chef buys the groceries (paid back at cost)", price: 3000 }, { id: "clean", name: "Kitchen clean-up after", price: 5000 }];
  var SLOTS_GARDEN = [[7, 0], [9, 0], [14, 0]], SLOTS_COOK = [[9, 0], [12, 0], [16, 0]];
  var SLOTS_JOB = [[8, 0], [10, 0], [13, 0], [15, 0]], SLOTS_FUM = [[9, 0], [12, 0], [15, 0]], SLOTS_PICK = [[8, 10], [12, 14], [16, 18]];

  var PROVIDERS = {
    sparkle: {
      name: "Sparkle & Shine Cleaning", short: "Sparkle & Shine", ini: "SS", color: "#0f6e64", cats: ["cleaning"], rating: 4.8, reviews: 212, jobs: 640, since: 2019,
      pro: { name: "Ada Okafor", phone: "0803 412 7781", role: "cleaner" }, confirm: "Usually confirms in 30 min",
      about: "Trained, uniformed cleaners who bring their own supplies and equipment.",
      services: [
        { id: "standard", cat: "cleaning", name: "Standard cleaning", desc: "Dusting, sweeping, mopping, kitchen and bathrooms wiped down.", dur: "3 to 4 hrs", hrs: 4, price: rooms(20000, 6000), addons: ADDONS_CLEAN, slots: SLOTS_JOB },
        { id: "deep", cat: "cleaning", name: "Deep cleaning", desc: "Every corner, inside cupboards, tiles scrubbed and behind appliances.", dur: "5 to 7 hrs", hrs: 7, price: rooms(45000, 12000), addons: ADDONS_CLEAN, slots: SLOTS_JOB.slice(0, 2) },
        { id: "move", cat: "cleaning", name: "Move-in or move-out", desc: "An empty home cleaned top to bottom, ready for keys.", dur: "6 to 8 hrs", hrs: 8, price: rooms(60000, 15000), addons: ADDONS_CLEAN.slice(2), slots: SLOTS_JOB.slice(0, 1) }
      ],
      reviews_: [["Funmi A.", 5, "Spotless kitchen, and they were done before time."], ["Chidi O.", 5, "Booked a deep clean after a party. Worth it."], ["Halima S.", 4, "Very good. Came 20 mins late but called ahead."]]
    },
    tidynest: {
      name: "TidyNest Home Services", short: "TidyNest", ini: "TN", color: "#6d4bc3", cats: ["cleaning", "fumigation"], rating: 4.6, reviews: 98, jobs: 310, since: 2021,
      pro: { name: "Grace Bassey", phone: "0812 550 3094", role: "cleaner" }, confirm: "Usually confirms in 1 hr",
      about: "Cleaning and pest control from one team. Popular for monthly cleans.",
      services: [
        { id: "standard", cat: "cleaning", name: "Standard cleaning", desc: "Sweeping, mopping, dusting, kitchen and bathrooms.", dur: "3 to 4 hrs", hrs: 4, price: rooms(18000, 5500), addons: ADDONS_CLEAN, slots: SLOTS_JOB },
        { id: "deep", cat: "cleaning", name: "Deep cleaning", desc: "Detailed clean including cupboards, grout and appliances.", dur: "5 to 7 hrs", hrs: 7, price: rooms(40000, 11000), addons: ADDONS_CLEAN, slots: SLOTS_JOB.slice(0, 2) },
        { id: "general", cat: "fumigation", name: "General pest control", desc: "Cockroaches, ants, bedbugs and mosquitoes.", dur: "2 to 3 hrs", hrs: 3, price: rooms(30000, 7000), slots: SLOTS_FUM, prep: true }
      ],
      reviews_: [["Bisi K.", 5, "Same team every month. Always neat."], ["Tolu M.", 4, "Fumigation worked, no roaches since."]]
    },
    freshfold: {
      name: "FreshFold Laundry", short: "FreshFold", ini: "FF", color: "#1d5a8f", cats: ["laundry"], rating: 4.7, reviews: 305, jobs: 1820, since: 2018,
      pro: { name: "Tunde Ajayi", phone: "0706 221 9043", role: "pickup rider" }, confirm: "Usually confirms in 15 min",
      about: "Free pickup and drop-off. Clothes back in 48 hrs, folded or on hangers.",
      services: [
        { id: "fold", cat: "laundry", name: "Wash and fold", desc: "Washed, dried and folded. Up to 6 kg per bag.", dur: "Back in 48 hrs", hrs: 0, price: { type: "bags", label: "Bags", hint: "One bag is about 15 shirts or 2 bedsheet sets.", min: 1, max: 8, each: 8500 }, addons: EXPRESS, slots: SLOTS_PICK, pickup: true },
        { id: "iron", cat: "laundry", name: "Wash and iron", desc: "Washed, ironed and returned on hangers.", dur: "Back in 48 hrs", hrs: 0, price: { type: "items", items: WASH_IRON }, addons: EXPRESS, slots: SLOTS_PICK, pickup: true },
        { id: "dry", cat: "laundry", name: "Dry cleaning", desc: "For suits, native and delicate fabrics.", dur: "Back in 72 hrs", hrs: 0, price: { type: "items", items: DRY }, slots: SLOTS_PICK, pickup: true }
      ],
      reviews_: [["Kunle D.", 5, "Shirts came back crisp. Rider was on time both ways."], ["Ngozi E.", 5, "Best laundry in Lekki, honestly."], ["Yemi F.", 4, "Good, one sock went missing but they refunded."]]
    },
    bubbles: {
      name: "Bubbles Laundromat", short: "Bubbles", ini: "BL", color: "#0e7ea8", cats: ["laundry"], rating: 4.4, reviews: 71, jobs: 520, since: 2022,
      pro: { name: "Kemi Lawal", phone: "0909 118 4426", role: "pickup rider" }, confirm: "Usually confirms in 30 min",
      about: "Budget friendly wash and fold with free pickup in your estate.",
      services: [
        { id: "fold", cat: "laundry", name: "Wash and fold", desc: "Washed, dried and folded. Up to 6 kg per bag.", dur: "Back in 48 hrs", hrs: 0, price: { type: "bags", label: "Bags", hint: "One bag is about 15 shirts or 2 bedsheet sets.", min: 1, max: 8, each: 7000 }, addons: EXPRESS, slots: SLOTS_PICK, pickup: true },
        { id: "iron", cat: "laundry", name: "Wash and iron", desc: "Washed, ironed and returned on hangers.", dur: "Back in 48 hrs", hrs: 0, price: { type: "items", items: WASH_IRON.map(function (x) { return Object.assign({}, x, { price: Math.round(x.price * 0.85 / 100) * 100 }); }) }, slots: SLOTS_PICK, pickup: true }
      ],
      reviews_: [["Segun B.", 4, "Cheap and quick. Folding could be neater."]]
    },
    pestaway: {
      name: "PestAway Fumigation", short: "PestAway", ini: "PA", color: "#a55a10", cats: ["fumigation"], rating: 4.8, reviews: 156, jobs: 890, since: 2017,
      pro: { name: "Emeka Nwosu", phone: "0802 667 1150", role: "technician" }, confirm: "Usually confirms in 30 min",
      about: "Licensed technicians using child and pet safe treatments, with a 30-day guarantee.",
      services: [
        { id: "general", cat: "fumigation", name: "General pest control", desc: "Cockroaches, ants, bedbugs and mosquitoes. 30-day guarantee.", dur: "2 to 3 hrs", hrs: 3, price: rooms(35000, 8000), slots: SLOTS_FUM, prep: true },
        { id: "termite", cat: "fumigation", name: "Termite treatment", desc: "Inspection, soil and wood treatment for termites.", dur: "3 to 4 hrs", hrs: 4, price: rooms(65000, 10000), slots: SLOTS_FUM.slice(0, 2), prep: true },
        { id: "rodent", cat: "fumigation", name: "Rodent control", desc: "Baiting and sealing entry points for rats and mice.", dur: "2 hrs", hrs: 2, price: rooms(30000, 5000), slots: SLOTS_FUM, prep: true }
      ],
      reviews_: [["Amaka I.", 5, "Explained everything and the bedbugs are gone."], ["Femi R.", 5, "Came back free when ants returned in week 3."]]
    }
,
    greenthumb: {
      name: "GreenThumb Gardens", short: "GreenThumb", ini: "GT", color: "#2f7a22", cats: ["gardening"], rating: 4.9, reviews: 134, jobs: 410, since: 2019,
      pro: { name: "Musa Bello", phone: "0805 330 1176", role: "gardener" }, confirm: "Usually confirms in 30 min",
      about: "Gardeners who bring their own mowers, trimmers and tools. Monthly visits get the same gardener.",
      services: [
        { id: "lawn", cat: "gardening", name: "Lawn and hedges", desc: "Mowing, edging and hedges trimmed into shape.", dur: "2 to 3 hrs", hrs: 3, price: GARDEN(12000, 6000), addons: ADDONS_GARDEN, slots: SLOTS_GARDEN },
        { id: "makeover", cat: "gardening", name: "Garden makeover", desc: "Clear-out, new soil, planting and mulching.", dur: "5 to 6 hrs", hrs: 6, price: GARDEN(45000, 20000), addons: ADDONS_GARDEN.slice(0, 1), slots: SLOTS_GARDEN.slice(0, 2) }
      ],
      reviews_: [["Ifeoma N.", 5, "Hedges look professional now. Took the waste away too."], ["Dapo A.", 5, "Same gardener every month, very reliable."]]
    },
    lawnpro: {
      name: "Lekki Lawn Care", short: "Lekki Lawn", ini: "LL", color: "#55740f", cats: ["gardening"], rating: 4.5, reviews: 62, jobs: 190, since: 2022,
      pro: { name: "Sunday Okon", phone: "0817 442 9081", role: "gardener" }, confirm: "Usually confirms in 1 hr",
      about: "Affordable lawn mowing and tidy-ups across Lekki estates.",
      services: [
        { id: "lawn", cat: "gardening", name: "Lawn mowing", desc: "Mowing and edging, clippings bagged.", dur: "1 to 2 hrs", hrs: 2, price: GARDEN(8000, 4000), addons: ADDONS_GARDEN, slots: SLOTS_GARDEN }
      ],
      reviews_: [["Kelechi O.", 4, "Good value. Came early which I liked."]]
    },
    folake: {
      name: "Chef Folake", short: "Chef Folake", ini: "CF", color: "#b4471c", cats: ["cooking"], rating: 4.9, reviews: 88, jobs: 260, since: 2020,
      pro: { name: "Folake Adeyemi", phone: "0803 991 2045", role: "chef" }, confirm: "Usually confirms in 1 hr",
      about: "Nigerian and continental home cooking. Meal prep for the week or a small dinner party, cooked in your kitchen.",
      services: [
        { id: "prep", cat: "cooking", name: "Weekly meal prep", desc: "Five soups, stews and sides cooked and portioned for the week.", dur: "4 to 5 hrs", hrs: 5, price: GUESTS(18000, 4000, 1, 8), addons: ADDONS_COOK, slots: SLOTS_COOK.slice(0, 2) },
        { id: "dinner", cat: "cooking", name: "Dinner party", desc: "Starter, main and dessert cooked and served at home.", dur: "5 to 6 hrs", hrs: 6, price: GUESTS(60000, 6000, 4, 20), addons: ADDONS_COOK, slots: SLOTS_COOK.slice(1) }
      ],
      reviews_: [["Tobi A.", 5, "Her egusi is the best I’ve had. A week of food sorted."], ["Rachel M.", 5, "Cooked for 10 guests, everyone asked who the chef was."]]
    },
    kitchentable: {
      name: "Kitchen Table Cooks", short: "Kitchen Table", ini: "KT", color: "#8a5a0b", cats: ["cooking"], rating: 4.6, reviews: 41, jobs: 120, since: 2023,
      pro: { name: "Ibrahim Yusuf", phone: "0816 205 7731", role: "chef" }, confirm: "Usually confirms in 1 hr",
      about: "Healthy home meals and small-chops for gatherings.",
      services: [
        { id: "prep", cat: "cooking", name: "Healthy meal prep", desc: "Low-oil meals, grilled proteins and salads for the week.", dur: "3 to 4 hrs", hrs: 4, price: GUESTS(15000, 3500, 1, 6), addons: ADDONS_COOK, slots: SLOTS_COOK.slice(0, 2) }
      ],
      reviews_: [["Ope S.", 5, "Finally eating well on weekdays."]]
    },
    coolair: {
      name: "CoolAir Services", short: "CoolAir", ini: "CA", color: "#1d5a8f", cats: ["ac"], rating: 4.7, reviews: 176, jobs: 730, since: 2018,
      pro: { name: "Chinedu Eze", phone: "0802 118 6634", role: "technician" }, confirm: "Usually confirms in 30 min",
      about: "Certified technicians for split, window and standing units. 30-day guarantee on repairs.",
      services: [
        { id: "service", cat: "ac", name: "AC servicing", desc: "Filters washed, coils cleaned, drain cleared and gas checked.", dur: "1 hr per unit", hrs: 2, price: { type: "items", items: AC_ITEMS, title: "Which units?" }, slots: SLOTS_JOB },
        { id: "repair", cat: "ac", name: "Repair visit", desc: "Diagnosis and repair for an AC that isn’t cooling, leaking or noisy. Parts quoted before work.", dur: "1 to 2 hrs", hrs: 2, price: sized({ label: "Units", hint: "How many ACs need looking at.", title: "How many units?", unit: ["unit", "units"], extra: "extra unit", base: 15000, per: 8000, max: 5 }), slots: SLOTS_JOB }
      ],
      reviews_: [["Bola F.", 5, "AC cools like new. Showed me the dirty filter before and after."], ["Uche P.", 4, "Fixed the leak. Slightly late but called."]]
    },
    frostfix: {
      name: "FrostFix AC", short: "FrostFix", ini: "FX", color: "#0e7ea8", cats: ["ac"], rating: 4.4, reviews: 58, jobs: 240, since: 2021,
      pro: { name: "Ahmed Sani", phone: "0909 774 2210", role: "technician" }, confirm: "Usually confirms in 1 hr",
      about: "Quick AC servicing and gas top-ups for apartments.",
      services: [
        { id: "service", cat: "ac", name: "AC servicing", desc: "Full service for split and window units.", dur: "1 hr per unit", hrs: 2, price: { type: "items", items: AC_ITEMS.map(function (x) { return Object.assign({}, x, { price: Math.round(x.price * 0.9 / 100) * 100 }); }), title: "Which units?" }, slots: SLOTS_JOB }
      ],
      reviews_: [["Nneka C.", 4, "Fair price, quick job."]]
    }
  };
  // 1 Dec 2026: more pros so every service lists six. Same service templates per category, priced per pro (f).
  var R100 = function (n) { return Math.round(n / 500) * 500; };
  var TPL = {
    cleaning: function (f) { return [
      { id: "standard", cat: "cleaning", name: "Standard cleaning", desc: "Dusting, sweeping, mopping, kitchen and bathrooms wiped down.", dur: "3 to 4 hrs", hrs: 4, price: rooms(R100(20000 * f), R100(6000 * f)), addons: ADDONS_CLEAN, slots: SLOTS_JOB },
      { id: "deep", cat: "cleaning", name: "Deep cleaning", desc: "Inside cupboards, tiles scrubbed and behind appliances.", dur: "5 to 7 hrs", hrs: 7, price: rooms(R100(45000 * f), R100(12000 * f)), addons: ADDONS_CLEAN, slots: SLOTS_JOB.slice(0, 2) }]; },
    laundry: function (f) { return [
      { id: "fold", cat: "laundry", name: "Wash and fold", desc: "Washed, dried and folded. Up to 6 kg per bag.", dur: "Back in 48 hrs", hrs: 0, price: { type: "bags", label: "Bags", hint: "One bag is about 15 shirts or 2 bedsheet sets.", min: 1, max: 8, each: R100(8500 * f) }, addons: EXPRESS, slots: SLOTS_PICK, pickup: true },
      { id: "iron", cat: "laundry", name: "Wash and iron", desc: "Washed, ironed and returned on hangers.", dur: "Back in 48 hrs", hrs: 0, price: { type: "items", items: WASH_IRON.map(function (x) { return Object.assign({}, x, { price: Math.round(x.price * f / 100) * 100 }); }) }, addons: EXPRESS, slots: SLOTS_PICK, pickup: true }]; },
    fumigation: function (f) { return [
      { id: "general", cat: "fumigation", name: "General pest control", desc: "Cockroaches, ants, bedbugs and mosquitoes.", dur: "2 to 3 hrs", hrs: 3, price: rooms(R100(35000 * f), R100(8000 * f)), slots: SLOTS_FUM, prep: true },
      { id: "rodent", cat: "fumigation", name: "Rodent control", desc: "Baiting and sealing entry points for rats and mice.", dur: "2 hrs", hrs: 2, price: rooms(R100(30000 * f), R100(5000 * f)), slots: SLOTS_FUM, prep: true }]; },
    gardening: function (f) { return [
      { id: "lawn", cat: "gardening", name: "Lawn and hedges", desc: "Mowing, edging and hedges trimmed into shape.", dur: "2 to 3 hrs", hrs: 3, price: GARDEN(R100(12000 * f), R100(6000 * f)), addons: ADDONS_GARDEN, slots: SLOTS_GARDEN },
      { id: "planting", cat: "gardening", name: "Planting and flower beds", desc: "New beds dug, soil and mulch, plants of your choice.", dur: "4 to 5 hrs", hrs: 5, price: GARDEN(R100(30000 * f), R100(15000 * f)), addons: ADDONS_GARDEN.slice(0, 1), slots: SLOTS_GARDEN.slice(0, 2) }]; },
    cooking: function (f) { return [
      { id: "prep", cat: "cooking", name: "Weekly meal prep", desc: "Soups, stews and sides cooked and portioned for the week.", dur: "4 to 5 hrs", hrs: 5, price: GUESTS(R100(18000 * f), R100(4000 * f), 1, 8), addons: ADDONS_COOK, slots: SLOTS_COOK.slice(0, 2) },
      { id: "party", cat: "cooking", name: "Small chops and party trays", desc: "Puff-puff, samosa, spring rolls, peppered meat and jollof trays.", dur: "5 to 6 hrs", hrs: 6, price: GUESTS(R100(50000 * f), R100(4500 * f), 10, 60), addons: ADDONS_COOK.slice(1), slots: SLOTS_COOK.slice(1) }]; },
    ac: function (f) { return [
      { id: "service", cat: "ac", name: "AC servicing", desc: "Filters washed, coils cleaned, drain cleared and gas checked.", dur: "1 hr per unit", hrs: 2, price: { type: "items", items: AC_ITEMS.map(function (x) { return Object.assign({}, x, { price: Math.round(x.price * f / 100) * 100 }); }), title: "Which units?" }, slots: SLOTS_JOB },
      { id: "repair", cat: "ac", name: "Repair visit", desc: "Diagnosis and repair. Parts quoted before any work.", dur: "1 to 2 hrs", hrs: 2, price: sized({ label: "Units", hint: "How many ACs need looking at.", title: "How many units?", unit: ["unit", "units"], extra: "extra unit", base: R100(15000 * f), per: R100(8000 * f), max: 5 }), slots: SLOTS_JOB }]; }
  };
  var ROLE = { cleaning: "cleaner", laundry: "pickup rider", fumigation: "technician", gardening: "gardener", cooking: "chef", ac: "technician" };
  // id, name, short, initials, colour, service, rating, reviews, jobs, since, team lead, phone, confirm (mins), price factor, about, review
  [
    ["brightnest", "BrightNest Cleaners", "BrightNest", "BN", "#0f6e64", "cleaning", 4.7, 164, 520, 2020, "Ngozi Eze", "0803 220 1184", 30, 1.05, "Small, friendly teams for regular and deep cleans. Same cleaner each visit if you like.", ["Kemi O.", 5, "My flat has never looked this good."]],
    ["mamaclean", "Mama’s Touch Cleaning", "Mama’s Touch", "MT", "#0f6e64", "cleaning", 4.9, 241, 880, 2018, "Bisi Adeyemi", "0806 551 2209", 15, 1.15, "Family-run, very thorough, popular for monthly deep cleans.", ["Ifeanyi U.", 5, "Thorough and respectful. Worth every naira."]],
    ["cleanslate", "Clean Slate Lagos", "Clean Slate", "CL", "#0f6e64", "cleaning", 4.4, 57, 160, 2023, "Esther Paul", "0815 772 3341", 60, 0.85, "Affordable cleans for studios and 1 to 2 bedroom flats.", ["Tunde L.", 4, "Good value for a quick clean."]],
    ["steamco", "SteamCo Deep Clean", "SteamCo", "SC", "#0f6e64", "cleaning", 4.6, 93, 300, 2021, "Daniel Okoro", "0902 334 7710", 30, 1.25, "Steam cleaning for tiles, grout, mattresses and sofas.", ["Yinka B.", 5, "The grout in my bathroom is white again."]],
    ["washday", "WashDay Laundry", "WashDay", "WD", "#1d5a8f", "laundry", 4.6, 188, 1240, 2019, "Sola Bankole", "0703 118 2290", 15, 0.95, "Free pickup twice a day across the estate.", ["Ada N.", 5, "Pickup on time, clothes smell great."]],
    ["pressbox", "PressBox Ironing", "PressBox", "PB", "#1d5a8f", "laundry", 4.5, 76, 430, 2021, "Peter Udo", "0811 220 6630", 30, 0.9, "Ironing specialists for shirts, native wear and bedsheets.", ["Femi K.", 4, "Shirts are crisp, folding could be better."]],
    ["crisp", "Crisp Dry Cleaners", "Crisp", "CR", "#1d5a8f", "laundry", 4.8, 132, 690, 2017, "Halima Musa", "0808 441 5502", 30, 1.2, "Dry cleaning for suits, agbada and delicate fabrics.", ["Gbenga O.", 5, "My agbada came back like new."]],
    ["foldit", "Fold It Express", "Fold It", "FI", "#1d5a8f", "laundry", 4.3, 49, 210, 2023, "Musa Danjuma", "0909 330 1172", 30, 0.8, "Budget wash and fold, back in 24 hrs on express.", ["Ruth A.", 4, "Fast and cheap. Good for everyday clothes."]],
    ["shieldpest", "Shield Pest Control", "Shield", "SH", "#a55a10", "fumigation", 4.7, 118, 640, 2018, "Kunle Ajayi", "0805 667 3301", 30, 1.0, "Licensed technicians, odourless treatments, 30-day guarantee.", ["Nkem P.", 5, "No smell at all and the roaches are gone."]],
    ["bugfree", "BugFree Homes", "BugFree", "BF", "#a55a10", "fumigation", 4.5, 64, 300, 2021, "Ibrahim Sule", "0817 553 2290", 60, 0.9, "Affordable fumigation for flats and duplexes.", ["Sade O.", 4, "Worked well, came a bit late."]],
    ["safehome", "SafeHome Fumigation", "SafeHome", "SF", "#a55a10", "fumigation", 4.8, 97, 450, 2019, "Grace Okon", "0806 990 1123", 30, 1.1, "Child and pet safe treatments with a free return visit.", ["Daniel E.", 5, "They came back for free when ants returned."]],
    ["mistguard", "MistGuard Pest Experts", "MistGuard", "MG", "#a55a10", "fumigation", 4.4, 41, 180, 2022, "Victor Eze", "0903 221 7745", 60, 0.85, "Mosquito misting and general pest control.", ["Lola F.", 4, "Mosquitoes much better since the visit."]],
    ["rootsoil", "Root & Soil Gardens", "Root & Soil", "RS", "#2f7a22", "gardening", 4.8, 87, 260, 2020, "Joseph Ade", "0805 114 9920", 30, 1.1, "Planting, flower beds and garden makeovers.", ["Funke A.", 5, "Our front garden is the best on the street now."]],
    ["hedgerow", "Hedgerow Lawn Services", "Hedgerow", "HR", "#2f7a22", "gardening", 4.6, 72, 310, 2019, "Samuel Obi", "0812 663 4401", 60, 0.95, "Hedge trimming and lawn care on a monthly plan.", ["Uche N.", 5, "Neat hedges every month without me asking."]],
    ["yardmates", "YardMates", "YardMates", "YM", "#2f7a22", "gardening", 4.5, 39, 140, 2022, "Ahmed Bello", "0909 554 3320", 60, 0.85, "Friendly team for lawns, weeding and clear-outs.", ["Bayo S.", 4, "Good job clearing the backyard."]],
    ["bloomscape", "Bloomscape Landscaping", "Bloomscape", "BL", "#2f7a22", "gardening", 4.9, 66, 190, 2018, "Chidinma Ike", "0806 220 7781", 60, 1.4, "Landscaping and garden design for homes and estates.", ["Tope R.", 5, "Designed and planted our whole garden. Stunning."]],
    ["iyalode", "Iyalode Kitchen", "Iyalode", "IK", "#b4471c", "cooking", 4.8, 112, 330, 2019, "Abike Ogun", "0803 556 2290", 60, 1.1, "Yoruba home cooking: efo riro, amala, ewedu and more.", ["Wale A.", 5, "Tastes exactly like home."]],
    ["smallchops", "Chops & Trays", "Chops & Trays", "CT", "#b4471c", "cooking", 4.7, 158, 520, 2018, "Ruth Okafor", "0815 330 1192", 60, 1.0, "Small chops, finger foods and party trays for events.", ["Tola M.", 5, "Everyone loved the small chops at our party."]],
    ["jollofhouse", "The Jollof House", "Jollof House", "JH", "#b4471c", "cooking", 4.6, 94, 280, 2020, "Kola Adebayo", "0902 117 6643", 60, 0.95, "Party jollof, fried rice and grills for gatherings.", ["Ese J.", 5, "Smoky party jollof, just right."]],
    ["homeplate", "HomePlate Chefs", "HomePlate", "HP", "#b4471c", "cooking", 4.5, 52, 160, 2022, "Amina Yusuf", "0817 448 2209", 60, 0.9, "Healthy weekly meal prep for busy families.", ["Chuka E.", 4, "Healthy and tasty, portions could be bigger."]],
    ["chillpro", "ChillPro AC", "ChillPro", "CP", "#1d5a8f", "ac", 4.7, 143, 610, 2019, "Emeka Obi", "0803 990 4412", 30, 1.0, "Split and standing unit servicing, same-week repairs.", ["Grace I.", 5, "Fixed my AC in one visit."]],
    ["arcticfix", "ArcticFix Cooling", "ArcticFix", "AF", "#1d5a8f", "ac", 4.5, 68, 290, 2021, "Yusuf Bala", "0811 334 2201", 60, 0.9, "Affordable servicing and gas top-ups.", ["Seun D.", 4, "Good price, quick job."]],
    ["breezeline", "Breezeline Services", "Breezeline", "BZ", "#1d5a8f", "ac", 4.8, 101, 470, 2018, "Ifeanyi Nwosu", "0806 117 5523", 30, 1.15, "Certified technicians, genuine parts, 60-day guarantee.", ["Mary A.", 5, "Professional and explained everything."]],
    ["coolhands", "CoolHands AC Repair", "CoolHands", "CH", "#1d5a8f", "ac", 4.4, 37, 150, 2023, "Tobi Ojo", "0909 220 8814", 60, 0.85, "Quick fixes for leaking and noisy ACs.", ["Kelechi A.", 4, "Stopped the leak, fair price."]]
  ].forEach(function (r) {
    var cat = r[5];
    PROVIDERS[r[0]] = { name: r[1], short: r[2], ini: r[3], color: r[4], cats: [cat], rating: r[6], reviews: r[7], jobs: r[8], since: r[9],
      pro: { name: r[10], phone: r[11], role: ROLE[cat] }, confirm: "Usually confirms in " + (r[12] >= 60 ? r[12] / 60 + " hr" : r[12] + " min"), about: r[14],
      services: TPL[cat](r[13]), reviews_: [r[15]] };
  });
  Object.keys(PROVIDERS).forEach(function (k) { PROVIDERS[k].id = k; PROVIDERS[k].services.forEach(function (s) { s.pid = k; }); });

  var PREP = ["Cover or put away food, plates and cutlery.", "Keep children and pets out for 4 hrs after.", "Open windows when you come back in."];

  /* ---------- helpers ---------- */
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function naira(n) { return S ? S.naira(n) : "₦" + Math.round(n).toLocaleString("en-US"); }
  function svc(pid, sid) { var p = PROVIDERS[pid]; return p && p.services.filter(function (s) { return s.id === sid; })[0] || null; }
  function from(s) { var pr = s.price; return pr.type === "rooms" ? pr.base : pr.type === "bags" ? pr.each : Math.min.apply(null, pr.items.map(function (i) { return i.price; })); }
  // headline "from" price: per-item laundry prices (₦1,200 a shirt) would undersell a visit, so use bag / room prices when there are any
  function fromCat(p, cat) {
    var l = p.services.filter(function (s) { return !cat || s.cat === cat; }), main = l.filter(function (s) { return s.price.type !== "items"; });
    return Math.min.apply(null, (main.length ? main : l).map(from));
  }
  function providers(cat) { return Object.keys(PROVIDERS).map(function (k) { return PROVIDERS[k]; }).filter(function (p) { return !cat || p.cats.indexOf(cat) > -1; }); }
  var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], DOWL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function p2(n) { return String(n).padStart(2, "0"); }
  function tm(ms) { var d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + (m ? ":" + p2(m) : "") + (h < 12 ? "am" : "pm"); }
  function daysFrom(ms) { var a = new Date(); a.setHours(0, 0, 0, 0); var b = new Date(ms); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); }
  function dayName(ms) { var n = daysFrom(ms), d = new Date(ms); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : DOWL[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()]; }
  function dayIn(ms) { var n = daysFrom(ms); return n === 0 ? "today" : n === 1 ? "tomorrow" : dayName(ms); }   // mid-sentence
  function dayShort(ms) { var d = new Date(ms); return DOW[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()]; }
  function whenText(b) { return dayName(b.start) + ", " + (b.pickup ? tm(b.start) + " to " + tm(b.end) : tm(b.start)); }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

  // next 7 days from tomorrow, each with its slots ({start, end, full})
  function days(s, n) {   // n days from tomorrow (default 7; the booking calendar asks for 56)
    var out = [], t = new Date(); t.setHours(0, 0, 0, 0);
    for (var i = 1; i <= (n || 7); i++) {
      var d = new Date(t.getTime() + i * 864e5);
      var slots = s.slots.map(function (sl) {
        var a = new Date(d), b = new Date(d);
        a.setHours(sl[0], 0, 0, 0);
        if (s.pickup) b.setHours(sl[1], 0, 0, 0); else b = new Date(a.getTime() + (s.hrs || 3) * 3600e3);
        return { start: a.getTime(), end: b.getTime(), full: hash(s.pid + s.id + a.getTime()) % 5 === 0 && i > 1 };
      });
      out.push({ at: d.getTime(), slots: slots, closed: d.getDay() === 0 && !s.pickup });
    }
    return out;
  }

  // price lines for a draft {pid, sid, qty, items:{id:n}, addons:[ids]}
  function quote(d) {
    var s = svc(d.pid, d.sid); if (!s) return null;
    var pr = s.price, lines = [], sub = 0;
    if (pr.type === "rooms") {
      var q = Math.max(pr.min, Math.min(pr.max, d.qty || 1));
      var U = pr.unit || ["bedroom", "bedrooms"], X = pr.extra || "extra bedroom", m = pr.min || 1;   // first `min` units are in the base price
      lines.push([s.name + ", " + m + " " + (m === 1 ? U[0] : U[1]), pr.base]); sub += pr.base;
      if (q > m) { lines.push([(q - m) + " " + (q - m > 1 ? X.replace(/person$/, "people").replace(/(plot|unit|bedroom)$/, "$1s") : X), pr.per * (q - m)]); sub += pr.per * (q - m); }
    } else if (pr.type === "bags") {
      var n = Math.max(pr.min, Math.min(pr.max, d.qty || 1));
      lines.push([s.name + ", " + n + (n === 1 ? " bag" : " bags"), pr.each * n]); sub += pr.each * n;
    } else {
      pr.items.forEach(function (it) { var n = (d.items || {})[it.id] || 0; if (n) { lines.push([n + " × " + it.name, it.price * n]); sub += it.price * n; } });
    }
    var base = sub;
    (s.addons || []).forEach(function (a) { if ((d.addons || []).indexOf(a.id) > -1) { var v = a.pct ? Math.round(base * a.pct / 100) : a.price; lines.push([a.name, v]); sub += v; } });
    return { lines: lines, sub: sub, fee: sub ? FEE : 0, total: sub ? sub + FEE : 0, empty: !sub };
  }

  // soonest open slot across a pro's services: { start, text } for "Free tomorrow, 8am"
  function nextFree(p) {
    var best = null;
    p.services.forEach(function (sv) { days(sv).forEach(function (d) { if (d.closed) return; d.slots.forEach(function (sl) { if (!sl.full && (!best || sl.start < best)) best = sl.start; }); }); });
    return best ? { start: best, text: "Free " + dayIn(best) + ", " + tm(best) } : null;
  }

  /* ---------- bookings ---------- */
  var FLOW = {
    job: [["booked", "Booked"], ["confirmed", "Confirmed"], ["on_the_way", "On the way"], ["in_progress", "In progress"], ["done", "Done"]],
    pickup: [["booked", "Booked"], ["confirmed", "Confirmed"], ["picked_up", "Picked up"], ["cleaning", "Cleaning"], ["done", "Delivered"]]
  };
  function flow(b) { return b.pickup ? FLOW.pickup : FLOW.job; }
  function all() { return read(KEY, []); }
  function get(id) { return all().filter(function (b) { return b.id === id; })[0] || null; }
  function save(b) { var l = all(), i = l.findIndex(function (x) { return x.id === b.id; }); if (i > -1) l[i] = b; else l.unshift(b); write(KEY, l); document.dispatchEvent(new CustomEvent("bookings:change")); return b; }
  function live(b) { return ["booked", "confirmed", "on_the_way", "in_progress", "picked_up", "cleaning", "done"].indexOf(b.status) > -1 && !b.closed; }
  function freeUntil(b) { return b.start - FREE_HRS * 3600e3; }
  function canChange(b) { return ["booked", "confirmed"].indexOf(b.status) > -1; }
  function cancelFee(b) { return Date.now() < freeUntil(b) ? 0 : Math.round(b.quote.sub * LATE_FEE / 100) * 100; }

  function create(d, payment) {
    var s = svc(d.pid, d.sid), p = PROVIDERS[d.pid], q = quote(d); if (!s || !q || q.empty || !d.start) return null;
    var now = Date.now(), id = "BK-" + String(10000 + (hash(String(now)) % 90000));
    var b = {
      id: id, pid: d.pid, sid: d.sid, cat: s.cat, name: s.name, pickup: !!s.pickup, prep: !!s.prep,
      qty: d.qty || 0, items: d.items || {}, addons: d.addons || [], notes: d.notes || "", photos: d.photos || 0,
      start: d.start, end: d.end, quote: q, total: q.total, payment: payment, address: S ? S.address() : { title: "Block C, Flat 4", sub: "Parkview Estate, Lagos" },
      status: "booked", log: { booked: now }, at: now,
      gate: { code: String(100000 + Math.floor(Math.random() * 900000)), from: d.start - 3600e3, to: (s.pickup ? d.end : d.end + 3600e3) }
    };
    if (/wallet/i.test(payment)) { if (!S.walletDebit(q.total, "Booking " + id + " · " + p.short)) return null; }
    return save(b);
  }
  // demo: move a booking one step on (the provider side isn't built yet)
  function advance(b) {
    var f = flow(b).map(function (x) { return x[0]; }), i = f.indexOf(b.status);
    if (i < 0 || i >= f.length - 1) return b;
    b.status = f[i + 1]; b.log[b.status] = Date.now();
    if (b.status === "confirmed") b.pro = PROVIDERS[b.pid].pro;
    return save(b);
  }
  function complete(b, stars, text) {
    b.closed = "completed"; b.log.completed = Date.now(); b.status = "done"; if (stars) b.review = { stars: stars, text: text || "" };
    return save(b);
  }
  function cancel(b, reason) {
    var fee = cancelFee(b), back = b.total - fee;
    b.closed = "cancelled"; b.status = "cancelled"; b.log.cancelled = Date.now(); b.reason = reason || ""; b.fee = fee; b.refund = back;
    if (/wallet/i.test(b.payment) && back > 0) S.walletCredit(back, "Refund · booking " + b.id);
    return save(b);
  }
  function reschedule(b, start, end) {
    b.start = start; b.end = end; b.gate.from = start - 3600e3; b.gate.to = b.pickup ? end : end + 3600e3; b.log.rescheduled = Date.now();
    return save(b);
  }

  // demo: the pro can't take the booking (provider side isn't built yet). Full refund, resident finds someone else.
  function decline(b) {
    b.closed = "declined"; b.status = "declined"; b.log.declined = Date.now(); b.refund = b.total; b.fee = 0;
    if (/wallet/i.test(b.payment)) S.walletCredit(b.total, "Refund · booking " + b.id);
    return save(b);
  }
  // resident reports a problem on a visit; Venco holds the payment while support looks at it
  function report(b, reason, text) { b.issue = { reason: reason, text: text || "", at: Date.now(), ref: "SR-" + String(1000 + (hash(b.id + reason) % 9000)) }; return save(b); }

  // every review for the "All reviews" sheet: the provider's own, then more from the same pool so the list feels real
  var REVIEW_POOL = [["Adaeze K.", 5, "On time, polite and thorough. Booking again next month."], ["Wale T.", 5, "Did exactly what was agreed, no stress at all."], ["Zainab M.", 4, "Good job overall. A small corner was missed but they fixed it."],
    ["Emeka O.", 5, "The gate pass made it so easy, they just walked in."], ["Lola B.", 4, "Friendly team. Would be five stars if they came earlier."], ["Samuel A.", 5, "Paid through Venco and only released it when I was happy. Great."],
    ["Chioma E.", 5, "Professional from start to finish."], ["Hassan Y.", 3, "Okay. Took longer than the time shown."]];
  function allReviews(p) { var pool = REVIEW_POOL.slice(hash(p.id) % 4).concat(REVIEW_POOL.slice(0, hash(p.id) % 4)); return p.reviews_.concat(pool.slice(0, 6)); }
  function breakdown(p) { var r = p.rating, five = Math.round(70 + (r - 4.4) * 40); var b = [five, Math.round((100 - five) * .6), Math.round((100 - five) * .25), Math.round((100 - five) * .1)]; b.push(Math.max(0, 100 - b.reduce(function (a, x) { return a + x; }, 0))); return b; }

  /* ---------- shared bits of UI ---------- */
  function art(cat, size) { var c = CATS[cat]; return '<svg width="' + (size || 48) + '" height="' + (size || 48) + '" viewBox="0 0 48 48" fill="none" aria-hidden="true">' + c.art + "</svg>"; }
  // service icons (1 Dec 2026: line icons replace the illustrations), drawn on a 24 grid with a 1.7 stroke
  var CICON = {
    cleaning: '<path d="M12 3.5l1.6 4.4 4.4 1.6-4.4 1.6L12 15.5l-1.6-4.4L6 9.5l4.4-1.6z"/><path d="M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8zM5.5 15.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>',
    laundry: '<rect x="4.5" y="3" width="15" height="18" rx="2.5"/><path d="M4.5 7.5h15"/><circle cx="12" cy="14" r="4"/><path d="M8.5 5.3h.01M11 5.3h.01"/><path d="M9.6 14.6c.8-.6 1.6.6 2.4 0s1.6-.6 2.4 0"/>',
    fumigation: '<ellipse cx="12" cy="14" rx="4" ry="5.5"/><path d="M12 8.5V19.5M8 12H5M8 16H5M16 12h3M16 16h3M9 9.5 7 7M15 9.5 17 7"/><circle cx="12" cy="6.5" r="2"/>',
    gardening: '<path d="M12 20v-8"/><path d="M12 12c0-4 2.8-6.5 7-6.5 0 4-2.8 6.5-7 6.5z"/><path d="M12 14.5c0-3.2-2.3-5.2-5.8-5.2 0 3.2 2.3 5.2 5.8 5.2z"/><path d="M7.5 20h9"/>',
    cooking: '<path d="M4.5 11h15v5a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z"/><path d="M2.5 11h19M9 7.5c0-1.2 1-1.3 1-2.5M14 7.5c0-1.2 1-1.3 1-2.5"/>',
    ac: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>'
  };
  function cover(cat, h) { return '<span class="sv-cov" style="background:' + CATS[cat].bg + ";height:" + h + 'px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + CICON[cat] + "</svg></span>"; }
  // pro cover photo (Unsplash, assets/stores/services/<id>.jpg; credits in CREDITS.md), else the tinted icon cover
  var PHOTOS = ["sparkle", "tidynest", "freshfold", "bubbles", "pestaway", "greenthumb", "lawnpro", "folake", "kitchentable", "coolair", "frostfix",
    "brightnest", "mamaclean", "cleanslate", "steamco", "washday", "pressbox", "crisp", "foldit", "shieldpest", "bugfree", "safehome", "mistguard",
    "rootsoil", "hedgerow", "yardmates", "bloomscape", "iyalode", "smallchops", "jollofhouse", "homeplate", "chillpro", "arcticfix", "breezeline", "coolhands"];
  function proCover(p, h) { return PHOTOS.indexOf(p.id) > -1 ? '<span class="sv-cov photo" style="height:' + h + 'px"><img alt="" loading="lazy" src="../assets/stores/services/' + p.id + '.jpg"></span>' : cover(p.cats[0], h); }
  function disc(cat, size) { return '<span class="sv-disc" style="background:' + CATS[cat].bg + ";width:" + size + "px;height:" + size + 'px;color:#11302d"><svg width="' + Math.round(size * 0.46) + '" height="' + Math.round(size * 0.46) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + CICON[cat] + "</svg></span>"; }
  // soft category tint + the provider's colour on the initials (30 Nov 2026 polish: calm, no saturated tiles)
  function logo(p, size) { var t = (CATS[p.cats[0]] || {}).bg || "#eef1f0"; return '<span class="sv-logo" style="background:' + t + ";color:" + p.color + ";width:" + size + "px;height:" + size + "px;font-size:" + Math.round(size * 0.32) + 'px">' + esc(p.ini) + "</span>"; }
  var STAR = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z" fill="#f5a524"/></svg>';
  function rating(p) { return '<span class="sv-rate">' + STAR + "<b>" + p.rating.toFixed(1) + "</b><span>(" + p.reviews + ")</span></span>"; }
  function icon(d, s) { return '<svg width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  var IC = {
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
    gate: '<path d="M4 20V9l8-5 8 5v11"/><path d="M8 20v-7h8v7M12 13v7"/>',
    wallet: '<rect x="3.5" y="6" width="17" height="13" rx="3"/><path d="M16 12.5h1.5M3.5 9.5h17"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
    user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    phone: '<path d="M6.6 3.8h2.6l1.5 4-2 1.3a10.5 10.5 0 0 0 6.2 6.2l1.3-2 4 1.5v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 6a2 2 0 0 1 2-2.2z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    note: '<path d="M6 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20z"/><path d="M14 3.5V8h4M9 12h6M9 15.5h6"/>',
    cam: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    truck: '<path d="M3 6.5h11v9H3zM14 10h3.5l3 3v2.5H14"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    spark: '<path d="M12 3.5l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8z"/>',
    home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9.5h12V10"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.8 9.6a2.3 2.3 0 0 1 4.4.9c0 1.6-2.2 2-2.2 3.3M12 16.6v.1"/>'
  };
  function stars(n) { var h = ""; for (var i = 1; i <= 5; i++) h += '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z" fill="' + (i <= n ? "#f5a524" : "#e2e3e5") + '"/></svg>'; return '<span class="sv-stars">' + h + "</span>"; }
  function wireBack() {
    document.querySelectorAll("[data-back]").forEach(function (a) {
      a.addEventListener("click", function (e) { if (history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) { e.preventDefault(); history.back(); } });
    });
  }
  function draft(v) { if (v === undefined) { try { return JSON.parse(sessionStorage.getItem(DRAFT)) || null; } catch (e) { return null; } } try { if (v) sessionStorage.setItem(DRAFT, JSON.stringify(v)); else sessionStorage.removeItem(DRAFT); } catch (e) {} return v; }


  /* ---------- Orders hub: booking cards on Ongoing / Completed ---------- */
  function statusLabel(b) {
    if (b.closed === "completed") return "Done";
    if (b.closed === "cancelled") return "Cancelled";
    if (b.closed === "declined") return "Not taken";
    var f = flow(b).filter(function (x) { return x[0] === b.status; })[0];
    return b.status === "booked" ? "Waiting to confirm" : b.status === "done" ? "Confirm it’s done" : f ? f[1] : b.status;
  }
  function card(b) {
    var p = PROVIDERS[b.pid], href = "booking.html?b=" + encodeURIComponent(b.id), d = new Date(b.start);
    var off = b.closed === "cancelled" || b.closed === "declined";
    var pill = off ? "sv-pill grey" : b.closed ? "sv-pill" : b.status === "done" ? "sv-pill warn" : "sv-pill";
    var foot = b.closed ? (off ? (b.refund ? naira(b.refund) + " refunded" : "No refund") : naira(b.total) + " · " + d.getDate() + " " + MON[d.getMonth()]) : whenText(b);
    return '<article class="bk-card" data-status="' + (b.closed === "cancelled" ? "cancelled" : "delivered") + '"><a class="bk-top" href="' + href + '">' + logo(p, 44) +
      '<div class="txt"><small>' + esc(p.short) + " · " + esc(b.id) + "</small><b>" + esc(b.name) + '</b></div><div class="r"><span class="' + pill + '">' + statusLabel(b) + "</span></div></a>" +
      '<div class="bk-foot"><span style="display:inline-flex;align-items:center;gap:6px">' + icon(IC.cal, 14) + esc(foot) + "</span>" +
      (b.closed === "completed" ? '<a class="sv-btn lime" href="service-book.html?p=' + b.pid + "&s=" + b.sid + '">Book again</a>' : b.closed === "declined" ? '<a class="sv-btn lime" href="service-category.html?c=' + b.cat + '">Find another pro</a>' : '<a class="sv-btn ghost" href="' + href + '">View booking</a>') + "</div></article>";
  }
  function paintHub() {
    var on = document.querySelector("[data-bookings]"), done = document.querySelector("[data-bookings-done]");
    if (on) {
      var l = all().filter(function (b) { return !b.closed; }).sort(function (a, b) { return a.start - b.start; });
      on.hidden = !l.length;
      on.innerHTML = l.length ? '<h3>Bookings</h3>' + l.map(card).join("") : "";
      var empty = document.querySelector("[data-ongoing-empty]");
      if (empty && l.length) empty.hidden = true;
    }
    if (done) {
      var c = all().filter(function (b) { return b.closed; }).sort(function (a, b) { return b.start - a.start; });
      done.innerHTML = c.map(card).join("");
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintHub); else paintHub();
  document.addEventListener("bookings:change", paintHub);

  window.VencoServices = {
    CATS: CATS, PROVIDERS: PROVIDERS, PREP: PREP, FEE: FEE, FREE_HRS: FREE_HRS,
    svc: svc, from: from, fromCat: fromCat, providers: providers, days: days, quote: quote,
    all: all, get: get, save: save, create: create, advance: advance, complete: complete, cancel: cancel, reschedule: reschedule,
    flow: flow, live: live, statusLabel: statusLabel, card: card, canChange: canChange, cancelFee: cancelFee, freeUntil: freeUntil,
    art: art, disc: disc, cover: cover, proCover: proCover, logo: logo, nextFree: nextFree, decline: decline, report: report, allReviews: allReviews, breakdown: breakdown, CICON: CICON, rating: rating, stars: stars, icon: icon, IC: IC, esc: esc, naira: naira,
    tm: tm, dayName: dayName, dayIn: dayIn, dayShort: dayShort, whenText: whenText, daysFrom: daysFrom, draft: draft, wireBack: wireBack
  };
})();
