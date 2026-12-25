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
const CHANNELS = ["whatsapp", "telegram", "phone", "copy-number"];
const BOTS = /bot|crawl|spider|headless|preview/i;
const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function onRequestPost({ request, env }) {
  try {
    const host = new URL(request.url).host;
    const site = host.replace(/^www\./, "");
    if (!env.TAPS || !Object.hasOwn(PAGES, site)) return done(); // previews are not counted
    if (request.headers.get("Origin") !== `https://${host}`) return done();
    if (BOTS.test(request.headers.get("User-Agent") || "bot")) return done();
    if (Number(request.headers.get("Content-Length") || 0) > 300) return done();

    const { channel, page } = JSON.parse(await request.text());
    if (!CHANNELS.includes(channel)) return done();
    const path = String(page).replace(/index\.html$/, "").replace(/([^/])$/, "$1/");
    const known = PAGES[site].includes(path) ? path : "other";
    const day = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10); // UAE day

    await env.TAPS.prepare(
      `INSERT INTO taps (day, site, page, channel, count) VALUES (?, ?, ?, ?, 1)
       ON CONFLICT (day, site, page, channel) DO UPDATE SET count = count + 1`
    ).bind(day, site, known, channel).run();
  } catch (e) { /* a counting problem must never affect the visitor */ }
  return done();
}
