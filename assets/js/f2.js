/* f2.js — 시안 F2 "부드러운 길잡이": 메뉴 표시(알약 모양)를 지금 보는 항목·마우스를 올린 항목으로 미끄러지게 옮긴다.
   지금 항목은 f.js 가 a[aria-current] 로 표시하고, 이 파일은 그 변화를 따라간다.
   끄는 법: index.html 에서 이 파일을 빼면 기본 시안 F 의 표시 방식으로 돌아간다(f2.css 도 함께 뺄 것). */
(function () {
  "use strict";
  var nav = document.querySelector(".nav"), list = nav && nav.querySelector(".nav__list");
  var tabbar = document.querySelector(".tabbar");
  var parts = [];

  if (list) {
    var hover = make("nav__pill nav__pill--hover"), cur = make("nav__pill");
    nav.insertBefore(hover, list); nav.insertBefore(cur, list);
    var place = function (pill, a) {
      if (!a) { pill.style.opacity = "0"; return; }
      var r = a.getBoundingClientRect(), base = nav.getBoundingClientRect();
      pill.style.width = r.width + "px";
      pill.style.height = r.height + "px";
      pill.style.transform = "translate(" + (r.left - base.left) + "px," + (r.top - base.top) + "px)";
      pill.style.opacity = "1";
    };
    var syncCur = function () { place(cur, list.querySelector("a[aria-current]")); };
    list.addEventListener("mouseover", function (e) { var a = e.target.closest("a"); if (a && !a.hasAttribute("aria-current")) place(hover, a); else hover.style.opacity = "0"; });
    list.addEventListener("mouseleave", function () { hover.style.opacity = "0"; });
    parts.push(syncCur);
  }

  if (tabbar) {
    var line = make("tabbar__line"); tabbar.appendChild(line);
    var links = Array.prototype.slice.call(tabbar.querySelectorAll("a, button"));
    parts.push(function () {
      var i = links.findIndex(function (a) { return a.hasAttribute("aria-current"); });
      line.style.opacity = i < 0 ? "0" : "1";
      if (i >= 0) line.style.transform = "translateX(" + (i * 100) + "%)";
    });
  }

  function make(cls) { var s = document.createElement("span"); s.className = cls; s.setAttribute("aria-hidden", "true"); return s; }
  function syncAll() { parts.forEach(function (f) { f(); }); }

  new MutationObserver(syncAll).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
  addEventListener("resize", syncAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncAll);
  syncAll();
})();
