# site/

The build for signetartists.com: React components render `content/`. The Puck
editor uses the same components.

Run everything from the repo root.

| | |
|---|---|
| Install | `npm ci --prefix site` |
| Build | `node site/scripts/build.mjs --out _site`; with `--images <cache folder>` it also makes the pictures' copies, as the deploys do |
| Editor, development only | `npm --prefix site run dev`, then http://127.0.0.1:5793/?page=weddings |
| Admin, development | `GH_DEV_TOKEN=$(gh auth token) VITE_API_BASE=/gh VITE_STAGING_BRANCH=<a throwaway branch> VITE_LIVE_BRANCH=<another> VITE_CUTOVER_TAG=<a tag on it> npm --prefix site run admin`, then http://127.0.0.1:5794/ and sign in with any text |
| Admin, build | `npm --prefix site run build:admin` (into `site/admin/dist`); `.github/workflows/admin.yml` builds and deploys it from `staging` |
| Deploy | `.github/workflows/deploy.yml` builds `main` to signetartists.com; `staging.yml` builds `staging` to staging.signetartists.com |

## Layout

- `src/components/` the components and their Puck fields
  - `sections.jsx` section types, `blocks.jsx` the blocks a section holds
  - `generated.jsx` lists built from data (video index, blog list, all pages)
  - `post.jsx` blog posts, `layout.jsx` header, footer, breadcrumb, sibling lists
  - `reviews.jsx` testimonials from `content/records/testimonials.json`: Act testimonials (every one for the page's act, on every act page), Testimonials (picked by occasion and act, for any page) and the Testimonial block (one, by id)
  - `config.jsx` the Puck configs, `registry.jsx` how the build renders stored items
- `src/lib/model.js` everything derived from `content/`: act facts, trails, sibling and hub lists, posts by parent
- `src/build/` the build: `main.jsx`, `head.js`, `schema.js` (JSON-LD; every act page carries an entity node, and empty
  values are left out), `dates.js` (`page-dates.json`: each page's content hash and the date it
  last changed, for the sitemaps and IndexNow), `feeds.js` (sitemaps, `rss.xml`, `llms.txt`, the short index of main pages and acts, and
  `llms-full.txt`, every page with its description), `sprites.js` (repeated drawings, written once as files under
  `img/sprites/`)
- `page.js` (repo root) the behaviour every page shares, loaded with defer from the head: the mobile nav, even rows for
  wrapping grids, and the like
- A field in a Check a Date form can carry a `hint` (the Contact form's Fields list in the admin): a small line under the
  control, tied to it with `aria-describedby`
- `src/lib/pictures.js` pictures in the built site: a local JPEG or PNG keeps its `<img>`, which gains a `srcset` of
  WebP copies in 480, 800, 1200 and 1600 wide (up to its own width) and each component's `sizes`. No wrapper
  element: the page's element tree is what it was. The editor draws the plain `<img>`. `src/build/images.js` makes the
  copies at deploy time (`--images`), recompresses every JPEG under `img/` and `media/`, and fetches each YouTube
  video's picture to `img/yt/<id>.jpg`; none of it is committed, and the workflows keep it in the Actions cache
- YouTube videos are click-to-play (`YouTube` in `components/parts.jsx`): the video's poster or its YouTube picture
  and a play button, swapped for the player on a click or Enter. The watch pages under `/video/` use the same click-to-play poster.
- The build minifies `styles.css` and gives it a `?v=` of its own; the first picture of a page's first section loads
  first and never lazily
- `admin/` the admin app at admin.signetartists.com
  - `config.js` the repo, branches and the Go live switch (`GO_LIVE`: Go live works once `main` is built from `content/`)
  - `lib/github.js` the REST calls; `lib/repo.js` the working copy of `staging` (one commit per save, merge per file);
    `lib/publish.js` Go live, the saves and go-lives lists, and revert; `lib/diff.js` readable diffs; `lib/merge3.js` line merge for revert
  - `ui/Editor.jsx` pages, shared parts and the act page layout in Puck; `ui/fields.jsx` the picture, URL, Indexed, act
    and filter-choice fields and the config the admin edits with; `ui/Pages.jsx` the pages list; `ui/GoLive.jsx` the Go
    live drawer
  - The canvas is the site: Puck's frame gets the site's `styles.css` and Puck's own styles, never the admin's
    (`syncHostStyles: false`). The site's rules that join one element to the next (`.heading + .split`,
    `.breadcrumb + .section--top`, `.blog-prose > :first-child`) are given `:where()` variants in the canvas's copy of
    the stylesheet that also match across Puck's boxes, drop zones and rich text editor, keeping their order and
    specificity (`acrossPuck` in `ui/Editor.jsx`). An empty slot takes no room unless something is dragged.
  - Widths (`ui/Width.jsx`, `lib/widths.js`): every section and block has Width (Narrow 42rem, Wide 64rem, Full,
    Custom in rem) and Alignment (Left, Center), and a handle on the selected one's right edge in the canvas that
    snaps to them. It writes the style the item already keeps for its box: a section's `wrapStyle` (its `.wrap`, or
    the section itself for the range strip, cover strip, cover wall and Custom HTML), a heading's `headingStyle`, a
    call to action's `boxStyle`, a picture's `image.style` (`width: …; height: auto;`), else `style`, as
    `max-width: …`. Left for a section lines it up with the page column. Typed CSS and class fields are kept and
    drawn but no longer shown
  - `ui/Acts.jsx` the roster and the filter choices; `ui/Act.jsx` one act's form; `ui/Preview.jsx` the site drawn in a
    frame at desktop or phone width; `lib/acts.js` every change to acts, the roster, crop points and act pages
  - `ui/Posts.jsx` the posts list, new post and delete; `ui/PostEditor.jsx` a post in Puck with its settings;
    `ui/Videos.jsx` the videos list and form; `lib/posts.js` what a post's or video's new URL or delete also changes
    (the posts that list it, a redirect); `lib/postrich.jsx` a post's copy (paragraphs and lists), and the paragraphs
    an edit didn't touch keeping their stored text
  - `ui/Layouts.jsx` the act card, post, post card and video page layouts (parts on or off, their order, image ratios)
    with a preview; the act page layout stays in `Editor.jsx`, where a section can be switched off; `ui/Styles.jsx` the
    site styles with contrast; `ui/Media.jsx` and `lib/media.js` the pictures under img/, their uses, replace everywhere
