# Design rules

The look is locked. Read this before changing anything under `src/components/`, `src/layouts/`,
`src/pages/` or `src/styles/`. Apoorva checks every look change on the PR's preview URL. Take screenshots
only when asked.

Who may change what:
- `website-code` may change design, and the rules here, in the same PR as the code they describe.
  Apoorva approves on the preview before merging.
- `website-content` never changes design. It edits Markdown in `src/content/pages/` only, and never
  touches the folders above or this file.

Each section lists what is fixed and the tests that guard it. "Fixed" means `website-code` changes it only
when the task asks for that change.

## Global (every page)

Fixed:
- Colours come only from the tokens in `src/styles/tokens.css`. No raw hex or rgb anywhere else. One
  exception today: the dim backdrop behind the phone menu, `rgba(0, 0, 0, 0.55)` in
  `src/layouts/ShellLayout.astro`. The Résumé button's yellow is `--resume`, the same in both themes.
- Spacing, radii, type sizes and timings use a token wherever one exists. Raw px is fine for hairline
  borders and icon sizes.
- Two themes. Dark is the default, light is opt-in through the theme toggle, and the choice persists in
  `localStorage` (`as-theme`). Every colour token has a dark and a light value. A new colour needs both, and
  Apoorva's yes.
- Fonts: Inter for everything (weights 400, 450, 500, 600). Kalam only for the two hero stickers ("i like",
  "i love"). Code uses the `--mono` system stack. No other fonts.
- Two sides, two colours: Tech is `--tech` blue with `--t2` cyan, Fitness is `--fit` pink with `--f2`
  purple. A page or element gets its side colour through `data-side`, never a hard-coded colour. Blog is
  the Résumé button's yellow, `--resume`, for its dot and its rows (Apoorva, 2026-12-27).
- Rows on Home and on the Tech, Fitness and Blog pages light one way (`.row` in `src/styles/global.css`): a
  gradient from the left in the side's colour, on hover, on keyboard focus, and at once on a press. The grey plate
  belongs only to the chapter rows inside a book page.
- Nothing lights, lifts, moves or fades in because of scrolling, on any device. Tried and dropped twice
  (2026-10-15 and 2026-12-27): a phone can't tell which row to pick, and scrolling feels strange. If a request
  sounds like it, remind Apoorva of this before building anything.
- Links: one hover everywhere, a soft grey plate behind the link (`--plate`, `--plate-hot` on press). Never
  an underline, never greyed text.
- Motion: page changes cross-fade through view transitions; the top bar, sidebar, footer and theme toggle
  stay put. With reduced motion on, every animation and transition stops.
- Layout: no sideways scroll at any width from 360 px up. Every page has the shared footer.
- Touch: no iOS grey tap box or long-press preview. Pressed states are drawn by the site.
- Banned: uppercase mono labels, the "·" separator (use space, a new line or separate pills), muted yellow,
  underlined links, new fonts, new colours.

Guarded by: `tests/sizes.spec.ts` (no sideways scroll per page and screen), `tests/smoke.spec.ts` (footer,
theme, reduced motion, fonts), `tests/shell.spec.ts` (footer, theme in the shell).

## Home (`src/pages/index.astro`, text in `src/data/home.ts`)

What it shows, top to bottom:
1. "Hi, I'm Apoorva." as the hero name. No top nav on Home.
2. Two hero scenes, Tech ("i like Building Tech", `whack-a-bug.svg`) and Fitness ("i love Working Out",
   `clean-and-jerk.svg`), each with a spotlight in its side colour and a one-line caption.
3. Three rows: Tech, Fitness, Blog, each a big word with a short description, lit by a side-coloured
   gradient on hover, focus or press. All three are the same height, and each description stays on one line from
   360 px up: on a narrow phone the three shrink together, by a hair (Apoorva, 2026-12-27).
4. Contact Me and Résumé buttons, then YouTube, Instagram and GitHub pills. No heading or line over them: that
   line is on the Contact page (Apoorva, 2026-12-27).
5. A scroll cue at the bottom that fades out after the first scroll.

Laptop (wider than 800 px): both scenes side by side, each with its heading, and both headings on one line
so the art lines up.

Phone (800 px and narrower): the scenes become a swipe carousel. Two phrase tabs sit side by side above it,
each on one line from 360 px up, with an underline under the lit one that follows the swipe. Autoplay slides
to Fitness after about 7 seconds, then back and forth every 8 seconds in step with the art's loop, at most
8 times. A touch stops it. Reduced motion turns it off.

