#!/usr/bin/env python3
"""Generate static blog pages, index, posts-index.js, sitemap.xml, and llms.txt from content/posts/posts.json."""

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POSTS_JSON = ROOT / "content" / "posts" / "posts.json"
ADV_DIR = ROOT / "adv"

SITE_ORIGIN = "https://adv.charliefonseca.com.br"
GA4_ID = "G-H0J7KCT8HB"


def esc(value: str) -> str:
    return html.escape(str(value or ""), quote=True)


def format_date_pt(iso_date: str) -> str:
    parts = (iso_date or "")[:10].split("-")
    if len(parts) != 3:
        return iso_date
    months = {
        "01": "jan", "02": "fev", "03": "mar", "04": "abr",
        "05": "mai", "06": "jun", "07": "jul", "08": "ago",
        "09": "set", "10": "out", "11": "nov", "12": "dez",
    }
    y, m, d = parts
    return f"{int(d)} {months.get(m, m)} {y}"


def render_header(active_blog: bool = True) -> str:
    blog_attr = ' aria-current="page"' if active_blog else ""
    return f"""  <header class="site-header">
    <div class="container header-inner">
      <a href="/" class="brand" aria-label="Charlie Fonseca Advocacia — Página inicial">
        <img src="/assets/logo-adv.png" alt="Charlie Fonseca Advocacia" class="brand-logo" width="160" height="42">
      </a>

      <nav class="nav-links" aria-label="Navegação principal">
        <a href="/#apresentacao">Apresentação</a>
        <a href="/#areas">Áreas de Atuação</a>
        <a href="/#lawra">Lawra AI</a>
        <a href="/blog/"{blog_attr}>Artigos</a>
        <a href="/#contato">Contato</a>
      </nav>

      <div class="header-actions">
        <button type="button" class="theme-icon-btn" id="theme-toggle" aria-label="Alternar modo claro e escuro" aria-pressed="false" title="Modo Claro / Escuro">
          <svg class="icon-sun" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
          <svg class="icon-moon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
        </button>
        <a href="https://charliefonseca.com.br/" class="bridge-pill">← Hub</a>
        <a href="https://dev.charliefonseca.com.br/" class="bridge-pill bridge-pill--ice">
          <span class="ice-dot" aria-hidden="true"></span>
          <span>Tecnologia &amp; IA</span>
        </a>
        <button type="button" class="menu-toggle" id="menu-toggle" aria-expanded="false" aria-controls="mobile-drawer" aria-label="Abrir menu">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>

    <div class="mobile-drawer" id="mobile-drawer" hidden>
      <a href="/#apresentacao">Apresentação</a>
      <a href="/#areas">Áreas de Atuação</a>
      <a href="/#lawra">Lawra AI</a>
      <a href="/blog/">Artigos Jurídicos</a>
      <a href="/#contato">Contato</a>
      <div class="drawer-bridges">
        <a href="https://charliefonseca.com.br/">← Hub</a>
        <a href="https://dev.charliefonseca.com.br/">Tecnologia &amp; IA</a>
      </div>
    </div>
  </header>"""


def render_footer() -> str:
    return """  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <p class="footer-copy">© <span id="footer-year">2026</span> Charlie Fonseca — Advocacia e Consultoria · OAB/SE 8.594</p>
        <p class="footer-note">Conteúdo meramente informativo, nos termos do Provimento 205/2021 do CFOAB.</p>
      </div>
      <div class="footer-links">
        <a href="https://charliefonseca.com.br/">← Hub</a>
        <a href="https://dev.charliefonseca.com.br/">Tecnologia &amp; IA</a>
        <a href="/blog/">Blog</a>
        <a href="/link-na-bio/">Link na Bio</a>
        <a href="/politica-de-privacidade/">Privacidade</a>
      </div>
    </div>
  </footer>"""


