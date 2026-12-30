/* The blocks a section is made of. A section holds them in order, so any
   arrangement the site uses (a table between two paragraphs, a quote after
   the rows) is a list of these. Copy is inline HTML; links are stored from
   the site root and written relative to the page. */
import { Fragment } from "react";
import { css, cx, esc } from "../lib/util.js";
import { ratioStyle, runs } from "../lib/layouts.js";
import { Boxed, buttonFields, Buttons, F, H, headingFields, Img, imageFields, Pic, Raw, useHref, useSite, YouTube } from "./parts.jsx";
import { SIZES, ytId } from "../lib/pictures.js";
import { honorsOf, LaurelRow, laurelsOf, markedOf, MarkRow, MiniLaurel } from "./honors.jsx";

const { rich, text } = F;
const select = (label, values) => ({ type: "select", label, options: values.map((v) => (typeof v === "string" ? { label: v, value: v } : v)) });
const plain = (s) => (typeof s === "string" ? s.replace(/<[^>]+>/g, "").slice(0, 48) : "");

// ------------------------------------------------------------------ copy

// Under an act page's h1: its top three laurels, or, with none, the marks of
// the outlets and stages it has, linking down to the awards section.
function HeroHonors({ a }) {
  if (!honorsOf(a).length) return null;
  const laurels = laurelsOf(a).slice(0, 3);
  return (
    <a className="hero-honors" href="#awards" aria-label="Awards and press">
      {laurels.length ? <LaurelRow items={laurels} small plain cls="laurels--hero" /> : <MarkRow items={markedOf(a)} cls="honor-marks--hero" />}
    </a>
  );
}

export const Heading = {
  label: "Heading",
  fields: { ...headingFields, slab: headingFields.slab },
  defaultProps: { eyebrow: "Eyebrow", title: "Title", titleTag: "h2", titleClass: "h2", lede: "Lede" },
  render: function HeadingRender(p) {
    const s = useSite();
    const href = useHref();
    // "left": the picture in a column of its own beside the words, which stack
    // under it on a narrow screen. The pair is not a .heading, so the section
    // keeps its full width instead of narrowing to the reading column.
    const left = (p.imageFirst === "left" || p.imageFirst === "right") && p.image && p.image.src;
    const heading = (
    <div className="heading" style={css(p.headingStyle)}>
      {p.eyebrow != null ? <H as="p" className={cx("eyebrow", p.slab && "eyebrow--slab")} html={p.eyebrow} /> : null}
      {p.title != null ? <H as={p.titleTag || "h2"} className={p.titleClass || "h2"} style={css(p.titleStyle)} html={p.title} /> : null}
      {p.titleTag === "h1" ? <HeroHonors a={pageActOf(s)} /> : null}
      {p.face != null ? <H as="p" className="act-face" html={p.face} /> : null}
      {p.imageFirst && !left ? <Img im={p.image} /> : null}
      {p.lede != null ? <H as="p" className="lede" style={css(p.ledeStyle)} html={p.lede} /> : null}
      {(p.headingText || []).map((t, i) => (
        <H key={i} as="p" className={t.cls || "prose"} style={css(t.style)} html={t.html} />
      ))}
      {p.imageFirst ? null : <Img im={p.image} />}
      <Buttons items={p.buttons} />
      {p.headingNote != null ? <H as="p" className="note" html={p.headingNote} /> : null}
    </div>
    );
    if (left) {
      // A frame: the picture bleeding to the page's edge, two crops of it, an
      // arch, a giant title over a small picture, or half the band.
      const frame = p.frame || "";
      return (
        <div className={cx("heading-split", p.imageFirst === "right" && "heading-split--right", frame && `heading-split--${frame}`)}>
          <div className="heading-split__media">
            <Img im={p.image} />
            {frame === "crops" ? <span className="heading-split__sliver" aria-hidden="true" style={{ backgroundImage: `url("${href(p.image.src)}")` }} /> : null}
          </div>
          {heading}
        </div>
      );
    }
    // The page's own h1 heading sits over a full-bleed photo, the same
    // treatment as the closing call to action.
    const photo = p.titleTag === "h1" ? heroPhoto(s) : null;
    if (!photo) return heading;
    return (
      <div className={cx("hero-photo", photo.act && "hero-photo--act", photo.side && "hero-photo--side")}>
        <PhotoLayer className="hero-photo__bg" photo={photo} sizes="(min-width: 1100px) 70vw, 100vw" />
        {heading}
      </div>
    );
  },
};

export const Paragraph = {
  label: "Paragraph",
  fields: { html: rich("Text"), cls: select("Style", [{ label: "Text", value: "prose" }, { label: "Note", value: "note" }, { label: "Small note", value: "note note--small" }, { label: "Lede", value: "lede" }, { label: "Callout", value: "callout" }]), style: text("Style") },
  defaultProps: { html: "Text", cls: "prose" },
  render: ({ html, cls, style }) => <H as="p" className={cls || undefined} style={css(style)} html={html} />,
};

export const Title = {
  label: "Title",
  fields: { html: rich("Title"), tag: select("Level", ["h2", "h3", "h4", "h5"]), cls: select("Size", ["h2", "h3", "h3 h3--lead", "h5"]), style: text("Style") },
  defaultProps: { html: "Title", tag: "h2", cls: "h3" },
  render: ({ html, tag, cls, style }) => <H as={tag || "h2"} className={cls || undefined} style={css(style)} html={html} />,
};

export const Quote = {
  label: "Quote",
  fields: { html: rich("Quote"), by: rich("By") },
  defaultProps: { html: "Quote", by: "Name" },
  render: ({ html, by, style }) => (
    <figure className="review-pull" style={css(style)}>
      <H as="blockquote" html={html} />
      <H as="figcaption" html={by} />
    </figure>
  ),
};

export const Picture = {
  label: "Picture",
  fields: { image: { type: "object", label: "Picture", objectFields: imageFields } },
  render: ({ image }) => <Img im={image} />,
};

export const ButtonRow = {
  label: "Buttons",
  fields: { buttons: buttonFields },
  defaultProps: { buttons: [{ label: "Check a Date", href: "/contact/", cls: "btn" }] },
  render: ({ buttons, cls, style }) => <Buttons items={buttons || []} cls={cls} style={style} />,
};

export const List = {
  label: "List",
  fields: { items: { type: "array", label: "Items", getItemSummary: (x) => plain(x.html), arrayFields: { html: rich("Item") } }, cls: text("Style") },
  render: ({ tag, cls, style, items }) => {
    const Tag = tag || "ul";
    return (
      <Tag className={cls || undefined} style={css(style)}>
        {(items || []).map((it, i) => <H key={i} as="li" html={it.html} />)}
      </Tag>
    );
  },
};

// A dash list; the included and extras lists are the site's own, shared by
// every page that shows them.
export const SpecList = {
  label: "Spec list",
  fields: {
    source: select("List", [{ label: "This list", value: "own" }, { label: "What's included", value: "included" }, { label: "Quoted separately", value: "extras" }]),
    items: { type: "array", label: "Items", getItemSummary: (x) => plain(x.html), arrayFields: { html: rich("Item") } },
    cols: { type: "radio", label: "Columns", options: [{ label: "One", value: false }, { label: "Two", value: true }] },
    mark: select("Marker", [{ label: "Dash", value: "" }, { label: "Check", value: "check" }, { label: "Plus", value: "plus" }]),
  },
  defaultProps: { source: "own", items: [{ html: "Item" }], cols: false },
  render: function SpecListRender({ source, items, cols, mark: markSet, style }) {
    const s = useSite();
    // What comes with every booking is checked and what is quoted separately
    // is a plus, unless the block picks its own marker.
    const mark = markSet || (source === "included" ? "check" : source === "extras" ? "plus" : "");
    const DASH = '<span class="dash" aria-hidden="true"></span>';
    const list = source && source !== "own" ? s.model.site.lists[source].map((t) => DASH + esc(t)) : (items || []).map((it) => (typeof it.html === "string" ? DASH + it.html : it.html));
    // Copy being edited on the canvas is an editor, not a string: the dash goes before it.
    return (
      <ul className={cx("spec-list", cols && "spec-list--cols", mark && `spec-list--${mark}`)} style={css(style)}>
        {list.map((h, i) => (typeof h === "string" ? <H key={i} as="li" html={h} /> : <li key={i}><span className="dash" aria-hidden="true"></span>{h}</li>))}
      </ul>
    );
  },
};

