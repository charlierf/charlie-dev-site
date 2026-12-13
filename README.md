# Charlie Fonseca — Presença Profissional Unificada

Monorepo estático (HTML5, CSS3 e JavaScript puro, zero frameworks pesados) estruturando três sites independentes sob o conceito visual **Gelo & Fogo**:

- **`hub/` (`charliefonseca.com.br`)** — Hub minimalista de triagem em modo escuro com orbe central interativo, *Expansion on Focus*, cursor customizado e redirecionamentos 301 preservando o SEO legado do WordPress.
- **`dev/` (`dev.charliefonseca.com.br`)** — Portfólio e currículo técnico bilíngue (**PT/EN**) focado em Ciência de Dados, IA, LLMs locais, Visão Computacional e registros INPI (paleta Gelo `#00d4ff`).
- **`adv/` (`adv.charliefonseca.com.br`)** — Escritório virtual de advocacia (OAB/SE 8.594) com triagem guiada **Lawra AI**, áreas de atuação e blog jurídico estático preservando todos os 12 artigos originais (paleta Fogo `#cc0000`).

## Visualização Local

```bash
npm run serve:hub   # http://localhost:8080
npm run serve:dev   # http://localhost:8081
npm run serve:adv   # http://localhost:8082
```

## Rebuild do Blog e Verificação

```bash
npm run build:blog  # Regenera os 12 artigos, blog/index.html, posts-index.js, sitemap.xml e llms.txt
npm run verify      # Valida links, SEO/JSON-LD, regras 301 e privacidade
```

Consulte [DEPLOY.md](./DEPLOY.md) para o passo a passo de publicação na Hostinger.
