/* Counts taps on WhatsApp, Telegram and phone links (see functions/api/tap.js).
   Never delays or changes the link itself. No personal data is sent. */
(function () {
  "use strict";
  var last = {};

  function channelOf(href) {
    if (/^tel:/i.test(href)) return "phone";
    if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(href)) return "whatsapp";
    if (/^https:\/\/t\.me\//i.test(href)) return "telegram";
    return null;
  }

  function count(channel) {
    var now = Date.now();
    if (now - (last[channel] || 0) < 2000) return; // a double tap counts once
    last[channel] = now;
    try {
      navigator.sendBeacon("/api/tap", JSON.stringify({ channel: channel, page: location.pathname }));
    } catch (e) {}
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    var channel = a && channelOf(a.href);
    if (channel) count(channel);
  }, true);

  document.addEventListener("copy", function () {
    if (/\+?\d[\d\s\-()]{7,}/.test(String(window.getSelection() || ""))) count("copy-number");
  });
})();
