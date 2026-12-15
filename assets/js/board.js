/* board.js — 강사·사회자용 질문 화면(board.html, 라이브러리 없음)
   고른 강의실 · 세션의 질문을 공감 많은 순으로 크게 보여 준다. 주소는 site-data.js 의 askUrl 을 함께 쓴다(ask-lib.js).
   질문을 누르면 공감 수나 순서와 관계없이 확대되고, 목록이 새로 와도 그 질문에 머문다.
   [답변함] 은 목록 아래로, [숨기기] 는 참가자 화면에서도 내린다. 둘 다 저장소에 남아 다른 기기에서도 같다.
   암호는 Cloudflare 의 BOARD_CODE 에만 있고 이 파일에는 없다. 창을 닫으면 암호를 잊는다. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var ASK = window.ASK, EVERY = 10000, GIVE_UP = 20000;   // 새 질문 확인 간격 · 응답을 기다리는 시간
  var enter = $("[data-enter]"), form = $("[data-enter-form]"), note = $("[data-enter-msg]"), go = $("[data-enter-go]");
  var board = $("[data-board]"), list = $("[data-list]"), empty = $("[data-empty]"), sync = $("[data-sync]");
  var hid = $("[data-hid]"), hidList = $("[data-hid-list]"), office = $("[data-office-msg]"), test = $("[data-test]");
  var spot = $("[data-spot]"), spotText = $("[data-spot-text]");
  var me = null, items = [], at = null, timer = 0, round = 0, testing = false;
  var sent = {};          // 방금 누른 숨기기 · 답변함(저장소의 답이 올 때까지 이 값을 보여 준다)

  function ask(who, more) {
    var body = { code: who.code, room: who.room, session: +who.session };
    Object.keys(more).forEach(function (k) { body[k] = more[k]; });
    return ASK.call(body, GIVE_UP);
  }

  /* ---------- 들어가기 ---------- */
  if (new Date() >= new Date("2027-02-02T00:00:00+09:00")) form.elements.session.value = "2";
  if (!ASK.good) {
    go.disabled = true; note.textContent = "질문 저장소 주소가 아직 연결되지 않았습니다. 설정 안내의 주소 넣기를 먼저 마쳐 주세요.";
    return;
  }
  var WHY = { code: "암호가 맞지 않습니다.", setup: "Cloudflare 설정이 덜 되었습니다. DB 연결과 BOARD_CODE(8자 이상)를 확인하세요." };
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var who = { room: form.elements.room.value, session: form.elements.session.value, code: form.elements.code.value.trim() };
    if (!who.code) { note.textContent = "암호를 적어 주세요."; form.elements.code.focus(); return; }
    start(who);
  });
  function start(who) {
    go.disabled = true; note.textContent = "여는 중";
    ask(who, { action: "board" }).then(function (d) {
      if (!d.ok) { note.textContent = WHY[d.code] || "열지 못했습니다. 다시 눌러 주세요."; form.elements.code.focus(); return; }
      me = who; items = []; sent = {}; round++;
      try { sessionStorage.setItem("koseta39-board", JSON.stringify(who)); } catch (e) {}
      note.textContent = ""; office.textContent = "";
      enter.hidden = true; board.hidden = false; document.body.classList.add("is-board");
      $("[data-room]").textContent = who.room;
      $("[data-session]").textContent = "세션 " + who.session;
      take(d); $("[data-room]").focus({ preventScroll: true });
      later();
    }, function () { note.textContent = "연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요."; })
      .then(function () { go.disabled = false; });
  }

  /* ---------- 새 질문 확인 ---------- */
  function later() { clearTimeout(timer); if (me && !document.hidden) timer = setTimeout(refresh, EVERY); }
  function refresh() {
    var mine = ++round;
    clearTimeout(timer);
    ask(me, { action: "board" }).then(function (d) {
      if (!me || mine !== round) return;
      if (d.ok) take(d); else lost(d.code === "code" ? "암호가 바뀌었습니다. 강의실 바꾸기를 눌러 다시 여세요." : "");
      later();
    }, function () { if (me && mine === round) { lost(""); later(); } });
  }
  document.addEventListener("visibilitychange", function () { if (me && !document.hidden) refresh(); else clearTimeout(timer); });
  function clock() { return new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }); }
  function lost(why) { sync.textContent = why || "새 질문을 확인하지 못했습니다. 다시 연결하는 중"; sync.classList.add("is-bad"); }
  function take(d) {
    items = d.items; testing = !!d.testing;
    sync.textContent = "10초마다 확인 · " + clock(); sync.classList.remove("is-bad");
    ASK.calm(paint);
  }

  /* ---------- 그리기: 남은 질문(공감 많은 순) → 답변한 질문. 숨긴 질문은 접어 둔다 ---------- */
  function is(it, what) { var k = it.id + what; return k in sent ? sent[k] : !!it[what]; }
  function order() {
    return items.filter(function (it) { return !is(it, "hidden"); }).sort(function (a, b) {
      return is(a, "done") - is(b, "done") || b.up - a.up || b.at - a.at;
    });
  }
  function make(it) {
    var li = ASK.el("li"), open = ASK.el("button", "qs__open"), up = ASK.el("span", "qs__up"), text = ASK.el("span", "qs__text"), tools = ASK.el("div", "qs__tools");
    var done = ASK.el("button", "qs__done"), hide = ASK.el("button", "qs__hide");
    open.type = done.type = hide.type = "button";
    up.append(ASK.el("i", "", "공감"), ASK.el("b")); text.append(ASK.el("b", "", it.text), ASK.el("small"));
    open.append(up, text); tools.append(done, hide); li.append(open, tools);
    open.addEventListener("click", function () { show(it.id); });
    done.addEventListener("click", function () { mark(it.id, "done"); });
    hide.addEventListener("click", function () { mark(it.id, "hidden"); });
    return li;
  }
  function fill(li, it) {
    $(".qs__up b", li).textContent = it.up;
    $("small", li).textContent = ASK.hm(it.at) + (is(it, "done") ? " · 답변함" : "") + (it.test ? " · 시험" : "");
    $(".qs__done", li).textContent = is(it, "done") ? "답변함 취소" : "답변함";
    $(".qs__hide", li).textContent = is(it, "hidden") ? "다시 보이기" : "숨기기";
    li.classList.toggle("is-done", is(it, "done"));
  }
  function paint() {
    if (!me) return;
    var all = order(), gone = items.filter(function (it) { return is(it, "hidden"); });
    ASK.keyed(list, all, make, fill); ASK.keyed(hidList, gone, make, fill);
    hid.hidden = !gone.length; $("[data-hid-title]").textContent = "숨긴 질문 " + gone.length + "개";
    empty.hidden = all.length > 0;
    $("[data-left]").textContent = all.filter(function (it) { return !is(it, "done"); }).length;
    $("[data-test-state]").textContent = testing ? "시험 중 · 시간과 관계없이 질문을 받습니다." : "세션 시간에만 질문을 받습니다.";
    test.textContent = testing ? "시험 끝내기" : "시험 1시간 열기";
    if (at) paintSpot();
  }

  /* ---------- 숨기기 · 답변함 ---------- */
  function find(id) { return items.filter(function (it) { return it.id === id; })[0]; }
  function mark(id, what) {
    var it = find(id) || (at && at.id === id ? at : null), k = id + what;
    if (!it || k in sent) return;
    var on = !is(it, what);
    sent[k] = on; paint();
    ask(me, { action: "mark", q: id, what: what, on: on }).then(function (d) { if (!d.ok) throw 0; return true; })
      .catch(function () { lost((what === "done" ? "답변함" : "숨기기") + " 표시가 저장되지 않았습니다. 다시 눌러 주세요."); return false; })
      .then(function (ok) {
        if (ok) { it[what] = on ? 1 : 0; var now = find(id); if (now) now[what] = it[what]; round++; later(); }   // 그사이 떠난 옛 목록 요청은 버린다
        delete sent[k]; paint();
      });
  }

  /* ---------- 크게 보기: at 은 누른 질문. 목록이 새로 오거나 순서가 바뀌어도 그대로 둔다 ---------- */
  function show(id) { var it = find(id); if (!it) return; at = it; paintSpot(); if (!spot.open) spot.showModal(); spotText.focus(); spotText.scrollTop = 0; }
  function where() { return order().map(function (it) { return it.id; }).indexOf(at.id); }
  function paintSpot() {
    at = find(at.id) || at;
    var n = at.text.length, i = where();
    if (spotText.textContent !== at.text) spotText.textContent = at.text;
    spotText.dataset.size = n > 160 ? "l" : n > 60 ? "m" : "s";
    $("[data-spot-meta]").textContent = "공감 " + at.up + (is(at, "done") ? " · 답변함" : "") + (is(at, "hidden") ? " · 숨김" : "");
    $("[data-done]").textContent = is(at, "done") ? "답변함 취소" : "답변함";
    $("[data-hide]").textContent = is(at, "hidden") ? "다시 보이기" : "숨기기";
    $("[data-prev]").disabled = i <= 0; $("[data-next]").disabled = i < 0 || i >= order().length - 1;
  }
  function step(by) { var i = where(), all = order(); if (i >= 0 && all[i + by]) show(all[i + by].id); }
  $("[data-prev]").addEventListener("click", function () { step(-1); });
  $("[data-next]").addEventListener("click", function () { step(1); });
  $("[data-close]").addEventListener("click", function () { spot.close(); });
  // 확대한 채로 [답변함] · [숨기기] 를 누르면 목록으로 돌아간다(취소할 때는 그대로)
  function markAt(what) { var it = at, on = !is(it, what); mark(it.id, what); if (on) spot.close(); }
  $("[data-done]").addEventListener("click", function () { markAt("done"); });
  $("[data-hide]").addEventListener("click", function () { markAt("hidden"); });
  spot.addEventListener("close", function () { at = null; });
  spot.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  });

  /* ---------- 사무국: 시험 · 엑셀 ---------- */
  test.addEventListener("click", function () {
    var on = !testing;
    office.textContent = "바꾸는 중";
    ask(me, { action: "test", on: on }).then(function (d) {
      if (!d.ok) throw 0;
      testing = on; office.textContent = on ? "지금부터 1시간 동안 받습니다. 시험 질문은 세션 때 보이지 않습니다." : "시험을 끝냈습니다."; paint(); refresh();
    }).catch(function () { office.textContent = "바꾸지 못했습니다. 다시 눌러 주세요."; });
  });
  $("[data-export]").addEventListener("click", function () {
    office.textContent = "받는 중";
    ask(me, { action: "export" }).then(function (d) {
      if (!d.ok) throw 0;
      var day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "medium" });
      var rows = [["시각", "세션", "강의실", "질문", "공감", "답변함", "숨김"]].concat(d.items.map(function (it) {
        return [day.format(new Date(it.at)), it.session, it.room, it.text, it.up, it.done ? "O" : "", it.hidden ? "O" : ""];
      }));
      // = + - @ 로 시작하는 글을 엑셀이 계산하지 않게 앞에 작은따옴표를 붙인다
      var csv = rows.map(function (r) { return r.map(function (v) { v = String(v); return '"' + (/^[=+\-@\t]/.test(v) ? "'" + v : v).replace(/"/g, '""') + '"'; }).join(","); }).join("\r\n");
      var a = ASK.el("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })); a.download = "KOSETA39_질문.csv";
      document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
      office.textContent = "질문 " + d.items.length + "개를 받았습니다.";
    }).catch(function () { office.textContent = "받지 못했습니다. 다시 눌러 주세요."; });
  });

  /* ---------- 단추 ---------- */
  var full = $("[data-full]");
  if (!document.documentElement.requestFullscreen) full.hidden = true;
  full.addEventListener("click", function () { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); });
  document.addEventListener("fullscreenchange", function () { full.textContent = document.fullscreenElement ? "전체 화면 끝내기" : "전체 화면"; });
  $("[data-leave]").addEventListener("click", function () {
    clearTimeout(timer); round++; me = null; items = [];
    board.hidden = true; enter.hidden = false; document.body.classList.remove("is-board"); form.elements.code.focus();
  });

  // 새로고침해도 이어서 연다(창을 닫으면 다시 암호를 넣는다)
  var saved = null;
  try { saved = JSON.parse(sessionStorage.getItem("koseta39-board")); } catch (e) {}
  if (saved && saved.code) { form.elements.room.value = saved.room; form.elements.session.value = saved.session; form.elements.code.value = saved.code; start(saved); }
})();
