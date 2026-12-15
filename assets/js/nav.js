/* nav.js — 되돌아가기(라이브러리 없음)
   1 페이지 안 메뉴로 이동할 때 떠난 위치를 기록 → 휴대폰 뒤로가기 · "← 이전"을 누르면 그 자리로 돌아간다
     (메뉴로 온 기록이 없으면 "← 이전"은 바로 위 섹션으로 간다)
   2 맨 위로 단추 · 3 휴대폰 "더보기" 창
   끄는 법: index.html 에서 이 파일을 빼면 메뉴 이동만 남고 이전 · 맨 위로 · 더보기는 숨는다(nav-food.css 의 .js-nav). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var root = document.documentElement;
  root.classList.add("js-nav");

  /* ---------- 1 이동 기록 ---------- */
  function depth() { return (history.state && history.state.d) || 0; }
  function remember() { history.replaceState({ d: depth(), y: Math.round(scrollY) }, ""); }
  function headerH() { var h = $(".site-header"); return h ? h.offsetHeight : 0; }
  function show(target, smooth) {
    // 휴대폰에서 숨은 날짜 탭 안의 내용이면 그 탭부터 연다
    var day = target.closest("[role=tabpanel]");
    if (day && day.classList.contains("is-hidden-tab")) $("#" + day.getAttribute("aria-labelledby")).click();
    var y = target.id === "top" ? 0 : target.getBoundingClientRect().top + scrollY - headerH();
    scrollTo({ top: Math.max(0, y), behavior: smooth ? "auto" : "instant" });   // auto = CSS 의 부드러운 이동(움직임 줄이기 존중)
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var target = document.getElementById(a.getAttribute("href").slice(1));
    if (!target) return;
    e.preventDefault();
    var box = a.closest("dialog"); if (box && box.open) box.close();
    remember();
    history.pushState({ d: depth() + 1 }, "", a.getAttribute("href"));
    show(target, true);
  });
  addEventListener("popstate", function (e) {
    var y = e.state && e.state.y;
    if (typeof y === "number") requestAnimationFrame(function () { scrollTo({ top: y, behavior: "instant" }); });
  });

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-back]");
    if (!b) return;
    if (depth() > 0) { history.back(); return; }
    var sec = b.closest("section"), prev = sec && sec.previousElementSibling;
    while (prev && prev.tagName !== "SECTION") prev = prev.previousElementSibling;
    show(prev || $("#top"), true);
  });

  /* ---------- 2 맨 위로 ---------- */
  var up = $("[data-totop]");
  if (up) {
    var flip = function () { up.classList.toggle("is-on", scrollY > innerHeight * 0.8); };
    addEventListener("scroll", flip, { passive: true }); flip();
  }

  /* ---------- 3 더보기 ---------- */
  var more = $("#more"), opener = $("[data-open-more]");
  if (more && opener && more.showModal) {
    opener.addEventListener("click", function () { more.showModal(); });
    $("[data-close-more]", more).addEventListener("click", function () { more.close(); });
    more.addEventListener("click", function (e) { if (e.target === more) more.close(); });
  }
})();
