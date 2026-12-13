<?php
/**
 * Copie este arquivo para `adv/api/config.php` na Hostinger e preencha os valores reais.
 * O arquivo `config.php` está no `.gitignore` e bloqueado para acesso web via `adv/api/.htaccess`.
 */
return [
    'GEMINI_API_KEY' => 'COLE_SUA_CHAVE_GEMINI_AQUI',
    'GEMINI_MODEL' => 'gemini-3-flash-preview',
    'ALLOWED_ORIGINS' => [
        'https://adv.charliefonseca.com.br',
        'http://localhost:8082',
        'http://127.0.0.1:8082',
    ],

    // Notificações ao concluir ou finalizar uma triagem da Lawra AI
    'NOTIFY_EMAIL' => 'contato@charliefonseca.com.br',
    // Use uma caixa real criada no painel da Hostinger para manter SPF/DKIM válidos
    'NOTIFY_FROM' => 'contato@charliefonseca.com.br',
    'NOTIFY_FROM_NAME' => 'Lawra AI',

    // SMTP autenticado da Hostinger (com fallback automático entre portas 465 SSL e 587 STARTTLS).
    // Se SMTP_PASS ficar vazio, o backend tenta apenas PHP mail() e/ou webhook abaixo.
    'SMTP_HOST' => 'smtp.hostinger.com',
    'SMTP_PORT' => 465,
    'SMTP_SECURE' => 'ssl',
    'SMTP_USER' => 'contato@charliefonseca.com.br',
    'SMTP_PASS' => '',

    // Opcional: URL de webhook (ex.: Formspree, n8n ou webhook próprio) como canal paralelo
    'NOTIFY_WEBHOOK_URL' => '',

    // Painel Admin (/admin/) — defina uma senha forte OU um hash gerado com password_hash(..., PASSWORD_BCRYPT)
    'ADMIN_PASSWORD' => 'DEFINA_UMA_SENHA_FORTE_AQUI',
    'ADMIN_PASSWORD_HASH' => '',
];
