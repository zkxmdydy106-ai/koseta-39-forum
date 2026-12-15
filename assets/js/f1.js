/* f1.js — 시안 F1 "길을 따라": 셔틀 노선의 버스 점(SVG animateMotion)을 화면에 보일 때만 움직인다.
   움직임 줄이기 설정이면 멈춘 채로 둔다. 끄는 법: index.html 에서 이 파일을 뺀다(점은 계속 움직임). */
(function () {
  "use strict";
  var svg = document.querySelector(".route__line svg");
  if (!svg || !svg.pauseAnimations) return;
  svg.pauseAnimations();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (es) {
    if (es[0].isIntersecting) svg.unpauseAnimations(); else svg.pauseAnimations();
  }).observe(svg);
})();
