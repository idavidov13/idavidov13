#!/usr/bin/env python3
"""Refresh the "Latest from the blog" list in README.md.

Takes the newest posts from the idavidov.eu RSS feed and writes them between
the BLOG-POST-LIST markers. The script fails instead of writing a short or
empty list, so a broken feed never blanks the profile.

The YouTube section of the README is a hand-picked set of playlists and is
not touched here.
"""

from __future__ import annotations

import html
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

BLOG_FEED = "https://idavidov.eu/rss.xml"
MAX_POSTS = 3
README = Path("README.md")
BLOG_START = "<!-- BLOG-POST-LIST:START -->"
BLOG_END = "<!-- BLOG-POST-LIST:END -->"
USER_AGENT = "profile-readme-feeds/1.0"


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def replace_block(text: str, start: str, end: str, block: str) -> str:
    if text.count(start) != 1 or text.count(end) != 1 or text.index(start) > text.index(end):
        raise SystemExit(f"{start} markers missing or unbalanced in README.md")
    return text[: text.index(start)] + block + text[text.index(end) + len(end) :]


def blog_posts(payload: bytes) -> list[tuple[str, str]]:
    posts = []
    for item in ET.fromstring(payload).findall("./channel/item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        if title and link.startswith("https://"):
            posts.append((title, link))
    if len(posts) < MAX_POSTS:
        raise SystemExit(f"only found {len(posts)} blog posts, wanted {MAX_POSTS}")
    return posts[:MAX_POSTS]


def render_blog(posts: list[tuple[str, str]]) -> str:
    lines = [BLOG_START]
    for title, link in posts:
        # Brackets would end the Markdown link text early.
        safe_title = html.escape(title, quote=False).replace("[", "&#91;").replace("]", "&#93;")
        lines.append(f"- [{safe_title}]({html.escape(link, quote=True)})")
    lines.append(BLOG_END)
    return "\n".join(lines)


def main() -> int:
    posts = blog_posts(fetch(BLOG_FEED))

    text = README.read_text(encoding="utf-8")
    updated = replace_block(text, BLOG_START, BLOG_END, render_blog(posts))
    if updated == text:
        print("No blog list change")
        return 0
    README.write_text(updated, encoding="utf-8")
    for title, link in posts:
        print(f"post: {title} ({link})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
