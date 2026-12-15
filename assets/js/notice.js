/* notice.js — 공지 카톡방 단추. site-data.js 의 chatUrl 에 오픈채팅 링크가 있을 때만 보인다.
   끄는 법: chatUrl 을 "" 로 비운다. */
(function () {
  "use strict";
  var box = document.getElementById("notice");
  var m = /open\.kakao\.com\/[^\s"'<>]+/.exec((window.SITE && window.SITE.chatUrl) || "");   // 초대 글을 통째로 붙여도 링크만 쓴다
  if (!box || !m) return;
  box.querySelector("[data-chat]").href = "https://" + m[0];
  box.dataset.search = "당일 공지 카톡방";   // 사이트 검색에는 보일 때만 잡힌다
  box.hidden = false;
})();