def theme_bootstrap() -> str:
    return """  <script>
    (function () {
      try {
        var saved = localStorage.getItem('charlie_theme');
        var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
        var theme = (saved === 'light' || saved === 'dark') ? saved : (prefersLight ? 'light' : 'dark');
        document.documentElement.setAttribute('data-theme', theme);
      } catch (_e) {
        document.documentElement.setAttribute('data-theme', 'light');
      }
    })();
  </script>"""


def ga_snippet() -> str:
    return f"""  <script async src="https://www.googletagmanager.com/gtag/js?id={GA4_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', '{GA4_ID}');
  </script>"""


def build_article_page(post: dict, all_posts: list[dict]) -> str:
    slug = post["slug"]
    url = f"{SITE_ORIGIN}/{slug}/"
    img = post.get("featured_image") or "/assets/charlie-adv.jpg"
    og_img = img if img.startswith("http") else f"{SITE_ORIGIN}{img}"
    cats = post.get("categories") or ["Direito Imobiliário"]

    # Pick up to 3 related posts sharing a category, fallback to others
    related = [
        p for p in all_posts
        if p["slug"] != slug and any(c in (p.get("categories") or []) for c in cats)
    ]
    if len(related) < 3:
        for p in all_posts:
            if p["slug"] != slug and p not in related:
                related.append(p)
            if len(related) == 3:
                break
    related = related[:3]

    related_cards = "\n".join(
        f"""        <article class="card article-card">
          {f'<a href="/{esc(r["slug"])}/"><img src="{esc(r["featured_image"])}" alt="{esc(r["title"])}" class="article-thumb" loading="lazy"></a>' if r.get("featured_image") else ''}
          <div class="article-body">
            <div>
              <span class="article-meta">{esc((r.get("categories") or ["Artigo"])[0])} · {esc(r.get("reading_time", 4))} min</span>
              <h3><a href="/{esc(r["slug"])}/">{esc(r["title"])}</a></h3>
            </div>
            <a href="/{esc(r["slug"])}/" class="article-read">Ler artigo →</a>
          </div>
        </article>"""
        for r in related
    )

    json_ld = json.dumps(
        {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            "headline": post["title"],
            "description": post["excerpt"],
            "image": og_img,
            "datePublished": post["date"],
            "dateModified": post.get("modified") or post["date"],
            "author": {
                "@type": "Person",
                "name": "Charlie Fonseca",
                "url": f"{SITE_ORIGIN}/",
            },
            "publisher": {
                "@type": "Organization",
                "name": "Charlie Fonseca — Advocacia e Consultoria",
                "url": f"{SITE_ORIGIN}/",
            },
            "mainEntityOfPage": url,
        },
        ensure_ascii=False,
        indent=2,
    )

    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(post["title"])} | Charlie Fonseca Advocacia</title>
  <meta name="description" content="{esc(post["excerpt"][:160])}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="{esc(url)}">
  <link rel="icon" href="/assets/favicon.png">

  <meta property="og:type" content="article">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:title" content="{esc(post["title"])}">
  <meta property="og:description" content="{esc(post["excerpt"][:180])}">
  <meta property="og:url" content="{esc(url)}">
  <meta property="og:image" content="{esc(og_img)}">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,400&family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/style.css">
  <link rel="stylesheet" href="/css/blog.css">
{theme_bootstrap()}

  <script type="application/ld+json">
{json_ld}
  </script>
{ga_snippet()}
</head>
<body>
  <a class="skip-link" href="#conteudo-artigo">Pular para o artigo</a>
{render_header(active_blog=True)}

  <main id="conteudo-artigo">
    <article class="article-wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Início</a>
        <span>/</span>
        <a href="/blog/">Blog</a>
        <span>/</span>
        <span>{esc(cats[0])}</span>
      </nav>

      <header class="article-header">
        <span class="section-kicker">{esc(" · ".join(cats))}</span>
        <h1>{esc(post["title"])}</h1>
        <div class="article-info-bar">
          <span>Por Charlie Fonseca · OAB/SE 8.594</span>
          <span>Publicado em {esc(format_date_pt(post["date"]))}</span>
          <span>Leitura: {esc(post["reading_time"])} min</span>
        </div>
      </header>

      {f'<img src="{esc(post["featured_image"])}" alt="{esc(post["title"])}" class="article-hero-img">' if post.get("featured_image") else ''}

      <div class="article-prose">
        {post["content_html"]}
      </div>

      <aside class="article-cta-box">
        <div>
          <h3>Precisa orientar uma demanda relacionada?</h3>
          <p>Organize os detalhes iniciais com a Lawra AI ou agende atendimento virtual.</p>
        </div>
        <div class="hero-ctas">
          <a href="/#lawra" class="btn btn--primary btn--small">Triagem Lawra AI</a>
          <a href="/#contato" class="btn btn--ghost btn--small">Contato</a>
        </div>
      </aside>
    </article>

    <section class="related-section" aria-label="Artigos relacionados">
      <div class="container">
        <div class="section-head">
          <span class="section-kicker">CONTINUE LENDO</span>
          <h2 class="section-title">Artigos Relacionados</h2>
        </div>
        <div class="articles-grid">
{related_cards}
        </div>
      </div>
    </section>
  </main>

