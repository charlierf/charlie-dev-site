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

$rawMessages = is_array($payload['messages'] ?? null) ? array_slice($payload['messages'], -18) : [];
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

// Explicit finish/handoff action (works even if chat wasn't yet finalized by tag)
if ($action === 'finish') {
    if (empty($storedMessages)) {
        $existing = lawra_get_conversation(lawra_pdo(), $sessionId);
        if (!$existing || empty($existing['messages'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Nenhuma mensagem para registrar.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $storedMessages = $existing['messages'];
    }

    $pdo = lawra_pdo();
    $conv = lawra_upsert_conversation($pdo, $sessionId, $storedMessages, ['status' => 'completed']);
    $notified = false;
    if (empty($conv['notified_at'])) {
        $notif = lawra_send_notification($conv, $config);
        $notified = $notif['sent'];
        if ($notified) {
            $conv = lawra_upsert_conversation($pdo, $sessionId, $storedMessages, [
                'status' => 'completed',
                'notified_at' => gmdate('c'),
            ]);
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
        'error' => 'Lawra AI aguardando configuração da chave Gemini em adv/api/config.php.',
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
foreach (array_slice($storedMessages, -12) as $msg) {
    $contents[] = [
        'role' => $msg['role'],
        'parts' => [['text' => $msg['text']]],
    ];
}

$promptPath = __DIR__ . '/prompt.txt';
$systemPrompt = file_exists($promptPath)
    ? trim((string) file_get_contents($promptPath))
    : 'Você é Lawra, assistente virtual inicial do escritório Charlie Fonseca Advocacia (OAB/SE 8.594).';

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
        'maxOutputTokens' => 900,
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

// Parse optional machine-readable completion tag and strip it before returning to browser
$completed = false;
$structuredFields = [];
$cleanReply = $rawReply;
if (preg_match('/<!--LAWRA_COMPLETE:(\{.*?\})-->/s', $rawReply, $matches)) {
    $parsed = json_decode($matches[1], true);
    $cleanReply = trim((string) preg_replace('/<!--LAWRA_COMPLETE:\{.*?\}-->/s', '', $rawReply));
    if (is_array($parsed)) {
        $completed = true;
        $structuredFields = [
            'status' => 'completed',
            'client_name' => trim((string) ($parsed['client_name'] ?? '')),
            'contacts' => trim((string) ($parsed['contacts'] ?? '')),
            'location' => trim((string) ($parsed['location'] ?? '')),
            'area_of_law' => trim((string) ($parsed['area_of_law'] ?? '')),
            'responsible_attorney' => trim((string) ($parsed['responsible_attorney'] ?? 'Charlie Fonseca')),
            'case_summary' => trim((string) ($parsed['case_summary'] ?? '')),
            'viability_assessment' => trim((string) ($parsed['viability_assessment'] ?? '')),
        ];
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
    }
}

echo json_encode([
    'configured' => true,
    'session_id' => $sessionId,
    'model' => $model,
    'reply' => $cleanReply,
    'completed' => $completed,
    'notified' => $notified,
], JSON_UNESCAPED_UNICODE);