Fixed: everything above. That includes the hero name, the art and its positioning, the spotlight, the
sticker tilt, the carousel timing (it is matched to the SVG loops), the order of the rows, and the captions
and descriptions (Apoorva's own words). The three rows' short lines and both captions end without a period
(2026-12-27).

Typos in the Home text (`src/data/home.ts`) are fixed by `website-code`, never by `website-content`.

Guarded by: the Home tests in `tests/smoke.spec.ts` (hero, phrases, fonts, scenes, carousel, autoplay, theme,
reduced motion, SVG animations) and `tests/swipe.chromium.spec.ts`.

## Tech, Fitness and Blog (`src/components/SectionList.astro`)

The three sections. Each opens straight onto its pages, with no level in between (Apoorva, 2026-12-27).

Fixed:
- The title, the section's `overview` line (`sideRows` in `src/data/home.ts`, beside its short line for Home),
  then one row per page. A row is the title in the Overview's heavy, tight Inter at tile size (`--fs-item`), the page's one-line description under it, lit exactly like a row on Home.
  Rows that open a page are all one height on a page. The "Soon" titles have no description, so they stay slim.
- Tech lists its pages by `order`. Fitness lists its published articles, then Personal Records, then the titles
  still to be written, greyed, with the "Soon" tag and no link. They never light.
- Blog lists every post, newest first, with its date. With no posts it says "No posts yet." and nothing more.
- The sidebar has the same three sections with the same pages under them. Blog's dot is yellow, with
  a thin ring so it shows on white.
- No Knowledge Base, Projects, Demos, Tutorials or Programs level, and no Blog under a side.

Guarded by: the section tests in `tests/shell.spec.ts`.

## Personal Records (`src/pages/fitness/personal-records.astro`)

Approved by Apoorva on a mockup, 2026-12-27. Small and calm on purpose: big or crowded versions were turned
down.

What it shows, top to bottom:
1. The title, then the lift wheel with every exercise that has a record. It clicks from one to the next. The one
   in the middle shows its best, the reps and date, and which kind it is ("Barbell", "Cable, seated"). No label
   over the number and no "up from" line: the page's name says it, and Apoorva turned both down.
2. "Workouts": a strip of months that scrolls sideways over a ruler with one mark per day, taller on the days
   with a workout. The month in the middle is sharp and pink, the others fade. It opens on the newest month.
3. A button with the month's count. It, or a tap on the month, lists the workouts: day and focus only.

Fixed:
- The page shows lift names and bests, workout dates and focus. Never notes, sets, body data or anything else.
- A record is the heaviest completed working set, then the most reps, then the earliest. A bodyweight exercise
  goes by reps. A set with 0 reps is a miss and never counts. An exercise with no record doesn't show.
- The build fetches the numbers from the traininglogs database, and the page itself fetches nothing. If the
  database can't be read, the build still passes: it keeps the numbers live on the site, or else
  `src/data/personal-records.json`, and its log says WARNING. Previews and tests always use that file.
- The build signs in as `website_reader`, made by `scripts/website-reader.sql`, which can read those numbers and
  nothing else.
- The page arrives with the third lift and the newest month already in place, in the HTML itself. Nothing rolls
  in, and no blank, zero or "Nothing logged" shows on the way (Apoorva, 2026-12-27).
- With reduced motion on, both lists jump instead of rolling.

Guarded by: `tests/personal-records.spec.ts`.

## Numbered lists (`src/styles/prose.css`)

Fixed: one plain number per item, in `--muted`. No circled numbers (Apoorva, 2026-12-27).

## Contact (`src/pages/contact.astro`)

Fixed (Apoorva, 2026-12-27):
- The title, the line "Hiring, collaborating, or training together? Say hello.", then two rows: the Gmail logo with
  the address, which has a small copy button, and the Instagram logo with the username, which opens Instagram.
- YouTube and GitHub are not here, because they are not ways to reach Apoorva. They stay on Home.
- Both logos are inline in `src/data/icons.ts`, in the text colour. Each row stays on one line at any width.

Guarded by: the contact test in `tests/smoke.spec.ts`.

## Not yet written

Knowledge Base book, Chapter, Project, Blog post, Tutorial/Demo/Program, About,
404, Shell (sidebar, top bar, footer). Until a section exists, treat that page as fully fixed.
`website-code` writes a section the first time it changes that page.
