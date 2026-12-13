(() => {
  const stage = document.getElementById('hub-stage');
  const panelIce = document.getElementById('panel-ice');
  const panelFire = document.getElementById('panel-fire');
  const orbAnchor = document.getElementById('orb-anchor');
  const centerOrb = document.getElementById('center-orb');
  const modal = document.getElementById('about-modal');
  const closeModalBtn = document.getElementById('close-about-modal');
  const openFooterBtn = document.getElementById('open-about-footer');
  const themeToggle = document.getElementById('theme-toggle');
  const cursorDot = document.querySelector('.cursor-dot');
  const cursorRing = document.querySelector('.cursor-ring');

  function syncThemeButton(theme) {
    if (!themeToggle) return;
    const isLight = theme === 'light';
    themeToggle.setAttribute('aria-pressed', isLight ? 'true' : 'false');
    const label = themeToggle.querySelector('.theme-label');
    if (label) {
      label.textContent = isLight ? 'Modo Escuro' : 'Modo Claro';
    }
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

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFinePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  const isMobileViewport = () => window.innerWidth < 900;

  let activeFocus = null;
  let lastTrigger = null;

  function setFocusSide(side) {
    activeFocus = side;
    stage.classList.toggle('is-focus-ice', side === 'ice');
    stage.classList.toggle('is-focus-fire', side === 'fire');
    panelIce.classList.toggle('is-expanded', side === 'ice');
    panelFire.classList.toggle('is-expanded', side === 'fire');
  }

  function clearFocusSide() {
    if (isMobileViewport()) return;
    activeFocus = null;
    stage.classList.remove('is-focus-ice', 'is-focus-fire');
    panelIce.classList.remove('is-expanded');
    panelFire.classList.remove('is-expanded');
  }

  // Desktop hover & keyboard Expansion on Focus
  [panelIce, panelFire].forEach((panel) => {
    const side = panel.dataset.side;

    panel.addEventListener('mouseenter', () => {
      if (!isMobileViewport()) {
        setFocusSide(side);
      }
    });

    panel.addEventListener('focusin', () => {
      setFocusSide(side);
    });

    panel.addEventListener('click', (event) => {
      // Mobile touch: 1st tap expands hemisphere; direct click on CTA navigates normally
      if (event.target.closest('a')) return;
      if (isMobileViewport()) {
        setFocusSide(activeFocus === side ? null : side);
      }
    });
  });

  stage.addEventListener('mouseleave', () => {
    clearFocusSide();
    document.body.classList.remove('cursor--ice', 'cursor--fire', 'cursor--orb');
  });

  stage.addEventListener('focusout', (event) => {
    if (!stage.contains(event.relatedTarget)) {
      clearFocusSide();
    }
  });

  // Modal controls
  function openModal(trigger) {
    lastTrigger = trigger || centerOrb;
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('is-open'));
    centerOrb.setAttribute('aria-expanded', 'true');
    closeModalBtn.focus();
  }

  function closeModal() {
    modal.classList.remove('is-open');
    centerOrb.setAttribute('aria-expanded', 'false');
    window.setTimeout(() => {
      modal.hidden = true;
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    }, prefersReducedMotion ? 0 : 250);
  }

  centerOrb.addEventListener('click', () => openModal(centerOrb));
  if (openFooterBtn) {
    openFooterBtn.addEventListener('click', () => openModal(openFooterBtn));
  }
  closeModalBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) {
      closeModal();
    }
  });

  // Desktop GPU rAF loop: custom cursor + subtle magnetic orb tracking + aura coords
  if (isFinePointer && !prefersReducedMotion) {
    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let orbX = 0;
    let orbY = 0;
    let pointerActive = false;

    const updateCursorContext = (target) => {
      document.body.classList.remove('cursor--ice', 'cursor--fire', 'cursor--orb', 'cursor--interactive');
      if (!target) return;

      const cursorHint = target.closest('[data-cursor]');
      if (cursorHint) {
        document.body.classList.add(`cursor--${cursorHint.dataset.cursor}`);
      } else if (target.closest('.hemisphere--ice')) {
        document.body.classList.add('cursor--ice');
      } else if (target.closest('.hemisphere--fire')) {
        document.body.classList.add('cursor--fire');
      } else {
        document.body.classList.add('cursor--orb');
      }

      if (target.closest('a, button')) {
        document.body.classList.add('cursor--interactive');
      }
    };

    window.addEventListener('mousemove', (event) => {
      mouseX = event.clientX;
      mouseY = event.clientY;
      if (!pointerActive) {
        pointerActive = true;
        ringX = mouseX;
        ringY = mouseY;
        document.body.classList.add('custom-cursor-ready');
      }
      updateCursorContext(event.target);

      // Update local aura coordinates on active panel
      const panel = event.target.closest('.hemisphere');
      if (panel) {
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty('--mx', `${((mouseX - rect.left) / rect.width) * 100}%`);
        panel.style.setProperty('--my', `${((mouseY - rect.top) / rect.height) * 100}%`);
      }
    }, { passive: true });

    const lerp = (start, end, factor) => start + (end - start) * factor;

    const tick = () => {
      if (pointerActive) {
        ringX = lerp(ringX, mouseX, 0.18);
        ringY = lerp(ringY, mouseY, 0.18);

        if (cursorDot) {
          cursorDot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
        }
        if (cursorRing) {
          cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
        }

        // Magnetic pull on central orb clamped to ±14px
        const nx = (mouseX / window.innerWidth - 0.5) * 28;
        const ny = (mouseY / window.innerHeight - 0.5) * 24;
        orbX = lerp(orbX, Math.max(-14, Math.min(14, nx)), 0.08);
        orbY = lerp(orbY, Math.max(-12, Math.min(12, ny)), 0.08);
        if (orbAnchor && !isMobileViewport()) {
          centerOrb.style.transform = `translate3d(${orbX.toFixed(2)}px, ${orbY.toFixed(2)}px, 0)`;
        }
      }
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }
})();
