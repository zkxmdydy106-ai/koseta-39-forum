/* food-map.js — 주변 맛집 지도. Leaflet(jsdelivr, 버전 고정) 위에 바탕 지도를 직접 그린다.
   바탕 자료는 food-map-base.js 에 들어 있어 지도 서버·가입·키가 필요 없고, 파일을 바로 열어도 보인다.
   food.js 가 그린 목록(box.foodState)을 받아 핀으로 보여 주고, 종류 단추를 누르면 핀도 함께 바뀐다.
   위치는 site-data.js 의 at: [위도, 경도]. at 이 없는 식당은 지도에만 안 나온다. 지도를 못 불러오면 통째로 숨는다. */
(function () {
  "use strict";
  var box = document.querySelector("[data-food]"), wrap = document.querySelector("[data-food-map]");
  if (!box || !wrap || !("IntersectionObserver" in window)) return;
  var canvas = wrap.querySelector("[data-food-map-canvas]");
  var VENUE = [36.75741, 127.22408];   // 소노벨 천안
  var CDN = "https://cdn.jsdelivr.net/npm/";
  var NEAR = 16;                           // 이만큼 확대하면 식당 이름이 보인다
  var map, group, ready = false;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function css(href) { return new Promise(function (ok, no) { var l = el("link"); l.rel = "stylesheet"; l.href = CDN + href; l.onload = ok; l.onerror = no; document.head.insertBefore(l, document.head.querySelector('link[href*="assets/css"]')); }); }
  function js(src) { return new Promise(function (ok, no) { var s = el("script"); s.src = src.charAt(0) === "." ? src : CDN + src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }

  /* 바탕 지도: 면(숲·공원·물) → 물길 → 철길 → 길. 색은 tokens.css 에서 읽는다 */
  function base() {
    var B = window.FOOD_MAP_BASE, css = getComputedStyle(document.documentElement), paint = L.canvas({ padding: 0.4 }), lines = [];
    function c(n) { return css.getPropertyValue("--color-" + n).trim(); }
    function dec(a) { var la = 0, lo = 0, out = []; for (var i = 0; i < a.length; i += 2) { la += a[i]; lo += a[i + 1]; out.push([B.o[0] + la / 1e5, B.o[1] + lo / 1e5]); } return out; }
    function fill(k, color) { B[k].forEach(function (p) { L.polygon(p.map(dec), { renderer: paint, interactive: false, stroke: false, fillColor: color, fillOpacity: 1 }).addTo(map); }); }
    function line(k, color, w, add, dash) { lines.push({ w: w, add: add || 0, l: L.polyline(B[k].map(dec), { renderer: paint, interactive: false, color: color, opacity: 1, weight: w, smoothFactor: 0.6, dashArray: dash || null, lineCap: dash ? "butt" : "round" }).addTo(map) }); }
    fill("park", c("mint")); fill("wood", c("mint-deep")); fill("water", c("water"));
    line("stream", c("water"), 1.2); line("river", c("water"), 4);
    line("rail", c("faint"), 1.4, 0, "6 4");
    [["e", 2.2], ["d", 3.4], ["c", 5], ["b", 6], ["a", 7]].forEach(function (r) { line(r[0], c("road-edge"), r[1], 1.6); });
    [["e", 2.2, "paper"], ["d", 3.4, "paper"], ["c", 5, "paper"], ["b", 6, "road-main"], ["a", 7, "gold-light"]].forEach(function (r) { line(r[0], c(r[2]), r[1]); });
    function weigh() { var k = Math.pow(2, (map.getZoom() - 14) * 0.6); lines.forEach(function (x) { x.l.setStyle({ weight: x.w * k + x.add }); }); }
    map.on("zoomend", weigh); weigh();
    names(B);
  }

  /* 지명·길 이름: 핀이나 다른 이름과 겹치면 빼고 보여 준다 */
  var MIN = { t: 0, s: 13, m: 12.5, a: 12.5, b: 13, v: 12.5, c: 13.5, d: 14, e: 15.5, p: 13.5 };
  var layNames = function () {};
  function names(B) {
    var pane = map.createPane("fnames"), wait; pane.style.zIndex = 450; pane.style.pointerEvents = "none"; pane.classList.add("leaflet-zoom-hide"); pane.setAttribute("aria-hidden", "true");
    function lay() {
      var z = map.getZoom(), size = map.getSize(), box0 = canvas.getBoundingClientRect(), used = [], roads = [];
      wrap.querySelectorAll(".fpin i, .fgroup, .fhere, .fmap.is-near .fpin__name, .leaflet-control").forEach(function (n) {
        var r = n.getBoundingClientRect(); used.push([r.left - box0.left - 2, r.top - box0.top - 2, r.right - box0.left + 2, r.bottom - box0.top + 2]);
      });
      pane.textContent = "";
      B.label.forEach(function (n) {
        if (z < MIN[n[0]]) return;
        var at = [B.o[0] + n[2] / 1e5, B.o[1] + n[3] / 1e5], p = map.latLngToContainerPoint(at);
        if (p.x < 20 || p.y < 12 || p.x > size.x - 20 || p.y > size.y - 12) return;
        var road = n.length > 4, w = n[1].length * (n[0] === "t" ? 14 : 11.5) + 6, h = 16, a = road ? Math.abs(n[4] * Math.PI / 180) : 0;
        var W = (w * Math.cos(a) + h * Math.sin(a)) / 2, H = (w * Math.sin(a) + h * Math.cos(a)) / 2, r = [p.x - W, p.y - H, p.x + W, p.y + H];
        if (used.some(function (u) { return r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]; })) return;
        if (road && roads.some(function (q) { return q[0] === n[1] && Math.hypot(q[1] - p.x, q[2] - p.y) < 320; })) return;
        used.push(r); if (road) roads.push([n[1], p.x, p.y]);
        var s = el("span", "fname fname--" + (road ? "road" : n[0]), n[1]), q = map.latLngToLayerPoint(at);
        s.style.transform = "translate(" + q.x + "px," + q.y + "px) translate(-50%,-50%)" + (road ? " rotate(" + n[4] + "deg)" : "");
        pane.appendChild(s);
      });
    }
    layNames = function () { clearTimeout(wait); wait = setTimeout(lay, 60); };
    map.on("moveend zoomend resize", layNames);
  }

  /* 식당 사진: site-data.js 의 photo(예 "food/01.jpg" → assets/img/food/01.jpg). 없거나 못 불러오면 종류 첫 글자를 보여 준다 */
  function photoOf(it) { return it.photo ? "./assets/img/" + String(it.photo).replace(/^\.?\/?(assets\/img\/)?/, "") : ""; }

  function popup(it) {
    var d = el("div", "fpop");
    var src = photoOf(it);
    if (src) { var im = el("img", "fpop__photo"); im.src = src; im.alt = ""; im.loading = "lazy"; im.width = 240; im.height = 150; im.onerror = function () { im.remove(); }; d.appendChild(im); }
    if (it.kind) d.appendChild(el("p", "fpop__kind", it.kind));
    d.appendChild(el("p", "fpop__name", it.name));
    if (it.menu) d.appendChild(el("p", "fpop__menu", it.menu));
    if (it.hours) d.appendChild(el("p", "fpop__row", it.hours));
    if (it.memo) d.appendChild(el("p", "fpop__row", it.memo));
    var go = el("div", "fpop__go"), a = el("a", "", "네이버지도"); a.href = box.foodMapUrl(it); a.target = "_blank"; a.rel = "noopener"; go.appendChild(a);
    if (it.tel) { var t = el("a", "", "전화"); t.href = "tel:" + it.tel.replace(/[^\d+]/g, ""); t.setAttribute("aria-label", it.name + " 전화 " + it.tel); go.appendChild(t); }
    d.appendChild(go);
    return d;
  }

  function pin(it) {
    var src = photoOf(it), span = el("span", "fpin" + (src ? " has-photo" : "")), i = el("i"); i.appendChild(el("b", "", (it.kind || "맛").charAt(0)));
    // 사진은 글자 위에 덮는다. 못 불러오면 사진만 지워져 글자가 다시 보인다
    if (src) { var im = el("img"); im.src = src; im.alt = ""; im.setAttribute("onerror", "this.parentNode.parentNode.classList.remove('has-photo');this.remove()"); i.appendChild(im); }
    span.appendChild(i); span.appendChild(el("span", "fpin__name", it.name));
    var size = src ? [46, 54] : [34, 42], tip = src ? [23, 52] : [17, 38];
    var m = L.marker(it.at, { icon: L.divIcon({ className: "", html: span.outerHTML, iconSize: size, iconAnchor: tip, popupAnchor: [0, src ? -48 : -34] }) });
    m.bindPopup(popup(it), { maxWidth: 260, autoPanPadding: [24, 24] });
    m.on("add", function () { var e = m.getElement(); if (e) e.setAttribute("aria-label", it.name + (it.menu ? ", " + it.menu : "")); });
    m.on("popupopen popupclose", function (e) { var x = m.getElement(); if (x) x.classList.toggle("is-on", e.type === "popupopen"); });
    return m;
  }

  function draw() {
    if (!ready) return;
    var st = box.foodState || { items: [], kind: "" };
    var items = st.items.filter(function (it) { return Array.isArray(it.at) && (!st.kind || it.kind === st.kind); });
    var key = wrap.querySelector("[data-food-map-key]"), count = wrap.querySelector("[data-food-map-count]");
    count.textContent = (st.kind || "맛집") + " " + items.length + "곳";
    key.textContent = "";
    items.map(function (it) { return it.kind; }).filter(function (k, i, arr) { return k && arr.indexOf(k) === i; }).forEach(function (k) {
      var li = el("li"); li.appendChild(el("b", "", k.charAt(0))); li.appendChild(document.createTextNode(k)); key.appendChild(li);
    });
    map.closePopup(); group.clearLayers();
    group.addLayers(items.map(pin)); layNames();
    wrap.hidden = !st.items.some(function (it) { return Array.isArray(it.at); });
    if (wrap.hidden) return;
    map.invalidateSize();
    map.fitBounds(L.latLngBounds(items.map(function (it) { return it.at; }).concat([VENUE])), { padding: canvas.clientWidth < 600 ? [14, 40] : [36, 44], maxZoom: 16, animate: false });
  }

  function start() {
    Promise.all([css("leaflet@1.9.4/dist/leaflet.css"), css("leaflet.markercluster@1.5.3/dist/MarkerCluster.css"), js("leaflet@1.9.4/dist/leaflet.js"), js("./assets/js/food-map-base.js")])
      .then(function () { return js("leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js"); })
      .then(function () {
        var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        // 휴대폰에서도 한 손가락으로 지도 이동, 두 손가락으로 확대·축소(페이지는 지도 밖을 밀어 내린다)
        map = L.map(canvas, { scrollWheelZoom: false, dragging: true, zoomAnimation: !still, fadeAnimation: !still, markerZoomAnimation: !still, maxZoom: 17, zoomSnap: 0.5, maxBoundsViscosity: 1, zoomControl: false });
        // 마우스를 지도 위로 옮기면 휠로 확대·축소. 페이지를 내리다 지도가 마우스 밑으로 지나갈 때는 페이지가 계속 내려간다
        canvas.addEventListener("mousemove", function (e) { if (e.movementX || e.movementY) map.scrollWheelZoom.enable(); });
        canvas.addEventListener("mouseleave", function () { map.scrollWheelZoom.disable(); });
        L.control.zoom({ zoomInTitle: "확대", zoomOutTitle: "축소" }).addTo(map);
        map.attributionControl.setPrefix(false);
        map.attributionControl.addAttribution('지도 자료 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
        // 자료가 있는 범위 밖(빈 땅)은 보이지 않게 막는다
        var b = window.FOOD_MAP_BASE.box, edge = L.latLngBounds([b[0], b[1]], [b[2], b[3]]);
        var hold = function () { map.setMinZoom(Math.max(12, map.getBoundsZoom(edge, true))); };
        map.setView(VENUE, 14, { animate: false }); map.setMaxBounds(edge); hold(); map.on("resize", hold);
        base();
        L.marker(VENUE, { interactive: false, keyboard: false, zIndexOffset: -500, icon: L.divIcon({ className: "", iconSize: [0, 0], html: '<span class="fhere">소노벨 천안</span>' }) }).addTo(map);
        group = L.markerClusterGroup({ maxClusterRadius: 26, showCoverageOnHover: false, animate: !still, spiderLegPolylineOptions: { opacity: 0.35 },
          iconCreateFunction: function (c) { return L.divIcon({ className: "", iconSize: [40, 40], html: '<span class="fgroup">' + c.getChildCount() + "곳</span>" }); } }).addTo(map);
        map.on("zoomend", function () { wrap.classList.toggle("is-near", map.getZoom() >= NEAR); wrap.classList.toggle("is-far", map.getZoom() <= 13); });
        group.on("animationend", function () { layNames(); });
        ready = true; draw();
      })
      .catch(function (e) { wrap.hidden = true; console.warn("맛집 지도를 불러오지 못해 목록만 보여 줍니다.", e); });
  }

  box.addEventListener("food:change", draw);
  new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { o.disconnect(); start(); } }, { rootMargin: "600px" }).observe(wrap);
})();
