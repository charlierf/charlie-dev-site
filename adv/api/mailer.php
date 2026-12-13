<?php
declare(strict_types=1);

/**
 * Cliente SMTP autenticado em PHP puro (sem dependências externas).
 * Suporta Hostinger (465 SSL / 587 STARTTLS) com fallback automático de porta.
 */

function lawra_smtp_clean_header(string $value): string
{
    return trim(str_replace(["\r", "\n"], '', $value));
}

function lawra_smtp_encode_header(string $value): string
{
    $clean = lawra_smtp_clean_header($value);
    if ($clean === '') {
        return '';
    }
    if (preg_match('/[^\x20-\x7E]/', $clean) === 1) {
        return '=?UTF-8?B?' . base64_encode($clean) . '?=';
    }
    return $clean;
}

function lawra_smtp_read($sock): array
{
    $raw = '';
    $lastLine = '';
    while (($line = fgets($sock, 515)) !== false) {
        $raw .= $line;
        $lastLine = $line;
        if (strlen($line) < 4 || $line[3] === ' ') {
            break;
        }
    }
    if ($lastLine === '') {
        throw new RuntimeException('Resposta vazia ou timeout do servidor SMTP.', 0);
    }
    $code = (int) substr($lastLine, 0, 3);
    return ['code' => $code, 'raw' => trim($raw)];
}

function lawra_smtp_cmd($sock, string $cmd, array $expectedCodes): array
{
    $written = @fwrite($sock, $cmd . "\r\n");
    if ($written === false) {
        throw new RuntimeException('Falha ao enviar comando SMTP.', 0);
    }
    $res = lawra_smtp_read($sock);
    if (!in_array($res['code'], $expectedCodes, true)) {
        throw new RuntimeException(
            sprintf('Erro SMTP (%d): %s', $res['code'], $res['raw']),
            $res['code']
        );
    }
    return $res;
}

function lawra_smtp_build_message(
    string $fromEmail,
    string $fromName,
    string $to,
    string $subject,
    string $plainBody,
    ?string $htmlBody = null
): string {
    $cleanFromEmail = lawra_smtp_clean_header($fromEmail);
    $cleanTo = lawra_smtp_clean_header($to);
    $encodedName = lawra_smtp_encode_header($fromName);
    $encodedSubject = lawra_smtp_encode_header($subject);

    $domainPart = 'adv.charliefonseca.com.br';
    if (strpos($cleanFromEmail, '@') !== false) {
        $afterAt = substr($cleanFromEmail, strpos($cleanFromEmail, '@') + 1);
        $afterAtClean = preg_replace('/[^a-zA-Z0-9.-]/', '', $afterAt);
        if ($afterAtClean !== '') {
            $domainPart = $afterAtClean;
        }
    }

    $fromHeader = $encodedName !== ''
        ? sprintf('%s <%s>', $encodedName, $cleanFromEmail)
        : $cleanFromEmail;

    $headers = [
        'Date: ' . date(DATE_RFC2822),
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $domainPart . '>',
        'From: ' . $fromHeader,
        'To: ' . $cleanTo,
        'Reply-To: ' . $cleanFromEmail,
        'Subject: ' . $encodedSubject,
        'MIME-Version: 1.0',
    ];

    if ($htmlBody !== null && $htmlBody !== '') {
        $boundary = '=_Lawra_' . bin2hex(random_bytes(12));
        $headers[] = 'Content-Type: multipart/alternative; boundary="' . $boundary . '"';
        $parts = [
            '--' . $boundary,
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            rtrim(chunk_split(base64_encode($plainBody))),
            '--' . $boundary,
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            rtrim(chunk_split(base64_encode($htmlBody))),
            '--' . $boundary . '--',
        ];
        $raw = implode("\r\n", $headers) . "\r\n\r\n" . implode("\r\n", $parts);
    } else {
        $headers[] = 'Content-Type: text/plain; charset=UTF-8';
        $headers[] = 'Content-Transfer-Encoding: base64';
        $raw = implode("\r\n", $headers) . "\r\n\r\n" . rtrim(chunk_split(base64_encode($plainBody)));
    }

    $normalized = (string) preg_replace("/\r\n|\r|\n/", "\r\n", $raw);
    return (string) preg_replace('/^\./m', '..', $normalized);
}

