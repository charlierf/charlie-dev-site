(() => {
  const LAWRA_CONFIG = {
    apiEndpoint: '/api/lawra.php',
    whatsappNumber: '5579999709489'
  };

  const STARTERS = [
    'Atraso na entrega de imóvel na planta',
    'Dúvida sobre convenção de condomínio',
    'Direitos em contrato de aluguel',
    'Como funciona o atendimento virtual?'
  ];

  const SESSION_KEY = 'lawra_session_id';
  const messagesEl = document.getElementById('lawra-messages');
  const controlsEl = document.getElementById('lawra-controls');
  const resetBtn = document.getElementById('lawra-reset');

  if (!messagesEl || !controlsEl) return;

  let history = [];
  let isSending = false;
  let isCompleted = false;
  let sessionId = getOrCreateSessionId();

  function generateSessionId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID().replace(/-/g, '');
    }
    return 'sess_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function getOrCreateSessionId() {
    try {
      const existing = sessionStorage.getItem(SESSION_KEY);
      if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
        return existing;
      }
      const created = generateSessionId();
      sessionStorage.setItem(SESSION_KEY, created);
      return created;
    } catch (_e) {
      return generateSessionId();
    }
  }

  const esc = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  function sanitizeHref(rawUrl) {
    const decoded = String(rawUrl || '')
      .replace(/&amp;/g, '&')
      .trim();
    if (!/^(?:https?:\/\/|mailto:)/i.test(decoded)) {
      return null;
    }
    return esc(decoded);
  }

  function renderInlineMarkdown(rawText) {
    const tokens = [];
    const stash = (html) => {
      const idx = tokens.length;
      tokens.push(html);
      return `\u0000LWT${idx}\u0000`;
    };

    let text = esc(rawText);

    // 1. Protect inline code first
    text = text.replace(/`([^`\n]+)`/g, (_m, code) => stash(`<code>${code}</code>`));

    // 2. Markdown links [label](url)
    text = text.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_m, label, url) => {
      const safeHref = sanitizeHref(url);
      if (!safeHref) return label;
      const styledLabel = applyEmphasis(label);
      return stash(`<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${styledLabel}</a>`);
    });

    // 3. Bare URLs (http/https) avoiding trailing punctuation and HTML entities
    text = text.replace(/(https?:\/\/[^\s<>"']+)/gi, (match) => {
      let url = match;
      let trailing = '';
      while (/[.,;:!?)]$/.test(url)) {
        if (url.endsWith(')') && (url.match(/\(/g) || []).length >= (url.match(/\)/g) || []).length) {
          break;
        }
        trailing = url.slice(-1) + trailing;
        url = url.slice(0, -1);
      }
      const safeHref = sanitizeHref(url);
      if (!safeHref) return match;
      return stash(`<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${url}</a>`) + trailing;
    });

    text = applyEmphasis(text);

    return text.replace(/\u0000LWT(\d+)\u0000/g, (_m, idx) => tokens[Number(idx)] || '');
  }

  function applyEmphasis(text) {
    return text
      .replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
      .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      .replace(/(^|[^\w/:])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
  }

  function renderMarkdown(rawText) {
    const normalized = String(rawText || '').replace(/\r\n?/g, '\n');
    const lines = normalized.split('\n');
    const out = [];

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (trimmed === '') {
        i++;
        continue;
      }

      // Fenced code block ```
      if (/^```/.test(trimmed)) {
        const codeLines = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          codeLines.push(esc(lines[i]));
          i++;
        }
        if (i < lines.length && /^```/.test(lines[i].trim())) {
          i++;
        }
        out.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
        continue;
      }

      // Horizontal rule
      if (/^(?:---+|\*\*\*+|___+)$/.test(trimmed)) {
        out.push('<hr>');
        i++;
        continue;
      }

      // Headings (# to ####)
      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const tag = hMatch[1].length <= 2 ? 'h3' : 'h4';
        out.push(`<${tag}>${renderInlineMarkdown(hMatch[2])}</${tag}>`);
        i++;
        continue;
      }

      // Blockquote (> )
      if (/^>\s?/.test(trimmed)) {
        const quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          quoteLines.push(renderInlineMarkdown(lines[i].trim().replace(/^>\s?/, '')));
          i++;
        }
        out.push(`<blockquote>${quoteLines.join('<br>')}</blockquote>`);
        continue;
      }

      // Unordered list (- , * , • )
      if (/^(?:[-*•])\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^(?:[-*•])\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderInlineMarkdown(lines[i].trim().replace(/^(?:[-*•])\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      // Ordered list (1. , 1) )
      if (/^\d+[.)]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderInlineMarkdown(lines[i].trim().replace(/^\d+[.)]\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      // Paragraph until next blank line or block-level syntax
      const paraLines = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (
          cur === '' ||
          /^```/.test(cur) ||
          /^(?:---+|\*\*\*+|___+)$/.test(cur) ||
          /^#{1,4}\s+/.test(cur) ||
          /^>\s?/.test(cur) ||
          /^(?:[-*•])\s+/.test(cur) ||
          /^\d+[.)]\s+/.test(cur)
        ) {
          break;
        }
        paraLines.push(renderInlineMarkdown(lines[i].trimEnd()));
        i++;
      }
      out.push(`<p>${paraLines.join('<br>')}</p>`);
    }

    return out.join('');
  }

  function scrollMessagesToBottom(smooth) {
    messagesEl.scrollTo({
      top: messagesEl.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto'
    });
  }

  function appendMessage(text, role) {
    const div = document.createElement('div');
    div.className = `msg msg--${role === 'user' ? 'user' : 'bot'}`;
    if (role === 'user') {
      div.textContent = text;
    } else {
      div.innerHTML = renderMarkdown(text);
    }
    messagesEl.appendChild(div);
    scrollMessagesToBottom(false);
    return div;
  }

  function appendTyping() {
    const div = document.createElement('div');
    div.className = 'msg msg--bot msg--typing';
    div.innerHTML = '<span></span><span></span><span></span>';
    messagesEl.appendChild(div);
    scrollMessagesToBottom(false);
    return div;
  }

  function buildWhatsappUrl() {
    const userTurns = history.filter((m) => m.role === 'user').map((m) => `- ${m.text}`);
    const summary = userTurns.length
      ? `Olá, Dr. Charlie! Conversei com a Lawra AI sobre:\n${userTurns.join('\n')}`
      : 'Olá, Dr. Charlie! Gostaria de agendar um atendimento jurídico virtual.';
    return `https://wa.me/${LAWRA_CONFIG.whatsappNumber}?text=${encodeURIComponent(summary)}`;
  }

  function updateControlsState() {
    const waLink = document.getElementById('lawra-wa-handoff');
    if (waLink) {
      waLink.href = buildWhatsappUrl();
    }
    const finishBtn = document.getElementById('lawra-finish-btn');
    const hasUserMsg = history.some((m) => m.role === 'user');
    if (finishBtn) {
      finishBtn.disabled = !hasUserMsg || isCompleted;
    }
  }

  function showCompletionBanner(notified) {
    const banner = document.getElementById('lawra-done-banner');
    if (!banner) return;
    banner.textContent = notified
      ? 'Atendimento registrado e encaminhado ao Dr. Charlie Fonseca.'
      : 'Conversa registrada no sistema do escritório.';
    banner.hidden = false;
  }

  function fillContactFormFromChat() {
    const userTurns = history.filter((m) => m.role === 'user').map((m) => m.text);
    const subjectInput = document.getElementById('adv-subject');
    const messageInput = document.getElementById('adv-message');
    const contactSection = document.getElementById('contato');
    if (subjectInput && messageInput && contactSection) {
      subjectInput.value = 'Atendimento inicial — Lawra AI';
      messageInput.value = userTurns.length
        ? `Resumo da conversa com a Lawra AI:\n\n${userTurns.join('\n')}`
        : 'Gostaria de agendar atendimento jurídico virtual.';
      contactSection.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    window.location.href = '/#contato';
  }

  async function finishConversation() {
    if (isSending || isCompleted || !history.some((m) => m.role === 'user')) return;
    const finishBtn = document.getElementById('lawra-finish-btn');
    if (finishBtn) {
      finishBtn.disabled = true;
      finishBtn.textContent = 'Registrando...';
    }

    try {
      const resp = await fetch(LAWRA_CONFIG.apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'finish',
          session_id: sessionId,
          messages: history
        })
      });
      const contentType = resp.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await resp.json() : {};
      if (resp.ok && data.ok) {
        isCompleted = true;
        showCompletionBanner(Boolean(data.notified));
        if (finishBtn) finishBtn.textContent = 'Enviado ✓';
      } else {
        appendMessage(
          'Não foi possível registrar automaticamente aqui. Você pode concluir enviando pelo **WhatsApp** ou pelo **Formulário de Contato** abaixo.',
          'model'
        );
        if (finishBtn) {
          finishBtn.disabled = false;
          finishBtn.textContent = 'Finalizar e enviar ao advogado';
        }
      }
    } catch (_err) {
      appendMessage(
        'Falha ao finalizar registro. Utilize o **WhatsApp** ou o **Formulário de Contato** logo abaixo.',
        'model'
      );
      if (finishBtn) {
        finishBtn.disabled = false;
        finishBtn.textContent = 'Finalizar e enviar ao advogado';
      }
    }
  }

  function renderControls() {
    controlsEl.innerHTML = `
      <div class="chip-grid" id="lawra-starters">
        ${STARTERS.map((s) => `<button type="button" class="choice-btn" data-starter="${esc(s)}">${esc(s)}</button>`).join('')}
      </div>
      <form class="lawra-chat-form" id="lawra-chat-form">
        <textarea id="lawra-input" rows="2" placeholder="Descreva sua dúvida ou seu caso..." required></textarea>
        <button type="submit" class="btn btn--primary btn--small" id="lawra-send-btn">Enviar</button>
      </form>
      <div class="lawra-actions-row">
        <button type="button" class="btn btn--ghost btn--small" id="lawra-finish-btn" disabled>Finalizar e enviar ao advogado</button>
        <a href="${buildWhatsappUrl()}" target="_blank" rel="noopener noreferrer" class="btn btn--ghost btn--small" id="lawra-wa-handoff">WhatsApp ↗</a>
        <button type="button" class="btn btn--ghost btn--small" id="lawra-to-form">Formulário</button>
      </div>
      <p class="lawra-done-banner" id="lawra-done-banner" role="status" hidden></p>
    `;

    controlsEl.querySelectorAll('[data-starter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const startersEl = document.getElementById('lawra-starters');
        if (startersEl) startersEl.hidden = true;
        scrollMessagesToBottom(true);
        sendMessage(btn.dataset.starter);
      });
    });

    const input = document.getElementById('lawra-input');
    const form = document.getElementById('lawra-chat-form');

    function autoResizeInput() {
      input.style.height = 'auto';
      const next = Math.min(Math.max(input.scrollHeight, 44), 120);
      input.style.height = `${next}px`;
    }

    input.addEventListener('input', autoResizeInput);

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit();
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      input.style.height = '44px';
      const startersEl = document.getElementById('lawra-starters');
      if (startersEl) startersEl.hidden = true;
      scrollMessagesToBottom(true);
      sendMessage(text);
    });

    document.getElementById('lawra-finish-btn').addEventListener('click', finishConversation);
    document.getElementById('lawra-to-form').addEventListener('click', fillContactFormFromChat);
  }

  async function sendMessage(text) {
    if (isSending || !text) return;
    isSending = true;

    const sendBtn = document.getElementById('lawra-send-btn');
    const input = document.getElementById('lawra-input');
    if (sendBtn) sendBtn.disabled = true;
    if (input) input.disabled = true;

    history.push({ role: 'user', text, ts: new Date().toISOString() });
    appendMessage(text, 'user');
    updateControlsState();

    const typingEl = appendTyping();

    try {
      const resp = await fetch(LAWRA_CONFIG.apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          session_id: sessionId,
          messages: history
        })
      });

      const contentType = resp.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await resp.json() : {};
      typingEl.remove();

      if (data.session_id) {
        sessionId = data.session_id;
        try {
          sessionStorage.setItem(SESSION_KEY, sessionId);
        } catch (_e) {
          // Ignore storage error
        }
      }

      if (resp.ok && data.reply) {
        history.push({ role: 'model', text: data.reply, ts: new Date().toISOString() });
        appendMessage(data.reply, 'model');
        if (data.completed) {
          isCompleted = true;
          showCompletionBanner(Boolean(data.notified));
          const finishBtn = document.getElementById('lawra-finish-btn');
          if (finishBtn) finishBtn.textContent = 'Enviado ✓';
        }
      } else if (resp.status === 503 || resp.status === 404 || resp.status === 501) {
        appendMessage(
          'O atendimento automático por IA está temporariamente indisponível no servidor. Você já pode continuar pelo **WhatsApp (79) 99970-9489** ou clicar em **Formulário** abaixo.',
          'model'
        );
      } else {
        appendMessage(
          data.error || 'Não consegui processar sua mensagem agora. Utilize o WhatsApp ou o formulário abaixo para falar diretamente com o escritório.',
          'model'
        );
      }
    } catch (_err) {
      typingEl.remove();
      appendMessage(
        'Não foi possível conectar ao serviço da Lawra neste momento. Utilize o botão de **WhatsApp** ou **Formulário** logo abaixo.',
        'model'
      );
    } finally {
      isSending = false;
      updateControlsState();
      if (sendBtn) sendBtn.disabled = false;
      if (input) {
        input.disabled = false;
        if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
          input.focus();
        }
      }
    }
  }

  function initLawra() {
    history = [];
    isSending = false;
    isCompleted = false;
    sessionId = generateSessionId();
    try {
      sessionStorage.setItem(SESSION_KEY, sessionId);
    } catch (_e) {
      // Ignore storage error
    }
    messagesEl.innerHTML = '';
    appendMessage(
      'Olá! Sou a **Lawra**, assistente virtual do escritório **Charlie Fonseca Advocacia (OAB/SE 8.594)**.\n\nComo posso ajudar hoje? Escolha uma opção rápida abaixo ou descreva sua dúvida com suas próprias palavras.',
      'model'
    );
    renderControls();
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', initLawra);
  }

  window.LAWRA_CONFIG = LAWRA_CONFIG;
  window.LAWRA_RENDER_MARKDOWN = renderMarkdown;
  initLawra();
})();
