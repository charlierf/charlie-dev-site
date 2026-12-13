# Guia de Deploy na Hostinger (`charliefonseca.com.br`)

Este monorepo gera três pastas prontas para hospedagem estática direta (Apache/LiteSpeed), sem etapa de build em servidor:

| Pasta local | Domínio destino | Pasta recomendada na Hostinger |
| :--- | :--- | :--- |
| `hub/` | `https://charliefonseca.com.br` | `domains/charliefonseca.com.br/public_html/` |
| `dev/` | `https://dev.charliefonseca.com.br` | Diretório próprio isolado (ex.: `domains/dev.charliefonseca.com.br/public_html/` ou pasta personalizada fora de `public_html/dev/`) |
| `adv/` | `https://adv.charliefonseca.com.br` | Diretório próprio isolado (ex.: `domains/adv.charliefonseca.com.br/public_html/` ou pasta personalizada fora de `public_html/adv/`) |

> **Importante:** Ao criar os subdomínios `dev` e `adv` no hPanel da Hostinger, marque **"Diretório personalizado para o subdomínio"** apontando para pastas separadas fora do `public_html` do domínio raiz. Se ficarem dentro de `public_html/dev` ou `public_html/adv`, as regras do `.htaccess` da raiz podem interferir nos subdomínios.

## Passo a passo

1. **Backup de segurança:** Antes de limpar o `public_html` antigo do WordPress, certifique-se de manter seu backup local (`adv_wordpress_public_html.zip` + banco de dados se desejar guardar no histórico).
2. **Criar/conferir os subdomínios no hPanel:**
   - `dev.charliefonseca.com.br` (com SSL/HTTPS ativado)
   - `adv.charliefonseca.com.br` (com SSL/HTTPS ativado)
3. **Upload dos arquivos:**
   - Envie todo o conteúdo de `hub/` (incluindo o arquivo oculto `.htaccess`) para o `public_html` de `charliefonseca.com.br`.
   - Envie todo o conteúdo de `dev/` (incluindo `.htaccess`) para a raiz de `dev.charliefonseca.com.br`.
   - Envie todo o conteúdo de `adv/` (incluindo `.htaccess`) para a raiz de `adv.charliefonseca.com.br`.
4. **Limpar cache LiteSpeed/CDN** no hPanel caso o domínio raiz ainda sirva cache antigo do WordPress.
5. **Validar redirecionamentos 301 via terminal:**

```bash
curl -I https://charliefonseca.com.br/direito-condominial-tudo-o-que-voce-precisa-saber/
curl -I https://charliefonseca.com.br/blog/
curl -I https://charliefonseca.com.br/agendamento/
```

Todos devem retornar `HTTP/2 301` apontando para `https://adv.charliefonseca.com.br/...`.

6. **Ativar a Lawra AI (Gemini 3 Flash), Notificações e Painel Admin na Hostinger:**
   - Na pasta do subdomínio `adv.charliefonseca.com.br`, entre em `api/` e crie `config.php` copiando `config.example.php`.
   - Preencha:
     - `GEMINI_API_KEY`: sua chave do Google AI Studio (`GEMINI_MODEL` já vem definido como `'gemini-3-flash-preview'`).
     - `NOTIFY_EMAIL`: e-mail que receberá o resumo quando uma triagem for concluída/finalizada (padrão `contato@charliefonseca.com.br`).
     - `NOTIFY_FROM` / `NOTIFY_FROM_NAME`: conta real da Hostinger usada como remetente para manter SPF/DKIM válidos (ex.: `contato@charliefonseca.com.br`).
     - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`: credenciais SMTP da Hostinger (`smtp.hostinger.com`, porta `465` SSL com fallback automático para `587` STARTTLS; opcionalmente preencha `NOTIFY_WEBHOOK_URL` como canal paralelo).
     - `ADMIN_PASSWORD` (ou `ADMIN_PASSWORD_HASH` gerado via `password_hash()`): senha forte para acessar o painel administrativo.
   - Garanta que a pasta `adv/api/data/` tenha permissão de escrita pelo PHP para criar o banco SQLite (`lawra.sqlite`, protegido contra acesso web por `adv/api/data/.htaccess`).
   - O arquivo `adv/api/prompt.txt` já contém o prompt completo da Lawra (também bloqueado contra acesso direto via `.htaccess`).
   - Acesse o painel simplificado de atendimentos em `https://adv.charliefonseca.com.br/admin/` e clique em **Testar E-mail** para validar imediatamente o envio SMTP.
   - Os arquivos `adv/api/config.php` e `adv/api/data/` estão no `.gitignore` para nunca expor chaves nem conversas de clientes no GitHub.

7. **Google Search Console:**
   - Adicione/verifique as propriedades `https://dev.charliefonseca.com.br/` e `https://adv.charliefonseca.com.br/`.
   - Reenvie os 3 sitemaps:
     - `https://charliefonseca.com.br/sitemap.xml`
     - `https://dev.charliefonseca.com.br/sitemap.xml`
     - `https://adv.charliefonseca.com.br/sitemap.xml`
