/* ask-lib.js — 질문 칸(ask.js)과 질문 화면(board.js)이 함께 쓰는 도구. 저장소는 Cloudflare Worker(handoff/질문받기_worker.js) */
window.ASK = (function () {
  "use strict";
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 주소: https://이름.계정.workers.dev 처럼 뒤에 경로가 없는 것만 */
  var url = String((window.SITE || {}).askUrl || "").trim().replace(/\/$/, "");
  var good = /^https?:\/\/[^\s\/]+$/.test(url);

  /* 요청 한 번. 응답이 늦으면 포기하고 err.late 를 붙인다.
     머리말(headers)을 붙이지 않는다: 붙이면 브라우저가 확인 요청을 한 번 더 보내 하루 한도를 두 배로 쓴다 */
  function call(body, wait, query) {
    var ctl = new AbortController(), late = false;
    var stop = setTimeout(function () { late = true; ctl.abort(); }, wait);
    var opt = { credentials: "omit", referrerPolicy: "no-referrer", signal: ctl.signal };
    if (body) { opt.method = "POST"; opt.body = JSON.stringify(body); }
    return fetch(url + "/" + (query || ""), opt).then(function (r) { return r.json(); })
      .then(function (d) { clearTimeout(stop); return d || {}; }, function (e) { clearTimeout(stop); e.late = late; throw e; });
  }

  /* 누르는 도중에 목록이 바뀌어 다른 질문이 눌리지 않게, 손을 뗀 뒤에 그린다 */
  var down = false, waiting = null;
  function up() { setTimeout(function () { down = false; var f = waiting; waiting = null; if (f) f(); }, 300); }
  document.addEventListener("pointerdown", function () { down = true; }, true);
  document.addEventListener("pointerup", up, true);
  document.addEventListener("pointercancel", up, true);
  function calm(f) { if (down) waiting = f; else f(); }

  /* 목록 그리기: 이미 있는 줄은 다시 쓰고, 자리가 바뀌면 미끄러지듯 옮긴다 */
  function keyed(ul, items, make, paint) {
    var had = document.activeElement, rows = {}, tops = {};
    Array.prototype.forEach.call(ul.children, function (li) { rows[li.dataset.key] = li; tops[li.dataset.key] = li.getBoundingClientRect().top; });
    items.forEach(function (it, i) {
      var li = rows[it.id];
      if (!li) { li = make(it); li.dataset.key = it.id; }
      paint(li, it);
      if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
    });
    while (ul.children.length > items.length) ul.lastElementChild.remove();
    if (had && ul.contains(had) && document.activeElement !== had) had.focus({ preventScroll: true });
    if (still || !ul.animate) return;
    Array.prototype.forEach.call(ul.children, function (li) {
      var was = tops[li.dataset.key], by = was === undefined ? 0 : was - li.getBoundingClientRect().top;
      if (by) li.animate([{ transform: "translateY(" + by + "px)" }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(0.2, 0.9, 0.1, 1)" });
    });
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function hm(ms) { return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms)); }
  var mem = {};
  var store = {
    get: function (k) { try { var v = localStorage.getItem(k); return v === null ? mem[k] : JSON.parse(v); } catch (e) { return mem[k]; } },
    set: function (k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function newId() { return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8); }

  return { url: url, good: good, call: call, calm: calm, keyed: keyed, el: el, hm: hm, store: store, newId: newId };
})();