{render_footer()}
  <script src="/js/main.js" defer></script>
</body>
</html>
"""


def build_blog_index(posts: list[dict]) -> str:
    all_cats = []
    for p in posts:
        for c in p.get("categories") or []:
            if c not in all_cats:
                all_cats.append(c)

    filter_buttons = ['<button type="button" class="filter-btn is-active" data-category="all">Todos (12)</button>']
    for c in all_cats:
        filter_buttons.append(f'<button type="button" class="filter-btn" data-category="{esc(c)}">{esc(c)}</button>')

    cards_html = []
    for p in posts:
        cats_attr = "|".join(p.get("categories") or [])
        cards_html.append(
            f"""        <article class="card article-card" data-categories="{esc(cats_attr)}">
          {f'<a href="/{esc(p["slug"])}/"><img src="{esc(p["featured_image"])}" alt="{esc(p["title"])}" class="article-thumb" loading="lazy"></a>' if p.get("featured_image") else ''}
          <div class="article-body">
            <div>
              <span class="article-meta">{esc((p.get("categories") or ["Artigo"])[0])} · {esc(format_date_pt(p["date"]))} · {esc(p["reading_time"])} min</span>
              <h3><a href="/{esc(p["slug"])}/">{esc(p["title"])}</a></h3>
              <p>{esc(p["excerpt"])}</p>
            </div>
            <a href="/{esc(p["slug"])}/" class="article-read">Ler artigo →</a>
          </div>
        </article>"""
        )

    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Blog Jurídico | Charlie Fonseca — Advocacia e Consultoria</title>
  <meta name="description" content="Artigos informativos sobre Direito Imobiliário, Condominial, Locação, Imóveis na Planta e Contratos por Charlie Fonseca (OAB/SE 8.594).">
  <link rel="canonical" href="{SITE_ORIGIN}/blog/">
  <link rel="icon" href="/assets/favicon.png">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,400&family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/style.css">
  <link rel="stylesheet" href="/css/blog.css">
{theme_bootstrap()}
{ga_snippet()}
</head>
<body>
  <a class="skip-link" href="#lista-artigos">Pular para os artigos</a>
{render_header(active_blog=True)}

  <main>
    <section class="blog-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Início</a>
          <span>/</span>
          <span>Blog Jurídico</span>
        </nav>
        <span class="section-kicker">PUBLICAÇÕES &amp; ORIENTAÇÃO INFORMATIVA</span>
        <h1 class="hero-title">Artigos Jurídicos</h1>
        <p class="hero-subtitle">
          Conteúdo prático sobre Direito Imobiliário, Condomínios, Compra de Imóvel na Planta e Contratos.
        </p>
      </div>
    </section>

    <section class="section" id="lista-artigos">
      <div class="container">
        <div class="filter-bar" id="blog-filter-bar" role="group" aria-label="Filtrar por categoria">
          {' '.join(filter_buttons)}
        </div>

        <div class="articles-grid" id="blog-posts-grid">
{chr(10).join(cards_html)}
        </div>
      </div>
    </section>
  </main>

{render_footer()}
  <script src="/js/main.js" defer></script>
</body>
</html>
"""


