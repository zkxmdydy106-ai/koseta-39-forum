/* h.js — 시안 H 전용(라이브러리 없음). main.js · f.js 다음에 실행된다.
   1 내 일정: 1일차 · 2일차 테마를 따로 고른다(#rooms [data-plan]) → 강의실 · 교차도 금빛 이동선. 이 기기에 저장, ?plan=1-4 링크로 공유
   2 오늘의 안내([data-today]): 날짜에 맞춰 문구가 바뀐다
   끄는 법: index.html 에서 이 파일을 빼면 오늘의 안내는 12월 문구 그대로, 강의실 찾기는 단추만 남는다.
   시험용: 주소 뒤에 ?now=2027-02-01T20:00:00+09:00&plan=1-4 */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var q = new URLSearchParams(location.search);
  var fixedNow = q.get("now") && !isNaN(new Date(q.get("now"))) ? new Date(q.get("now")) : null;
  function now() { return fixedNow || new Date(); }
  var D = function (s) { return new Date(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  /* ---------- 자료(붙임1 · 붙임3) ---------- */
  var OPEN = "2027-02-01T13:30:00+09:00", CLOSE = "2027-02-02T12:10:00+09:00", DAY1_END = "2027-02-01T16:55:00+09:00";
  var STAY = [
    { s: "2026-11-23T09:00:00+09:00", e: "2026-11-27T16:30:00+09:00" },
    { s: "2026-11-27T16:30:00+09:00", e: "2027-01-01T00:00:00+09:00" }
  ];
  var ROW_Y = { "그랜드볼룸": 70, "에메랄드Ⅰ": 140, "에메랄드Ⅱ": 210, "사파이어Ⅰ": 280, "사파이어Ⅱ": 350 };
  var THEME = {   /* 테마 번호: [1일차 강의실, 2일차 강의실] */
    1: ["그랜드볼룸", "사파이어Ⅰ"], 2: ["에메랄드Ⅰ", "사파이어Ⅱ"], 3: ["에메랄드Ⅱ", "에메랄드Ⅱ"],
    4: ["사파이어Ⅰ", "그랜드볼룸"], 5: ["사파이어Ⅱ", "에메랄드Ⅰ"]
  };
  /* 시간표는 화면의 .prog 에서 읽는다(한 곳만 고치면 되도록) */
  var PROG = $$(".prog li[data-start]").map(function (li) {
    var place = $("[data-place]", li);
    var day = li.closest("#day2") ? 2 : 1;
    return {
      s: li.dataset.start, e: li.dataset.end, day: day,
      title: ($("[data-title]", li) || li).textContent.trim(),
      place: place ? (place.dataset.placeText || place.textContent.trim()) : "",
      session: li.classList.contains("k-session") ? day : 0,
      relay: /개회식|특강/.test(($("[data-title]", li) || li).textContent)
    };
  });

  /* ---------- 날짜(언제나 한국 시간) ---------- */
  function parts(d) {
    var o = {};
    new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  function md(d) { var p = parts(d); return p.month + ". " + p.day + ".(" + p.weekday + ")"; }
  function hm(d) { var p = parts(d); return p.hour + ":" + p.minute; }
  function dayIndex(d) { var p = parts(d); return Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5; }
  function dday(d) { return dayIndex(D(OPEN)) - dayIndex(d); }

  /* ---------- 1 내 일정 ---------- */
  var KEY = "koseta39-plan";
  var plan = { d1: 0, d2: 0, follow: true };   /* follow: 2일차를 따로 고르기 전에는 1일차를 따라간다 */
  (function load() {
    var m = /^([1-5])-([1-5])$/.exec(q.get("plan") || "");
    if (m) { plan = { d1: +m[1], d2: +m[2], follow: m[1] === m[2] }; return; }
    try { var v = JSON.parse(localStorage.getItem(KEY) || "null"); if (v && v.d1 >= 0 && v.d2 >= 0) plan = { d1: +v.d1 || 0, d2: +v.d2 || 0, follow: v.d1 === v.d2 }; } catch (e) {}
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ d1: plan.d1, d2: plan.d2 })); } catch (e) {} }
  function myRoom(day) { var t = day === 1 ? plan.d1 : plan.d2; return t ? THEME[t][day - 1] : ""; }

  var box = $("[data-plan]"), rooms = $("#rooms"), svg = rooms && $(".cross svg", rooms), mine = null, flow = null;
  if (svg) {
    var ns = "http://www.w3.org/2000/svg", nodes = $(".cross__nodes", svg);
    mine = document.createElementNS(ns, "path"); mine.setAttribute("class", "cross__mine");
    flow = document.createElementNS(ns, "path"); flow.setAttribute("class", "cross__flow");
    svg.insertBefore(mine, nodes); svg.insertBefore(flow, nodes);
    $$(".cross__r, .cross__tags g", svg).forEach(function (el) {
      el.addEventListener("click", function () { choose(1, +el.dataset.t); });
    });
  }

  function choose(day, t) {
    if (day === 1) { plan.d1 = t; if (plan.follow || !plan.d2) { plan.d2 = t; plan.follow = true; } }
    else { plan.d2 = t; plan.follow = t === plan.d1; if (!plan.d1) { plan.d1 = t; } }
    save(); renderPlan(); renderToday();
  }

  function renderPlan() {
    if (!box) return;
    $$("[data-d][data-t]", box).forEach(function (b) {
      var on = (+b.dataset.d === 1 ? plan.d1 : plan.d2) === +b.dataset.t;
      b.setAttribute("aria-pressed", String(on));
    });
    [1, 2].forEach(function (day) {
      var t = day === 1 ? plan.d1 : plan.d2, r = t ? THEME[t][day - 1] : "";
      $("[data-day" + day + "]", box).textContent = r || "—";
      $('[data-leg-t="' + day + '"]', box).textContent = "테마 " + (t || "—");
    });
    var msg = "1일차 테마를 고르면 2일차도 같은 테마로 맞춰집니다.";
    if (plan.d1 && plan.d1 === plan.d2) {
      msg = THEME[plan.d1][0] === THEME[plan.d1][1]
        ? "테마 3은 이틀 모두 에메랄드Ⅱ. 세션 2는 세션 1과 같은 발표를 반복합니다."
        : "세션 2는 세션 1과 같은 발표를 반복합니다. 2일차에 다른 테마를 들으려면 2일차 번호를 바꾸세요.";
    } else if (plan.d1 && plan.d2) {
      msg = "1일차 테마 " + plan.d1 + ", 2일차 테마 " + plan.d2 + " · 이틀 동안 테마 2개" + (myRoom(1) === myRoom(2) ? " · 강의실은 이틀 모두 " + myRoom(1) : "");
    }
    $("[data-plan-msg]", box).textContent = msg;
    if (rooms) {
      rooms.classList.toggle("has-plan", !!plan.d1);
      $$(".cross__tags g", rooms).forEach(function (g) { g.classList.toggle("is-on", +g.dataset.t === plan.d1); });
      $$(".cross__r", rooms).forEach(function (r) { r.classList.toggle("is-on", +r.dataset.t === plan.d1 && plan.d1 === plan.d2); });
    }
    if (mine && flow) {
      var a = myRoom(1), b = myRoom(2);
      var d = a && b ? "M150 " + ROW_Y[a] + " C 330 " + ROW_Y[a] + " 310 " + ROW_Y[b] + " 490 " + ROW_Y[b] : "";
      mine.setAttribute("d", d); flow.setAttribute("d", d);
    }
  }

  if (box) {
    $$("[data-d][data-t]", box).forEach(function (b) {
      b.addEventListener("click", function () { choose(+b.dataset.d, +b.dataset.t); });
    });
    var done = $("[data-plan-done]", box);
    $("[data-plan-copy]", box).addEventListener("click", function () {
      if (!plan.d1) { done.textContent = "테마를 먼저 고르세요"; return; }
      var url = location.href.split(/[?#]/)[0] + "?plan=" + plan.d1 + "-" + plan.d2 + "#rooms";
      var ok = function () { done.textContent = "링크를 복사했습니다"; setTimeout(function () { done.textContent = ""; }, 2400); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, function () { prompt("링크", url); });
      else prompt("링크", url);
    });
    $("[data-plan-clear]", box).addEventListener("click", function () {
      plan = { d1: 0, d2: 0, follow: true }; save(); renderPlan(); renderToday(); done.textContent = "";
    });
  }
  /* 안내 데스크의 1~5 칩 → 1일차 테마로 */
  $$("[data-pick-theme]").forEach(function (a) {
    a.addEventListener("click", function () { choose(1, +a.dataset.pickTheme); });
  });

  /* ---------- 2 오늘의 안내 ---------- */
  function li(label, title, sub, cls) {
    return '<li' + (cls ? ' class="' + cls + '"' : "") + "><span>" + esc(label) + "</span><b>" + title + "</b>" + (sub ? "<i>" + sub + "</i>" : "") + "</li>";
  }
  function roomLine(session) {
    var r = myRoom(session), t = session === 1 ? plan.d1 : plan.d2;
    return r ? "내 강의실 " + esc(r) + " · 테마 " + t : "테마별 5개 강의실";
  }
  function renderToday() {
    var el = $("[data-today]");
    if (!el) return;
    var t = now(), open = D(OPEN), close = D(CLOSE), d = dday(t);
    var head, rows, go = ["#stay", "숙박 확인"];
    var cur = PROG.filter(function (it) { return t >= D(it.s) && t < D(it.e); })[0];
    var nx = PROG.filter(function (it) { return D(it.s) > t; })[0];

    if (t < D(STAY[0].s)) {
      head = "숙박 1차 신청 " + md(D(STAY[0].s)) + " 09:00 시작";
      rows = li("숙박", "숙박 신청 앱 · 객실 단위 선착순", "충남 지회는 별도 조사 후 배정") + li("개회", "D-" + d, "2027. 2. 1.(월) 13:30 · 소노벨 천안");
    } else if (t < D(STAY[0].e)) {
      head = "숙박 1차 신청 · " + md(D(STAY[0].e)) + " 16:30 마감";
      rows = li("방법", "숙박 신청 앱 · 객실 1실 단위", "대표자 1명이 동숙자 이름 · 소속 입력") +
        li("접속", "개인 구글 계정 또는 시크릿 창", "학교 · 교육청 구글 계정으로는 열리지 않을 수 있음");
      go = ["https://is.gd/koseta39", "숙박 신청 앱 열기"];
    } else if (t < D(STAY[1].e)) {
      head = "숙박 1차 결과 안내 · 2차 조사";
      rows = li("숙박", "지회별 1차 결과 안내", "사무국장이 숙박 신청 앱 [사무국장] 탭에서 확인 또는 사무국 파일 전달") +
        li("발표", "발표자 · 주제 · 테마 편성표", "원고 수합 후 12월 안내") +
        li("개회", "D-" + d, "2027. 2. 1.(월) 13:30 · 소노벨 천안");
    } else if (dayIndex(t) < dayIndex(open)) {
      head = "개회까지 D-" + d;
      rows = li("~13:30", "등록", "2. 1.(월) 그랜드볼룸 로비 등록 데스크") +
        li("15:40", "세션 1", roomLine(1), plan.d1 ? "is-mine" : "") +
        li("기차", "천안아산역 ↔ 행사장 셔틀버스", "운행 시간 추후 안내");
      go = ["#rooms", "내 강의실 찾기"];
    } else if (t < open) {
      head = "오늘 13:30 개회 · 그랜드볼룸";
      rows = li("~13:30", "등록", "그랜드볼룸 로비 등록 데스크", "is-now") +
        li("13:30", "개회식 · 특강 1 배지영", "그랜드볼룸 · 에메랄드Ⅰ 이원중계") +
        li("15:40", "세션 1", roomLine(1), plan.d1 ? "is-mine" : "");
      go = ["#timetable", "오늘 일정"];
    } else if (t >= close) {
      head = "행사 종료";
      rows = li("자료", "디지털 자료집", "추후 안내") + li("영상", "특강 다시 보기", "추후 안내") + li("2028", "차기 개최지 강원", "");
      go = ["#help", "자료실 · 문의"];
    } else if (!cur && ((dayIndex(t) === dayIndex(open) && t >= D(DAY1_END)) || (dayIndex(t) === dayIndex(close) && nx && nx.session === 2))) {
      var tomorrow = dayIndex(t) === dayIndex(open), r1 = myRoom(1), r2 = myRoom(2);
      head = (tomorrow ? "내일" : "오늘") + " 09:00 세션 2";
      if (r2) {
        rows = li("09:00", "내 강의실 " + esc(r2) + " · 테마 " + plan.d2, r1 && r1 !== r2 ? "1일차 " + esc(r1) + "에서 이동" : "1일차와 같은 강의실", "is-mine") +
          li("10:15", "그랜드볼룸 집결", "10:30 특강 2 타일러 라쉬 · 12:10 폐회");
      } else {
        rows = li("교차", "2일차는 강의실이 바뀝니다", "테마 3만 같은 강의실") + [1, 2, 4, 5].map(function (n) { return li("테마 " + n, esc(THEME[n][0]) + " → " + esc(THEME[n][1]), THEME[n][0] === THEME[n][1] ? "같은 강의실" : ""); }).join("");
      }
      go = ["#rooms", "내 강의실 찾기"];
    } else {
      head = cur ? cur.title : (nx ? "다음 · " + nx.title : "");
      rows = "";
      if (cur) rows += li(hm(D(cur.s)) + "–" + hm(D(cur.e)), esc(cur.title), cur.session ? roomLine(cur.session) : esc(cur.place), "is-now" + (cur.session && myRoom(cur.session) ? " is-mine" : ""));
      if (nx && dayIndex(D(nx.s)) === dayIndex(t)) rows += li(hm(D(nx.s)), esc(nx.title), nx.session ? roomLine(nx.session) : esc(nx.place), nx.session && myRoom(nx.session) ? "is-mine" : "");
      if (cur && cur.relay) rows += li("중계", "에메랄드Ⅰ 이원중계", "유튜브 실시간 송출");
      go = ["#timetable", "시간표"];
    }
    var live = dayIndex(t) >= dayIndex(open) && dayIndex(t) <= dayIndex(close);
    $("[data-today-label]", el).textContent = md(t) + (live ? " " + hm(t) : "");
    $("[data-today-head]", el).textContent = head;
    $("[data-today-body]", el).innerHTML = rows;
    var a = $("[data-today-go]", el), ext = /^https?:/.test(go[0]);
    a.setAttribute("href", go[0]);
    $("span", a).textContent = go[1];
    if (ext) { a.target = "_blank"; a.rel = "noopener"; } else { a.removeAttribute("target"); a.removeAttribute("rel"); }
  }

  renderPlan();
  renderToday();
  if (!fixedNow) setInterval(renderToday, 30000);
})();
