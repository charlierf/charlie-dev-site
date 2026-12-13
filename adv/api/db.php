<?php
declare(strict_types=1);

require_once __DIR__ . '/mailer.php';

function lawra_pdo(): PDO
{
    $dataDir = __DIR__ . '/data';
    if (!is_dir($dataDir)) {
        @mkdir($dataDir, 0750, true);
    }

    $pdo = new PDO('sqlite:' . $dataDir . '/lawra.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT "active",
            client_name TEXT DEFAULT "",
            contacts TEXT DEFAULT "",
            location TEXT DEFAULT "",
            area_of_law TEXT DEFAULT "",
            responsible_attorney TEXT DEFAULT "Charlie Fonseca",
            case_summary TEXT DEFAULT "",
            viability_assessment TEXT DEFAULT "",
            notified_at TEXT DEFAULT NULL,
            messages_json TEXT NOT NULL DEFAULT "[]"
        )'
    );

    return $pdo;
}

function lawra_normalize_session_id(?string $raw): string
{
    $clean = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) $raw);
    if (strlen($clean) >= 8 && strlen($clean) <= 64) {
        return $clean;
    }
    return bin2hex(random_bytes(16));
}

function lawra_get_conversation(PDO $pdo, string $id): ?array
{
    $stmt = $pdo->prepare('SELECT * FROM conversations WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $id]);
    $row = $stmt->fetch();
    if (!$row) {
        return null;
    }
    $row['messages'] = json_decode((string) $row['messages_json'], true) ?: [];
    return $row;
}

function lawra_upsert_conversation(PDO $pdo, string $id, array $messages, array $fields = []): array
{
    $now = gmdate('c');
    $existing = lawra_get_conversation($pdo, $id);

    $status = $fields['status'] ?? ($existing['status'] ?? 'active');
    $clientName = $fields['client_name'] ?? ($existing['client_name'] ?? '');
    $contacts = $fields['contacts'] ?? ($existing['contacts'] ?? '');
    $location = $fields['location'] ?? ($existing['location'] ?? '');
    $areaOfLaw = $fields['area_of_law'] ?? ($existing['area_of_law'] ?? '');
    $attorney = $fields['responsible_attorney'] ?? ($existing['responsible_attorney'] ?? 'Charlie Fonseca');
    $summary = $fields['case_summary'] ?? ($existing['case_summary'] ?? '');
    $viability = $fields['viability_assessment'] ?? ($existing['viability_assessment'] ?? '');
    $notifiedAt = $fields['notified_at'] ?? ($existing['notified_at'] ?? null);
    $createdAt = $existing['created_at'] ?? $now;

    $messagesJson = json_encode(array_values($messages), JSON_UNESCAPED_UNICODE);

    if ($existing) {
        $stmt = $pdo->prepare(
            'UPDATE conversations SET
                updated_at = :updated_at,
                status = :status,
                client_name = :client_name,
                contacts = :contacts,
                location = :location,
                area_of_law = :area_of_law,
                responsible_attorney = :responsible_attorney,
                case_summary = :case_summary,
                viability_assessment = :viability_assessment,
                notified_at = :notified_at,
                messages_json = :messages_json
             WHERE id = :id'
        );
    } else {
        $stmt = $pdo->prepare(
            'INSERT INTO conversations (
                id, created_at, updated_at, status, client_name, contacts, location,
                area_of_law, responsible_attorney, case_summary, viability_assessment,
                notified_at, messages_json
            ) VALUES (
                :id, :created_at, :updated_at, :status, :client_name, :contacts, :location,
                :area_of_law, :responsible_attorney, :case_summary, :viability_assessment,
                :notified_at, :messages_json
            )'
        );
        $stmt->bindValue(':created_at', $createdAt);
    }

    $stmt->bindValue(':id', $id);
    $stmt->bindValue(':updated_at', $now);
    $stmt->bindValue(':status', $status);
    $stmt->bindValue(':client_name', $clientName);
    $stmt->bindValue(':contacts', $contacts);
    $stmt->bindValue(':location', $location);
    $stmt->bindValue(':area_of_law', $areaOfLaw);
    $stmt->bindValue(':responsible_attorney', $attorney);
    $stmt->bindValue(':case_summary', $summary);
    $stmt->bindValue(':viability_assessment', $viability);
    $stmt->bindValue(':notified_at', $notifiedAt);
    $stmt->bindValue(':messages_json', $messagesJson);
    $stmt->execute();

    return lawra_get_conversation($pdo, $id) ?? [];
}