// ------------------------------------------------------------------ rows

// The marker beside a list row. A label with an
// ordinal ("The 40th") gets the number in brass; any other label gets the line
// drawing its words point to, first match wins, music notes when nothing does.
// The drawings themselves are in styles.css, keyed by data-art.
const ROW_ART = [
  [/\b(?:stage lighting|lighting\b|spotlight)/, "spotlight"],
  [/\b(?:video|film|slideshow|photo)/, "video"],
  [/\b(?:auction|paddle raise|gift|christmas|present)/, "gift"],
  [/\b(?:walk-ups?|remarks|speech|toast|emcee|sing-along|singalong)/, "microphone"],
  [/\b(?:memory care|hospice|recovery|care\b)/, "heart"],
  [/\b(?:school|class|student)/, "cap"],
  [/\b(?:lodging|overnight|hotel|stay\b)/, "moon"],
  [/\bkaraoke/, "microphone"],
  [/\b(?:wedding|reception|ceremony|couple|bride|engagement|propos)/, "rings"],
  [/\b(?:anniversar)/, "heart"],
  [/\b(?:birthday)/, "cake"],
  [/\b(?:graduat)/, "cap"],
  [/\b(?:retire)/, "clock"],
  [/\b(?:shower)/, "gift"],
  [/\b(?:halloween)/, "moon"],
  [/\b(?:memorial|funeral|celebration of life)/, "candle"],
  [/\b(?:holiday|cocktail|drinks|toast|happy hour|welcome)/, "glass"],
  [/\b(?:dinner|brunch|lunch|meal|banquet)/, "plate"],
  [/\b(?:after-party|after party|conference|gala|award|fundrais|launch|keynote|program)/, "microphone"],
  [/\b(?:retreat|mountain|vail|aspen|breckenridge|beaver creek|telluride|steamboat|crested butte|winter park|resort)/, "mountain"],
  [/\b(?:backyard|garden|patio|outdoor|lawn|park|courtyard|terrace|rooftop)/, "tree"],
  [/\b(?:daytime|during the day|morning|afternoon|markets?\b|farmers|festival|summer)/, "sun"],
  [/\b(?:senior|community|library|neighbo|house party|at home)/, "house"],
  [/\b(?:\bdj\b|late night|dance floor|dancing)/, "headphones"],
  [/\b(?:sound|volume|speaker|\bpa\b|loud|quiet|noise)/, "speaker"],
  [/\b(?:song|setlist|set list|first dance|repertoire|request)/, "list"],
  [/\b(?:dress|attire|wear|black tie)/, "bowtie"],
  [/\b(?:office|company|corporate|client|team|member|club|staff)/, "building"],
  [/\b(?:guitar|flamenco|spanish)/, "guitar"],
  [/\b(?:duo|trio|quartet|quintet|band|piece|musician|solo|size|singer|voice|ensemble)/, "musicians"],
  [/\b(?:costs?\b|price|budget|quote|fees?\b|deposit|pay\b|payment|rates?\b|marketplace|tier\b)/, "tag"],
  [/\b(?:travel|drive|miles?\b|distance)/, "car"],
  [/\b(?:venue|denver|boulder|colorado springs|fort collins|city|town|space|stage|floor)/, "pin"],
  [/\b(?:when|date|book|ahead|month|week|calendar|season)/, "calendar"],
  [/\b(?:time|hour|minute|length|long|curfew|late)/, "clock"],
  [/\b(?:point of contact|contact|phone)/, "phone"],
  [/\b(?:insurance|insured|certificate|liability)/, "shield"],
  [/\b(?:paperwork|invoice|w-9|contract)/, "document"],
  [/\b(?:load-in|load in|load-out|setup|strike)/, "box"],
];
export function rowMark(term) {
  const t = String(term || "").replace(/<[^>]+>/g, "").toLowerCase();
  const n = t.match(/\b(\d{1,3})(?:st|nd|rd|th)\b/);
  if (n) return { num: n[1] };
  for (const [re, art] of ROW_ART) if (re.test(t)) return { art };
  return { art: "notes" };
}
// A band's size as the number of musicians, when the label names a size.
const SIZE_NUM = [
  [/\b(?:solo|one musician|on its own)\b/, "1"],
  [/\bduo\b/, "2"],
  [/\btrio\b/, "3"],
  [/\b(?:string quartet|quartet|four-piece|four piece)\b/, "4"],
  [/\b(?:five to six|five-to-six|5 to 6|six-piece|six piece|five-piece|five piece|quintet)\b/, "5+"],
];
// The markers for a whole list: no drawing is used twice in one list
// (Daniel, 2026-11-11: two different things never share an icon). Each row
// takes the first drawing its label points to that the list hasn't used, and
// a plain dot when every drawing it points to is taken, rather than a drawing
// of something else; a list of band sizes is
// numbered by musicians instead. A drawing set on the row is kept unless an
// earlier row in the list already has it.
export function rowMarks(rows) {
  const plainOf = (h) => String(h || "").replace(/<[^>]+>/g, "").toLowerCase();
  const sized = rows.map((r) => {
    const t = plainOf(r.term);
    if (/\d{1,3}(?:st|nd|rd|th)\b/.test(t)) return null;
    const hit = SIZE_NUM.find(([re]) => re.test(t));
    return hit ? hit[1] : null;
  });
  const sizeList = sized.filter(Boolean).length >= 2 && new Set(sized.filter(Boolean)).size === sized.filter(Boolean).length;
  const used = new Set();
  return rows.map((r, i) => {
    if (r.art && !used.has(r.art)) {
      used.add(r.art);
      return { art: r.art };
    }
    const t = plainOf(r.term);
    const n = t.match(/\b(\d{1,3})(?:st|nd|rd|th)\b/);
    if (n) return { num: n[1] };
    if (sizeList && sized[i]) return { num: sized[i] };
    const fromTerm = ROW_ART.filter(([re]) => re.test(t)).map(([, a]) => a);
    if (!fromTerm.length && !used.has("notes")) fromTerm.push("notes");
    const art = fromTerm.find((a) => !used.has(a));
    if (!art) return { art: "dot" };
    used.add(art);
    return { art };
  });
}

// The first sentence of a row in the brighter ink, so a skimmer gets the point
// Splits at the first full stop, question or exclamation mark
// that is outside a tag and not inside an open link, and leaves the row alone
// when there is no second sentence or the first runs past 90 characters.
// Cards skip it: the card's own title is the cue there.
function leadSentence(html) {
  if (typeof html !== "string") return html;
  let depth = 0;
  let inTag = false;
  for (let i = 0; i < html.length; i++) {
    const ch = html[i];
    if (ch === "<") {
      inTag = true;
      if (html.startsWith("<a", i) && /\s|>/.test(html[i + 2] || "")) depth++;
      else if (html.startsWith("</a", i)) depth--;
      continue;
    }
    if (ch === ">") { inTag = false; continue; }
    if (inTag || depth > 0) continue;
    if ((ch === "." || ch === "?" || ch === "!") && html[i + 1] === " ") {
      const rest = html.slice(i + 2);
      if (!rest.trim()) return html;
      // A long first sentence in bold is a block, not a cue: leave it plain.
      if (html.slice(0, i + 1).replace(/<[^>]+>/g, "").length > 90) return html;
      return `<span class="lead">${html.slice(0, i + 1)}</span> ${rest}`;
    }
  }
  return html;
}