def build_sitemap(posts: list[dict]) -> str:
    urls = [
        (f"{SITE_ORIGIN}/", "2026-12-13", "weekly", "1.0"),
        (f"{SITE_ORIGIN}/blog/", "2026-12-13", "weekly", "0.9"),
        (f"{SITE_ORIGIN}/link-na-bio/", "2026-12-13", "monthly", "0.5"),
        (f"{SITE_ORIGIN}/politica-de-privacidade/", "2026-12-13", "yearly", "0.3"),
    ]
    for p in posts:
        urls.append((f"{SITE_ORIGIN}/{p['slug']}/", p.get("modified") or p["date"], "monthly", "0.8"))

    entries = "\n".join(
        f"""  <url>
    <loc>{esc(loc)}</loc>
    <lastmod>{esc(mod)}</lastmod>
    <changefreq>{freq}</changefreq>
    <priority>{prio}</priority>
  </url>"""
        for loc, mod, freq, prio in urls
    )
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{entries}
</urlset>
"""


def build_llms(posts: list[dict]) -> str:
    lines = [
        "# Charlie Fonseca — Advocacia e Consultoria (OAB/SE 8.594)",
        "",
        "Escritório virtual com atuação em Direito Imobiliário, Condominial, Civil, do Consumidor e Tributário.",
        "",
        "## Páginas Principais",
        "",
        f"- [Início e Triagem Lawra AI]({SITE_ORIGIN}/)",
        f"- [Blog Jurídico]({SITE_ORIGIN}/blog/)",
        f"- [Link na Bio]({SITE_ORIGIN}/link-na-bio/)",
        f"- [Política de Privacidade]({SITE_ORIGIN}/politica-de-privacidade/)",
        "",
        "## Artigos",
        "",
    ]
    for p in posts:
        lines.append(f"- [{p['title']}]({SITE_ORIGIN}/{p['slug']}/) — {p['excerpt']}")
    return "\n".join(lines) + "\n"


def main() -> None:
    if not POSTS_JSON.exists():
        raise FileNotFoundError(f"Posts file not found: {POSTS_JSON}")

    posts = json.loads(POSTS_JSON.read_text(encoding="utf-8"))

    # Generate slim index JS for adv/index.html
    index_data = [
        {
            "slug": p["slug"],
            "title": p["title"],
            "date": p["date"],
            "excerpt": p["excerpt"],
            "categories": p["categories"],
            "featured_image": p["featured_image"],
            "reading_time": p["reading_time"],
        }
        for p in posts
    ]
    posts_js = ADV_DIR / "js" / "posts-index.js"
    posts_js.write_text(
        "window.ADV_POSTS = " + json.dumps(index_data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    # Generate blog index
    blog_index = ADV_DIR / "blog" / "index.html"
    blog_index.parent.mkdir(parents=True, exist_ok=True)
    blog_index.write_text(build_blog_index(posts), encoding="utf-8")

    # Generate each of the 12 post pages preserving exact WP slugs
    for post in posts:
        post_dir = ADV_DIR / post["slug"]
        post_dir.mkdir(parents=True, exist_ok=True)
        (post_dir / "index.html").write_text(build_article_page(post, posts), encoding="utf-8")

    # Generate sitemap.xml and llms.txt
    (ADV_DIR / "sitemap.xml").write_text(build_sitemap(posts), encoding="utf-8")
    (ADV_DIR / "llms.txt").write_text(build_llms(posts), encoding="utf-8")

    print(f"[ok] Built {len(posts)} article pages, blog index, posts-index.js, sitemap.xml, and llms.txt")


if __name__ == "__main__":
    main()
