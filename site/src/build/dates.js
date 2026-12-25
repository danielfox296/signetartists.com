/* When each page's content last changed: page-dates.json. */
import crypto from "node:crypto";

const denver = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Denver" });

// What a reader and a search engine see of a page: its title, description and
// share picture, and the words, links and pictures of <main>. Left out: the
// header and footer every page shares, scripts, class names and the ?v= of a
// file, so a menu or a style change is not a change to every page.
export function contentHash(html) {
  const main = (/<main\b[\s\S]*<\/main>/.exec(html) || [""])[0].replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ");
  const text = main.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const urls = [...main.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((x) => x[1].replace(/([?&])v=[^&#"]*/, "$1"));
  const alts = [...main.matchAll(/\salt="([^"]*)"/g)].map((x) => x[1]);
  const head = [/<title>([^<]*)/, /<meta name="description" content="([^"]*)/, /<meta property="og:image" content="([^"]*)/].map((r) => (r.exec(html) || ["", ""])[1]);
  return crypto.createHash("sha1").update(JSON.stringify([head, text, urls, alts])).digest("hex");
}

// {url: {hash, date}}. previous is the live site's own page-dates.json: a page
// whose content matches it keeps its date, one that differs is dated today. A
// page that previous doesn't know takes the date given for it.
export function pageDates(pages, previous = {}, today = denver()) {
  const out = {};
  for (const { url, html, date } of pages) {
    const hash = contentHash(html);
    const was = previous[url];
    out[url] = { hash, date: !was ? date : was.hash === hash ? was.date : [today, was.date].filter(Boolean).sort().pop() };
  }
  return out;
}
