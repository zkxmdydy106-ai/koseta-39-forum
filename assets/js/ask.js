/* ask.js — 강사에게 질문하기(#ask, 라이브러리 없음)
   강의실을 누르면 질문 칸과 그 강의실에 올라온 질문이 열린다. 공감 많은 질문이 위로 온다(공감은 한 기기에서 질문마다 한 번).
   질문은 Cloudflare 에 쌓인다. 목록은 화면을 보고 있을 때만 1분마다 새로 받는다(무료 한도 하루 10만 건에 맞춘 간격).
   주소 · 여는 시간: site-data.js 의 askUrl · askOpen. 주소가 비어 있으면 이 부분 전체가 숨어 있다.
   테마 → 강의실은 #rooms 의 교차표에서, 내 강의실은 h.js 가 적어 둔 값에서 읽는다.
   시험용: 주소 뒤에 ?now=2027-02-01T15:50:00%2B09:00 (저장소 쪽은 질문 화면 board.html 의 사무국 > [시험 1시간 열기]를 눌러야 받는다) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var SITE = window.SITE || {}, ASK = window.ASK, box = $("[data-ask]");
  // 쓰지 않을 때는 자리까지 없앤다(사이트 검색에도 안 걸리게)
  function off() { $$("[data-ask],[data-ask-link],[data-ask-leg]").forEach(function (n) { n.remove(); }); }
  if (!box || !ASK || !ASK.url) { off(); return; }

  var slots = (SITE.askOpen || []).map(function (s) { return { n: s.session, open: new Date(s.open), close: new Date(s.close) }; });
  if (!ASK.good || !slots.length || slots.some(function (s) { return isNaN(s.open) || isNaN(s.close); })) {
    console.warn("질문 받기: site-data.js 의 askUrl(workers.dev 주소) 또는 askOpen 시간을 확인하세요. 질문 칸을 숨깁니다.");
    off(); return;
  }

  var COOL = 20;          // 한 번 보낸 뒤 다음 질문까지(초)
  var SLOW = 5000;        // 이보다 늦으면 기다리는 중이라고 알린다
  var GIVE_UP = 25000;    // 이보다 늦으면 실패로 본다
  var EVERY = 60000;      // 목록을 새로 받는 간격. 30초로 줄이면 700명일 때 무료 한도를 넘는다
  var FIRST = 10;         // 처음에 보이는 질문 수
  var LAST = "koseta39-ask-last", VOTES = "koseta39-ask-votes", DEVICE = "koseta39-ask-device";

  var rooms = $("#rooms"), head = $("[data-ask-head]", box), times = $("[data-ask-times]", box), doors = $("[data-ask-doors]", box);
  var form = $("[data-ask-form]", box), title = $("[data-ask-room]", form), area = $("textarea", form);
  var count = $("[data-ask-count]", form), send = $("[data-ask-send]", form), msg = $("[data-ask-msg]", form);
  var radios = $$('input[name="ask-session"]', form), doorBtns = $$("button", doors), legBtns = $$("[data-ask-leg]"), links = $$("[data-ask-link]");
  var MAX = area.maxLength;
  var room = "", busy = false, failed = false, lastSlot = 0;
  var tryKey = "", tryId = "", sentKey = "";
  var board = $("[data-ask-board]", box), list = $("[data-ask-list]", board), none = $("[data-ask-none]", board), more = $("[data-ask-more]", board);
  var sync = $("[data-ask-sync]", board), live = $("[data-ask-live]", board), total = $("[data-ask-total]", board);
  var got = {}, timer = 0, all = false;
  var votes = ASK.store.get(VOTES) || {}, device = ASK.store.get(DEVICE);
  if (!device) { device = ASK.newId(); ASK.store.set(DEVICE, device); }

  /* ---------- 시각(언제나 한국 시간) ---------- */
  var q = new URLSearchParams(location.search).get("now");
  var fixedNow = q && !isNaN(new Date(q)) ? new Date(q) : null;
  function now() { return fixedNow || new Date(); }
  function fmt(d) {
    var o = {};
    new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    return { day: o.month + ". " + o.day + ".(" + o.weekday + ")", time: o.hour + ":" + o.minute };
  }
  function current(t) { return slots.filter(function (s) { return t >= s.open && t < s.close; })[0]; }

  /* ---------- 강의실 ↔ 테마, 내 강의실 ---------- */
  var THEMES = $$("tbody tr", rooms).map(function (tr) {
    return { t: $("th", tr).textContent.trim(), at: $$("td", tr).map(function (td) { return td.textContent.trim(); }) };
  });
  function themeOf(r, session) {
    var hit = THEMES.filter(function (x) { return (x.at[session - 1] || "").indexOf(r) === 0; })[0];
    return hit ? hit.t : "";
  }
  function mine(session) { var b = $("[data-day" + session + "]", rooms); return b ? b.textContent.trim() : ""; }
  function session() { var on = radios.filter(function (r) { return r.checked; })[0]; return on ? +on.value : 0; }

  /* ---------- 그리기 ---------- */
  function say(text, kind) { msg.textContent = text; msg.dataset.kind = kind || ""; }

  function render() {
    var t = now(), cur = current(t);
    var next = slots.filter(function (s) { return s.open > t; })[0];
    // 적던 글이 있으면 마감이 지나도 칸을 닫지 않는다(받을지는 시트 쪽이 정한다)
    var keep = !form.hidden && (busy || area.value.trim());
    var open = !!cur || !!keep;

    head.textContent = cur ? "세션 " + cur.n + " 질문 받는 중 · " + fmt(cur.close).time + "까지"
      : next ? fmt(next.open).day + " " + fmt(next.open).time + "부터 질문을 받습니다"
      : "질문 받기가 끝났습니다";
    box.dataset.live = String(!!cur);
    times.hidden = open; doors.hidden = !open;
    if (!open) { form.hidden = true; board.hidden = true; room = ""; }
    rooms.classList.toggle("is-asking", !!cur);

    slots.forEach(function (s) {
      var li = $('[data-ask-slot="' + s.n + '"]', times), a = fmt(s.open), b = fmt(s.close);
      if (!li) return;
      $("b", li).textContent = a.time + "–" + b.time;
      $("i", li).textContent = a.day;
      $("em", li).textContent = t >= s.close ? "마감" : "예정";
      li.classList.toggle("is-past", t >= s.close);
      // 아직 시작하지 않은 세션은 고를 수 없다
      var radio = radios.filter(function (r) { return +r.value === s.n; })[0];
      if (radio) { radio.disabled = t < s.open; $("small", radio.parentNode).textContent = a.day + (radio.disabled ? " " + a.time + "부터" : ""); }
    });
    if (cur && cur.n !== lastSlot && !keep) { lastSlot = cur.n; radios.forEach(function (r) { r.checked = +r.value === cur.n; }); }

    legBtns.forEach(function (b) { b.hidden = !(cur && cur.n === +b.dataset.askLeg && mine(cur.n) && mine(cur.n) !== "—"); });
    links.forEach(function (a) { a.hidden = !(cur && cur.n === +a.dataset.askLink); });
    paintDoors();
  }

  function paintDoors() {
    var s = session(), my = mine(s);
    doorBtns.forEach(function (b) {
      var r = b.dataset.room, t = themeOf(r, s);
      b.setAttribute("aria-expanded", String(!form.hidden && r === room));
      $("small", b).textContent = t ? "테마 " + t : "";
      $("i", b).hidden = r !== my;
    });
    var th = themeOf(room, s);
    title.textContent = room + (th ? " · 테마 " + th : "");
  }

  function openRoom(r) {
    if (busy) return;
    room = r; form.hidden = false;
    say("");
    paintDoors(); follow();
    form.scrollIntoView({ block: "nearest" });
  }

  /* ---------- 보내기 ---------- */
  function waitLeft() {
    var last = +ASK.store.get(LAST) || 0;
    var left = Math.ceil(COOL - (Date.now() - last) / 1000);
    return left > 0 && left <= COOL ? left : 0;
  }
  function paintSend() {
    var left = busy ? 0 : waitLeft();
    send.textContent = busy ? "보내는 중" : left ? "다음 질문은 " + left + "초 뒤" : failed ? "다시 보내기" : "질문 보내기";
    send.setAttribute("aria-disabled", String(busy || left > 0));
    form.setAttribute("aria-busy", String(busy));
    area.readOnly = busy;
    if (left) setTimeout(paintSend, 1000);
  }
  function refuse(text) { say(text, "bad"); area.setAttribute("aria-invalid", "true"); area.focus(); }

  var WHY = {
    closed: "질문 받는 시간이 아니어서 저장되지 않았습니다.",
    session: "아직 시작하지 않은 세션입니다. 세션을 다시 고르세요.",
    empty: "질문을 적어 주세요.",
    long: "질문은 " + MAX + "자까지 보낼 수 있습니다.",
    busy: "지금 질문이 몰려 저장되지 않았습니다. 잠시 뒤 다시 보내세요."
  };

  function submit() {
    if (busy) return;
    var text = area.value.replace(/\r\n?/g, "\n").trim(), s = session(), r = room;
    if (!text) return refuse(WHY.empty);
    if (text.length > MAX) return refuse(WHY.long);
    var key = [s, r, text].join("|");
    if (key === sentKey) return refuse("방금 보낸 질문과 같은 내용입니다.");
    if (waitLeft()) return say("다음 질문은 " + waitLeft() + "초 뒤에 보낼 수 있습니다.", "bad");
    // 같은 글을 다시 보낼 때는 같은 번호를 쓴다 → 앞서 이미 저장됐더라도 시트에 두 번 적히지 않는다
    if (key !== tryKey) { tryKey = key; tryId = ASK.newId(); }

    busy = true; paintSend(); say("");
    var slow = setTimeout(function () { say("응답을 기다리는 중입니다. 화면을 닫지 마세요."); }, SLOW);

    // 응답에 저장됨 표시가 있을 때만 "보냈습니다"로 바꾼다
    ASK.call({ action: "ask", id: tryId, session: s, room: r, text: text }, GIVE_UP)
      .then(function (d) {
        if (d.ok === true && d.id === tryId) return "";
        return WHY[d.code] || "저장되지 않았습니다. 다시 보내세요.";
      }, function (e) {
        return e.late ? "응답이 없어 저장 여부를 확인하지 못했습니다. 다시 보내도 한 번만 저장됩니다."
          : "보내지 못했습니다. 인터넷 연결을 확인하고 다시 보내세요.";
      })
      .then(function (why) {
        clearTimeout(slow);
        busy = false; failed = !!why;
        if (why) say(why + " 적은 글은 그대로 있습니다.", "bad");
        else {
          sentKey = key; tryKey = "";
          ASK.store.set(LAST, Date.now());
          addMine(s, r, { id: tryId, at: Date.now(), text: text, up: 0, done: 0 });
          area.value = ""; paintCount();
          say("보냈습니다 · 세션 " + s + " · " + r, "ok");
        }
        paintSend();
      });
  }

  /* ---------- 올라온 질문 · 공감 ---------- */
  function where() { return room + "|" + session(); }
  function stop() { clearTimeout(timer); timer = 0; }

  /* 지금 보는 강의실의 목록을 따라간다: 받아 둔 것이 1분 안이면 그대로 쓰고, 지났으면 새로 받는다 */
  function follow() {
    stop();
    board.hidden = form.hidden;
    if (board.hidden) return;
    all = false; paintList();
    next();
  }
  function next() {
    stop();
    if (board.hidden || document.hidden) return;
    var had = got[where()], left = had ? had.at + had.gap - Date.now() : 0;
    timer = setTimeout(load, Math.max(0, left));
  }
  function load() {
    var key = where(), r = room, s = session(), had = got[key] || (got[key] = { items: null });
    // 700명이 같은 순간에 몰리지 않게 간격을 조금씩 다르게 둔다
    had.at = Date.now(); had.gap = EVERY + Math.random() * 10000; had.bad = false;
    if (key === where()) paintList();
    ASK.call(null, GIVE_UP, "?room=" + encodeURIComponent(r) + "&session=" + s).then(function (d) {
      if (!d.ok) throw new Error(d.code);
      take(had, d.items);
    }).catch(function () { had.bad = true; }).then(function () { if (key === where()) ASK.calm(paintList); });
    next();
  }
  /* 새로 받은 목록으로 바꾼다. 방금 내가 보낸 질문과 공감은 목록이 따라올 때까지 내 화면의 값을 쓴다 */
  function take(had, items) {
    var kept = (had.items || []).filter(function (it) { return it.fresh > Date.now(); });
    had.items = items;
    kept.forEach(function (it) {
      var same = had.items.filter(function (x) { return x.id === it.id; })[0];
      if (same) { same.up = it.up; same.fresh = it.fresh; } else if (it.mine) had.items.push(it);
    });
    had.time = Date.now(); had.bad = false;
  }
  /* 저장소와 같은 순서: 답변 안 한 질문 먼저, 공감 많은 순, 같으면 새 질문 위. 공감을 누르면 그 자리에서 바로 다시 줄 세운다 */
  function shown(it) { return Math.max(it.up, votes[it.id] ? 1 : 0); }
  function order(items) {
    return items.slice().sort(function (a, b) { return (a.done - b.done) || (shown(b) - shown(a)) || (b.at - a.at); });
  }
  function addMine(s, r, it) {
    var had = got[r + "|" + s];
    if (!had) return;
    had.items = had.items || [];
    it.mine = true; it.fresh = Date.now() + 10000;
    had.items.push(it); ASK.calm(paintList);
  }

  function paintList() {
    var had = got[where()] || {}, items = order(had.items || []);
    sync.textContent = had.bad ? "목록을 새로 받지 못함" : had.time ? "1분마다 새로 고침 · " + ASK.hm(had.time) : "";
    total.textContent = had.items ? items.length : "";
    none.hidden = items.length > 0;
    none.textContent = had.items ? "아직 올라온 질문이 없습니다." : had.bad ? "올라온 질문을 불러오지 못했습니다. 1분 뒤 다시 확인합니다." : "불러오는 중";
    more.hidden = all || items.length <= FIRST;
    more.textContent = "나머지 질문 " + (items.length - FIRST) + "개 더 보기";
    ASK.keyed(list, all ? items : items.slice(0, FIRST), function (it) {
      var li = ASK.el("li"), p = ASK.el("p", "", it.text), meta = ASK.el("small"), b = ASK.el("button");
      b.type = "button"; b.append(ASK.el("span", "", "공감"), ASK.el("b"));
      p.id = "askq-" + it.id; b.setAttribute("aria-describedby", p.id);
      b.addEventListener("click", function () { vote(it.id); });
      li.append(p, meta, b);
      return li;
    }, function (li, it) {
      var on = !!votes[it.id];
      $("small", li).textContent = ASK.hm(it.at) + (it.mine ? " · 방금 보냄" : "") + (it.done ? " · 답변함" : "");
      $("button", li).setAttribute("aria-pressed", String(on));
      $("button b", li).textContent = shown(it);
      li.classList.toggle("is-done", !!it.done);
    });
  }
  more.addEventListener("click", function () { all = true; paintList(); var b = $("li:nth-child(" + (FIRST + 1) + ") button", list); if (b) b.focus({ preventScroll: true }); });

  var voting = {};
  function vote(id) {
    var had = got[where()];
    // 보내는 사이에 목록이 새로 올 수 있어 그때그때 다시 찾는다
    function find() { return (had.items || []).filter(function (x) { return x.id === id; })[0]; }
    if (!had || !find() || voting[id]) return;
    var on = !votes[id], was = find().up;
    function put(yes, up) {
      var it = find();
      votes[id] = yes ? 1 : 0; ASK.store.set(VOTES, votes);
      if (it) { it.up = Math.max(0, up); it.fresh = Date.now() + 10000; }
      paintList();
    }
    voting[id] = true; live.textContent = ""; put(on, was + (on ? 1 : -1));
    var key = where();
    ASK.call({ action: "up", q: id, device: device, on: on, room: room, session: session() }, GIVE_UP).then(function (d) {
      if (d.ok) {
        // 답에 그 강의실의 최신 목록이 함께 오면 다른 사람들의 공감도 바로 반영하고, 다음 새로 고침을 1분 뒤로 미룬다
        if (d.items && key === where()) { take(had, d.items); had.at = Date.now(); had.gap = EVERY + Math.random() * 10000; next(); }
        put(on, d.up); return;
      }
      put(!on, was);
      if (d.code === "gone") { had.items = had.items.filter(function (x) { return x.id !== id; }); paintList(); }
      tell(d.code === "gone" ? "사회자가 내린 질문입니다." : d.code === "closed" ? "질문 받는 시간이 끝나 공감이 저장되지 않았습니다." : "");
    }, function () { put(!on, was); tell(""); }).then(function () { voting[id] = false; });
  }
  function tell(text) { live.textContent = sync.textContent = text || "공감이 저장되지 않았습니다. 다시 누르세요."; }
  document.addEventListener("visibilitychange", next);

  function paintCount() { count.textContent = area.value.length + " / " + MAX; }

  /* ---------- 누르기 ---------- */
  doorBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      if (busy) return;
      if (!form.hidden && room === b.dataset.room) { form.hidden = true; paintDoors(); follow(); } else openRoom(b.dataset.room);
    });
  });
  function jump(r) { openRoom(r); area.focus({ preventScroll: true }); box.scrollIntoView({ block: "start" }); }
  legBtns.forEach(function (b) { b.addEventListener("click", function () { jump(mine(+b.dataset.askLeg)); }); });
  // 교차도의 강의실 이름도 누를 수 있다(화면낭독기 · 키보드는 위의 강의실 단추를 쓴다)
  $$(".cross__lab text", rooms).forEach(function (el) {
    el.addEventListener("click", function () { if (rooms.classList.contains("is-asking")) jump(el.textContent.trim()); });
  });
  radios.forEach(function (r) { r.addEventListener("change", function () { paintDoors(); follow(); }); });
  area.addEventListener("input", function () { area.removeAttribute("aria-invalid"); paintCount(); if (msg.dataset.kind) say(""); });
  form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
  // 위에서 테마를 바꾸면 "내 강의실" 표시도 따라 바뀐다
  new MutationObserver(render).observe($("[data-plan]", rooms), { subtree: true, childList: true, characterData: true });

  box.hidden = false; box.dataset.search = "강사에게 질문하기";
  paintCount(); paintSend(); render();
  if (!fixedNow) setInterval(render, 15000);
})();
