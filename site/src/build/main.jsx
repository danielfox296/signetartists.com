/* The static build: content/ in, the whole site out, the same files
   build.py wrote. Every page is rendered with the editor's own components.

   node site/scripts/build.mjs --out <folder>          build the site
   node site/scripts/build.mjs --out <folder> --images <cache>
                                                       and its pictures' copies (deploys)
   node site/scripts/build.mjs --render-sections <f>   render sections (converter check)
*/
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { transformSync } from "esbuild";
import { renderToStaticMarkup } from "react-dom/server";
import { createModel, outputFor, prefixFor, pySort } from "../lib/model.js";
import { plan } from "../lib/plan.js";
import { Site } from "../components/parts.jsx";
import { Body } from "../components/layout.jsx";
import { Item } from "../components/registry.jsx";
import { PostArticle } from "../components/post.jsx";
import { WatchPage, watchHeadExtra } from "../components/generated.jsx";
import { makeSchema, schemaTag } from "./schema.js";
import { document, head, redirectStub } from "./head.js";
import { llmsFull, llmsIndex, rss, sitemap, videoSitemap } from "./feeds.js";
import { pageDates } from "./dates.js";
import { fingerprint, stylesheet, stylesOf } from "./styles.js";
import { esc } from "../lib/util.js";
import { LAYOUT_FILES } from "../lib/layouts.js";
import { repoPath, SHARE, sharePath, widthsFor, YT_WIDTHS } from "../lib/pictures.js";
import { imageDims, makeImages } from "./images.js";
import { sheet, splitSvg } from "./sprites.js";
import { withPolicy } from "./csp.js";
import { BRANCH, MINI_LAUREL } from "../components/honors.jsx";

const REPO = process.cwd();
const CONTENT = path.join(REPO, "content");

const j = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const dirJson = (d) =>
  fs
    .readdirSync(d)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .sort(pySort)
    .map((name) => [name, j(path.join(d, name + ".json"))]);

export function loadContent(dir = CONTENT) {
  const at = (p) => path.join(dir, p);
  const pages = dirJson(at("pages")).map(([slug, d]) => Object.assign(d, { slug }));
  return {
    dir,
    site: j(at("site.json")),
    header: j(at("shared/header.json")),
    footer: j(at("shared/footer.json")),
    logoStrip: j(at("shared/logo-strip.json")),
    roster: j(at("roster.json")),
    acts: Object.fromEntries(dirJson(at("acts"))),
    videos: dirJson(at("videos")).map(([, v]) => v).sort((a, b) => a.order - b.order),
    posts: dirJson(at("posts")).map(([, d]) => d),
    pages,
    redirects: j(at("redirects.json")),
    photoFocus: j(at("photo-focus.json")),
    lastmod: fs.existsSync(at("lastmod.json")) ? j(at("lastmod.json")) : {},
    repertoire: j(at("repertoire.json")),
    testimonials: fs.existsSync(at("records/testimonials.json")) ? j(at("records/testimonials.json")) : null,
    imageAlts: fs.existsSync(at("records/image-alts.json")) ? j(at("records/image-alts.json")) : {},
    layouts: {
      act: fs.existsSync(at("layouts/act-page.json")) ? j(at("layouts/act-page.json")) : null,
      ...Object.fromEntries(Object.entries(LAYOUT_FILES).map(([k, f]) => [k, fs.existsSync(at(`layouts/${f}`)) ? j(at(`layouts/${f}`)) : null])),
    },
    styles: fs.existsSync(at("styles.json")) ? j(at("styles.json")) : null,
    logoSvg: (id) => fs.readFileSync(path.join(REPO, "img", "logos", `${id}.svg`), "utf8"),
    exists: (rel) => fs.existsSync(path.join(REPO, rel)),
  };
}

