/* main.js — 제39회 KOSETA 학술포럼 사이트의 동작. 라이브러리 없음, 서버 없이 페이지 안 내용만으로 동작한다.
   1 상단 바(스크롤하면 바탕) · 2 모바일 메뉴 · 3 D-day · 4 일정 "진행 중/다음" + 지금/다음 안내판
   5 1·2일차 탭(휴대폰) · 6 (강의실 찾기는 h.js) · 7 사이트 검색 · 8 첫 화면 제목 글자 등장
   9 화면에 들어오면 등장(섹션마다 다른 연출은 pages.css) · 10 숫자 카운트업 · 11 푸터 연도
   시험용: 주소 뒤에 ?now=2027-02-01T14:00:00+09:00 을 붙이면 그 시각 기준으로 "진행 중"이 표시된다. */
document.documentElement.classList.add("js"); // CSS 의 등장 연출은 JS 가 있을 때만(.js) 숨겼다가 보여 준다
(function () {
  "use strict";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- 1 상단 바 ---------- */
  var header = $(".site-header");
  if (header) {
    var stuck = function () { header.classList.toggle("is-stuck", scrollY > 40); };
    addEventListener("scroll", stuck, { passive: true }); stuck();
  }

  /* ---------- 2 모바일 메뉴 ---------- */
  var toggle = $(".nav-toggle"), nav = $("#site-nav");
  if (toggle && nav) {
    var setOpen = function (open) { toggle.setAttribute("aria-expanded", String(open)); nav.dataset.open = String(open); };
    toggle.addEventListener("click", function () { setOpen(toggle.getAttribute("aria-expanded") !== "true"); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.dataset.open === "true") { setOpen(false); toggle.focus(); }
    });
  }

  /* ---------- 3 D-day ---------- */
  var EVENT_START = new Date("2027-02-01T13:30:00+09:00");
  var EVENT_END = new Date("2027-02-02T12:10:00+09:00");
  var now = new Date();
  var q = new URLSearchParams(location.search);
  if (q.get("now") && !isNaN(new Date(q.get("now")))) now = new Date(q.get("now"));
  $$("[data-dday]").forEach(function (el) {
    var ms = EVENT_START - now;
    el.textContent = now > EVENT_END ? "종료" : ms <= 0 ? "진행 중" : "D-" + Math.ceil(ms / 86400000);
    el.classList.toggle("is-word", ms <= 0);
  });

  /* ---------- 4 일정: 진행 중 / 다음 ---------- */
  var nextMarked = false;
  $$("[data-start]").forEach(function (row) {
    var s = new Date(row.dataset.start), e = new Date(row.dataset.end);
    if (now >= s && now < e) { row.classList.add("is-now"); status(row, "진행 중"); }
    else if (!nextMarked && now < s) { row.classList.add("is-next"); status(row, "다음"); nextMarked = true; }
    else if (now >= e) row.classList.add("is-past");
  });
  function status(row, text) { var slot = $("[data-status]", row); if (slot) { slot.textContent = text; slot.hidden = false; } }

  var board = $("[data-nownext]");
  if (board) {
    var cur = $("[data-start].is-now"), nxt = $("[data-start].is-next");
    if (cur) fill("now", cur);
    else if (now < EVENT_START) put("now", "아직 행사 전입니다", "개회 2027. 2. 1.(월) 13:30 · 그랜드볼룸");
    else if (now > EVENT_END) put("now", "행사가 끝났습니다", "자료실에서 발표 자료를 다시 볼 수 있습니다");
    else put("now", "쉬는 시간입니다", "다음 순서를 확인하세요");
    if (nxt) fill("next", nxt); else put("next", "모든 순서가 끝났습니다", "함께해 주셔서 감사합니다");
    board.classList.toggle("is-live", !!cur);
  }
  function fill(key, row) {
    var t = $("[data-title]", row), time = $("[data-time]", row), place = $("[data-place]", row);
    if (place && place.dataset.placeText) place = { textContent: place.dataset.placeText };
    put(key, t ? t.textContent.trim() : "", [time && time.textContent.trim(), place && place.textContent.trim()].filter(Boolean).join(" · "));
  }
  function put(key, title, meta) {
    var a = $("[data-" + key + "-title]"), b = $("[data-" + key + "-meta]");
    if (a) a.textContent = title; if (b) b.textContent = meta;
  }

  /* ---------- 5 1·2일차 탭 (휴대폰에서만 보임, PC는 두 날짜 나란히) ---------- */
  $$("[role=tablist]").forEach(function (list) {
    var tabs = $$("[role=tab]", list);
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).classList.toggle("is-hidden-tab", !on);
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(tab); });
      tab.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { e.preventDefault(); select(tabs[(i + 1) % tabs.length], true); }
        if (e.key === "ArrowLeft") { e.preventDefault(); select(tabs[(i - 1 + tabs.length) % tabs.length], true); }
      });
    });
    select(now >= new Date("2027-02-02T00:00:00+09:00") && tabs[1] ? tabs[1] : tabs[0]);
  });

  /* ---------- 6 강의실 찾기는 h.js 가 맡는다 ---------- */

  /* ---------- 7 사이트 전체 검색 ([data-search] 가 붙은 내용을 찾는다) ---------- */
  var dlg = $("#search");
  if (dlg && dlg.showModal) {
    var input = $("input", dlg), out = $("[data-results]", dlg);
    // 창을 열 때마다 다시 모은다(맛집 목록처럼 나중에 그려지는 내용도 찾도록)
    var index = [], seq = 0;
    var collect = function () {
      index = $$("[data-search]").map(function (el) {
        if (!el.id) el.id = "find-" + seq++;
        return { label: el.dataset.search, text: el.textContent.replace(/\s+/g, " ").trim(), href: "#" + el.id };
      });
    };
    // "사파이어1" · "발표실"로 찾아도 "사파이어Ⅰ" · "강의실"이 나오게 맞춘다(글자 수는 그대로여야 강조 위치가 맞는다)
    var norm = function (s) { return s.toLowerCase().replace(/[Ⅰⅰ]/g, "1").replace(/[Ⅱⅱ]/g, "2").replace(/발표실/g, "강의실"); };
    var open = function () { collect(); dlg.showModal(); input.value = ""; render(""); input.focus(); };
    $$("[data-open-search]").forEach(function (b) { b.addEventListener("click", open); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName) && !dlg.open) { e.preventDefault(); open(); }
    });
    // 창 바깥(어두운 배경)을 눌렀을 때만 닫는다
    dlg.addEventListener("click", function (e) {
      if (e.target !== dlg) return;
      var r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
    $(".search__close", dlg).addEventListener("click", function () { dlg.close(); });
    input.addEventListener("input", function () { render(input.value.trim()); });
    // Enter 를 누르면 첫 번째 결과로 간다(결과가 없으면 창만 닫힘)
    $("form", dlg).addEventListener("submit", function (e) {
      var first = $("a", out);
      if (first && input.value.trim()) { e.preventDefault(); first.click(); location.hash = first.getAttribute("href"); }
    });
    var render = function (qs) {
      out.innerHTML = "";
      if (!qs) { out.innerHTML = '<li class="search__hint">예: 셔틀, 조식, 사파이어, 특강, 영어 발표</li>'; return; }
      var words = norm(qs).split(/\s+/);
      var hits = index.filter(function (it) {
        var hay = norm(it.label + " " + it.text);
        return words.every(function (w) { return hay.indexOf(w) > -1; });
      }).slice(0, 8);
      if (!hits.length) { out.innerHTML = '<li class="search__hint">"' + esc(qs) + '"에 맞는 내용이 없습니다.</li>'; return; }
      hits.forEach(function (it) {
        var li = document.createElement("li"), a = document.createElement("a");
        a.href = it.href;
        a.innerHTML = "<strong>" + esc(it.label) + "</strong><span>" + mark(snippet(it.text, words[0]), words) + "</span>";
        a.addEventListener("click", function () {
          dlg.close();
          var target = document.getElementById(it.href.slice(1));
          var det = target && target.closest("details"); if (det) det.open = true;
          if (target) { if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1"); setTimeout(function () { target.focus({ preventScroll: true }); }, 0); target.classList.add("is-found"); setTimeout(function () { target.classList.remove("is-found"); }, 2200); }
        });
        li.appendChild(a); out.appendChild(li);
      });
    };
    var snippet = function (t, w) { var i = norm(t).indexOf(w), s = Math.max(0, i - 24); return (s ? "…" : "") + t.slice(s, s + 90) + (t.length > s + 90 ? "…" : ""); };
    var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var mark = function (s, ws) {
      var alt = ws.filter(Boolean).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|");
      if (!alt) return esc(s);
      var html = "", last = 0;
      norm(s).replace(new RegExp(alt, "g"), function (hit, at) {
        html += esc(s.slice(last, at)) + "<mark>" + esc(s.slice(at, at + hit.length)) + "</mark>"; last = at + hit.length;
      });
      return html + esc(s.slice(last));
    };
  }

  /* ---------- 8 첫 화면 제목: 글자를 span 으로 나눠 순서대로 올린다(원문은 aria-label) ---------- */
  $$("[data-split]").forEach(function (el) {
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 1) { n.setAttribute("aria-hidden", "true"); walk(n); return; }
        if (n.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(function (word) {
          if (!word) return;
          if (/^\s+$/.test(word)) { frag.appendChild(document.createTextNode(" ")); return; }
          var w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
          Array.from(word).forEach(function (ch) {
            var c = document.createElement("span"); c.className = "ch"; c.style.setProperty("--i", i++); c.textContent = ch; w.appendChild(c);
          });
          frag.appendChild(w);
        });
        n.parentNode.replaceChild(frag, n);
      });
    })(el);
    setTimeout(function () { el.classList.add("is-split"); }, 80);
  });

  /* ---------- 9·10 화면에 들어오면 .is-in (연출은 pages.css) + 숫자 카운트업 ---------- */
  var targets = $$("[data-in],[data-count]");
  if (!("IntersectionObserver" in window) || reduce) {
    targets.forEach(function (el) { el.classList.add("is-in"); if (el.hasAttribute("data-count")) el.textContent = (+el.dataset.count).toLocaleString("ko-KR"); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        if (e.target.hasAttribute("data-count")) count(e.target);
        io.unobserve(e.target);
      });
    }, { threshold: 0.05, rootMargin: "0px 0px -8% 0px" });
    targets.forEach(function (el) { io.observe(el); });
  }
  function count(el) {
    var to = +el.dataset.count, t0 = performance.now(), dur = 1500;
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(to * e).toLocaleString("ko-KR");
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ---------- 11 푸터 연도 ---------- */
  var year = $("[data-year]"); if (year) year.textContent = "2027";
})();
