(() => {
  const esc = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const yearEl = document.getElementById('footer-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Theme Toggle
  const themeToggle = document.getElementById('theme-toggle');
  function syncThemeButton(theme) {
    if (!themeToggle) return;
    themeToggle.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
  }
  syncThemeButton(document.documentElement.getAttribute('data-theme') || 'dark');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      const next = current === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('charlie_theme', next);
      } catch (_e) {
        // Ignore storage restrictions
      }
      syncThemeButton(next);
    });
  }

  // Mobile Menu Drawer
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const open = mobileDrawer.hidden;
      mobileDrawer.hidden = !open;
      menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileDrawer.hidden = true;
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Render featured articles on Home (top 6)
  const homeArticlesGrid = document.getElementById('home-articles-grid');
  if (homeArticlesGrid && Array.isArray(window.ADV_POSTS)) {
    const featured = window.ADV_POSTS.slice(0, 6);
    homeArticlesGrid.innerHTML = featured
      .map(
        (post) => `
        <article class="card article-card">
          ${post.featured_image ? `<a href="/${esc(post.slug)}/"><img src="${esc(post.featured_image)}" alt="${esc(post.title)}" class="article-thumb" loading="lazy"></a>` : ''}
          <div class="article-body">
            <div>
              <span class="article-meta">${esc(post.categories[0] || 'Artigo')} · ${esc(post.reading_time)} min</span>
              <h3><a href="/${esc(post.slug)}/">${esc(post.title)}</a></h3>
              <p>${esc(post.excerpt)}</p>
            </div>
            <a href="/${esc(post.slug)}/" class="article-read">Ler artigo →</a>
          </div>
        </article>`
      )
      .join('');
  }

  // Blog Index Category Filtering
  const blogGrid = document.getElementById('blog-posts-grid');
  const blogFilterBar = document.getElementById('blog-filter-bar');
  if (blogGrid && blogFilterBar) {
    const cards = Array.from(blogGrid.querySelectorAll('[data-categories]'));
    blogFilterBar.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.category;
        blogFilterBar.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        cards.forEach((card) => {
          const cats = (card.dataset.categories || '').split('|');
          card.hidden = cat !== 'all' && !cats.includes(cat);
        });
      });
    });
  }

  // Formspree Contact Form
  const advForm = document.getElementById('adv-contact-form');
  const statusEl = document.getElementById('adv-form-status');
  const submitBtn = document.getElementById('adv-submit-btn');

  if (advForm && statusEl && submitBtn) {
    advForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      statusEl.hidden = true;
      statusEl.className = 'form-status';

      if (!advForm.reportValidity()) return;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Enviando...';

      const payload = Object.fromEntries(new FormData(advForm).entries());
      try {
        const resp = await fetch('https://formspree.io/f/meoavnge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        });
        if (resp.ok) {
          advForm.reset();
          statusEl.textContent = 'Mensagem enviada com sucesso! Retornaremos o contato em breve.';
          statusEl.classList.add('form-status--ok');
        } else {
          statusEl.textContent = 'Erro ao enviar. Caso prefira, chame no WhatsApp (79) 99970-9489 ou escreva para contato@charliefonseca.com.br.';
          statusEl.classList.add('form-status--err');
        }
      } catch (_err) {
        statusEl.textContent = 'Erro de conexão. Caso prefira, chame no WhatsApp (79) 99970-9489 ou escreva para contato@charliefonseca.com.br.';
        statusEl.classList.add('form-status--err');
      } finally {
        statusEl.hidden = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar Mensagem';
      }
    });
  }

  // Scroll Reveal
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
})();