// Where the subject of a photo sits: object-position joins the style of
// every <img> showing it, on every page.
export function photoFocus(m, html) {
  const focus = Object.fromEntries(Object.entries(m.c.photoFocus).filter(([k]) => !k.startsWith("_")));
  if (!Object.keys(focus).length) return html;
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = /\ssrc="([^"]*)"/.exec(tag);
    if (!src) return tag;
    let p = src[1].split("?")[0].split("#")[0].replace(/^(?:\.\.\/)+|^\//, "");
    if (p.startsWith(m.SITE_URL + "/")) p = p.slice(m.SITE_URL.length + 1);
    const pos = focus[p];
    if (!pos) return tag;
    const st = /\sstyle="([^"]*)"/.exec(tag);
    if (st) {
      const kept = st[1].split(";").filter((d) => d.trim() && !d.trim().toLowerCase().startsWith("object-position")).join(";");
      const value = (kept.trim() ? kept.trimEnd() + "; " : "") + `object-position: ${pos};`;
      return tag.slice(0, st.index) + ` style="${value}"` + tag.slice(st.index + st[0].length);
    }
    return tag.slice(0, 4) + ` style="object-position: ${pos};"` + tag.slice(4);
  });
}

const Section = Item;

// The pictures the pages show with copies (lib/pictures.js), as they are
// drawn: from a local file whose size is known, or a YouTube video's own.
function picturesFor(dims) {
  const used = new Set();
  const yt = new Set();
  const share = new Map();
  return {
    used,
    yt,
    share,
    of(src) {
      const p = repoPath(src);
      const y = p && /^img\/yt\/([\w-]{11})\.jpg$/.exec(p);
      if (y) {
        yt.add(y[1]);
        return { widths: YT_WIDTHS, w: 1280, h: 720 };
      }
      const d = p && dims.get(p);
      if (!d) return null;
      used.add(p);
      return { widths: widthsFor(d.w), w: d.w, h: d.h };
    },
  };
}

// A page's first picture, when its first section has one, is the page's
// hero: it is asked for first and never waits to be scrolled to.
export function hero(html) {
  const main = html.indexOf("<main");
  const first = main < 0 ? -1 : html.indexOf("<section", main);
  if (first < 0) return html;
  const end = html.indexOf("</section>", first);
  const img = /<img\b[^>]*>/g;
  img.lastIndex = first;
  const m = img.exec(html);
  if (!m || (end >= 0 && m.index > end)) return html;
  let tag = m[0].replace(/\sloading="lazy"/, "");
  if (!/\sfetchpriority=/.test(tag)) tag = tag.replace(/^<img/, '<img fetchpriority="high"');
  return html.slice(0, m.index) + tag + html.slice(m.index + m[0].length);
}

// Each Check a Date button gains a second way in: the chat box, opened by
// chat.js. Without the chat box the click follows the button to the form.
const CHECK_DATE = /<a\b(?=[^>]*\sclass="btn[ "])(?=[^>]*\shref="([^"]*contact\/(?:\?[^"#]*)?)")[^>]*>Check a [Dd]ate<\/a>/g;
function chatButtons(html) {
  return html.replace(CHECK_DATE, (a, href) => `${a}<button type="button" class="chat-link" data-chat="${href}">Or chat with us</button>`);
}

// A link that opens the Check a Date form with a pick (contact/?act=<id>)
// carries it after a # instead, so every one of them is the same address to a
// search engine. acts.js reads either.
export function formLinks(html) {
  return html.replace(/((?:href|data-chat)="[^"]*\bcontact\/)\?(?=(?:act|venue|program|package|photo-video)=)/g, "$1#");
}

