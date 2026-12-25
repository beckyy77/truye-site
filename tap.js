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
    // data-tap="..." names a button that is not an ordinary contact link
    var el = e.target.closest && e.target.closest("[data-tap], a[href]");
    var channel = el && (el.getAttribute("data-tap") || channelOf(el.href));
    if (channel) count(channel);
  }, true);

  // Only our own contact numbers count, not e.g. a bank account number
  document.addEventListener("copy", function () {
    var copied = String(window.getSelection() || "").replace(/\D/g, "");
    var ours = Array.from(document.querySelectorAll('a[href^="tel:"], a[href^="https://wa.me/"]'))
      .some(function (a) {
        var number = a.getAttribute("href").split("?")[0].replace(/\D/g, "").slice(-9);
        return number.length === 9 && copied.indexOf(number) !== -1;
      });
    if (ours) count("copy-number");
  });
})();
