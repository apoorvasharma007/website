# website (apoorvasharma7.com)

Rules for working in this repo, for Apoorva and any coding agent. The site is Astro 7, built and served
by Cloudflare Workers. Content is Markdown, tests are Playwright.

## Where to start

- Open plans live in the repo root, each with a `▶ Resume here` section. Start at
  `website-agent-and-pipeline-plan.md`.
- Finished plans move to `archived/plans/`.

## Commands

- `npm run dev`: local site with live reload.
- `npm run build`, then `npm run preview`: the production build, served locally.
- `npm test`: builds, serves on port 4321, and runs Playwright on chromium and webkit.
- `npm run test:device`: the `@device` tests (the finger swipe on the Home carousel). They fail on Linux,
  so CI runs them in a separate macOS job and `npm test` skips them.
- `npm run check`: Astro and TypeScript type check.

## Branches and deploys

- **Never push to or merge `main`.** Why: Cloudflare builds and deploys `main` to production on every
  push. There is no staging.
- Work on a branch and open a PR. Cloudflare builds a preview URL for every branch. Apoorva merges.
- A PR is ready only with `npm test` green: 0 failed, 0 skipped. Why: unattended work has no other
  witness.
- Stage files by name, never `git add -A src`. Why: a broad add once shipped mock-up pages to
  production.
- Commit messages: `<type>: <what changed>`, type one of `feat`, `fix`, `test`, `refactor`, `chore`,
  `docs`.

## Design

- **Before changing anything under `src/components/`, `src/layouts/`, `src/pages/` or `src/styles/`,
  read `docs/design-rules.md`.** Why: the look is locked, and an agent breaks it without meaning to.
- Any change to the look needs Apoorva's yes on a mockup or screenshot first. Content work never
  touches those folders.

## Content

- Every page is one Markdown file in `src/content/pages/`. Its front matter must match the schema in
  `src/content.config.ts`: `side` is `tech` or `fit`, `type` is one of the `pageTypes` listed there.
- Only `status: Published` pages are built (`getPublished()` in `src/lib/pages.ts`). Drafts do not
  appear anywhere, previews included.
- `tests/pages/` holds sample pages that only `npm test` builds, so the suite can check layouts no live
  page uses. They are test data, never content.
- Fitness chapters without a page yet are plain titles in the `soon` list in `src/lib/pages.ts`. Remove the
  title when you add its page.
- Tech and Fitness list every published page of their side by `order`, whatever its `type`. Blog posts go in
  `src/content/pages/blog/`, so their address is `/blog/<name>/`.
- Voice: human, plain, simple, fun. No textbook tone. Never invent a fact, number or quote. Every claim
  from outside traces to a link in `sources`. Why: the site replaces AI-written fluff.
- Run the `unslop` skill on prose before opening a PR.

## Secrets

- The site uses one secret: `WEBSITE_READER_PASSWORD`, the password of a login that can only read the numbers
  on the Personal Records page. It is a build secret on Cloudflare for production builds only, set by Apoorva.
  Never add it to previews, GitHub or a file. Without it the build uses the saved numbers, so nothing else
  needs it. Never commit a key, token or `.env`, even one that is public by
  design. Why: the repo is public.
