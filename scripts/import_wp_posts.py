#!/usr/bin/env python3
"""Import the 12 WordPress blog posts from charliefonseca.com.br into content/posts/posts.json."""

import html
import json
import math
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse, unquote

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "adv" / "assets" / "blog" / "manifest.json"
OUT_PATH = ROOT / "content" / "posts" / "posts.json"

TARGET_SLUGS = [
    "convencao-e-regimento-do-condominio-o-que-sao-e-como-fazer",
    "direito-condominial-tudo-o-que-voce-precisa-saber",
    "quais-os-poderes-do-sindico",
    "assembleia-do-condominio-guia-completo",
    "gestao-da-taxa-de-condominio-orientacoes-e-insights",
    "taxa-de-condominio-como-ela-afeta-o-seu-bolso",
    "o-que-fazer-se-o-seu-imovel-for-antes-do-prazo",
    "imovel-comprado-na-planta-atraso-na-entrega",
    "como-evitar-problemas-na-compra-de-imoveis-na-planta",
    "locacao-residencial-direitos-e-deveres",
    "por-que-contratar-uma-assessoria-juridica-para-seu-condominio",
    "terra-de-ninguem-a-existencia-da-res-nullius-no-direito-imobiliario-brasileiro",
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) CharlieSiteMigrator/1.0",
    "Accept": "application/json, text/html;q=0.9, */*;q=0.8",
}


def fetch_url(url: str, timeout: int = 20) -> str:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def load_manifest() -> dict:
    if MANIFEST_PATH.exists():
        return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    return {}


def map_upload_url(url: str, manifest: dict) -> str:
    if not url:
        return ""
    parsed = urlparse(url)
    path = unquote(parsed.path)
    if path in manifest:
        return manifest[path]
    # Strip WP thumbnail suffix like -1024x576
    cleaned = re.sub(r"-\d+x\d+(?=\.[a-zA-Z0-9]+(?:\.webp)?$)", "", path)
    if cleaned in manifest:
        return manifest[cleaned]
    # Match by basename in manifest
    base = Path(cleaned).name
    for k, v in manifest.items():
        if Path(k).name == base:
            return v
    return url


def clean_html_content(raw_html: str, manifest: dict) -> str:
    text = raw_html or ""
    # Strip Gutenberg comment markers
    text = re.sub(r"<!--\s*/?wp:[^>]*-->", "", text)
    # Remove inline style attributes and WP color/layout classes cleanly
    text = re.sub(r'\s+style="[^"]*"', "", text)
    text = re.sub(r'\s+data-[a-z0-9-]+="[^"]*"', "", text)
    text = re.sub(r'\s+srcset="[^"]*"', "", text)
    text = re.sub(r'\s+sizes="[^"]*"', "", text)

    # Rewrite upload image URLs to local /assets/blog/...
    def repl_upload(m: re.Match) -> str:
        full_url = m.group(0)
        return map_upload_url(full_url, manifest)

    text = re.sub(
        r"https?://(?:www\.)?charliefonseca\.com\.br/wp-content/uploads/[^\s\"'<>]+",
        repl_upload,
        text,
    )

    # Rewrite internal post/page links from charliefonseca.com.br to relative paths on adv
    slug_set = set(TARGET_SLUGS)

    def repl_link(m: re.Match) -> str:
        href = m.group(1)
        parsed = urlparse(href)
        p = parsed.path.strip("/")
        if p in slug_set:
            return f'href="/{p}/"'
        if p in ("blog", "politica-de-privacidade", "link-na-bio"):
            return f'href="/{p}/"'
        if p in ("agendamento", "fale-conosco", ""):
            return 'href="/#contato"'
        if p.startswith(("category/", "tag/")):
            return 'href="/blog/"'
        return f'href="{href}"'

    text = re.sub(
        r'href="(https?://(?:www\.)?charliefonseca\.com\.br[^"]*)"',
        repl_link,
        text,
    )

    # Ensure lazy loading on images
    text = re.sub(r"<img(?![^>]*loading=)", '<img loading="lazy"', text)
    return text.strip()


def strip_tags(s: str) -> str:
    s = re.sub(r"<[^>]+>", " ", s or "")
    s = html.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


def estimate_reading_time(html_content: str) -> int:
    words = len(strip_tags(html_content).split())
    return max(1, math.ceil(words / 200))


