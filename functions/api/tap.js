/* Tap counter: adds 1 to a daily total when a visitor taps a contact button.
   Stores only day, site, page, button type and a total. No IP address, cookie,
   phone number or message is stored.

   Needs a D1 database bound as TAPS (one database can serve both sites):

     CREATE TABLE IF NOT EXISTS taps (
       day TEXT NOT NULL, site TEXT NOT NULL, page TEXT NOT NULL,
       channel TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0,
       PRIMARY KEY (day, site, page, channel)
     );

   Without the database it does nothing, and the buttons still work. */

const PAGES = {
  "wegdesign.me": ["/", "/deposit/", "/graduation/", "/habesha-dresses/",
    "/measurements/", "/mens-traditional-wear/", "/wedding/"],
  "truye.me": ["/"],
};
const CHANNELS = ["whatsapp", "telegram", "phone", "copy-number", "review", "receipt"];
const BOTS = /(?<!cu)bot|crawl|spider|headless|preview/i; // CUBOT is a phone brand
const MAX_BODY = 300;
const PER_MINUTE = 10;  // taps per visitor
const PER_DAY = 500;    // most one row can reach in a day, whoever sends it

/* Per-visitor limit. Addresses live only in this server's memory, are cleared
   every minute and are never saved. Each server keeps its own list, so this
   slows a script down; PER_DAY is the hard stop for the totals. */
let windowStart = 0;
const seen = new Map();
function tooMany(ip) {
  const now = Date.now();
  if (now - windowStart > 60e3 || seen.size > 5000) { seen.clear(); windowStart = now; }
  const n = (seen.get(ip) || 0) + 1;
  seen.set(ip, n);
  return n > PER_MINUTE;
}

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function onRequestPost({ request, env }) {
  try {
    const host = new URL(request.url).host;
    const site = host.replace(/^www\./, "");
    if (!env.TAPS || !Object.hasOwn(PAGES, site)) return done(); // previews are not counted
    if (request.headers.get("Origin") !== `https://${host}`) return done();
    if (BOTS.test(request.headers.get("User-Agent") || "bot")) return done();
    if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY) return done();
    if (tooMany(request.headers.get("CF-Connecting-IP") || "unknown")) return done();

    const body = await request.text();
    if (body.length > MAX_BODY) return done();
    let tap;
    try { tap = JSON.parse(body); } catch { return done(); } // junk, not a fault
    const { channel, page } = tap || {};
    if (!CHANNELS.includes(channel)) return done();
    const path = String(page).replace(/index\.html$/, "").replace(/([^/])$/, "$1/");
    const known = PAGES[site].includes(path) ? path : "other";
    const day = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10); // UAE day

    await env.TAPS.prepare(
      `INSERT INTO taps (day, site, page, channel, count) VALUES (?, ?, ?, ?, 1)
       ON CONFLICT (day, site, page, channel) DO UPDATE SET count = count + 1
       WHERE count < ?`
    ).bind(day, site, known, channel, PER_DAY).run();
  } catch (e) { // never affects the visitor; the name alone shows up in the logs
    console.error("tap counter:", (e && e.name) || "error");
  }
  return done();
}