export const DefRows = {
  label: "Rows",
  fields: {
    rows: {
      type: "array",
      label: "Rows",
      getItemSummary: (r) => plain(r.term),
      arrayFields: { term: rich("Label"), text: rich("Text"), art: text("Drawing (blank: picked from the label)"), termStyle: text("Label style"), textStyle: text("Text style"), textCls: text("Text class") },
    },
    cls: select("Layout", [
      { label: "Stacked", value: "def-list def-list--stack" },
      { label: "Cards", value: "def-list def-list--cards" },
      { label: "Icon list", value: "def-list def-list--icons" },
      { label: "Tiles", value: "def-list def-list--tiles" },
      { label: "Add-on tiles", value: "def-list def-list--tiles def-list--addons" },
      { label: "Route", value: "def-list def-list--route" },
      { label: "Numbered index", value: "def-list def-list--index" },
      { label: "Side by side", value: "def-list" },
    ]),
    image: text("Photo behind (Route only)"),
    bare: { type: "radio", label: "Row boxes", options: [{ label: "Yes", value: false }, { label: "No", value: true }] },
    style: text("Style"),
  },
  defaultProps: { cls: "def-list def-list--stack", rows: [{ term: "Label", text: "Text" }] },
  render: function DefRowsRender({ cls, style, bare, rows, image }) {
    const layout = cls || "def-list def-list--stack";
    const marked = /def-list--(stack|cards|icons|tiles|route)/.test(layout);
    const leads = /def-list--stack/.test(layout);
    const staggered = /def-list--(tiles|route)/.test(layout);
    const marks = marked ? rowMarks(rows || []) : [];
    const list = (
    <dl className={layout} style={css(style)}>
      {(rows || []).map((r, i) => {
        const dt = <H as="dt" style={css(r.termStyle)} html={r.term} />;
        const dd = <H as="dd" className={r.textCls || undefined} style={css(r.textStyle)} html={leads ? leadSentence(r.text) : r.text} />;
        const mark = marked ? marks[i] : {};
        return bare ? (
          <Fragment key={i}>{dt}{dd}</Fragment>
        ) : (
          <div className="def-row" key={i} data-art={mark.art} data-num={mark.num} style={staggered ? { "--i": i } : undefined}>{dt}{dd}</div>
        );
      })}
    </dl>
    );
    // A route can sit on a photo, drawn in black and white under a dark wash
    // like the closing call; the photo is a backdrop, so it needs no description.
    if (/def-list--route/.test(layout) && image) {
      return <div className="route-panel"><PhotoLayer className="route-panel__bg" photo={{ src: image }} sizes="100vw" lazy />{list}</div>;
    }
    return list;
  },
};

// The questions a page shows. With "schema" on, they are also the page's
// FAQPage structured data; an answer marked open is shown but kept out.
export const Faq = {
  label: "Questions",
  fields: {
    items: {
      type: "array",
      label: "Questions",
      getItemSummary: (q) => plain(q.q),
      arrayFields: { q: rich("Question"), a: rich("Answer"), open: { type: "radio", label: "Settled", options: [{ label: "Yes", value: false }, { label: "Open", value: true }] } },
    },
    schema: { type: "radio", label: "Search results", options: [{ label: "Yes", value: true }, { label: "No", value: false }] },
    style: text("Style"),
  },
  defaultProps: { items: [{ q: "Question", a: "Answer" }], schema: true },
  // Each question opens on a click, the first one open: a page
  // shows its questions, not a column of answers. The answers stay in the
  // page for search, and the FAQPage markup still renders from the items.
  render: ({ items, style }) => (
    <div className="faq-list" style={css(style)}>
      {(items || []).map((f, i) => (
        <details className="faq-row" key={i} open={i === 0 || undefined}>
          <summary>
            <span className="faq-toggle" aria-hidden="true" />
            <H as="span" className="faq-q" html={f.q} />
          </summary>
          {f.open ? (
            <div className="faq-a"><H as="span" data-tbd="true" html={f.a} /></div>
          ) : (
            <H as="div" className="faq-a" html={f.a} />
          )}
        </details>
      ))}
    </div>
  ),
};

// ----------------------------------------------------------------- media

const figureFields = { ...imageFields, caption: rich("Caption") };

export const MediaGrid = {
  label: "Images",
  fields: { images: { type: "array", label: "Pictures", getItemSummary: (i) => (i.src || "").split("/").pop(), arrayFields: figureFields }, single: { type: "radio", label: "Layout", options: [{ label: "Grid", value: false }, { label: "One", value: true }] }, tall: { type: "radio", label: "Picture shape", options: [{ label: "Wide", value: false }, { label: "Tall", value: true }] } },
  defaultProps: { images: [], single: false, tall: false },
  render: ({ images, single, tall, style }) => (
    <div className={cx("media-grid", single && "media-grid--single", tall && "media-grid--tall")} style={css(style)}>
      {(images || []).map((im, i) => (
        <figure key={i}>
          <Img im={im} sizes={single ? SIZES.single : SIZES.grid} />
          {im.caption != null ? <H as="figcaption" html={im.caption} /> : null}
        </figure>
      ))}
    </div>
  ),
};

export const ALLOW = "accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture";

export function Player({ v, sizes }) {
  const href = useHref();
  if (v.kind === "video") {
    return <video src={href(v.src)} poster={v.poster ? href(v.poster) : undefined} title={v.title} controls preload="metadata" playsInline />;
  }
  if (v.kind === "photo") {
    return <Img im={{ cls: "act-video-photo", ...v.image }} sizes={sizes} />;
  }
  const id = ytId(v.src);
  if (id) return <YouTube id={id} src={v.src} title={v.title} allow={v.allow || ALLOW} sizes={sizes} />;
  return <iframe src={v.src} title={v.title} loading={v.loading || undefined} allow={v.allow || ALLOW} allowFullScreen />;
}

const videoFields = {
  kind: select("Kind", [{ label: "YouTube", value: "iframe" }, { label: "Video file", value: "video" }, { label: "Photo", value: "photo" }]),
  src: text("Address"),
  title: text("Title"),
  poster: text("Poster"),
  loading: select("Loading", [{ label: "Default", value: "" }, { label: "Lazy", value: "lazy" }]),
  allow: text("Allow"),
  image: { type: "object", label: "Photo", objectFields: imageFields },
};

export const VideoGrid = {
  label: "Videos",
  fields: {
    videos: { type: "array", label: "Videos", getItemSummary: (v) => v.title || v.src, arrayFields: { ...videoFields, caption: rich("Caption (playlist)") } },
    single: { type: "radio", label: "Layout", options: [{ label: "Grid", value: false }, { label: "One", value: true }] },
    playlist: { type: "radio", label: "Playlist", options: [{ label: "No", value: false }, { label: "Yes", value: true }] },
  },
  defaultProps: { videos: [], single: false, playlist: false },
  render: ({ videos, single, playlist, style }) => {
    const list = videos || [];
    // No clips yet: nothing on the page, not an empty frame.
    if (!list.length) return null;
    // A playlist: one player and the clips listed beside it; a
    // click on a line plays that clip in the player (page.js).
    if (playlist && list.length) {
      return (
        <div className="playlist" style={css(style)}>
          <div className="playlist-stage act-video">
            <Player v={list[0]} sizes={SIZES.wrap} />
          </div>
          <ol className="playlist-list">
            {list.map((v, i) => (
              <li key={i}>
                <button type="button" className="playlist-item" data-play={v.src} data-title={v.title} aria-pressed={i === 0 ? "true" : "false"}>
                  <H as="span" className="playlist-caption" html={v.caption || v.title} />
                </button>
              </li>
            ))}
          </ol>
        </div>
      );
    }
    return (
    <div className={cx("video-grid", single && "video-grid--single")} style={css(style)}>
      {list.map((v, i) => (
        <div className="act-video" key={i}>
          <Player v={v} sizes={single ? SIZES.single : SIZES.videos(list.length)} />
        </div>
      ))}
    </div>
    );
  },
};

// The picture or the clip beside an act's heading.
export const ActVideo = {
  label: "Act video",
  fields: { ...videoFields, credit: rich("Credit") },
  defaultProps: { kind: "iframe", src: "", title: "" },
  render: (v) => (
    <div className="act-video" style={css(v.style)}>
      <Player v={v} sizes={SIZES.wrap} />
      {v.credit ? <H as="p" className="act-video-credit" html={v.credit} /> : null}
    </div>
  ),
};

// --------------------------------------------------------------- columns

