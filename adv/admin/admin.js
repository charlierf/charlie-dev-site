(() => {
  const API = '/api/admin.php';

  const loginView = document.getElementById('admin-login-view');
  const dashboardView = document.getElementById('admin-dashboard-view');
  const loginForm = document.getElementById('admin-login-form');
  const loginError = document.getElementById('admin-login-error');
  const loginSubtitle = document.getElementById('admin-login-subtitle');
  const logoutBtn = document.getElementById('admin-logout-btn');
  const refreshBtn = document.getElementById('admin-refresh-btn');
  const testEmailBtn = document.getElementById('admin-test-email-btn');
  const globalToast = document.getElementById('admin-global-toast');
  const themeToggle = document.getElementById('theme-toggle');
  const convListEl = document.getElementById('conv-list');
  const detailEl = document.getElementById('admin-detail');
  const searchInput = document.getElementById('admin-search');
  const statusFilters = document.getElementById('admin-status-filters');

  let conversations = [];
  let selectedId = window.location.hash ? window.location.hash.slice(1) : null;
  let statusFilter = 'all';
  let searchQuery = '';

  const esc = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Theme Toggle
  function syncThemeButton(theme) {
    if (themeToggle) {
      themeToggle.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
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
        // Ignore storage error
      }
      syncThemeButton(next);
    });
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    } catch (_e) {
      return iso;
    }
  }

  function statusLabel(status) {
    if (status === 'completed') return 'Concluída';
    if (status === 'archived') return 'Arquivada';
    return 'Ativa';
  }

  function updateKpis(counts) {
    document.getElementById('kpi-total').textContent = String(counts.total || 0);
    document.getElementById('kpi-completed').textContent = String(counts.completed || 0);
    document.getElementById('kpi-active').textContent = String(counts.active || 0);
    document.getElementById('kpi-archived').textContent = String(counts.archived || 0);
  }

  function filteredConversations() {
    return conversations.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!searchQuery) return true;
      const hay = [
        c.id,
        c.client_name,
        c.area_of_law,
        c.case_summary,
        c.contacts,
        ...(c.messages || []).map((m) => m.text)
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(searchQuery.toLowerCase());
    });
  }

  function renderList() {
    const items = filteredConversations();
    if (!items.length) {
      convListEl.innerHTML = '<p class="admin-empty">Nenhuma conversa encontrada.</p>';
      return;
    }

    if (!selectedId || !items.some((i) => i.id === selectedId)) {
      selectedId = items[0].id;
    }

    convListEl.innerHTML = items
      .map((c) => {
        const title = c.client_name || `Sessão ${c.id.slice(0, 8)}`;
        const area = c.area_of_law || 'Triagem geral';
        const st = c.status || 'active';
        const selectedClass = c.id === selectedId ? 'is-selected' : '';
        return `
          <button type="button" class="conv-item ${selectedClass}" data-id="${esc(c.id)}">
            <div class="conv-item-top">
              <span class="conv-item-title">${esc(title)}</span>
              <span class="conv-badge conv-badge--${esc(st)}">${esc(statusLabel(st))}</span>
            </div>
            <div class="conv-item-meta">${esc(area)} · ${esc(formatDate(c.updated_at))}${c.notified_at ? ' · ✉' : ''}</div>
          </button>`;
      })
      .join('');

    convListEl.querySelectorAll('.conv-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedId = btn.dataset.id;
        window.location.hash = selectedId;
        renderList();
        renderDetail();
      });
    });
  }

  function buildPlainExport(c) {
    const lines = [
      `ID: ${c.id}`,
      `Status: ${statusLabel(c.status)}`,
      `Cliente: ${c.client_name || 'Não informado'}`,
      `Contatos: ${c.contacts || 'Não informado'}`,
      `Localização: ${c.location || 'Não informada'}`,
      `Área do Direito: ${c.area_of_law || 'Não classificada'}`,
      `Advogado: ${c.responsible_attorney || 'Charlie Fonseca'}`,
      `Viabilidade: ${c.viability_assessment || 'A avaliar'}`,
      `Resumo: ${c.case_summary || '—'}`,
      '',
      '--- TRANSCRIÇÃO ---'
    ];
    (c.messages || []).forEach((m) => {
      lines.push(`[${m.role === 'user' ? 'CLIENTE' : 'LAWRA'} · ${formatDate(m.ts)}]`);
      lines.push(m.text);
      lines.push('');
    });
    return lines.join('\n');
  }

  function renderDetail() {
    const c = conversations.find((item) => item.id === selectedId);
    if (!c) {
      detailEl.innerHTML = '<p class="admin-empty">Selecione uma conversa à esquerda para visualizar os detalhes.</p>';
      return;
    }

    const title = c.client_name || `Sessão ${c.id.slice(0, 8)}`;
    const nextStatus = c.status === 'archived' ? 'completed' : 'archived';
    const archiveLabel = c.status === 'archived' ? 'Reabrir' : 'Arquivar';

    detailEl.innerHTML = `
      <div class="detail-header">
        <div>
          <span class="section-kicker">SESSÃO ${esc(c.id.slice(0, 12))} · ${esc(statusLabel(c.status))}</span>
          <h2>${esc(title)}</h2>
          <div class="conv-item-meta">Criada: ${esc(formatDate(c.created_at))} · Atualizada: ${esc(formatDate(c.updated_at))}${c.notified_at ? ` · Notificada: ${esc(formatDate(c.notified_at))}` : ''}</div>
        </div>
        <div class="detail-actions">
          <button type="button" class="btn btn--ghost btn--small" id="act-archive">${archiveLabel}</button>
          <button type="button" class="btn btn--ghost btn--small" id="act-notify">Reenviar E-mail</button>
          <button type="button" class="btn btn--ghost btn--small" id="act-copy">Copiar</button>
          <button type="button" class="btn btn--ghost btn--small" id="act-export">Exportar .txt</button>
          <button type="button" class="btn btn--ghost btn--small" id="act-delete">Excluir</button>
        </div>
      </div>

      <div class="intake-grid">
        <div class="intake-field"><span>Cliente</span><p>${esc(c.client_name || 'Não informado')}</p></div>
        <div class="intake-field"><span>Contatos</span><p>${esc(c.contacts || 'Não informado')}</p></div>
        <div class="intake-field"><span>Localização</span><p>${esc(c.location || 'Não informada')}</p></div>
        <div class="intake-field"><span>Área do Direito</span><p>${esc(c.area_of_law || 'Não classificada')}</p></div>
        <div class="intake-field"><span>Advogado Responsável</span><p>${esc(c.responsible_attorney || 'Charlie Fonseca')}</p></div>
        <div class="intake-field"><span>Viabilidade</span><p>${esc(c.viability_assessment || 'A avaliar')}</p></div>
        <div class="intake-field intake-field--full"><span>Resumo do Caso</span><p>${esc(c.case_summary || 'Veja a transcrição completa abaixo.')}</p></div>
      </div>

      <div id="detail-toast" class="admin-toast" hidden></div>

      <h3>Transcrição (${(c.messages || []).length} mensagens)</h3>
      <div class="transcript-list">
        ${(c.messages || [])
          .map(
            (m) => `
          <div class="transcript-msg ${m.role === 'user' ? 'transcript-msg--user' : ''}">
            <div class="transcript-msg-head">${m.role === 'user' ? 'CLIENTE' : 'LAWRA AI'} · ${esc(formatDate(m.ts))}</div>
            <div>${esc(m.text).replace(/\n/g, '<br>')}</div>
          </div>`
          )
          .join('')}
      </div>
    `;

    const showToast = (msg) => {
      const el = document.getElementById('detail-toast');
      el.textContent = msg;
      el.hidden = false;
    };

    document.getElementById('act-archive').addEventListener('click', async () => {
      const resp = await fetch(`${API}?action=status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id, status: nextStatus })
      });
      if (resp.ok) await loadConversations();
    });

    document.getElementById('act-notify').addEventListener('click', async () => {
      const resp = await fetch(`${API}?action=notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id })
      });
      const data = await resp.json().catch(() => ({}));
      showToast(data.ok ? `Notificação enviada (${data.channel}).` : `Falha ao enviar: ${data.error || 'verifique o servidor de e-mail'}`);
      await loadConversations();
    });

    document.getElementById('act-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(buildPlainExport(c));
        showToast('Resumo e transcrição copiados para a área de transferência.');
      } catch (_e) {
        showToast('Não foi possível copiar automaticamente.');
      }
    });

    document.getElementById('act-export').addEventListener('click', () => {
      const blob = new Blob([buildPlainExport(c)], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lawra-${c.id.slice(0, 8)}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('act-delete').addEventListener('click', async () => {
      const btn = document.getElementById('act-delete');
      if (!btn.dataset.confirmed) {
        btn.dataset.confirmed = '1';
        btn.textContent = 'Confirmar exclusão?';
        return;
      }
      const resp = await fetch(`${API}?action=delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id })
      });
      if (resp.ok) {
        selectedId = null;
        await loadConversations();
      }
    });
  }

  async function loadConversations() {
    const resp = await fetch(`${API}?action=list`);
    if (resp.status === 401) {
      showLogin();
      return;
    }
    const data = await resp.json();
    conversations = data.items || [];
    updateKpis(data.counts || {});
    renderList();
    renderDetail();
  }

  function showGlobalToast(message, isOk) {
    if (!globalToast) return;
    globalToast.textContent = message;
    globalToast.classList.remove('is-ok', 'is-err');
    globalToast.classList.add(isOk ? 'is-ok' : 'is-err');
    globalToast.hidden = false;
  }

  function showDashboard() {
    loginView.hidden = true;
    dashboardView.hidden = false;
    logoutBtn.hidden = false;
    refreshBtn.hidden = false;
    if (testEmailBtn) testEmailBtn.hidden = false;
    loadConversations();
  }

  function showLogin(message) {
    dashboardView.hidden = true;
    logoutBtn.hidden = true;
    refreshBtn.hidden = true;
    if (testEmailBtn) testEmailBtn.hidden = true;
    if (globalToast) globalToast.hidden = true;
    loginView.hidden = false;
    if (message) {
      loginSubtitle.textContent = message;
    }
  }

  async function checkAuth() {
    try {
      const resp = await fetch(`${API}?action=me`);
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 503 || data.configured === false) {
        showLogin('Configure ADMIN_PASSWORD em adv/api/config.php (ou LAWRA_ADMIN_PASSWORD localmente) para habilitar o painel.');
        document.getElementById('admin-login-submit').disabled = true;
        return;
      }
      if (data.authenticated) {
        showDashboard();
      } else {
        showLogin();
      }
    } catch (_err) {
      showLogin('Erro ao conectar à API do painel.');
    }
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginError.hidden = true;
    const password = document.getElementById('admin-password').value;
    const resp = await fetch(`${API}?action=login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data.authenticated) {
      document.getElementById('admin-password').value = '';
      showDashboard();
    } else {
      loginError.textContent = data.error || 'Falha na autenticação.';
      loginError.hidden = false;
    }
  });

  logoutBtn.addEventListener('click', async () => {
    await fetch(`${API}?action=logout`, { method: 'POST' });
    showLogin();
  });

  refreshBtn.addEventListener('click', loadConversations);

  if (testEmailBtn) {
    testEmailBtn.addEventListener('click', async () => {
      const originalLabel = testEmailBtn.textContent;
      testEmailBtn.disabled = true;
      testEmailBtn.textContent = 'Enviando...';
      try {
        const resp = await fetch(`${API}?action=test-email`, { method: 'POST' });
        const data = await resp.json().catch(() => ({}));
        if (resp.status === 401) {
          showLogin();
          return;
        }
        if (resp.ok && data.ok) {
          showGlobalToast(
            `E-mail de teste enviado para ${data.to || 'destinatário configurado'} (${data.channel}).`,
            true
          );
        } else {
          showGlobalToast(
            `Falha no teste de e-mail: ${data.error || 'verifique SMTP_HOST/USER/PASS em adv/api/config.php'}`,
            false
          );
        }
      } catch (_err) {
        showGlobalToast('Erro de rede ao testar envio de e-mail.', false);
      } finally {
        testEmailBtn.disabled = false;
        testEmailBtn.textContent = originalLabel;
      }
    });
  }

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim();
    renderList();
    renderDetail();
  });

  statusFilters.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      statusFilter = btn.dataset.status;
      statusFilters.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      renderList();
      renderDetail();
    });
  });

  checkAuth();
})();
