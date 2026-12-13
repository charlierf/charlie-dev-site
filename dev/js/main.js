(() => {
  let activeFilter = 'all';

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

  const esc = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function renderSkills(dict) {
    const root = document.getElementById('skills-grid');
    root.innerHTML = dict.skills.groups
      .map(
        (g) => `
        <article class="card">
          <h3>${esc(g.title)}</h3>
          <p>${esc(g.description)}</p>
          <ul class="tag-list">${g.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        </article>`
      )
      .join('');
  }

  function renderExperience(dict) {
    const root = document.getElementById('experience-timeline');
    root.innerHTML = dict.experience.items
      .map(
        (item) => `
        <article class="card timeline-item">
          <div class="timeline-meta">
            <span class="timeline-org">${esc(item.org)}</span>
            <span class="timeline-date">${esc(item.period)}</span>
          </div>
          <h3>${esc(item.role)}</h3>
          <p class="timeline-desc">${esc(item.description)}</p>
        </article>`
      )
      .join('');

    const earlierRoot = document.getElementById('earlier-list');
    earlierRoot.innerHTML = dict.experience.earlier
      .map(
        (e) => `
        <div class="earlier-item">
          <h4>${esc(e.role)}</h4>
          <span>${esc(e.org)}</span>
          <p>${esc(e.description)}</p>
        </div>`
      )
      .join('');
  }

  function renderProjects(dict) {
    const filterRoot = document.getElementById('project-filters');
    filterRoot.innerHTML = dict.projects.filters
      .map(
        (f) =>
          `<button type="button" class="filter-btn ${f.id === activeFilter ? 'is-active' : ''}" data-filter="${esc(f.id)}">${esc(f.label)}</button>`
      )
      .join('');

    filterRoot.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        renderProjects(window.DevI18n.getDict());
      });
    });

    const grid = document.getElementById('projects-grid');
    const visible = dict.projects.items.filter(
      (p) => activeFilter === 'all' || p.categories.includes(activeFilter)
    );

    grid.innerHTML = visible
      .map((p) => {
        const actionsHtml = (p.actions || [])
          .map(
            (a) =>
              `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" class="btn btn--ghost btn--small">${esc(a.label)} ↗</a>`
          )
          .join('');

        return `
        <article class="card project-card">
          <div>
            <span class="project-badge">${esc(p.badge)}</span>
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.description)}</p>
          </div>
          ${actionsHtml ? `<div class="project-actions">${actionsHtml}</div>` : ''}
        </article>`;
      })
      .join('');
  }

  function renderPublications(dict) {
    const root = document.getElementById('publications-grid');
    root.innerHTML = dict.publications.items
      .map(
        (pub) => `
        <article class="card pub-card">
          <span class="pub-meta">${esc(pub.meta)}</span>
          <h3>${esc(pub.title)}</h3>
          <p>${esc(pub.description)}</p>
          <a href="${esc(pub.url)}" target="_blank" rel="noopener noreferrer" class="btn btn--ghost btn--small">${esc(pub.linkLabel)} ↗</a>
        </article>`
      )
      .join('');
  }

  function renderEducation(dict) {
    document.getElementById('education-list').innerHTML = dict.education.academic
      .map(
        (ed) => `
        <article class="card edu-item">
          <span>${esc(ed.period)}</span>
          <h3>${esc(ed.degree)}</h3>
          <p>${esc(ed.institution)}</p>
          ${ed.url ? `<a href="${esc(ed.url)}" target="_blank" rel="noopener noreferrer" class="edu-verify-link">${esc(ed.linkLabel)} ↗</a>` : ''}
        </article>`
      )
      .join('');

    document.getElementById('certifications-list').innerHTML = dict.education.certs
      .map(
        (c) => `
        <li>
          ${esc(c.title)}
          ${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.linkLabel)} ↗</a>` : ''}
        </li>`
      )
      .join('');

    document.getElementById('languages-grid').innerHTML = dict.education.langs
      .map(
        (l) => `
        <div class="lang-chip">
          <strong>${esc(l.name)}</strong>
          <span>${esc(l.level)}</span>
        </div>`
      )
      .join('');
  }

  function syncContactPlaceholders(dict) {
    const f = dict.contact.form;
    document.getElementById('dev-name').placeholder = f.namePh;
    document.getElementById('dev-email').placeholder = f.emailPh;
    document.getElementById('dev-subject').placeholder = f.subjectPh;
    document.getElementById('dev-message').placeholder = f.messagePh;
    document.getElementById('footer-copy').textContent = dict.footer.copy.replace('{year}', String(new Date().getFullYear()));
  }

  // Mobile Menu Drawer
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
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

  // Formspree Contact Form
  const contactForm = document.getElementById('dev-contact-form');
  const statusEl = document.getElementById('dev-form-status');
  const submitBtn = document.getElementById('dev-submit-btn');

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const f = window.DevI18n.getDict().contact.form;
    statusEl.hidden = true;
    statusEl.className = 'form-status';

    if (!contactForm.reportValidity()) return;

    submitBtn.disabled = true;
    submitBtn.textContent = f.sending;

    const payload = Object.fromEntries(new FormData(contactForm).entries());
    try {
      const resp = await fetch('https://formspree.io/f/meoavnge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      if (resp.ok) {
        contactForm.reset();
        statusEl.textContent = f.success;
        statusEl.classList.add('form-status--ok');
      } else {
        statusEl.textContent = f.error;
        statusEl.classList.add('form-status--err');
      }
    } catch (_err) {
      statusEl.textContent = f.error;
      statusEl.classList.add('form-status--err');
    } finally {
      statusEl.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = f.submit;
    }
  });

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
    { threshold: 0.12 }
  );
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

  // Bind i18n rendering
  window.DevI18n.onChange((_lang, dict) => {
    renderSkills(dict);
    renderExperience(dict);
    renderProjects(dict);
    renderPublications(dict);
    renderEducation(dict);
    syncContactPlaceholders(dict);
  });

  window.DevI18n.init();
})();