const SLOTS = ["c1", "c2", "c3", "c4", "c5", "c6"];

export const Columns = {
  label: "Columns",
  fields: {
    cls: select("Columns", [{ label: "Two", value: "split split--two" }, { label: "Three", value: "split split--three" }]),
    n: { type: "number", label: "Boxes", min: 1, max: 6 },
    ...Object.fromEntries(SLOTS.map((k, i) => [k, { type: "slot", label: `Box ${i + 1}` }])),
  },
  defaultProps: { cls: "split split--two", n: 2, c1: [], c2: [], c3: [], c4: [], c5: [], c6: [] },
  render: (p) => {
    const count = p.n || (/three/.test(p.cls || "") ? 3 : 2);
    return (
      <div className={p.cls || "split split--two"} style={css(p.style)}>
        {SLOTS.slice(0, count).map((k, i) => {
          const Col = p[k];
          return <div key={k} style={css(p.styles && p.styles[i])}>{Col ? <Col /> : null}</div>;
        })}
      </div>
    );
  },
};

// A boxed group of blocks.
export const Panel = {
  label: "Panel",
  fields: { style: text("Width"), blocks: { type: "slot", label: "Blocks" } },
  defaultProps: { blocks: [] },
  render: ({ style, blocks: Blocks }) => <div className="panel" style={css(style)}>{Blocks ? <Blocks /> : null}</div>,
};

// ----------------------------------------------------------------- table

const cellFields = { html: rich("Text"), tag: select("Cell", [{ label: "Data", value: "" }, { label: "Header", value: "th" }, { label: "Data cell", value: "td" }]), cls: text("Class"), scope: text("Scope") };
// Price ranges: each row is a published market range drawn as a bar on one
// shared dollar scale, with its label, its market and the figures in large
// type. Each bar grows in from the left as its row scrolls into view (not
// for reduced motion, and with script off they are simply drawn). It carries
// the rate-table class, so the pricing_engaged event in analytics.js still
// fires when a reader reaches it.
const money = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");
const RANGE_SCRIPT =
  `(function(){var r=document.currentScript.parentNode;` +
  `if(matchMedia("(prefers-reduced-motion: reduce)").matches||!("IntersectionObserver" in window))return;` +
  `r.classList.add("is-armed");var o=new IntersectionObserver(function(es){es.forEach(function(e){` +
  `if(e.isIntersecting){e.target.classList.add("is-in");o.unobserve(e.target);}});},{threshold:0.6});` +
  `r.querySelectorAll(".price-range").forEach(function(x){o.observe(x);});})();`;
export const PriceRanges = {
  label: "Price ranges",
  fields: {
    caption: rich("Caption"),
    max: { type: "number", label: "Scale to ($)", min: 0 },
    rows: {
      type: "array",
      label: "Rows",
      getItemSummary: (r) => plain(r.label),
      arrayFields: { label: rich("What"), market: text("Market"), low: { type: "number", label: "From ($)", min: 0 }, high: { type: "number", label: "To ($)", min: 0 } },
    },
  },
  defaultProps: { rows: [] },
  render: ({ caption, max, rows, style }) => {
    const list = rows || [];
    const top = Number(max) || Math.ceil(Math.max(1, ...list.map((r) => Number(r.high) || 0)) / 5000) * 5000;
    const pct = (n) => `${Math.max(0, Math.min(100, ((Number(n) || 0) / top) * 100)).toFixed(2)}%`;
    const ticks = [];
    for (let t = 0; t <= top; t += 5000) ticks.push(t);
    return (
      <div className="rate-table price-ranges" style={css(style)}>
        {caption != null ? <H as="p" className="price-ranges__caption" html={caption} /> : null}
        <div className="price-ranges__axis" aria-hidden="true">
          <div className="price-ranges__ticks">
            {ticks.map((t) => (
              <span key={t} style={{ left: pct(t) }}>{t ? `$${t / 1000}k` : "$0"}</span>
            ))}
          </div>
        </div>
        <ul className="price-ranges__rows">
          {list.map((r, i) => (
            <li className="price-range" key={i} style={{ "--lo": pct(r.low), "--hi": pct(r.high), "--i": i }}>
              <div className="price-range__what">
                <H as="span" className="price-range__label" html={r.label} />
                {r.market ? <span className="price-range__market">{r.market}</span> : null}
              </div>
              <div className="price-range__track" aria-hidden="true"><span className="price-range__bar"></span></div>
              <p className="price-range__figure tnum">{money(r.low)}<span className="price-range__to"> to </span>{money(r.high)}</p>
            </li>
          ))}
        </ul>
        <script dangerouslySetInnerHTML={{ __html: RANGE_SCRIPT }} />
      </div>
    );
  },
};

