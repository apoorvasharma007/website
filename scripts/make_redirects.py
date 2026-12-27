"""Write static/_redirects so every URL on the old Hugo site lands on a real page.

Run after `npm run build`: python3 scripts/make_redirects.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
PERSONAL_RECORDS = "/fitness/personal-records/"
STORY = "/tech/knowledge-base/traininglogs/"

MOVED = {
    "/tech/traininglogs/": STORY,
    "/tech/website/": "/tech/projects/website/",
    "/blog/building-traininglogs/": STORY,
    "/work-with-me/": "/contact/",
    "/dashboard/": PERSONAL_RECORDS,
}

# Pages dropped at launch go to the nearest section page. First match wins.
DROPPED_TO = [
    ("/blog/", "/blog/"),
    ("/tags/", "/blog/"),
    ("/categories/", "/blog/"),
    ("/tech/knowledge-base/", "/tech/"),
    ("/nutrition/", "/fitness/"),
    ("/training/", "/fitness/"),
    ("/programs/", "/fitness/"),
]

# Never on the live sitemap, but linked from the Hugo era or the old plan.
EXTRA = {
    "/movement/": "/fitness/",
    "/movement/dashboard/": PERSONAL_RECORDS,
    # List pages dropped when Tech, Fitness and Blog started listing their pages themselves.
    "/tech/blog/": "/blog/",
    "/fitness/blog/": "/blog/",
    "/tech/knowledge-base/": "/tech/",
    "/tech/projects/": "/tech/",
    "/fitness/knowledge-base/": "/fitness/",
    # Live on the Astro site until Apoorva's own writing replaced them in Release 1.
    "/tech/blog/building-traininglogs/": STORY,
    "/tech/projects/traininglogs/": STORY,
    "/fitness/knowledge-base/training/": "/fitness/",
    "/fitness/knowledge-base/training/foundations/": "/fitness/",
    "/fitness/knowledge-base/training/foundations/principles/": "/fitness/",
    "/fitness/knowledge-base/training/foundations/progression-models/": "/fitness/",
    "/fitness/knowledge-base/training/foundations/session-structure/": "/fitness/",
}


def exists(path: str) -> bool:
    return (DIST / path.lstrip("/") / "index.html").is_file()


def target(old: str) -> str | None:
    if old in MOVED:
        return MOVED[old]
    if exists(old):
        return None
    for prefix, section in DROPPED_TO:
        if old.startswith(prefix):
            return section
    raise SystemExit(f"No home for {old}. Add it to MOVED or DROPPED_TO.")


def main() -> None:
    old_urls = (ROOT / "scripts/old-urls.txt").read_text().split()
    rules = {old: new for old in old_urls if (new := target(old))}
    rules.update(EXTRA)
    for old, new in rules.items():
        if new.startswith("/") and not exists(new):
            raise SystemExit(f"{old} points at {new}, which the build does not have.")
    # Cloudflare matches the exact path, so list each old URL with and without its trailing slash.
    lines = [f"{path} {new} 301" for old, new in rules.items() for path in (old, old.rstrip("/"))]
    (ROOT / "static/_redirects").write_text("\n".join(lines) + "\n")
    print(f"{len(lines)} redirects, {len(old_urls) - len(rules) + len(EXTRA)} old URLs kept as they are")


main()
