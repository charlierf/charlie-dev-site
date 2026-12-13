#!/usr/bin/env python3
"""Automated verification suite for hub/, dev/, and adv/ static sites."""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITES = ["hub", "dev", "adv"]

EXPECTED_POST_SLUGS = [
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

LEGACY_ROUTES_IN_HTACCESS = [
    "blog",
    "lawra",
    "link-na-bio",
    "politica-de-privacidade",
    "agendamento",
    "fale-conosco",
    "category",
    "tag",
]

PRIVATE_TERMS = [
    "Antônia",
    "Norcon",
    "Banco Pan",
    "Edinho",
    "M. Dias Branco",
    "Dataprev",
    "NebuLab",
    "Ela na Arte",
    "Clever Hans",
    "04877806555",
    "3.181.306-2",
]

errors: list[str] = []


def fail(msg: str) -> None:
    errors.append(msg)


def check_required_files() -> None:
    required = [
        "hub/index.html", "hub/css/style.css", "hub/js/main.js", "hub/.htaccess",
        "hub/robots.txt", "hub/sitemap.xml", "hub/llms.txt", "hub/assets/foto.jpg", "hub/assets/grad-cs.jpg", "hub/assets/grad-law.jpg", "hub/assets/favicon.ico",
        "dev/index.html", "dev/css/style.css", "dev/js/translations.js", "dev/js/i18n.js", "dev/js/main.js",
        "dev/.htaccess", "dev/robots.txt", "dev/sitemap.xml", "dev/assets/foto.jpg", "dev/assets/grad-cs.jpg", "dev/assets/favicon.ico",
        "adv/index.html", "adv/css/style.css", "adv/css/blog.css", "adv/js/main.js", "adv/js/lawra.js", "adv/js/posts-index.js",
        "adv/api/lawra.php", "adv/api/db.php", "adv/api/mailer.php", "adv/api/admin.php", "adv/api/prompt.txt", "adv/api/config.example.php", "adv/api/.htaccess", "adv/api/data/.htaccess",
        "adv/admin/index.html", "adv/admin/admin.css", "adv/admin/admin.js",
        "adv/.htaccess", "adv/robots.txt", "adv/sitemap.xml", "adv/llms.txt",
        "adv/blog/index.html", "adv/lawra/index.html", "adv/politica-de-privacidade/index.html", "adv/link-na-bio/index.html",
        "adv/assets/logo-adv.png", "adv/assets/charlie-adv.jpg", "adv/assets/grad-law.jpg", "adv/assets/lawra.png", "adv/assets/hero-bg.jpeg", "adv/assets/favicon.png",
    ]
    for slug in EXPECTED_POST_SLUGS:
        required.append(f"adv/{slug}/index.html")

    for rel in required:
        if not (ROOT / rel).exists():
            fail(f"Missing required file: {rel}")


def check_html_seo_and_links() -> None:
    jsonld_re = re.compile(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', re.S | re.I)
    attr_re = re.compile(r'(?:src|href)=["\']([^"\']+)["\']', re.I)

    for site in SITES:
        site_dir = ROOT / site
        for html_file in sorted(site_dir.rglob("*.html")):
            text = html_file.read_text(encoding="utf-8")
            rel = html_file.relative_to(ROOT)

            if "<title>" not in text:
                fail(f"{rel}: missing <title>")
            if 'name="description"' not in text:
                fail(f"{rel}: missing meta description")
            if 'rel="canonical"' not in text:
                fail(f"{rel}: missing canonical link")

            for m in jsonld_re.finditer(text):
                try:
                    json.loads(m.group(1))
                except json.JSONDecodeError as exc:
                    fail(f"{rel}: invalid JSON-LD ({exc})")

            for m in attr_re.finditer(text):
                target = m.group(1).strip()
                if not target or target.startswith(("http://", "https://", "mailto:", "tel:", "#", "javascript:", "data:")):
                    continue
                if target.startswith("/"):
                    clean_path = target.split("#", 1)[0].split("?", 1)[0].lstrip("/")
                    candidate = site_dir / clean_path
                    if clean_path == "":
                        candidate = site_dir / "index.html"
                    elif candidate.is_dir():
                        candidate = candidate / "index.html"
                    elif not candidate.exists() and (site_dir / clean_path / "index.html").exists():
                        candidate = site_dir / clean_path / "index.html"
                    if not candidate.exists():
                        fail(f"{rel}: broken local target '{target}'")


def check_redirects_and_posts() -> None:
    htaccess = (ROOT / "hub" / ".htaccess").read_text(encoding="utf-8")
    if "R=301" not in htaccess:
        fail("hub/.htaccess: missing R=301 directives")
    for slug in EXPECTED_POST_SLUGS:
        if slug not in htaccess:
            fail(f"hub/.htaccess: missing 301 redirect coverage for slug '{slug}'")
        post_html = (ROOT / "adv" / slug / "index.html").read_text(encoding="utf-8")
        if len(post_html) < 2500:
            fail(f"adv/{slug}/index.html: unusually short article content ({len(post_html)} bytes)")
    for route in LEGACY_ROUTES_IN_HTACCESS:
        if route not in htaccess:
            fail(f"hub/.htaccess: missing legacy route '{route}'")


    admin_html = (ROOT / "adv" / "admin" / "index.html").read_text(encoding="utf-8")
    if "noindex" not in admin_html:
        fail("adv/admin/index.html: missing noindex robots meta tag")


def check_privacy() -> None:
    for site in SITES:
        for path in sorted((ROOT / site).rglob("*")):
            if path.is_dir() or path.suffix.lower() not in {".html", ".js", ".css", ".txt", ".xml"}:
                continue
            content = path.read_text(encoding="utf-8", errors="ignore")
            for term in PRIVATE_TERMS:
                if term.lower() in content.lower():
                    fail(f"Privacy leak: term '{term}' found in {path.relative_to(ROOT)}")


def main() -> None:
    check_required_files()
    check_html_seo_and_links()
    check_redirects_and_posts()
    check_privacy()

    if errors:
        print(f"FAILED with {len(errors)} error(s):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        sys.exit(1)

    print("OK: All structural, SEO, 301 redirect, link, and privacy checks passed.")


if __name__ == "__main__":
    main()
