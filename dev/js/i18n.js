(() => {
  const STORAGE_KEY = 'charlie_dev_lang';

  function resolveInitialLang() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'pt' || saved === 'en') return saved;
    const navLang = (navigator.language || 'pt').toLowerCase();
    return navLang.startsWith('en') ? 'en' : 'pt';
  }

  function lookup(obj, path) {
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
  }

  let currentLang = resolveInitialLang();
  const listeners = new Set();

  function applyTranslations() {
    const dict = window.DEV_TRANSLATIONS[currentLang] || window.DEV_TRANSLATIONS.pt;
    document.documentElement.lang = currentLang === 'en' ? 'en' : 'pt-BR';
    if (dict.meta && dict.meta.title) {
      document.title = dict.meta.title;
    }

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const value = lookup(dict, el.dataset.i18n);
      if (typeof value === 'string') {
        el.textContent = value;
      }
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.lang === currentLang ? 'true' : 'false');
    });

    listeners.forEach((fn) => fn(currentLang, dict));
  }

  window.DevI18n = {
    getLang: () => currentLang,
    getDict: () => window.DEV_TRANSLATIONS[currentLang] || window.DEV_TRANSLATIONS.pt,
    setLang: (lang) => {
      if (lang !== 'pt' && lang !== 'en') return;
      currentLang = lang;
      localStorage.setItem(STORAGE_KEY, lang);
      applyTranslations();
    },
    onChange: (fn) => listeners.add(fn),
    init: () => {
      document.querySelectorAll('.lang-btn').forEach((btn) => {
        btn.addEventListener('click', () => window.DevI18n.setLang(btn.dataset.lang));
      });
      applyTranslations();
    }
  };
})();