export const Table = {
  label: "Rate table",
  fields: {
    caption: rich("Caption"),
    captionCls: text("Caption class"),
    provisional: { type: "radio", label: "Provisional", options: [{ label: "No", value: false }, { label: "Yes", value: true }] },
    tableCls: text("Class"),
    head: { type: "array", label: "Header", getItemSummary: (c) => plain(c.html), arrayFields: cellFields },
    rows: { type: "array", label: "Rows", getItemSummary: (r) => plain((r.cells || [])[0] && r.cells[0].html), arrayFields: { cells: { type: "array", label: "Cells", arrayFields: cellFields } } },
  },
  render: ({ caption, captionCls, head, rows, provisional, tableCls, style }) => (
    <div className="table-scroll" data-provisional={provisional ? "true" : undefined} style={css(style)}>
      <table className={tableCls || "rate-table tnum"}>
        {caption != null ? <H as="caption" className={captionCls || undefined} html={caption} /> : null}
        {head ? (
          <thead>
            <tr>
              {head.map((c, i) => <Cell key={i} c={c} tag="th" />)}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {(rows || []).map((r, i) => (
            <tr key={i}>
              {(r.cells || []).map((c, j) => <Cell key={j} c={c} tag="td" />)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ),
};

function Cell({ c, tag }) {
  return <H as={c.tag || tag} scope={c.scope || undefined} className={c.cls || undefined} html={c.html} />;
}

// -------------------------------------------------------- call to action

// The photo behind the closing call to action: the picture set
// on the block, else the page's own act's card, else one from site.closePhotos
// (dealt below). Each returns { src, pos } or null.
function closePhoto(s, image) {
  if (image && image.src) return { src: image.src };
  const act = pageActOf(s);
  const card = act && act.img ? { src: "/img/" + act.img } : null;
  if (card && (heroPhoto(s) || {}).src !== card.src) return card;
  return dealt(s, true);
}

// The photo behind a page's h1 heading. An act page takes the first
// photograph in its own gallery, else its card; any other page is dealt one
// from site.closePhotos.
function pageActOf(s) {
  const m = s && s.model;
  const props = s && s.page && s.page.root && s.page.root.props;
  const id = props && props.schema && props.schema.act;
  return m && id ? m.ACT_BY_ID[id] : null;
}
const slash = (src) => (src.startsWith("/") ? src : "/" + src);
// A page's own hero: its heroImage, or on an act page the first photograph in
// its gallery, else the act's card. null: no photo ("none", or an act with no
// picture). undefined: the page is dealt one.
function ownHero(m, doc) {
  const p = doc && doc.root && doc.root.props;
  if (!p) return undefined;
  if (p.heroImage === "none") return null;
  if (p.heroImage) return slash(p.heroImage);
  const act = p.schema && p.schema.act ? m.ACT_BY_ID[p.schema.act] : null;
  if (!act) return undefined;
  let first = null;
  const walk = (o) => {
    if (first || !o) return;
    if (Array.isArray(o)) return o.forEach(walk);
    if (typeof o === "object") {
      if (o.type === "MediaGrid" && o.props && o.props.images && o.props.images[0]) first = o.props.images[0].src;
      else Object.values(o).forEach(walk);
    }
  };
  walk(doc.content);
  return first ? slash(first) : act.img ? "/img/" + act.img : null;
}
// site.closePhotos is the pool of professional photos, best first. No hero is
// ever repeated (Daniel, 2026-11-11): a photo that is any page's own hero is
// kept out of the deal, and each dealt page takes the next photo no other
// page has, preferring one whose act is not on the page already. The main
// pages are dealt first so they get the strongest photos. A close is dealt
// from half the pool along, never the page's hero or its act. One deal per
// build, kept on the model.
const FIRST_DEALT = ["/", "/music/", "/pricing/", "/corporate/", "/weddings/", "/private-parties/", "/about/", "/planners/", "/daytime/", "/venues/", "/preferred-vendors/", "/contact/"];
const deals = new WeakMap();
function dealt(s, close) {
  const m = s && s.model;
  const pool = (m && m.site && m.site.closePhotos) || [];
  if (!pool.length || !s.page) return null;
  if (!deals.has(m)) deals.set(m, deal(m, pool));
  const d = deals.get(m)[s.page.root.props.path];
  const e = d && (close ? d.close : d.hero);
  return e ? { src: slash(e.src), pos: e.pos } : null;
}
function deal(m, pool) {
  const actOf = {};
  for (const a of Object.values(m.ACT_BY_ID)) if (a.img) actOf["img/" + a.img] = a.id;
  Object.assign(actOf, (m.site && m.site.photoActs) || {});
  for (const e of pool) actOf[e.src] = e.act;
  const pages = m.pages || [];
  const reserved = new Set(pages.map((d) => ownHero(m, d)).filter(Boolean).map((src) => src.replace(/^\//, "")));
  const free = pool.filter((e) => !reserved.has(e.src));
  const rank = (d) => {
    const i = FIRST_DEALT.indexOf(d.root.props.path);
    return i < 0 ? FIRST_DEALT.length : i;
  };
  const order = [...pages].sort((x, y) => rank(x) - rank(y) || (x.root.props.path < y.root.props.path ? -1 : 1));
  const shownOn = (d) => {
    const body = JSON.stringify(d.content || []);
    const shown = new Set(Object.keys(actOf).filter((src) => body.includes(src)).map((src) => actOf[src]));
    const id = d.root.props.schema && d.root.props.schema.act;
    if (id) shown.add(id);
    return shown;
  };
  const used = new Set();
  const out = {};
  let at = Math.floor(pool.length / 2);
  for (const d of order) {
    // "dealt": false in a page's props: it draws its own photos and takes none here.
    if (d.root.props.dealt === false) continue;
    const shown = shownOn(d);
    let hero = null;
    if (ownHero(m, d) === undefined) {
      hero = free.find((e) => !used.has(e.src) && !shown.has(e.act)) || free.find((e) => !used.has(e.src)) || null;
      if (hero) used.add(hero.src);
      else console.warn(`No unused hero photo left for ${d.root.props.path}; add photos to site.closePhotos.`);
    }
    const own = ownHero(m, d);
    const heroSrc = hero ? hero.src : own ? own.replace(/^\//, "") : "";
    const avoid = new Set([...shown, hero && hero.act].filter(Boolean));
    let close = null;
    for (const strict of [1, 0]) {
      for (let i = 0; i < pool.length && !close; i++) {
        const e = pool[(at + i) % pool.length];
        if (e.src === heroSrc || (strict && avoid.has(e.act))) continue;
        close = e;
        at = (at + i + 1) % pool.length;
      }
      if (close) break;
    }
    out[d.root.props.path] = { hero, close };
  }
  return out;
}
function heroPhoto(s) {
  if (!s || !s.model || !s.page) return null;
  // A page about someone else's business (a preferred vendor) sits on their
  // photo: one of our musicians behind their name would read as their work.
  // "none": the page opens on its own pictures, with no photo behind the h1.
  const src = ownHero(s.model, s.page);
  if (src === null) return null;
  if (src) {
    const { heroImage, heroImagePhone } = s.page.root.props;
    if (heroImage) return { src, side: true, ...(heroImagePhone ? { phone: slash(heroImagePhone) } : {}) };
    // An artist's photo sits beside the words, so the face it frames is kept
    // in view: the photo's focus point (content/photo-focus.json) places it.
    const focus = (s.model.c && s.model.c.photoFocus) || {};
    const pos = focus[src.replace(/^\//, "")];
    return { src, act: true, ...(pos ? { pos } : {}) };
  }
  // A dealt photo sits beside the words too, the way an artist's does, so the
  // musician in it isn't under the type (Daniel, 2026-11-11).
  const d = dealt(s, false);
  return d ? { ...d, side: true } : null;
}
// A photo behind words, drawn as a picture of its own so the browser finds
// it in the page and takes the copy that fits the screen. The layer's CSS
// sets the crop; a photo's focus point moves it.
function PhotoLayer({ className, photo, sizes, lazy }) {
  const href = useHref();
  return (
    <div className={className} aria-hidden="true">
      <Pic src={href(photo.src)} phone={photo.phone ? href(photo.phone) : undefined} alt="" sizes={sizes} loading={lazy ? "lazy" : undefined} decoding={lazy ? "async" : undefined} style={photo.pos ? `object-position: ${photo.pos}` : undefined} />
    </div>
  );
}


export const CloseRow = {
  label: "Call to action",
  fields: {
    title: rich("Title"),
    lede: rich("Text"),
    buttons: buttonFields,
    boxed: { type: "radio", label: "Box", options: [{ label: "Yes", value: true }, { label: "No", value: false }] },
    boxStyle: text("Width"),
    titleStyle: text("Title style"),
    titleCls: text("Title size"),
    ledeStyle: text("Text style"),
    note: rich("Line under the button"),
    image: { type: "object", label: "Picture", objectFields: imageFields },
  },
  defaultProps: { boxed: true, boxStyle: "max-width: 32rem;", title: "Title", lede: "Text", buttons: [{ label: "Check a Date", href: "/contact/", cls: "btn" }] },
  render: function CloseRowRender(p) {
    const s = useSite();
    const href = useHref();
    const photo = closePhoto(s, p.image);
    const words = (
      <>
        <H as="h2" className={p.titleCls || "h2"} style={css(p.titleStyle)} html={p.title} />
        {p.lede != null ? <H as="p" className="lede" style={css(p.ledeStyle)} html={p.lede} /> : null}
      </>
    );
    return (
      <div className={photo ? "close-row close-row--photo" : "close-row"}>
        {photo ? <PhotoLayer className="close-photo" photo={photo} sizes="(max-width: 700px) 250vw, 100vw" lazy /> : null}
        {p.boxed ? <div style={css(p.boxStyle)}>{words}</div> : words}
        <Buttons items={p.buttons || []} />
        {p.note ? <H as="p" className="close-note" html={p.note} /> : null}
      </div>
    );
  },
};

// ------------------------------------------------------- acts and dates

// An act's card, in the act card layout's parts and order.
const CARD_BODY = ["kind", "name", "face", "tags", "blurb", "sizes", "link"];
function ActCard({ a, compact }) {
  const s = useSite();
  const m = s.model;
  const L = m.L.card;
  const flagship = a.status === "flagship";
  const href = useHref();
  const tagLabels = L.tags === "occasions"
    ? (a.occasion_tags || []).map((t) => (m.roster.occasions || []).find((o) => o.id === t)).filter(Boolean).map((o) => [o.id, o.label])
    : L.tags === "none"
      ? []
      : (a.bucket_tags || []).filter((b) => m.BUCKET_LABEL[b]).map((b) => [b, m.BUCKET_LABEL[b]]);
  const part = {
    kind: () => <p key="kind" className="act-kind">{a.style}</p>,
    name: () => (
      <Fragment key="name">
        <h3 className="act-name">{a.name}</h3>
        {a.honorLine ? <p className="card-honor"><MiniLaurel />{a.honorLine}</p> : null}
      </Fragment>
    ),
    face: () => <p key="face" className="act-face">{m.actByline(a)}</p>,
    tags: () => (
      <ul key="tags" className="pill-row">
        {tagLabels.map(([id, label]) => <li key={id} className="pill">{label}</li>)}
      </ul>
    ),
    blurb: () => <p key="blurb" className="act-blurb">{compact || L.blurb === "short" ? m.actCardLine(a) : a.blurb}</p>,
    sizes: () => (
      <dl key="sizes" className="act-facts">
        <dt>Configurations</dt>
        <dd>{m.actConfigRange(a)}</dd>
      </dl>
    ),
    link: () =>
      flagship || a.page ? (
        <a key="link" className="act-card-link" href={m.actUrl(a, s.prefix)}>{String(L.link || "See {name}").replace(/\{name\}/g, a.name)}</a>
      ) : (
        <a key="link" className="act-card-link" href={href(`/contact/?act=${a.id}`)}>Inquire</a>
      ),
  };
  return (
    <article
      className={compact ? "card act-card act-card--compact" : "card act-card"}
      id={`act-${a.id}`}
      data-lane={m.actLane(a)}
      data-buckets={(a.bucket_tags || []).join(" ")}
      data-configs={(a.config_tags || []).join(" ")}
      data-genres={(a.genre_tags || []).join(" ")}
      data-vocals={m.VOCALS_MATCH[a.vocals || "instrumental"]}
      data-areas={m.actAreaIds(a).join(" ")}
      data-occasions={(a.occasion_tags || []).join(" ")}
      data-status={a.status}
      data-name={a.name}
    >
      {runs(L, CARD_BODY).map((r, i) =>
        r.group ? (
          <div key={i} className="act-card-body">{r.ids.map((id) => part[id]())}</div>
        ) : compact ? null : (
          <CardMedia key={i} a={a} ratio={L.ratio} />
        )
      )}
    </article>
  );
}

function CardMedia({ a, ratio }) {
  const href = useHref();
  const st = ratioStyle(ratio);
  if (a.video) {
    if (/^https?:\/\//.test(a.video)) {
      return (
        <div className="act-card-video" style={css(st)}>
          {ytId(a.video) ? (
            <YouTube id={ytId(a.video)} src={a.video} title={`${a.name} performing`} allow={ALLOW} sizes={SIZES.card} />
          ) : (
            <iframe src={a.video} title={`${a.name} performing`} loading="lazy" allow={ALLOW} allowFullScreen />
          )}
        </div>
      );
    }
    return (
      <div className="act-card-video" style={css(st)}>
        <video src={href("/" + a.video)} poster={a.video_poster ? href("/" + a.video_poster) : undefined} title={`${a.name} performing`} controls preload="metadata" playsInline />
      </div>
    );
  }
  if (!a.img) return null;
  return <Pic class="act-card-img" src={href(`/img/${a.img}`)} alt={a.alt} width="1600" height="900" loading="lazy" decoding="async" style={st} sizes={SIZES.card} />;
}

// The roster page's card: the act's photograph carries
// it, with the kind and the name over the foot of the photo; under it the
// size, the tags and one line. The whole card is the link. It keeps the act
// card's class and data so acts.js can sort it. The photo carries no
// description: the act's name is over it inside the same link, and the card
// photo is often a crop of a photo the act's page describes in the same words.
function RosterCard({ a }) {
  const s = useSite();
  const m = s.model;
  const href = useHref();
  const named = m.actLane(a) === "named";
  const url = a.status === "flagship" || a.page ? m.actUrl(a, s.prefix) : href(`/contact/?act=${a.id}`);
  return (
    <article
      className="act-card act-card--roster"
      id={`act-${a.id}`}
      data-lane={m.actLane(a)}
      data-buckets={(a.bucket_tags || []).join(" ")}
      data-configs={(a.config_tags || []).join(" ")}
      data-genres={(a.genre_tags || []).join(" ")}
      data-vocals={m.VOCALS_MATCH[a.vocals || "instrumental"]}
      data-areas={m.actAreaIds(a).join(" ")}
      data-occasions={(a.occasion_tags || []).join(" ")}
      data-status={a.status}
      data-name={a.name}
    >
      <a className="roster-card-link" href={url}>
        <div className="roster-card-photo">
          {a.img ? <Pic src={href(`/img/${a.img}`)} alt="" width="1600" height="1200" loading="lazy" decoding="async" sizes={SIZES.roster} /> : null}
          <div className="roster-card-over">
            <p className="act-kind">{a.style}</p>
            <h3 className="roster-card-name">{a.name}</h3>
            {a.honorLine ? <p className="card-honor"><MiniLaurel />{a.honorLine}</p> : null}
          </div>
        </div>
        <div className="roster-card-meta">
          <span className="roster-card-size">{m.actConfigRange(a)}</span>{" "}
          <ul className="pill-row">
            {(a.bucket_tags || []).filter((b) => m.BUCKET_LABEL[b]).map((b) => <Fragment key={b}><li className="pill" data-bucket={b}>{m.BUCKET_LABEL[b]}</li>{" "}</Fragment>)}
          </ul>
        </div>
        <p className="roster-card-line">{named ? m.actCardLine(a) : m.actByline(a) || m.actCardLine(a)}</p>
      </a>
    </article>
  );
}

export function RosterGrid({ acts, id }) {
  return (
    <div className="roster-grid roster-grid--photo roster-grid--sort" id={id}>
      {acts.map((a) => <RosterCard key={a.id} a={a} />)}
    </div>
  );
}

// A photo card: the act's photograph with the kind and the name over its foot,
// and nothing under it; the whole card links to the act. An act with a `loop`
// (a short silent clip under media/loops/) plays it over the photo while the
// card is on screen. The video is written as raw HTML because React's server
// render drops the muted attribute, and a browser only autoplays a muted video.
// `photo` (a site path) swaps in another of the act's photographs, for a page
// that shows the same act twice; that card then stays still, without the loop.
function PhotoCard({ a, kicker, photo }) {
  const s = useSite();
  const m = s.model;
  const href = useHref();
  const url = a.status === "flagship" || a.page ? m.actUrl(a, s.prefix) : href(`/contact/?act=${a.id}`);
  return (
    <article className="act-card act-card--roster act-card--photo" id={`act-${a.id}`} data-name={a.name}>
      <a className="roster-card-link" href={url}>
        <div className="roster-card-photo">
          {photo || a.img ? <Pic src={href(photo || `/img/${a.img}`)} alt="" width="1600" height="1200" loading="lazy" decoding="async" sizes={SIZES.roster} /> : null}
          {a.loop && !photo ? (
            <div
              className="photo-card-loop"
              dangerouslySetInnerHTML={{ __html: `<video data-src="${href("/" + a.loop)}" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>` }}
            />
          ) : null}
          <div className="roster-card-over">
            <p className="act-kind">{kicker || a.style}</p>
            <h3 className="roster-card-name">{a.name}</h3>
            {a.honorLine ? <p className="card-honor"><MiniLaurel />{a.honorLine}</p> : null}
          </div>
        </div>
      </a>
      {a.loop && !photo ? <button type="button" className="loop-toggle" aria-label="Pause video" aria-pressed="false" hidden /> : null}
    </article>
  );
}

// Plays each card's loop while it is on screen and pauses it off screen. Loads
// nothing for data saver or reduced motion, which keep the photos still. A
// loop paused with its button (page.js) stays paused.
const LOOP_SCRIPT =
  `(function(){var g=document.currentScript.previousElementSibling,c=navigator.connection;` +
  `if((c&&c.saveData)||matchMedia("(prefers-reduced-motion: reduce)").matches||!("IntersectionObserver" in window))return;` +
  `var o=new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target;` +
  `if(e.isIntersecting){if(v.dataset.paused)return;if(!v.src){v.src=v.dataset.src;v.addEventListener("playing",function(){v.parentNode.classList.add("is-playing");});}` +
  `var p=v.play();p&&p.catch&&p.catch(function(){});}else if(v.src){v.pause();}});},{rootMargin:"150px 0px"});` +
  `g.querySelectorAll(".photo-card-loop video").forEach(function(v){o.observe(v);});})();`;

export function PhotoGrid({ acts, id, style, kickers, photos }) {
  const looping = acts.some((a) => a.loop && !(photos && photos[a.id]));
  return (
    <>
      <div className="roster-grid roster-grid--photo" id={id} style={css(style)}>
        {acts.map((a) => <PhotoCard key={a.id} a={a} kicker={kickers && kickers[a.id]} photo={photos && photos[a.id]} />)}
      </div>
      {looping ? <script dangerouslySetInnerHTML={{ __html: LOOP_SCRIPT }} /> : null}
    </>
  );
}

export function CardGrid({ acts, compact, id, cls = "card-grid card-grid--3", style }) {
  return (
    <div className={cls} id={id} style={css(style)}>
      {acts.map((a) => <ActCard key={a.id} a={a} compact={compact} />)}
    </div>
  );
}

// Act cards: the flagships, the acts for an occasion or a kind of night,
// acts chosen by hand, or a short list of picks with a line on why each one
// suits the night.
export const CARD_SOURCES = [
  { label: "Flagships", value: "flagships" },
  { label: "Occasion", value: "occasion" },
  { label: "Kind of night", value: "night" },
  { label: "Chosen acts", value: "acts" },
  { label: "Picks", value: "picks" },
];
export const Cards = {
  label: "Act cards",
  fields: {
    source: select("Acts", CARD_SOURCES),
    occasion: text("Occasion"),
    night: text("Kind of night"),
    acts: { type: "array", label: "Acts", getItemSummary: (p) => p.act, arrayFields: { act: text("Act"), kicker: text("Line over the name (Photos only; blank: the act's style)"), photo: text("Photo (Photos only; blank: the act's card photo)") } },
    compact: { type: "radio", label: "Cards", options: [{ label: "Full", value: false }, { label: "Short", value: true }] },
    look: { type: "radio", label: "Look", options: [{ label: "Cards", value: "cards" }, { label: "Photos", value: "photos" }] },
    picks: {
      type: "array",
      label: "Picks",
      getItemSummary: (p) => p.act,
      arrayFields: { act: text("Act"), config: text("Size"), kicker: text("Kicker"), why: { type: "textarea", label: "Why" }, face: select("Second line", [{ label: "Size", value: "config" }, { label: "Style", value: "style" }]) },
    },
  },
  defaultProps: { source: "flagships", picks: [] },
  render: function CardsRender({ source, picks, occasion, night, acts, compact, look, style }) {
    const s = useSite();
    const m = s.model;
    const href = useHref();
    if (source !== "picks" && look === "photos") {
      const kickers = Object.fromEntries((acts || []).filter((x) => x && x.act && x.kicker).map((x) => [x.act, x.kicker]));
      const photos = Object.fromEntries((acts || []).filter((x) => x && x.act && x.photo).map((x) => [x.act, x.photo]));
      return <PhotoGrid acts={m.actsWhere({ source, occasion, night, acts })} style={style} kickers={kickers} photos={photos} />;
    }
    if (source !== "picks") return <CardGrid acts={m.actsWhere({ source, occasion, night, acts })} compact={!!compact} style={style} />;
    return (
      <div className="card-grid card-grid--3" style={css(style)}>
        {(picks || []).map((p, i) => {
          const a = m.ACT_BY_ID[p.act];
          const r = m.RATE_BY_ID[p.config];
          return (
            <article className="card" key={i}>
              <p className="act-kind">{p.kicker}</p>
              <h3 className="act-name">{a.name}</h3>
              <p className="act-face">{`${p.face === "style" ? a.style : r.label}. ${m.actByline(a)}.`}</p>
              <p className="act-blurb">{p.why}</p>
              <dl className="act-facts">
                <dt>Configuration</dt>
                <dd>{`${r.label}, ${r.pieces} ${r.pieces === 1 ? "musician" : "musicians"}`}</dd>
              </dl>
              {a.status === "flagship" || a.page ? (
                <a className="act-card-link" href={m.actUrl(a, s.prefix)}>{String(m.L.card.link || "See {name}").replace(/\{name\}/g, a.name)}</a>
              ) : null}
            </article>
          );
        })}
      </div>
    );
  },
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The season's dates, peak dates marked, and the count under them.
export const Season = {
  label: "Season board",
  fields: {
    dates: { type: "array", label: "Dates", getItemSummary: (d) => d.date, arrayFields: { date: text("Date"), peak: { type: "radio", label: "Peak", options: [{ label: "No", value: false }, { label: "Yes", value: true }] }, note: text("Tag") } },
  },
  defaultProps: { dates: [] },
  render: ({ dates, style }) => (
    <>
      <ul className="season-board" style={css(style)}>
        {(dates || []).map((d, i) => {
          const [y, mo, da] = d.date.split("-").map(Number);
          const dt = new Date(Date.UTC(y, mo - 1, da));
          const label = `${DAYS[dt.getUTCDay()]} ${MON[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
          return (
            <li key={i} className={cx("season-date", d.peak && "season-date--peak")}>
              <span className="season-day">{label}</span>
              <span className="season-tag">{d.note ? d.note : d.peak ? "Peak date" : "Standard date"}</span>
            </li>
          );
        })}
      </ul>
      <p className="note">
        <strong className="num-accent">{String((dates || []).length)}</strong>
        {" party dates: Thursdays, Fridays and Saturdays across November and December, plus New Year's Eve. A peak date and a Thursday in November aren't the same job, and New Year's Eve is its own case. Send the date and we price that night."}
      </p>
    </>
  ),
};

// The technical page's stage drawing: the rental guide's footprint and a
// quartet's, to the same scale.
export const StagePlot = {
  label: "Stage drawing",
  fields: { guide: { type: "number", label: "Guide (ft)" }, width: { type: "number", label: "Width (ft)" }, depth: { type: "number", label: "Depth (ft)" } },
  defaultProps: { guide: 24, width: 14, depth: 10 },
  render: ({ guide, width: w, depth: d, style }) => {
    const U = 20;
    const gw = guide * U;
    const aw = w * U;
    const ad = d * U;
    const ax = (gw - aw) / 2;
    const ay = gw - ad;
    const saved = guide * guide - w * d;
    const f = (x) => (Number.isInteger(x) ? `${x}.0` : String(x));
    const pct = Math.round(100 * (1 - (w * d) / (guide * guide)));
    const html = `<figure class="stage-plot">
<svg viewBox="-8 -8 ${gw + 16} ${gw + 16}" role="img"
     aria-label="Two stage footprints at the same scale. Published rental
     guidance is ${guide} by ${guide} feet. A quartet takes ${w} by ${d} feet,
     about ${pct} percent less floor.">
  <rect x="0" y="0" width="${gw}" height="${gw}" class="plot-guide"/>
  <rect x="${f(ax)}" y="${ay}" width="${aw}" height="${ad}" class="plot-actual"/>
  <text x="${f(gw / 2)}" y="${f(ay / 2)}" class="plot-label" text-anchor="middle">
    ${guide} &#215; ${guide} ft
  </text>
  <text x="${f(gw / 2)}" y="${f(ay / 2 + 26)}" class="plot-sub" text-anchor="middle">
    what the rental guide says
  </text>
  <text x="${f(gw / 2)}" y="${f(ay + ad / 2 - 4)}" class="plot-label" text-anchor="middle">
    ${w} &#215; ${d} ft
  </text>
  <text x="${f(gw / 2)}" y="${f(ay + ad / 2 + 22)}" class="plot-sub" text-anchor="middle">
    what a quartet takes
  </text>
</svg>
<figcaption class="note">Both drawn to the same scale. The difference is
${saved} square feet of floor, which is a few hundred dollars of riser and about
${Math.round(saved / 10)} guests standing.</figcaption>
</figure>`;
    return <Boxed style={style}><Raw html={html} /></Boxed>;
  },
};

// A run of markup the other blocks don't cover, kept exactly as written.
// An artist's story: the name and a few sentences, then every photo in rows.
// Photos share two shapes, so a story reads as one set: a tall tile (4:5) and
// a wide one (8:5) that takes two columns. A row is as many columns as its
// tiles take, so it always comes out full. A photo's `row` puts it on a row of
// its own choosing; without one, rows fill four columns at a time. On a phone
// the rows fold to two columns, and a tile left alone on a line takes the
// whole line. A wide tile beside tall ones takes their height on a wide
// screen (--fit), so the row's bottoms line up across the gaps. `shape` overrides the shape the photo's own proportions pick,
// and `focus` is the crop's center (an object-position).
const storyPhotoFields = {
  ...imageFields,
  row: { type: "number", label: "Row" },
  shape: { type: "select", label: "Shape", options: [{ label: "From the photo", value: "" }, { label: "Tall", value: "tall" }, { label: "Wide", value: "wide" }] },
  focus: text("Crop center"),
};

function storyRows(list) {
  const tiles = list.map((im) => {
    const r = Number(im.width) && Number(im.height) ? Number(im.width) / Number(im.height) : 0.8;
    return { im, span: im.shape === "wide" ? 2 : im.shape === "tall" ? 1 : r > 1.2 ? 2 : 1 };
  });
  const rows = [];
  if (tiles.some((t) => t.im.row)) {
    const at = new Map();
    for (const t of tiles) {
      const k = Number(t.im.row) || 1;
      if (!at.has(k)) rows.push((at.set(k, []), at.get(k)));
      at.get(k).push(t);
    }
  } else {
    let row = [], n = 0;
    for (const t of tiles) {
      if (n + t.span > 4 && row.length) rows.push(row), (row = []), (n = 0);
      row.push(t), (n += t.span);
    }
    if (row.length) rows.push(row);
  }
  // Two columns on a phone: a tile that ends a line alone takes the line.
  for (const row of rows) {
    let pos = 0, last = null;
    for (const t of row) {
      if (pos + t.span > 2 && last) last.sm = 2, (pos = 0);
      t.sm = t.span, (pos = (pos + t.span) % 2), (last = t);
      if (pos === 0) last = null;
    }
    if (last) last.sm = 2;
  }
  return rows;
}

function StoryPhotos({ list, small }) {
  if (!list || !list.length) return null;
  return (
    <div className="story-photos">
      {storyRows(list).map((row, i) => {
        const units = row.reduce((n, t) => n + t.span, 0);
        const fit = row.some((t) => t.span === 1);
        const w = small ? 496 : 1024;
        return (
          <div className="story-row" key={i} style={{ "--units": units }}>
            {row.map((t, j) => (
              <figure key={j} className={cx("story-tile", t.span === 2 && "story-tile--wide", t.span === 2 && fit && "story-tile--fit", t.sm === 2 && "story-tile--line")} style={t.im.focus ? { "--focus": t.im.focus } : undefined}>
                <Img
                  im={{ loading: "lazy", decoding: "async", ...t.im, row: undefined, shape: undefined, focus: undefined }}
                  sizes={`(min-width: 1072px) ${Math.round((w * t.span) / units)}px, (min-width: 720px) ${Math.round((90 * t.span) / units / (small ? 2 : 1))}vw, ${t.sm === 2 ? "calc(100vw - 48px)" : "calc(50vw - 32px)"}`}
                />
              </figure>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export const Story = {
  label: "Artist story",
  fields: {
    name: text("Name"),
    text: rich("Story"),
    images: { type: "array", label: "Photos", getItemSummary: (i) => (i.src || "").split("/").pop(), arrayFields: storyPhotoFields },
    videos: { type: "array", label: "Videos", getItemSummary: (v) => v.title || v.src, arrayFields: { src: text("YouTube address"), title: text("Title"), full: { type: "radio", label: "Width", options: [{ label: "Half", value: false }, { label: "Full", value: true }] } } },
    small: { type: "radio", label: "Size", options: [{ label: "Featured", value: false }, { label: "Smaller", value: true }] },
  },
  defaultProps: { name: "", text: "", images: [], videos: [], small: false },
  render: ({ name, text: story, images, videos, small, style }) => (
    <article className={cx("story", small && "story--small")} style={css(style)}>
      {name || story ? (
        <div className="story-head">
          {name ? <H as="h3" className="h3 story-name" html={name} /> : null}
          {story ? <H as="p" className="prose story-text" html={story} /> : null}
        </div>
      ) : null}
      <StoryPhotos list={images} small={small} />
      {videos && videos.length ? (
        <div className="story-videos">
          {videos.map((v, i) => (
            <div className={cx("act-video", v.full && "story-video--full")} key={i}>
              <Player v={{ kind: "iframe", src: v.src, title: v.title }} sizes={v.full ? SIZES.wrap : SIZES.videos(2)} />
            </div>
          ))}
        </div>
      ) : null}
    </article>
  ),
};

// Stories come in as they scroll into view: each photo rises and fades in a
// beat after the one before. Not for reduced motion, and with script off they
// are simply there.
const STORY_SCRIPT =
  `(function(){var r=document.currentScript.parentNode;` +
  `if(matchMedia("(prefers-reduced-motion: reduce)").matches||!("IntersectionObserver" in window))return;` +
  `r.querySelectorAll(".story-tile").forEach(function(f){var i=0,p=f.parentNode;while(p&&!p.classList.contains("story-photos"))p=p.parentNode;` +
  `if(p){i=Array.prototype.indexOf.call(p.querySelectorAll(".story-tile"),f);}f.style.setProperty("--i",Math.min(i,8));});` +
  `r.classList.add("is-armed");var o=new IntersectionObserver(function(es){es.forEach(function(e){` +
  `if(e.isIntersecting){e.target.classList.add("is-in");o.unobserve(e.target);}});},{threshold:0,rootMargin:"0px 0px 12% 0px"});` +
  `r.querySelectorAll(".story-row,.story-head").forEach(function(x){o.observe(x);});})();`;

// A run of artist stories, one under the other, or two across when smaller.
export const Stories = {
  label: "Artist stories",
  fields: { small: { type: "radio", label: "Size", options: [{ label: "Featured", value: false }, { label: "Smaller", value: true }] }, stories: { type: "slot", label: "Stories" } },
  defaultProps: { small: false },
  render: ({ small, stories: Slot, style }) => (
    <div className={cx("stories", small && "stories--small")} style={css(style)}>
      {Slot ? <Slot /> : null}
      <script dangerouslySetInnerHTML={{ __html: STORY_SCRIPT }} />
    </div>
  ),
};

// One picture the width of the screen, in its own shape.
export const WidePicture = {
  label: "Wide picture",
  fields: { image: { type: "object", label: "Picture", objectFields: imageFields } },
  render: ({ image }) => (
    <figure className="wide-picture">
      <Img im={image} sizes={SIZES.screen} />
    </figure>
  ),
};

// A short list of values as horizontal bars: what, the bar, the value in words.
// The values are text in the page, so it reads as a list without the drawing.
export const Bars = {
  label: "Bars",
  fields: {
    rows: {
      type: "array",
      label: "Rows",
      getItemSummary: (r) => plain(r.label),
      arrayFields: { label: rich("What"), value: { type: "number", label: "Value (sets the bar's length)", min: 0 }, text: text("Shown as (e.g. about 57 minutes)") },
    },
    caption: rich("Caption"),
    style: text("Style"),
  },
  defaultProps: { rows: [] },
  render: ({ rows, caption, style }) => {
    const list = rows || [];
    const top = Math.max(1, ...list.map((r) => Number(r.value) || 0));
    return (
      <figure className="bars" style={css(style)}>
        <ul className="bars__rows">
          {list.map((r, i) => (
            <li className="bars__row" key={i} style={{ "--w": `${(((Number(r.value) || 0) / top) * 100).toFixed(2)}%` }}>
              <H as="span" className="bars__label" html={r.label} />
              <span className="bars__track" aria-hidden="true"><span className="bars__bar"></span></span>
              <span className="bars__value tnum">{r.text}</span>
            </li>
          ))}
        </ul>
        {caption ? <H as="figcaption" className="bars__caption" html={caption} /> : null}
      </figure>
    );
  },
};
export const HtmlBlock = {
  label: "HTML",
  fields: { html: { type: "textarea", label: "HTML" } },
  defaultProps: { html: "" },
  render: ({ html, style }) => <Boxed style={style}><Raw html={html} /></Boxed>,
};

export const blockComponents = { Heading, Paragraph, Title, Quote, Picture, ButtonRow, List, SpecList, DefRows, Faq, MediaGrid, VideoGrid, ActVideo, Columns, Panel, PriceRanges, Bars, Table, CloseRow, Cards, Season, StagePlot, Story, Stories, WidePicture, HtmlBlock };