function lawra_resolve_smtp_config(array $config): array
{
    $host = trim((string) ($config['SMTP_HOST'] ?? (getenv('SMTP_HOST') ?: 'smtp.hostinger.com')));
    $port = (int) ($config['SMTP_PORT'] ?? (getenv('SMTP_PORT') ?: 465));
    if ($port <= 0) {
        $port = 465;
    }
    $secure = strtolower(trim((string) ($config['SMTP_SECURE'] ?? (getenv('SMTP_SECURE') ?: ''))));
    if ($secure === '') {
        $secure = ($port === 465) ? 'ssl' : 'tls';
    }
    $user = trim((string) ($config['SMTP_USER'] ?? (getenv('SMTP_USER') ?: '')));
    $pass = (string) ($config['SMTP_PASS'] ?? (getenv('SMTP_PASS') ?: ''));
    $fromEmail = trim((string) ($config['NOTIFY_FROM'] ?? (getenv('NOTIFY_FROM') ?: '')));
    if ($fromEmail === '') {
        $fromEmail = $user !== '' ? $user : 'contato@charliefonseca.com.br';
    }
    $fromName = trim((string) ($config['NOTIFY_FROM_NAME'] ?? (getenv('NOTIFY_FROM_NAME') ?: 'Lawra AI')));
    if ($fromName === '') {
        $fromName = 'Lawra AI';
    }

    return [
        'host' => $host !== '' ? $host : 'smtp.hostinger.com',
        'port' => $port,
        'secure' => $secure,
        'user' => $user,
        'pass' => $pass,
        'from_email' => $fromEmail,
        'from_name' => $fromName,
    ];
}