def try_wp_rest_api(manifest: dict) -> list[dict]:
    posts = []
    page = 1
    while True:
        url = f"https://charliefonseca.com.br/wp-json/wp/v2/posts?per_page=100&page={page}&_embed"
        raw = fetch_url(url)
        batch = json.loads(raw)
        if not batch:
            break
        posts.extend(batch)
        if len(batch) < 100:
            break
        page += 1

    normalized = []
    for item in posts:
        slug = item.get("slug", "")
        if slug not in TARGET_SLUGS:
            continue
        embedded = item.get("_embedded", {})
        featured = ""
        media = embedded.get("wp:featuredmedia") or []
        if media and isinstance(media[0], dict):
            featured = map_upload_url(media[0].get("source_url", ""), manifest)

        categories = []
        for group in embedded.get("wp:term") or []:
            for term in group:
                if term.get("taxonomy") == "category":
                    name = html.unescape(term.get("name", ""))
                    if name and name.lower() != "uncategorized":
                        categories.append(name)

        content_clean = clean_html_content(item.get("content", {}).get("rendered", ""), manifest)
        excerpt_clean = strip_tags(item.get("excerpt", {}).get("rendered", ""))
        title_clean = strip_tags(item.get("title", {}).get("rendered", ""))

        normalized.append({
            "slug": slug,
            "title": title_clean,
            "date": (item.get("date") or "")[:10],
            "modified": (item.get("modified") or "")[:10],
            "excerpt": excerpt_clean,
            "categories": categories or ["Direito Imobiliário"],
            "featured_image": featured,
            "reading_time": estimate_reading_time(content_clean),
            "content_html": content_clean,
        })
    return normalized


def scrape_post_html(slug: str, manifest: dict) -> dict:
    url = f"https://charliefonseca.com.br/{slug}/"
    page_html = fetch_url(url)

    # Try JSON-LD or Open Graph + entry-content extraction
    title = ""
    m_title = re.search(r'<meta[^>]+property=["\']og:title["\'][^>]+content=["\']([^"\']+)["\']', page_html, re.I)
    if m_title:
        title = html.unescape(m_title.group(1)).split(" - Charlie")[0].strip()
    if not title:
        m_h1 = re.search(r"<h1[^>]*>(.*?)</h1>", page_html, re.S | re.I)
        title = strip_tags(m_h1.group(1)) if m_h1 else slug.replace("-", " ").title()

    date = ""
    m_date = re.search(r'<meta[^>]+property=["\']article:published_time["\'][^>]+content=["\']([^"\']+)["\']', page_html, re.I)
    if m_date:
        date = m_date.group(1)[:10]

    excerpt = ""
    m_desc = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']+)["\']', page_html, re.I)
    if m_desc:
        excerpt = html.unescape(m_desc.group(1)).strip()

    featured = ""
    m_img = re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', page_html, re.I)
    if m_img:
        featured = map_upload_url(m_img.group(1), manifest)

    m_content = re.search(
        r'<div[^>]+class="[^"]*entry-content[^"]*"[^>]*>(.*?)</div>\s*(?:<!--\s*/wp:post-content|<footer|<div[^>]+class="[^"]*wp-block-group)',
        page_html,
        re.S | re.I,
    )
    if not m_content:
        m_content = re.search(r"<article[^>]*>(.*?)</article>", page_html, re.S | re.I)
    if not m_content:
        raise ValueError(f"Could not extract content body for {url}")

    content_clean = clean_html_content(m_content.group(1), manifest)
    if not excerpt:
        excerpt = strip_tags(content_clean)[:190] + "..."

    return {
        "slug": slug,
        "title": title,
        "date": date or "2023-05-01",
        "modified": date or "2023-05-01",
        "excerpt": excerpt,
        "categories": ["Direito Imobiliário"],
        "featured_image": featured,
        "reading_time": estimate_reading_time(content_clean),
        "content_html": content_clean,
    }


def main() -> None:
    manifest = load_manifest()
    posts = []

    try:
        posts = try_wp_rest_api(manifest)
        print(f"[rest-api] Retrieved {len(posts)} matching posts.")
    except Exception as exc:
        print(f"[rest-api] Failed ({exc}), falling back to HTML scraping...", file=sys.stderr)

    found_slugs = {p["slug"] for p in posts}
    missing = [s for s in TARGET_SLUGS if s not in found_slugs]
    if missing:
        for slug in missing:
            try:
                posts.append(scrape_post_html(slug, manifest))
                print(f"[scrape] Retrieved {slug}")
            except Exception as exc:
                print(f"[scrape] Failed {slug}: {exc}", file=sys.stderr)

    # Order according to TARGET_SLUGS
    by_slug = {p["slug"]: p for p in posts}
    ordered = [by_slug[s] for s in TARGET_SLUGS if s in by_slug]

    if len(ordered) != len(TARGET_SLUGS):
        missing_final = [s for s in TARGET_SLUGS if s not in by_slug]
        raise RuntimeError(
            f"Expected {len(TARGET_SLUGS)} posts, got {len(ordered)}. Missing: {missing_final}"
        )

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(ordered, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[ok] Saved all {len(ordered)} posts -> {OUT_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
