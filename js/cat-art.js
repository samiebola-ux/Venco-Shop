/* Category artwork (Figma 4098:3615, 3645:4413, 3960:4613): the photo for each category, placed the way the
   design places it in the 76px grey disc (home grid, search "Categories") and in the 36px white circle
   (Choose category sheet). window.VencoCatArt.disc(key) / .small(key) return the markup; .LIST is the
   order the empty-search rail uses. Keys match category.html?c=… */
(function () {
  var A = document.currentScript.src.replace(/js\/cat-art\.js.*$/, "assets/figma/");
  // [file, 76px disc placement, 36px circle placement]
  var ART = {
    groceries: ["f6dbb80ac8a082535b7c83c942dc82218d96e7b3.png", "c:width:53.2px;height:53.2px;margin:-.29px 0 0 -.95px", "width:24px;height:24px"],
    electronics: ["bad48d195f09a12a5804f7f2c3bcf6db94c819c1.png", "c:width:49.4px;height:49.4px;margin-top:-1.24px", "width:24px;height:24px"],
    pharmacy: ["db2a9b5dd67b37945ad45fdbe7737fb3d8797ec3.png", "c:width:62.7px;height:41.8px", "width:30px;height:20px"],
    gas: ["9591e4804918de985d94b58536434fc9bbe35c05.png", "c:width:52.645px;height:47.5px;margin-left:-.48px", "width:24.383px;height:22px"],
    fashion: ["bcb2c317b20626be79afd79311ea1b51c803077f.png", "c:width:49.4px;height:49.4px;margin-top:-1.24px", "width:24px;height:24px"],
    beauty: ["cdf837dd9e70171ebc29f7fdd00cf8685b029bf6.png", "c:width:47.5px;height:47.5px;margin-top:-.29px", "width:24px;height:24px"],
    gadgets: ["bb8058e9120d7453a596a8fbee74ad849355e2fa.png", "c:width:67px;height:44px;margin:1px 0 0 1.33px", "width:30px;height:20px"],
    drinks: ["fadc6b0cee0beb514a69098944d3034487b9718d.png", "crop", "crop"],
    baby: ["882ef8617bf373295d9ede2952a6246ec08f831b.png", "a:left:5px;top:11px;width:67px;height:52px", "width:28px;height:22px"],
    home: ["b095bfd5e054f3e7c02b891f881fe2ac147ba0aa.png", "a:left:7px;top:13px;width:60px;height:49px", "width:27px;height:22px"],
    other: ["e54a74cd38ce3d34e7c822733fb7dd90d7a10c74.png", "c:width:66px;height:54px", "width:29.146px;height:24px"],
    services: ["4bc73317432271d19f066e8128d1b161b5008451.png", "a:left:-2.33px;top:-2px;width:80px;height:80px;opacity:.5", "width:28px;height:28px"]
  };
  var NAMES = { groceries: "Groceries", electronics: "Electronics", pharmacy: "Pharmacy", gas: "Gas", fashion: "Fashion", beauty: "Health & Beauty",
    gadgets: "Gadgets", drinks: "Drinks", baby: "Baby & Kids", home: "Home & Living", other: "Others", services: "Services" };
  var css = document.createElement("style");
  css.textContent = ".ca-disc{position:relative;display:block;width:76px;height:76px;border-radius:95px;background:#edf0f3}.ca-in{position:absolute;inset:0;border-radius:inherit;overflow:clip}" +
    ".ca-in>img,.ca-in>.ca-crop{position:absolute;object-fit:cover}.ca-in>.ca-c{left:50%;top:50%;transform:translate(-50%,-50%)}" +
    ".ca-crop{overflow:hidden}.ca-crop img{position:absolute;left:-.38%;top:-17.55%;width:100.38%;height:120.74%;max-width:none}" +
    ".ca-soon{position:absolute;left:45.62px;top:0;z-index:1;height:18px;padding:4px 7px;border-radius:100px;background:#e9ecea;box-shadow:0 0 0 2px #fff;font:600 9.5px/9.5px var(--font-inter);letter-spacing:.2px;color:#5c6360}" +
    ".ca-sm{position:relative;width:36px;height:36px;border-radius:18px;background:#fff;filter:drop-shadow(0 1px 1px rgba(16,24,40,.06));display:grid;place-items:center;flex:none}" +
    ".ca-sm>img{object-fit:cover}.ca-sm>.ca-crop{position:relative;width:18.947px;height:20px}";
  document.head.appendChild(css);
  function disc(key) {
    var a = ART[key]; if (!a) return '<span class="ca-disc"></span>';
    var p = a[1], img;
    if (p === "crop") img = '<span class="ca-crop ca-c" style="width:36px;height:38px;margin-left:-.17px"><img alt="" src="' + A + a[0] + '"></span>';
    else img = '<img class="' + (p.charAt(0) === "c" ? "ca-c" : "") + '" alt="" src="' + A + a[0] + '" style="' + p.slice(2) + '">';
    return '<span class="ca-disc"><span class="ca-in">' + img + "</span>" + (soon(key) ? '<span class="ca-soon">Soon</span>' : "") + "</span>";
  }
  // a category is live only if it's one of Venco's live categories (VencoStore.CATEGORIES); the rest carry a Soon tag
  function soon(key) { var C = window.VencoStore && VencoStore.catByKey && VencoStore.catByKey(key); return C ? !C.live : key === "services"; }
  function small(key) {
    var a = ART[key]; if (!a) return '<span class="ca-sm"></span>';
    return '<span class="ca-sm">' + (a[2] === "crop" ? '<span class="ca-crop"><img alt="" src="' + A + a[0] + '"></span>' : '<img alt="" src="' + A + a[0] + '" style="' + a[2] + '">') + "</span>";
  }
  // The newer categories (Drinks, Gadgets, Baby & Kids, Home & Living) have no catalogue field yet:
  // a product belongs to them by what it is, whatever its store filed it under.
  var KW = {
    drinks: /\b(water|milo|nescafe|coffee|tea|juice|drink|coke|coca|fanta|sprite|malt|soda|beverage|yoghurt|milk)\b/i,
    gadgets: /\b(phone|iphone|galaxy|samsung|laptop|tablet|ipad|watch|airpods|earbuds|headphone|speaker|charger|power ?bank|tv|television)\b/i,
    baby: /\b(baby|cerelac|diaper|nappy|kid|kids|infant|toddler|toy)\b/i,
    home: /\b(dispenser|kettle|bulb|insect|detergent|bleach|tissue|towel|pillow|cushion|plate|cup|pot|iron|fan|blender|home)\b/i
  };
  function match(key, p) { if (!p) return false; return KW[key] ? KW[key].test(p.name || "") : p.cat === key; }
  window.VencoCatArt = { ART: ART, NAMES: NAMES, disc: disc, small: small, KW: KW, match: match,
    soon: soon,
    // live categories first (home-grid order), then the coming-soon ones that have artwork
    LIST: (window.VencoStore && VencoStore.CATEGORIES ? VencoStore.CATEGORIES.map(function (c) { return c.key; }) : ["groceries", "electronics", "pharmacy", "baby", "drinks", "beauty", "gadgets", "home", "gas", "fashion", "other", "services"]).filter(function (k) { return !!ART[k]; }) };
})();