function lawra_html_escape(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function lawra_build_notification_html(array $conv, string $subject): string
{
    $id = (string) ($conv['id'] ?? '');
    $adminUrl = 'https://adv.charliefonseca.com.br/admin/#' . rawurlencode($id);

    $fields = [
        'Cliente' => (($conv['client_name'] ?? '') ?: 'Não informado'),
        'Contatos' => (($conv['contacts'] ?? '') ?: 'Não informado'),
        'Localização' => (($conv['location'] ?? '') ?: 'Não informada'),
        'Área do Direito' => (($conv['area_of_law'] ?? '') ?: 'Não classificada'),
        'Advogado Responsável' => (($conv['responsible_attorney'] ?? '') ?: 'Charlie Fonseca'),
        'Viabilidade' => (($conv['viability_assessment'] ?? '') ?: 'A avaliar'),
        'Resumo do Caso' => (($conv['case_summary'] ?? '') ?: 'Ver transcrição abaixo'),
    ];

    $rowsHtml = '';
    foreach ($fields as $label => $value) {
        $rowsHtml .= sprintf(
            '<tr>'
            . '<td style="padding:10px 12px;border-bottom:1px solid #2b181b;color:#c9a9ad;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;width:180px;vertical-align:top;">%s</td>'
            . '<td style="padding:10px 12px;border-bottom:1px solid #2b181b;color:#f5ecec;font-size:14px;line-height:1.45;">%s</td>'
            . '</tr>',
            lawra_html_escape($label),
            nl2br(lawra_html_escape((string) $value))
        );
    }

    $transcriptHtml = '';
    foreach ($conv['messages'] ?? [] as $msg) {
        $isUser = (($msg['role'] ?? '') === 'user');
        $who = $isUser ? 'CLIENTE' : 'LAWRA AI';
        $ts = trim((string) ($msg['ts'] ?? ''));
        $bg = $isUser ? '#241013' : '#160d0f';
        $badgeColor = $isUser ? '#ff6b6b' : '#d8b4b8';
        $transcriptHtml .= sprintf(
            '<div style="background:%s;border:1px solid #311a1d;border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
            . '<div style="font-size:11px;font-weight:700;letter-spacing:0.05em;color:%s;margin-bottom:6px;">%s%s</div>'
            . '<div style="font-size:14px;line-height:1.5;color:#f5ecec;">%s</div>'
            . '</div>',
            $bg,
            $badgeColor,
            $who,
            $ts !== '' ? ' · ' . lawra_html_escape($ts) : '',
            nl2br(lawra_html_escape((string) ($msg['text'] ?? '')))
        );
    }

    if ($transcriptHtml === '') {
        $transcriptHtml = '<p style="color:#c9a9ad;font-size:13px;">Sem mensagens registradas.</p>';
    }

    return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>'
        . lawra_html_escape($subject)
        . '</title></head><body style="margin:0;padding:24px;background:#0d0809;color:#f5ecec;font-family:Arial,Helvetica,sans-serif;">'
        . '<div style="max-width:660px;margin:0 auto;background:#140b0d;border:1px solid #35191d;border-radius:14px;overflow:hidden;">'
        . '<div style="background:linear-gradient(135deg,#8f0000 0%,#cc0000 100%);padding:20px 24px;">'
        . '<div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#ffd6d6;margin-bottom:4px;">Charlie Fonseca Advocacia · OAB/SE 8.594</div>'
        . '<h1 style="margin:0;font-size:20px;line-height:1.3;color:#ffffff;">Nova triagem registrada pela Lawra AI</h1>'
        . '</div>'
        . '<div style="padding:22px 24px;">'
        . '<table role="presentation" style="width:100%;border-collapse:collapse;margin-bottom:20px;">' . $rowsHtml . '</table>'
        . '<div style="margin:20px 0 26px;">'
        . '<a href="' . lawra_html_escape($adminUrl) . '" style="display:inline-block;background:#cc0000;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 18px;border-radius:8px;">Abrir no Painel Admin</a>'
        . '</div>'
        . '<h2 style="margin:0 0 12px;font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#ff8a8a;">Transcrição da Conversa</h2>'
        . $transcriptHtml
        . '<p style="margin:18px 0 0;font-size:11px;color:#9e7d82;">Sessão: ' . lawra_html_escape($id) . ' · Status: ' . lawra_html_escape((string) ($conv['status'] ?? '')) . '</p>'
        . '</div></div></body></html>';
}

function lawra_deliver_email(
    array $config,
    string $to,
    string $subject,
    string $plainBody,
    ?string $htmlBody = null
): array {
    $cleanTo = lawra_smtp_clean_header($to);
    if ($cleanTo === '') {
        return ['sent' => false, 'channel' => 'none', 'error' => 'NOTIFY_EMAIL vazio.'];
    }

    $smtp = lawra_resolve_smtp_config($config);
    $smtpConfigured = ($smtp['user'] !== '' && $smtp['pass'] !== '');
    $smtpErr = null;

    if ($smtpConfigured) {
        $res = lawra_smtp_send($smtp, $cleanTo, $subject, $plainBody, $htmlBody);
        if ($res['ok']) {
            return [
                'sent' => true,
                'channel' => 'smtp:' . $res['port'],
                'error' => null,
            ];
        }
        $smtpErr = 'SMTP: ' . $res['error'];
        if (($config['SMTP_FALLBACK_PHP_MAIL'] ?? true) === false) {
            return ['sent' => false, 'channel' => 'none', 'error' => $smtpErr];
        }
    }

    $encodedSubject = lawra_smtp_encode_header($subject);
    $fromEmail = lawra_smtp_clean_header($smtp['from_email']);
    $fromName = lawra_smtp_encode_header($smtp['from_name']);
    $fromHeader = $fromName !== '' ? sprintf('%s <%s>', $fromName, $fromEmail) : $fromEmail;
    $headers = implode("\r\n", [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'From: ' . $fromHeader,
        'Reply-To: ' . $fromEmail,
    ]);

    $mailSent = @mail($cleanTo, $encodedSubject, $plainBody, $headers);
    if ($mailSent) {
        return [
            'sent' => true,
            'channel' => 'mail',
            'error' => null,
        ];
    }

    return [
        'sent' => false,
        'channel' => 'none',
        'error' => $smtpErr ? ($smtpErr . ' | PHP mail() returned false') : 'PHP mail() returned false',
    ];
}

function lawra_send_test_email(array $config): array
{
    $to = trim((string) ($config['NOTIFY_EMAIL'] ?? (getenv('NOTIFY_EMAIL') ?: 'contato@charliefonseca.com.br')));
    $smtp = lawra_resolve_smtp_config($config);
    $nowUtc = gmdate('Y-m-d H:i:s') . ' UTC';
    $subject = '[Lawra AI] Teste de envio de e-mail';
    $modeLabel = ($smtp['user'] !== '' && $smtp['pass'] !== '')
        ? sprintf('SMTP (%s:%d)', $smtp['host'], $smtp['port'])
        : 'PHP mail() (SMTP_PASS não configurado)';

    $plainBody = implode("\n", [
        'TESTE DE NOTIFICAÇÃO — LAWRA AI',
        str_repeat('=', 42),
        'Este e-mail confirma que o disparo de notificações da Lawra AI está operacional.',
        'Modo configurado: ' . $modeLabel,
        'Remetente: ' . $smtp['from_email'],
        'Destinatário: ' . $to,
        'Data/Hora: ' . $nowUtc,
        'Painel Admin: https://adv.charliefonseca.com.br/admin/',
    ]);

    $htmlBody = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"></head>'
        . '<body style="margin:0;padding:24px;background:#0d0809;color:#f5ecec;font-family:Arial,Helvetica,sans-serif;">'
        . '<div style="max-width:560px;margin:0 auto;background:#140b0d;border:1px solid #35191d;border-radius:14px;overflow:hidden;">'
        . '<div style="background:linear-gradient(135deg,#8f0000 0%,#cc0000 100%);padding:18px 22px;">'
        . '<h1 style="margin:0;font-size:18px;color:#ffffff;">Teste de envio — Lawra AI</h1>'
        . '</div>'
        . '<div style="padding:20px 22px;font-size:14px;line-height:1.55;">'
        . '<p style="margin-top:0;">Este e-mail confirma que as notificações do escritório <strong>Charlie Fonseca Advocacia</strong> estão funcionando.</p>'
        . '<p style="color:#d8b4b8;font-size:13px;"><strong>Modo:</strong> ' . lawra_html_escape($modeLabel) . '<br>'
        . '<strong>Remetente:</strong> ' . lawra_html_escape($smtp['from_email']) . '<br>'
        . '<strong>Destinatário:</strong> ' . lawra_html_escape($to) . '<br>'
        . '<strong>Data/Hora:</strong> ' . lawra_html_escape($nowUtc) . '</p>'
        . '<a href="https://adv.charliefonseca.com.br/admin/" style="display:inline-block;background:#cc0000;color:#ffffff;text-decoration:none;font-weight:700;padding:10px 16px;border-radius:8px;">Abrir Painel Admin</a>'
        . '</div></div></body></html>';

    $delivery = lawra_deliver_email($config, $to, $subject, $plainBody, $htmlBody);
    return [
        'ok' => $delivery['sent'],
        'channel' => $delivery['channel'],
        'to' => $to,
        'error' => $delivery['error'],
    ];
}

function lawra_send_notification(array $conv, array $config): array
{
    $to = trim((string) ($config['NOTIFY_EMAIL'] ?? 'contato@charliefonseca.com.br'));
    $webhook = trim((string) ($config['NOTIFY_WEBHOOK_URL'] ?? ''));

    $clientLabel = trim((string) ($conv['client_name'] ?? '')) ?: 'Visitante (' . substr((string) $conv['id'], 0, 8) . ')';
    $areaLabel = trim((string) ($conv['area_of_law'] ?? '')) ?: 'Não classificada';
    $subject = sprintf('[Lawra AI] Nova triagem: %s — %s', $clientLabel, $areaLabel);

    $lines = [
        'NOVA CONVERSA REGISTRADA — LAWRA AI',
        str_repeat('=', 48),
        'ID da Sessão: ' . ($conv['id'] ?? ''),
        'Status: ' . ($conv['status'] ?? ''),
        'Cliente: ' . (($conv['client_name'] ?? '') ?: 'Não informado'),
        'Contatos: ' . (($conv['contacts'] ?? '') ?: 'Não informado'),
        'Localização: ' . (($conv['location'] ?? '') ?: 'Não informada'),
        'Área do Direito: ' . $areaLabel,
        'Advogado Responsável: ' . (($conv['responsible_attorney'] ?? '') ?: 'Charlie Fonseca'),
        'Viabilidade: ' . (($conv['viability_assessment'] ?? '') ?: 'A avaliar'),
        'Resumo do Caso: ' . (($conv['case_summary'] ?? '') ?: 'Ver transcrição abaixo'),
        'Painel Admin: https://adv.charliefonseca.com.br/admin/#' . ($conv['id'] ?? ''),
        '',
        'TRANSCRIÇÃO:',
        str_repeat('-', 48),
    ];

    foreach ($conv['messages'] ?? [] as $msg) {
        $who = (($msg['role'] ?? '') === 'user') ? 'CLIENTE' : 'LAWRA';
        $ts = $msg['ts'] ?? '';
        $lines[] = sprintf('[%s%s] %s:', $who, $ts ? " · $ts" : '', '');
        $lines[] = (string) ($msg['text'] ?? '');
        $lines[] = '';
    }

    $body = implode("\n", $lines);
    $htmlBody = lawra_build_notification_html($conv, $subject);

    $emailResult = ($to !== '')
        ? lawra_deliver_email($config, $to, $subject, $body, $htmlBody)
        : ['sent' => false, 'channel' => 'none', 'error' => null];

    $mailSent = $emailResult['sent'];
    $mailChannel = $emailResult['channel'];
    $mailErr = $emailResult['error'];

    $webhookSent = false;
    if ($webhook !== '' && function_exists('curl_init')) {
        $ch = curl_init($webhook);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
            CURLOPT_POSTFIELDS => json_encode([
                'subject' => $subject,
                'session_id' => $conv['id'] ?? '',
                'client_name' => $conv['client_name'] ?? '',
                'contacts' => $conv['contacts'] ?? '',
                'area_of_law' => $areaLabel,
                'viability_assessment' => $conv['viability_assessment'] ?? '',
                'message' => $body,
            ], JSON_UNESCAPED_UNICODE),
            CURLOPT_TIMEOUT => 10,
        ]);
        $res = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        $webhookSent = ($res !== false && $code >= 200 && $code < 300);
    }

    $channel = 'none';
    if ($mailSent && $webhookSent) {
        $channel = $mailChannel . '+webhook';
    } elseif ($mailSent) {
        $channel = $mailChannel;
    } elseif ($webhookSent) {
        $channel = 'webhook';
    }

    return [
        'sent' => $mailSent || $webhookSent,
        'channel' => $channel,
        'error' => ($mailSent || $webhookSent) ? null : $mailErr,
    ];
}