// A hub's page index lists each page and post once on the page: a link the
// page already makes above or below it (in its copy, cards or idea lists)
// comes off the index, a group left empty goes, and so does an empty article
// row, or the whole index if nothing is left. The breadcrumb doesn't count.
const HUB_NAV = /<nav class="hub-cards"[\s\S]*?<\/nav>/;
const pathOf = (h) => h.split("#")[0];
export function hubOnce(html) {
  const nav = HUB_NAV.exec(html);
  if (!nav) return html;
  const navEnd = nav.index + nav[0].length;
  const mainAt = html.indexOf("<main");
  const mainEnd = html.indexOf("</main>");
  if (mainAt < 0 || mainEnd < navEnd) return html;
  const rest = (html.slice(mainAt, nav.index) + html.slice(navEnd, mainEnd)).replace(/<nav class="breadcrumb"[\s\S]*?<\/nav>/, "");
  const linked = new Set([...rest.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map((x) => pathOf(x[1])));
  const out = nav[0]
    .replace(/<li><a class="hub-chip" href="([^"]*)">[\s\S]*?<\/a><\/li>/g, (li, h) => (linked.has(pathOf(h)) ? "" : li))
    .replace(/<li><a class="post-card" href="([^"]*)">[\s\S]*?<\/a><\/li>/g, (li, h) => (linked.has(pathOf(h)) ? "" : li))
    .replace(/<div class="def-row hub-group"[^>]*><h3 class="hub-group__label">[^<]*<\/h3><ul class="hub-chips"><\/ul><\/div>/g, "")
    .replace(/<div class="hub-articles">(?:(?!<div class="hub-articles">)[\s\S])*?<ul class="post-rail"><\/ul>(?:<script>[\s\S]*?<\/script>)?<\/div>/g, "");
  if (!/<a\b/.test(out)) {
    const from = html.lastIndexOf("<section", nav.index);
    const to = html.indexOf("</section>", navEnd);
    if (from > mainAt && to > 0) return html.slice(0, from) + html.slice(to + "</section>".length);
  }
  return html.slice(0, nav.index) + out + html.slice(navEnd);
}

const minifyCss = (css) => transformSync(css, { loader: "css", minify: true }).code;

export { plan };

// A heading's closing full stop is set in the red, as on the social slides.
const fullStops = (html) =>
  html.replace(/(<h[12]\b[^>]*class="[^"]*\bh[12]\b[^"]*"[^>]*>)((?:(?!<\/h[12]>)[\s\S])*?[^.])\.(\s*<\/h[12]>)/g, '$1$2<span class="dot">.</span>$3');

function renderStatic(el, ctx) {
  const html = renderToStaticMarkup(<Site.Provider value={ctx}>{el}</Site.Provider>);
  return fullStops(html.replace(/<raw-html data-k="(\d+)"><\/raw-html>/g, (_, k) => ctx.raw[Number(k)]));
}

