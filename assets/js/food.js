/* food.js — 주변 맛집 소개(#food). 자료는 site-data.js 에서 읽는다(라이브러리 없음).
   구글 시트(foodSheet)를 연결하면 시트 내용을, 못 읽으면 site-data.js 의 목록을 보여 준다. */
(function () {
  "use strict";
  var SITE = window.SITE || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var isUrl = function (u) { return /^https?:\/\/\S+$/.test(u || ""); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function outLink(href, cls, text) { var a = el("a", cls, text); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; }

  /* ---------- 맛집 ---------- */
  var box = $("[data-food]");
  if (!box) return;
  var list = $("[data-food-list]", box), kinds = $("[data-food-kinds]", box), empty = $("[data-food-empty]", box), form = $("[data-food-form]", box), more = $("[data-food-more]", box), note = $("[data-food-note]", box);
  var FIRST = 9, open = false, picked = "", shown = [];   // FIRST: 처음에 보이는 식당 수
  if (form && isUrl(SITE.foodForm)) { form.href = SITE.foodForm; form.hidden = false; }

  var COL = { "이름": "name", "식당이름": "name", "종류": "kind", "대표메뉴": "menu", "거리": "way", "영업시간": "hours", "주소": "addr", "전화": "tel", "소개": "memo", "지도": "map", "공개": "open" };

  function parseCsv(text) {
    var rows = [[]], cell = "", quoted = false;
    text = text.replace(/^﻿/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
      else if (c === '"') quoted = true;
      else if (c === ",") { rows[rows.length - 1].push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; rows[rows.length - 1].push(cell); cell = ""; rows.push([]); }
      else cell += c;
    }
    rows[rows.length - 1].push(cell);
    var keys = rows.shift().map(function (t) { return COL[t.replace(/\s/g, "")] || ""; });
    if (keys.indexOf("name") < 0) throw new Error("맛집 시트 첫 줄에 '이름' 칸이 없습니다");
    var gated = keys.indexOf("open") > -1;
    return rows.map(function (r) {
      var o = {}; keys.forEach(function (k, n) { if (k) o[k] = (r[n] || "").trim(); }); return o;
    }).filter(function (o) { return o.name && (!gated || /^(o|ㅇ|○|y|yes|true|공개)$/i.test(o.open || "")); });
  }

  // 지도 주소(map)를 따로 적지 않으면 네이버지도에서 "천안 + 읍면 + 이름"으로 찾는다
  function mapUrl(it) {
    if (isUrl(it.map)) return it.map;
    var area = (/\S+[읍면](?=\s)/.exec(it.addr || "") || [""])[0];
    return "https://map.naver.com/p/search/" + encodeURIComponent(["천안", area, it.name].filter(Boolean).join(" "));
  }
  box.foodMapUrl = mapUrl;

  function card(it) {
    var li = el("li", "eat"); li.dataset.search = "맛집 " + it.name + (it.kind ? " " + it.kind : "");
    if (it.kind) li.appendChild(el("span", "eat__kind", it.kind));
    li.appendChild(el("h3", "", it.name));
    if (it.menu) li.appendChild(el("p", "eat__menu", it.menu));
    if (it.memo) li.appendChild(el("p", "eat__memo", it.memo));
    var dl = el("dl", "eat__facts");
    [["거리", it.way], ["시간", it.hours], ["주소", it.addr], ["전화", it.tel]].forEach(function (f) {
      if (!f[1]) return;
      var row = el("div"); row.appendChild(el("dt", "", f[0]));
      var dd = el("dd"), digits = f[1].replace(/[^\d+]/g, "");
      if (f[0] === "전화" && digits.length > 6) { var t = el("a", "", f[1]); t.href = "tel:" + digits; dd.appendChild(t); } else dd.textContent = f[1];
      row.appendChild(dd); dl.appendChild(row);
    });
    if (dl.children.length) li.appendChild(dl);
    var map = mapUrl(it);
    var m = outLink(map, "eat__map", "네이버지도 보기"); m.setAttribute("aria-label", it.name + " 네이버지도 보기(새 탭)");
    li.appendChild(m);
    return li;
  }

  // 고른 종류와 "모두 보기" 상태에 맞춰 카드를 보이거나 숨긴다
  function paint() {
    Array.prototype.forEach.call(list.children, function (li, i) {
      li.hidden = picked ? shown[i].kind !== picked : !open && i >= FIRST;
    });
    Array.prototype.forEach.call(kinds.children, function (x) { x.setAttribute("aria-pressed", String(x.dataset.kind === picked)); });
    more.hidden = !!picked || open || shown.length <= FIRST;
    more.textContent = "나머지 " + (shown.length - FIRST) + "곳 더 보기";
    // 지도(food-map.js)에 지금 목록과 고른 종류를 알린다
    box.foodState = { items: shown, kind: picked };
    box.dispatchEvent(new CustomEvent("food:change"));
  }

  function render(items) {
    shown = (items || []).filter(function (it) { return it && it.name; });
    open = false; picked = "";
    list.textContent = ""; kinds.textContent = "";
    list.hidden = !shown.length; empty.hidden = !!shown.length;
    note.textContent = SITE.foodNote || ""; note.hidden = !shown.length || !SITE.foodNote;
    shown.forEach(function (it) { list.appendChild(card(it)); });
    var names = shown.map(function (it) { return it.kind; }).filter(function (k, i, arr) { return k && arr.indexOf(k) === i; });
    kinds.hidden = names.length < 2;
    if (!kinds.hidden) [""].concat(names).forEach(function (k) {
      var btn = el("button", "tool", k || "전체"); btn.type = "button"; btn.dataset.kind = k;
      btn.addEventListener("click", function () { picked = k; paint(); });
      kinds.appendChild(btn);
    });
    paint();
  }

  more.addEventListener("click", function () {
    open = true; paint();
    var next = $("a", list.children[FIRST]); if (next) next.focus({ preventScroll: true });
  });
  // 사이트 검색에서 숨어 있는 식당을 누르면 먼저 펼친다
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#find-"]');
    var hit = a && document.getElementById(a.getAttribute("href").slice(1));
    if (hit && hit.hidden && list.contains(hit)) { open = true; picked = ""; paint(); }
  }, true);

  render(SITE.food);
  if (SITE.foodSheet) {
    fetch(SITE.foodSheet).then(function (r) { if (!r.ok) throw new Error("맛집 시트 응답 " + r.status); return r.text(); })
      .then(function (t) { render(parseCsv(t)); })
      .catch(function (e) { console.warn("맛집 시트를 읽지 못해 site-data.js 목록을 보여 줍니다.", e); });
  }
})();
