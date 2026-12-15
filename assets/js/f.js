/* f.js — 시안 F 전용 동작(라이브러리 없음). main.js 다음에 실행된다.
   1 메뉴 현재 위치 표시(상단 메뉴 · 휴대폰 아래 막대) · (2 · 3 강의실은 h.js) · 4 시간표 미니 막대의 "지금" 칸
   5 숙박 단계(마감 · 지금 단계)를 날짜에 맞춰 표시
   끄는 법: index.html 에서 이 파일을 빼면 메뉴 강조·단계 표시만 사라지고 내용은 그대로 보인다.
   시험용: 주소 뒤에 ?now=2027-02-01T14:00:00+09:00 */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var now = new Date();
  var q = new URLSearchParams(location.search);
  if (q.get("now") && !isNaN(new Date(q.get("now")))) now = new Date(q.get("now"));

  /* ---------- 1 메뉴 현재 위치 ---------- */
  var links = $$(".nav__list a, .tabbar a");
  var ids = links.map(function (a) { return a.getAttribute("href").slice(1); })
    .filter(function (v, i, arr) { return arr.indexOf(v) === i; });
  var secs = ids.map(function (id) { return document.getElementById(id); }).filter(Boolean);
  function mark(id) {
    links.forEach(function (a) {
      if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    // 아래 막대에 없는 섹션을 보는 중이면 "더보기"를 켠다
    var more = $("[data-covers]");
    if (more) { if (id && more.dataset.covers.split(" ").indexOf(id) > -1) more.setAttribute("aria-current", "true"); else more.removeAttribute("aria-current"); }
  }
  if ("IntersectionObserver" in window && secs.length) {
    var visible = {};
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      var on = secs.filter(function (s) { return visible[s.id]; })
        .sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; })[0];
      mark(on ? on.id : "");
    }, { rootMargin: "-40% 0px -55% 0px" });
    secs.forEach(function (s) { spy.observe(s); });
  }

  /* ---------- 2 · 3 강의실: 시안 H 에서는 h.js 가 맡는다 ---------- */

  /* ---------- 4 시간표 미니 막대 ---------- */
  $$("[data-seg-start]").forEach(function (i) {
    if (now >= new Date(i.dataset.segStart) && now < new Date(i.dataset.segEnd)) i.classList.add("is-now");
  });

  /* ---------- 5 숙박 단계 ---------- */
  $$("[data-from][data-to]").forEach(function (li) {
    var from = new Date(li.dataset.from), to = new Date(li.dataset.to), tag = $("[data-stage-tag]", li);
    if (now >= to) { li.classList.add("is-done"); if (tag) tag.textContent = "마감"; }
    else if (now >= from) { li.classList.add("is-now"); if (tag) tag.textContent = "지금 단계"; li.setAttribute("aria-current", "step"); }
  });
})();