export function makeSite(c) {
  const m = createModel(c);
  const S = makeSchema(m);
  const hubs = new Set(c.pages.filter((d) => d.content.some((x) => x.type === "PagesAndPosts")).map((d) => d.root.props.path));
  const OG_DEFAULT = `${m.SITE_URL}/img/og-signet-v2.jpg`;
  const OG_DEFAULT_ALT = "The Signet Artists logo, a laurelled head above the word Signet, with Book live music in Colorado under it.";
  // The brand follows the title while the whole thing fits a search result
  // (60 characters); a longer title stands alone, and the site's name is
  // in the page's schema.
  const brandTitle = (t, exact) => {
    if (exact) return t;
    const full = `${t} | ${m.brand.name}`;
    return full.length > 60 ? t : full;
  };
  const absImg = (src) => (!src ? "" : /^https?:\/\//.test(src) ? src : `${m.SITE_URL}/${src.replace(/^\/+/, "")}`);
  const base = { model: m, hubs, built: plan(c, m) };
  return { m, S, hubs, OG_DEFAULT, OG_DEFAULT_ALT, brandTitle, absImg, base };
}

export function renderSections(c, reqs) {
  const { m, base } = makeSite(c);
  return reqs.map((r) => {
    const ctx = { ...base, prefix: r.prefix, output: r.output, url: "/" + r.output.replace("index.html", ""), page: m.pages.find((d) => d.slug === r.page), raw: [] };
    return photoFocus(m, renderStatic(<Section c={r.item} />, ctx));
  });
}

export function buildSite(c, out, previous = {}) {
  const { m, S, hubs, OG_DEFAULT, OG_DEFAULT_ALT, brandTitle, absImg, base: plain } = makeSite(c);
  const pictures = c.images ? picturesFor(c.images) : null;
  const files = {};
  // The client logos and the laurels, each drawn once in a sprite sheet that
  // every page points at.
  const logoDrawings = Object.fromEntries(c.logoStrip.logos.map((l) => [l.id, splitSvg(c.logoSvg(l.id))]));
  const logoSheet = sheet(logoDrawings);
  const laurelSheet = sheet({
    "laurel-branch": { viewBox: "-22 -6 70 128", paint: [["fill", "currentColor"]], inner: BRANCH },
    "mini-laurel": { viewBox: "-22 -6 120 128", paint: [["fill", "currentColor"]], inner: MINI_LAUREL },
  });
  files["img/sprites/logos.svg"] = logoSheet.text;
  files["img/sprites/laurels.svg"] = laurelSheet.text;
  const sprites = {
    logos: { url: `/img/sprites/logos.svg?v=${logoSheet.version}`, drawings: logoDrawings },
    laurels: `/img/sprites/laurels.svg?v=${laurelSheet.version}`,
  };
  const base = { ...plain, pictures, sprites };
  const built = [];
  const lastmod = lastmodFor(c);
  // A post's modified date: the later of its last_updated and its file's last
  // commit, never earlier than its publish date. The article schema, the
  // article:modified_time tag and the sitemap all use it.
  const postModified = (p) => {
    const file = `content/posts/${p.slug}.json`;
    const last = lastmod({ output: `blog/${p.slug}/index.html`, file });
    return [p.last_updated, last].filter((d) => d && d >= (p.date || "")).sort().pop() || p.date || "";
  };
  const write = (rel, text) => {
    files[rel] = text;
  };
  // The stylesheet with the site styles in it, minified, with a ?v= of its
  // own and the theme colour following the ground.
  let headSite = m.site;
  const cssPath = path.join(REPO, "styles.css");
  if (fs.existsSync(cssPath)) {
    const css = fs.readFileSync(cssPath, "utf8");
    const next = c.styles ? stylesheet(css, c.styles) : css;
    const min = minifyCss(next);
    write("styles.css", min);
    const paper = stylesOf(next).colors["--paper"];
    headSite = { ...m.site, cssVersion: `${m.site.cssVersion}-${fingerprint(min)}`, themeColor: paper !== stylesOf(css).colors["--paper"] ? paper : m.site.themeColor };
  }
  // chat.js gets a ?v= of its own too, so an edit reaches cached browsers.
  const chatPath = path.join(REPO, "chat.js");
  if (fs.existsSync(chatPath)) headSite = { ...headSite, chatVersion: fingerprint(fs.readFileSync(chatPath, "utf8")) };
  const analyticsPath = path.join(REPO, "analytics.js");
  if (fs.existsSync(analyticsPath)) headSite = { ...headSite, analyticsVersion: fingerprint(fs.readFileSync(analyticsPath, "utf8")) };
  const pagePath = path.join(REPO, "page.js");
  if (fs.existsSync(pagePath)) headSite = { ...headSite, pageVersion: fingerprint(fs.readFileSync(pagePath, "utf8")) };
  // acts.js is loaded from the body of the pages that use it.
  const actsPath = path.join(REPO, "acts.js");
  const actsVersion = fs.existsSync(actsPath) ? fingerprint(fs.readFileSync(actsPath, "utf8")) : "";
  const enquiryPath = path.join(REPO, "enquiry.js");
  if (fs.existsSync(enquiryPath)) headSite = { ...headSite, enquiryVersion: fingerprint(fs.readFileSync(enquiryPath, "utf8")) };

  // The share image's size and description. Facebook and
  // LinkedIn can draw a link's first share with no picture until they know
  // its size; the description is the one the page itself gives that picture.
  // A local file's size comes from the picture sizes the build already reads;
  // YouTube's hqdefault is always 480x360. A video's own picture at
  // img/yt/<id>.jpg is made by the deploy at 1280x720; sharing it
  // asks the deploy to make it, as showing it on a page does.
  // A photo taller than wide is shared as a wide cut of itself,
  // made by the deploy around the photo's focus point (content/photo-focus.json)
  // or, with none, around what draws the eye. It keeps the photo's description.
  const focus = c.photoFocus || {};
  const shareImageMeta = (url, body, given = "") => {
    if (!url) return {};
    const local = url.startsWith(m.SITE_URL + "/") ? url.slice(m.SITE_URL.length + 1) : null;
    let w, h, shared;
    const d = local && c.images && c.images.get(local);
    const yt = local && pictures && /^img\/yt\/[\w-]{11}\.jpg$/.test(local) && pictures.of(local);
    if (d) ({ w, h } = d);
    else if (yt) ({ w, h } = yt);
    else if (/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg$/.test(url)) [w, h] = [480, 360];
    if (d && pictures && h > w) {
      pictures.share.set(local, focus[local] || null);
      shared = `${m.SITE_URL}/${sharePath(local)}`;
      ({ w, h } = SHARE);
    }
    let alt = given || (url === OG_DEFAULT ? OG_DEFAULT_ALT : "");
    // A video's poster has alt="" inside its play button, whose label names
    // the video; that label describes the picture.
    if (!alt && local) {
      for (const im of body.matchAll(/<img\b[^>]*>/g)) {
        const src = /\ssrc="([^"]*)"/.exec(im[0]);
        if (!src || repoPath(src[1]) !== local) continue;
        const a = /\salt="([^"]+)"/.exec(im[0]);
        const btn = body.lastIndexOf("<button", im.index);
        const play = btn > body.lastIndexOf("</button>", im.index) && /aria-label="Play video: ([^"]+)"/.exec(body.slice(btn, im.index));
        if (a) alt = a[1];
        else if (play) alt = `A still from the video ${play[1]}.`;
        if (alt) break;
      }
      // Undo the page's escaping; head() escapes it again.
      alt = alt.replace(/&(amp|quot|lt|gt|#x27|#39);/g, (_, e) => ({ amp: "&", quot: '"', lt: "<", gt: ">", "#x27": "'", "#39": "'" })[e]);
    }
    return { url: shared || url, w, h, alt };
  };

  const page = ({ output, prefix, nav, trail, indexed, focus, content, ctxExtra, title, description, robots, ogType, ogImage, ogAlt, headExtra, schema, first }) => {
    const ctx = { ...base, prefix, output, url: "/" + output.replace("index.html", ""), trail, indexed, raw: [], ...ctxExtra };
    let body = renderStatic(
      <Body nav={nav} trail={trail} output={output} hubs={hubs} indexed={indexed} focus={focus}>
        {content}
      </Body>,
      ctx
    );
    if (first) body = hero(body);
    if (actsVersion) body = body.replace(/(acts\.js)("><\/script>)/g, `$1?v=${actsVersion}$2`);
    body = hubOnce(body);
    if (m.site.crispId && !focus) body = chatButtons(body);
    body = formLinks(body);
    const canonical = m.canonicalFor(output);
    const ogMeta = shareImageMeta(ogImage, body, ogAlt);
    const h = head({ site: focus ? { ...headSite, crispId: "" } : headSite, title, description, robots, canonical, prefix, ogType, ogImage: ogMeta.url || ogImage, ogMeta, headExtra, schema: schema + (trail ? S.breadcrumbSchema(trail) : "") });
    write(output, withPolicy(photoFocus(m, document(h, body))));
  };

  const renderDoc = (doc) => {
    const p = doc.root.props;
    const output = outputFor(p.path);
    const robots = p.robots || "index, follow";
    const indexed = !robots.startsWith("noindex");
    const trail = indexed ? m.breadcrumbs(output, "") : null;
    const canonical = m.canonicalFor(output);
    let schema;
    if (p.schemaKind === "videos") {
      const listed = [...m.FORMAT_ACTS, ...m.NAMED_ACTS].flatMap((a) => m.FOOTAGE.filter((v) => v.act === a.id));
      schema = schemaFor(S.videoIndexSchema(doc, canonical, listed));
    } else {
      const file = `content/pages/${doc.slug}.json`;
      const modified = lastmod({ output, file });
      schema = S.pageSchema({ ...doc, content: m.pageContent(doc) }, canonical, { published: p.published || modified, modified });
    }
    page({
      output,
      prefix: p.absolutePaths ? "/" : prefixFor(output),
      nav: p.nav || "",
      trail,
      indexed,
      focus: p.layout === "focus",
      content: m.pageSections(doc).map((x) => <Section key={x.props.id} c={x} />),
      ctxExtra: { page: doc },
      title: brandTitle(p.title, p.titleExact),
      description: p.description || "",
      robots,
      ogType: p.ogType || "website",
      ogImage: absImg(p.ogImage) || OG_DEFAULT,
      ogAlt: p.ogImage ? p.ogImageAlt || "" : "",
      headExtra: "",
      schema,
      first: true,
    });
    built.push({ output, title: p.title, description: p.description || "", robots, indexLabel: p.indexLabel, watch: false, file: `content/pages/${doc.slug}.json` });
  };

  const LAST = ["video", "sitemap"];
  for (const doc of c.pages.filter((d) => !LAST.includes(d.slug))) renderDoc(doc);

  for (const v of m.FOOTAGE) {
    const output = m.watchOutput(v);
    const trail = m.breadcrumbs(output, v.name);
    const thumb = m.watchThumb(v);
    page({
      output,
      prefix: prefixFor(output),
      nav: m.ACTS_BASE,
      trail,
      indexed: true,
      content: <WatchPage v={v} />,
      first: true,
      title: brandTitle(v.seoTitle || v.name, false),
      description: v.description,
      robots: "index, follow",
      ogType: "video.other",
      ogImage: thumb,
      ogAlt: `A still from the video ${v.name}.`,
      headExtra: watchHeadExtra(m, v),
      schema: schemaFor(S.watchSchema(v, m.canonicalFor(output))),
    });
    built.push({ output, title: v.name, description: v.description, robots: "index, follow", indexLabel: v.name, watch: true, file: `content/videos/${v.slug}.json` });
  }
  for (const slug of LAST) {
    const doc = c.pages.find((d) => d.slug === slug);
    if (doc) renderDoc(doc);
  }

  for (const r of c.redirects) write(r.from.slice(1) + "index.html", redirectStub(m.site, `${m.SITE_URL}${r.to}`));

  for (const d of m.published) {
    const p = d.root.props;
    const output = `blog/${p.slug}/index.html`;
    const canonical = m.canonicalFor(output);
    const og = p.hero && p.hero.src ? absImg(p.hero.src) : "";
    const robots = p.robots || "index, follow";
    const indexed = !robots.startsWith("noindex");
    const authorName = (p.author || {}).name ?? m.brand.name;
    page({
      output,
      prefix: prefixFor(output),
      nav: "",
      trail: indexed ? m.breadcrumbs(output, p.title) : null,
      indexed,
      content: <PostArticle doc={d} />,
      ctxExtra: { post: p },
      title: brandTitle(p.seo_title || p.title, false),
      description: p.meta_description || "",
      robots,
      ogType: "article",
      ogImage: og || OG_DEFAULT,
      headExtra: [
        `<meta property="article:published_time" content="${p.date}">`,
        `<meta property="article:modified_time" content="${postModified(p)}">`,
        `<meta property="article:author" content="${esc(authorName)}">`,
      ].join("\n  "),
      schema: schemaFor(S.articleSchema(p, canonical, og || OG_DEFAULT, postModified(p))),
    });
  }

  // Every post also answers at its bare slug: /<slug>/ moves to /blog/<slug>/.
  // GitHub Pages adds the trailing slash, so /<slug> lands here too.
  const redirected = new Set(c.redirects.map((r) => r.from));
  for (const d of m.published) {
    const slug = d.root.props.slug;
    const rel = `${slug}/index.html`;
    if (rel in files || redirected.has(`/${slug}/`) || fs.existsSync(path.join(REPO, slug))) continue;
    write(rel, redirectStub(m.site, `${m.SITE_URL}/blog/${slug}/`));
  }

  const blogIndex = c.pages.find((d) => d.slug === "blog-index");
  // Each indexed page's content hash and the date that content last changed.
  // The sitemaps carry the date; scripts/indexnow.py compares the hashes.
  const listed = [
    ...built.map((b) => ({ output: b.output, robots: b.robots, date: lastmod(b) })),
    ...m.published.map(({ root: { props: p } }) => ({ output: `blog/${p.slug}/index.html`, robots: p.robots, date: postModified(p) })),
  ].filter((x) => !(x.robots || "").startsWith("noindex"));
  const dates = pageDates(listed.map((x) => ({ url: m.canonicalFor(x.output), html: files[x.output], date: x.date })), previous);
  const dateOf = (output) => (dates[m.canonicalFor(output)] || {}).date;
  write("page-dates.json", JSON.stringify(dates, null, 1) + "\n");
  write("sitemap.xml", sitemap(m, built, dateOf));
  write("video-sitemap.xml", videoSitemap(m, dateOf));
  write("llms.txt", llmsIndex(m, built));
  write("llms-full.txt", llmsFull(m, built));
  write("rss.xml", rss(m, blogIndex ? blogIndex.root.props.description : ""));
  write("robots.txt", fs.readFileSync(path.join(c.dir, "robots.txt"), "utf8"));

  for (const [rel, text] of Object.entries(files)) {
    const target = path.join(out, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }
  return { files: Object.keys(files), built, pictures };
}

const schemaFor = schemaTag;

// The live site's page-dates.json, or {} when there is none to compare with.
function readPrevious(file) {
  if (!file || !fs.existsSync(file)) return {};
  try {
    return j(path.resolve(file));
  } catch {
    return {};
  }
}

// A page's own date: the date it had when it was converted while its
// file is unchanged, then the file's own last commit. A page added since the
// conversion has no seed and takes its file's last commit from the start.
function lastmodFor(c) {
  const cache = {};
  const gitDate = (file) => {
    if (file in cache) return cache[file];
    let d = null;
    try {
      d = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { cwd: REPO, encoding: "utf8" }).trim() || null;
    } catch {
      d = null;
    }
    return (cache[file] = d);
  };
  return (b) => {
    const seed = c.lastmod[b.output];
    if (!seed) return gitDate(b.file);
    const p = path.join(REPO, seed.file);
    if (!fs.existsSync(p)) return seed.date;
    const sha = crypto.createHash("sha1").update(fs.readFileSync(p)).digest("hex");
    if (sha === seed.sha1) return seed.date;
    return gitDate(seed.file) || seed.date;
  };
}

// CLI
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
if (flag("--render-sections")) {
  const reqs = j(flag("--render-sections"));
  process.stdout.write(JSON.stringify(renderSections(loadContent(), reqs)));
} else if (flag("--out")) {
  const out = path.resolve(flag("--out"));
  const c = loadContent();
  c.images = await imageDims(REPO);
  const r = buildSite(c, out, readPrevious(flag("--previous")));
  console.log(`Built ${r.files.length} files into ${out}`);
  if (flag("--images")) {
    const { made } = await makeImages({ repo: REPO, out, cache: path.resolve(flag("--images")), used: r.pictures.used, yt: r.pictures.yt, share: r.pictures.share, dims: c.images });
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `pictures_made=${made}\n`);
  }
}