function lawra_smtp_send_once(
    string $host,
    int $port,
    string $secure,
    string $user,
    string $pass,
    string $fromEmail,
    string $fromName,
    string $to,
    string $subject,
    string $plainBody,
    ?string $htmlBody = null
): void {
    $cryptoMethod = STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT;
    if (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT')) {
        $cryptoMethod |= STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT;
    }

    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'peer_name' => $host,
            'allow_self_signed' => false,
            'crypto_method' => $cryptoMethod,
        ],
    ]);

    $transport = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $errno = 0;
    $errstr = '';
    $sock = @stream_socket_client($transport, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $context);
    if (!is_resource($sock)) {
        throw new RuntimeException(
            sprintf('Falha ao conectar SMTP (%s:%d): %s (%d)', $host, $port, $errstr ?: 'erro de socket', $errno),
            0
        );
    }

    stream_set_timeout($sock, 15);

    $ehloHost = preg_replace('/[^a-zA-Z0-9.-]/', '', (string) ($_SERVER['HTTP_HOST'] ?? ''));
    if ($ehloHost === '') {
        $ehloHost = 'adv.charliefonseca.com.br';
    }

    try {
        $greeting = lawra_smtp_read($sock);
        if ($greeting['code'] !== 220) {
            throw new RuntimeException(
                sprintf('Banner SMTP inesperado (%d): %s', $greeting['code'], $greeting['raw']),
                $greeting['code']
            );
        }

        lawra_smtp_cmd($sock, 'EHLO ' . $ehloHost, [250]);

        if ($secure === 'tls') {
            lawra_smtp_cmd($sock, 'STARTTLS', [220]);
            $okCrypto = @stream_socket_enable_crypto($sock, true, $cryptoMethod);
            if ($okCrypto !== true) {
                throw new RuntimeException('Falha ao negociar STARTTLS com servidor SMTP.', 0);
            }
            lawra_smtp_cmd($sock, 'EHLO ' . $ehloHost, [250]);
        }

        lawra_smtp_cmd($sock, 'AUTH LOGIN', [334]);
        lawra_smtp_cmd($sock, base64_encode($user), [334]);
        lawra_smtp_cmd($sock, base64_encode($pass), [235]);

        $cleanFrom = lawra_smtp_clean_header($fromEmail);
        $cleanTo = lawra_smtp_clean_header($to);

        lawra_smtp_cmd($sock, 'MAIL FROM:<' . $cleanFrom . '>', [250]);
        lawra_smtp_cmd($sock, 'RCPT TO:<' . $cleanTo . '>', [250, 251]);
        lawra_smtp_cmd($sock, 'DATA', [354]);

        $message = lawra_smtp_build_message($cleanFrom, $fromName, $cleanTo, $subject, $plainBody, $htmlBody);
        $written = @fwrite($sock, $message . "\r\n.\r\n");
        if ($written === false) {
            throw new RuntimeException('Falha ao transmitir corpo do e-mail via SMTP.', 0);
        }

        $dataRes = lawra_smtp_read($sock);
        if ($dataRes['code'] !== 250) {
            throw new RuntimeException(
                sprintf('Erro SMTP após DATA (%d): %s', $dataRes['code'], $dataRes['raw']),
                $dataRes['code']
            );
        }

        @fwrite($sock, "QUIT\r\n");
    } finally {
        fclose($sock);
    }
}

function lawra_smtp_send(
    array $smtp,
    string $to,
    string $subject,
    string $plainBody,
    ?string $htmlBody = null
): array {
    $host = trim((string) ($smtp['host'] ?? 'smtp.hostinger.com'));
    if ($host === '') {
        $host = 'smtp.hostinger.com';
    }
    $port = (int) ($smtp['port'] ?? 465);
    if ($port <= 0) {
        $port = 465;
    }
    $secure = strtolower(trim((string) ($smtp['secure'] ?? '')));
    if ($secure === '') {
        $secure = ($port === 465) ? 'ssl' : 'tls';
    }

    $user = trim((string) ($smtp['user'] ?? ''));
    $pass = (string) ($smtp['pass'] ?? '');
    $fromEmail = trim((string) ($smtp['from_email'] ?? ''));
    if ($fromEmail === '') {
        $fromEmail = $user;
    }
    $fromName = trim((string) ($smtp['from_name'] ?? 'Lawra AI'));
    if ($fromName === '') {
        $fromName = 'Lawra AI';
    }

    $cleanTo = lawra_smtp_clean_header($to);
    if ($host === '' || $user === '' || $pass === '' || $cleanTo === '' || $fromEmail === '') {
        return [
            'ok' => false,
            'port' => $port,
            'error' => 'Configuração SMTP incompleta (host, user, pass ou destinatário ausente).',
        ];
    }

    try {
        lawra_smtp_send_once($host, $port, $secure, $user, $pass, $fromEmail, $fromName, $cleanTo, $subject, $plainBody, $htmlBody);
        return ['ok' => true, 'port' => $port, 'error' => null];
    } catch (Throwable $primaryErr) {
        $errCode = (int) $primaryErr->getCode();
        $isAuthError = in_array($errCode, [530, 534, 535], true);
        if ($isAuthError || !in_array($port, [465, 587], true)) {
            return ['ok' => false, 'port' => $port, 'error' => $primaryErr->getMessage()];
        }

        $fallbackPort = ($port === 465) ? 587 : 465;
        $fallbackSecure = ($fallbackPort === 465) ? 'ssl' : 'tls';

        try {
            lawra_smtp_send_once($host, $fallbackPort, $fallbackSecure, $user, $pass, $fromEmail, $fromName, $cleanTo, $subject, $plainBody, $htmlBody);
            return ['ok' => true, 'port' => $fallbackPort, 'error' => null];
        } catch (Throwable $fallbackErr) {
            return [
                'ok' => false,
                'port' => $port,
                'error' => sprintf(
                    'Porta %d: %s | Fallback porta %d: %s',
                    $port,
                    $primaryErr->getMessage(),
                    $fallbackPort,
                    $fallbackErr->getMessage()
                ),
            ];
        }
    }
}