- `src/lib/layouts.js` the layouts' parts and defaults; `src/build/styles.js` the site styles written into the stylesheet
  (unchanged, byte for byte, while they match it)
- `scripts/` the build entry (`build.mjs`) and the site check (`site_check.py`: titles, descriptions, pictures, structured data, the
  page policy tag, headings, `llms.txt` links, sprite symbols, the Check a Date label and form labels)

## content/

| | |
|---|---|
| `pages/<name>.json` | one page in Puck's format: `{root: {props}, content: [sections]}`; a section holds `blocks` |
| `posts/<slug>.json` | one post, Puck's format, the 15 post block types |
| `acts/<id>.json`, `videos/<slug>.json` | one act, one clip. `"hidden": true` takes an act off every list, card and filter |
| `roster.json` | act order and the filter vocabularies |
| `layouts/act-page.json` | the act page layout. A page with `"layout": "act"` and `schema.act` is drawn as these sections, with its own where `ActOwn` sits |
| `shared/` | header, footer, logo strip |
| `layouts/` | the act page layout (Puck's format), and the act card, post, post card and video page layouts |
| `styles.json` | the site styles: colours, type sizes, corners |
| `site.json` | brand, business, lists shared by pages, llms.txt wording |
| `redirects.json`, `robots.txt`, `photo-focus.json`, `repertoire.json` | as named |
| `lastmod.json` | each URL's sitemap date when converted, and the hash of its file |
| `records/` | `market-rates.json`, the published market figures with their sources; `testimonials.json`, the client testimonials the site shows (each with its act, the person who left it, its date and occasions) |
