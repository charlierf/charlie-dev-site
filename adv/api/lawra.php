<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath) ? require $configPath : [];

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = $config['ALLOWED_ORIGINS'] ?? ['https://adv.charliefonseca.com.br'];
if ($origin && in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    http_response_code(204);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

$rawInput = file_get_contents('php://input');
$payload = json_decode((string) $rawInput, true);
if (!is_array($payload)) {
    http_response_code(400);
    echo json_encode(['error' => 'Payload inválido.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$action = ($payload['action'] ?? 'chat') === 'finish' ? 'finish' : 'chat';
$sessionId = lawra_normalize_session_id($payload['session_id'] ?? null);

$rawMessages = is_array($payload['messages'] ?? null) ? array_slice($payload['messages'], -40) : [];
$storedMessages = [];
foreach ($rawMessages as $msg) {
    if (!is_array($msg)) {
        continue;
    }
    $role = ($msg['role'] ?? 'user') === 'model' ? 'model' : 'user';
    $text = trim((string) ($msg['text'] ?? ''));
    if ($text === '') {
        continue;
    }
    if (mb_strlen($text) > 2000) {
        $text = mb_substr($text, 0, 2000);
    }
    $storedMessages[] = [
        'role' => $role,
        'text' => $text,
        'ts' => (string) ($msg['ts'] ?? gmdate('c')),
    ];
}

function lawra_extract_fields_from_text(string $text): array
{
    $patterns = [
        'client_name' => '/^(?:Nome(?: do cliente| completo)?|Client name)\s*:\s*(.+)$/iu',
        'contacts' => '/^(?:Contatos?|Telefone|WhatsApp|E-?mail|Contacts?)\s*:\s*(.+)$/iu',
        'location' => '/^(?:Localiza[çc][ãa]o|Cidade(?:\s*\/\s*Estado)?|Location)\s*:\s*(.+)$/iu',
        'area_of_law' => '/^(?:[ÁA]rea(?: do [Dd]ireito| jur[íi]dica)?|Area of law)\s*:\s*(.+)$/iu',
        'responsible_attorney' => '/^(?:Advogado(?: [Rr]espons[áa]vel)?|Responsible attorney)\s*:\s*(.+)$/iu',
        'case_summary' => '/^(?:Resumo(?: do caso)?|Case summary)\s*:\s*(.+)$/iu',
        'viability_assessment' => '/^(?:(?:Avalia[çc][ãa]o de )?[Vv]iabilidade|Viability assessment)\s*:\s*(.+)$/iu',
    ];

    $extracted = [];
    foreach (preg_split("/\r\n|\r|\n/", $text) as $rawLine) {
        $line = trim((string) $rawLine);
        if ($line === '') {
            continue;
        }
        $line = (string) preg_replace('/^[>*•\-#\s]+/u', '', $line);
        $line = str_replace(['**', '__', '`'], '', $line);
        $line = trim($line);

        foreach ($patterns as $key => $regex) {
            if (preg_match($regex, $line, $m)) {
                $val = trim($m[1]);
                if ($val !== '' && !in_array(mb_strtolower($val), ['—', '-', 'n/a', 'não informado', 'não informada'], true)) {
                    $extracted[$key] = $val;
                }
                break;
            }
        }
    }

    if (!empty($extracted) && empty($extracted['responsible_attorney'])) {
        $extracted['responsible_attorney'] = 'Charlie Fonseca';
    }

    return $extracted;
}

function lawra_parse_completion_marker(string $rawReply): array
{
    $cleanReply = $rawReply;
    $matched = false;
    $fields = [];

    if (preg_match('/\[\[LAWRA_COMPLETE\]\]\s*(?:```(?:json)?\s*)?(\{.*?\})(?:\s*```)?\s*\[\[\/LAWRA_COMPLETE\]\]/is', $rawReply, $m)) {
        $matched = true;
        $cleanReply = trim((string) preg_replace('/\[\[LAWRA_COMPLETE\]\].*?\[\[\/LAWRA_COMPLETE\]\]/is', '', $rawReply));
        $parsed = json_decode($m[1], true);
        if (is_array($parsed)) {
            $fields = [
                'status' => 'completed',
                'client_name' => trim((string) ($parsed['client_name'] ?? '')),
                'contacts' => trim((string) ($parsed['contacts'] ?? '')),
                'location' => trim((string) ($parsed['location'] ?? '')),
                'area_of_law' => trim((string) ($parsed['area_of_law'] ?? '')),
                'responsible_attorney' => trim((string) ($parsed['responsible_attorney'] ?? 'Charlie Fonseca')) ?: 'Charlie Fonseca',
                'case_summary' => trim((string) ($parsed['case_summary'] ?? '')),
                'viability_assessment' => trim((string) ($parsed['viability_assessment'] ?? '')),
            ];
        }
    } elseif (preg_match('/<!--LAWRA_COMPLETE:(\{.*?\})-->/s', $rawReply, $m)) {
        $matched = true;
        $cleanReply = trim((string) preg_replace('/<!--LAWRA_COMPLETE:\{.*?\}-->/s', '', $rawReply));
        $parsed = json_decode($m[1], true);
        if (is_array($parsed)) {
            $fields = [
                'status' => 'completed',
                'client_name' => trim((string) ($parsed['client_name'] ?? '')),
                'contacts' => trim((string) ($parsed['contacts'] ?? '')),
                'location' => trim((string) ($parsed['location'] ?? '')),
                'area_of_law' => trim((string) ($parsed['area_of_law'] ?? '')),
                'responsible_attorney' => trim((string) ($parsed['responsible_attorney'] ?? 'Charlie Fonseca')) ?: 'Charlie Fonseca',
                'case_summary' => trim((string) ($parsed['case_summary'] ?? '')),
                'viability_assessment' => trim((string) ($parsed['viability_assessment'] ?? '')),
            ];
        }
    }

    return [
        'matched' => $matched,
        'clean_reply' => $cleanReply,
        'fields' => $fields,
    ];
}

function lawra_detect_implicit_completion(array $storedMessages, string $cleanReply): ?array
{
    $candidateFields = lawra_extract_fields_from_text($cleanReply);
    if (count($candidateFields) < 3) {
        for ($i = count($storedMessages) - 1; $i >= 0; $i--) {
            if (($storedMessages[$i]['role'] ?? '') !== 'model') {
                continue;
            }
            $extracted = lawra_extract_fields_from_text((string) ($storedMessages[$i]['text'] ?? ''));
            if (count($extracted) >= 3) {
                $candidateFields = $extracted;
                break;
            }
        }
    }

    if (count($candidateFields) < 3) {
        return null;
    }

    $lastUserText = '';
    for ($i = count($storedMessages) - 1; $i >= 0; $i--) {
        if (($storedMessages[$i]['role'] ?? '') === 'user') {
            $lastUserText = trim((string) ($storedMessages[$i]['text'] ?? ''));
            break;
        }
    }

    $userConfirmed = false;
    if ($lastUserText !== '' && mb_strlen($lastUserText) <= 220) {
        $hasAffirmation = preg_match(
            '/\b(sim|correto|correta|certinho|certo|confirmo|confirmado|pode enviar|pode mandar|tudo certo|est[aá] certo|autorizo|concordo|ok|exato|perfeito|envie|encaminhe)\b/iu',
            $lastUserText
        ) === 1;
        $hasNegation = preg_match(
            '/\b(n[aã]o\s+(?:est[aá]|confirmo|autorizo|envie)|corrigir|alterar|errado|errada)\b/iu',
            $lastUserText
        ) === 1;
        $userConfirmed = $hasAffirmation && !$hasNegation;
    }

    $replyConfirmsForwarding = preg_match(
        '/(?:encaminhad[ao]|enviad[ao]|encaminhei|enviei|enviamos|encaminhamos|receber[aá]|entrar[aá] em contato|dentro de 24|em at[eé] 24)/iu',
        $cleanReply
    ) === 1;

    if (!$userConfirmed && !$replyConfirmsForwarding) {
        return null;
    }

    $candidateFields['status'] = 'completed';
    return $candidateFields;
}

function lawra_build_datetime_context(): string
{
    try {
        $tz = new DateTimeZone('America/Maceio');
        $now = new DateTimeImmutable('now', $tz);
    } catch (Throwable $e) {
        $now = new DateTimeImmutable('now');
    }

    $weekdays = [
        0 => 'domingo',
        1 => 'segunda-feira',
        2 => 'terça-feira',
        3 => 'quarta-feira',
        4 => 'quinta-feira',
        5 => 'sexta-feira',
        6 => 'sábado',
    ];
    $months = [
        1 => 'janeiro', 2 => 'fevereiro', 3 => 'março', 4 => 'abril',
        5 => 'maio', 6 => 'junho', 7 => 'julho', 8 => 'agosto',
        9 => 'setembro', 10 => 'outubro', 11 => 'novembro', 12 => 'dezembro',
    ];

    $dow = $weekdays[(int) $now->format('w')] ?? '';
    $day = (int) $now->format('j');
    $month = $months[(int) $now->format('n')] ?? '';
    $year = $now->format('Y');
    $iso = $now->format('Y-m-d');
    $hm = $now->format('H:i');

    $wNum = (int) $now->format('N');
    $hour = (int) $now->format('G');
    $inHours = ($wNum >= 1 && $wNum <= 5 && $hour >= 9 && $hour < 18);
    $hoursNote = $inHours
        ? 'Sim (dentro do horário comercial: segunda a sexta, 09h às 18h).'
        : 'Não (fora do horário comercial: segunda a sexta, 09h às 18h; o advogado responde em até 24h em dias úteis).';

    return "\n\n• CURRENT DATE & TIME CONTEXT (Brazil — Aracaju/SE, UTC-3):\n"
        . sprintf(" - Today is %s, %d de %s de %s (%s), current local time %s.\n", $dow, $day, $month, $year, $iso, $hm)
        . ' - Office currently in business hours: ' . $hoursNote;
}

// Explicit finish/handoff action (works even if chat wasn't yet finalized by tag)
if ($action === 'finish') {
    $pdo = lawra_pdo();
    if (empty($storedMessages)) {
        $existing = lawra_get_conversation($pdo, $sessionId);
        if (!$existing || empty($existing['messages'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Nenhuma mensagem para registrar.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $storedMessages = $existing['messages'];
    }

    $finishFields = ['status' => 'completed'];
    for ($i = count($storedMessages) - 1; $i >= 0; $i--) {
        if (($storedMessages[$i]['role'] ?? '') !== 'model') {
            continue;
        }
        $extracted = lawra_extract_fields_from_text((string) ($storedMessages[$i]['text'] ?? ''));
        if (!empty($extracted)) {
            foreach ($extracted as $k => $v) {
                $finishFields[$k] = $v;
            }
            if (count($extracted) >= 3) {
                break;
            }
        }
    }

    $conv = lawra_upsert_conversation($pdo, $sessionId, $storedMessages, $finishFields);
    $notified = false;
    if (empty($conv['notified_at'])) {
        $notif = lawra_send_notification($conv, $config);
        $notified = $notif['sent'];
        if ($notified) {
            $conv = lawra_upsert_conversation($pdo, $sessionId, $storedMessages, [
                'status' => 'completed',
                'notified_at' => gmdate('c'),
            ]);
        } else {
            error_log('[Lawra Notify Error] session=' . $sessionId . ' err=' . ($notif['error'] ?? 'unknown'));
        }
    } else {
        $notified = true;
    }

    echo json_encode([
        'ok' => true,
        'session_id' => $sessionId,
        'completed' => true,
        'notified' => $notified,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if (empty($storedMessages)) {
    http_response_code(400);
    echo json_encode(['error' => 'Mensagem vazia.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$apiKey = trim((string) ($config['GEMINI_API_KEY'] ?? getenv('GEMINI_API_KEY') ?: ''));
if ($apiKey === '' || $apiKey === 'COLE_SUA_CHAVE_GEMINI_AQUI') {
    http_response_code(503);
    echo json_encode([
        'configured' => false,
        'session_id' => $sessionId,
        'error' => 'Lawra AI temporariamente indisponível (aguardando configuração no servidor).',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// Per-IP sliding window rate limit (25 requests / 10 min)
$ip = preg_replace('/[^a-zA-Z0-9_.:-]/', '_', $_SERVER['REMOTE_ADDR'] ?? 'unknown');
$rateFile = sys_get_temp_dir() . '/lawra_rl_' . md5($ip) . '.json';
$now = time();
$window = 600;
$maxReq = 25;
$hits = [];
if (file_exists($rateFile)) {
    $decoded = json_decode((string) file_get_contents($rateFile), true);
    if (is_array($decoded)) {
        $hits = array_values(array_filter($decoded, static fn($ts) => is_int($ts) && ($now - $ts) < $window));
    }
}
if (count($hits) >= $maxReq) {
    http_response_code(429);
    echo json_encode(['error' => 'Muitas mensagens em sequência. Aguarde alguns minutos ou utilize o WhatsApp.'], JSON_UNESCAPED_UNICODE);
    exit;
}
$hits[] = $now;
@file_put_contents($rateFile, json_encode($hits));

$contents = [];
foreach (array_slice($storedMessages, -24) as $msg) {
    $contents[] = [
        'role' => $msg['role'],
        'parts' => [['text' => $msg['text']]],
    ];
}

$promptPath = __DIR__ . '/prompt.txt';
$systemPrompt = (file_exists($promptPath)
    ? trim((string) file_get_contents($promptPath))
    : 'Você é Lawra, assistente virtual inicial do escritório Charlie Fonseca Advocacia (OAB/SE 8.594).')
    . lawra_build_datetime_context();

$model = trim((string) ($config['GEMINI_MODEL'] ?? 'gemini-3-flash-preview'));
$endpoint = sprintf(
    'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s',
    rawurlencode($model),
    rawurlencode($apiKey)
);

$body = json_encode([
    'system_instruction' => [
        'parts' => [['text' => $systemPrompt]],
    ],
    'contents' => $contents,
    'generationConfig' => [
        'temperature' => 0.4,
        'maxOutputTokens' => 2048,
    ],
], JSON_UNESCAPED_UNICODE);

$ch = curl_init($endpoint);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
    CURLOPT_POSTFIELDS => $body,
    CURLOPT_TIMEOUT => 25,
]);

$response = curl_exec($ch);
$httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlErr = curl_error($ch);
curl_close($ch);

if ($response === false || $httpCode >= 400) {
    http_response_code(502);
    echo json_encode([
        'error' => 'Não foi possível obter resposta do modelo no momento.',
        'status' => $httpCode ?: 502,
        'detail' => $curlErr ?: null,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$data = json_decode($response, true);
$parts = $data['candidates'][0]['content']['parts'] ?? [];
$replyParts = [];
foreach ($parts as $p) {
    if (isset($p['text']) && is_string($p['text'])) {
        $replyParts[] = $p['text'];
    }
}
$rawReply = trim(implode("\n", $replyParts));

if ($rawReply === '') {
    http_response_code(502);
    echo json_encode(['error' => 'Resposta vazia do modelo.'], JSON_UNESCAPED_UNICODE);
    exit;
}

// Parse optional machine-readable completion tag and fallback implicit completion detector
$marker = lawra_parse_completion_marker($rawReply);
$cleanReply = $marker['clean_reply'];
$completed = $marker['matched'];
$structuredFields = $marker['fields'];

if (empty($structuredFields)) {
    $implicitFields = lawra_detect_implicit_completion($storedMessages, $cleanReply);
    if ($implicitFields !== null) {
        $completed = true;
        $structuredFields = $implicitFields;
    } elseif ($completed) {
        $fallbackExtracted = lawra_extract_fields_from_text($cleanReply);
        if (!empty($fallbackExtracted)) {
            $structuredFields = $fallbackExtracted;
        }
        $structuredFields['status'] = 'completed';
    }
}

$storedMessages[] = [
    'role' => 'model',
    'text' => $cleanReply,
    'ts' => gmdate('c'),
];

$pdo = lawra_pdo();
$conv = lawra_upsert_conversation($pdo, $sessionId, $storedMessages, $structuredFields);

$notified = !empty($conv['notified_at']);
if ($completed && empty($conv['notified_at'])) {
    $notif = lawra_send_notification($conv, $config);
    if ($notif['sent']) {
        $notified = true;
        lawra_upsert_conversation($pdo, $sessionId, $storedMessages, [
            'notified_at' => gmdate('c'),
        ]);
    } else {
        error_log('[Lawra Notify Error] session=' . $sessionId . ' err=' . ($notif['error'] ?? 'unknown'));
    }
}

echo json_encode([
    'configured' => true,
    'session_id' => $sessionId,
    'reply' => $cleanReply,
    'completed' => $completed,
    'notified' => $notified,
], JSON_UNESCAPED_UNICODE);
