<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');

$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath) ? require $configPath : [];

$adminPass = trim((string) ($config['ADMIN_PASSWORD'] ?? getenv('LAWRA_ADMIN_PASSWORD') ?: ''));
$adminHash = trim((string) ($config['ADMIN_PASSWORD_HASH'] ?? ''));

$isConfigured = ($adminHash !== '') || ($adminPass !== '' && $adminPass !== 'DEFINA_UMA_SENHA_FORTE_AQUI');
if (!$isConfigured) {
    http_response_code(503);
    echo json_encode([
        'configured' => false,
        'error' => 'Painel admin aguardando definição de ADMIN_PASSWORD em adv/api/config.php.',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

ini_set('session.use_strict_mode', '1');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();

$action = (string) ($_GET['action'] ?? 'me');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($action === 'me') {
    echo json_encode([
        'configured' => true,
        'authenticated' => !empty($_SESSION['lawra_admin_auth']),
    ]);
    exit;
}

if ($action === 'logout' && $method === 'POST') {
    $_SESSION = [];
    session_destroy();
    echo json_encode(['ok' => true]);
    exit;
}

if ($action === 'login' && $method === 'POST') {
    // Rate limit failed login attempts per IP
    $ip = preg_replace('/[^a-zA-Z0-9_.:-]/', '_', $_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $rlFile = sys_get_temp_dir() . '/lawra_admin_rl_' . md5($ip) . '.json';
    $now = time();
    $attempts = [];
    if (file_exists($rlFile)) {
        $decoded = json_decode((string) file_get_contents($rlFile), true);
        if (is_array($decoded)) {
            $attempts = array_values(array_filter($decoded, static fn($ts) => is_int($ts) && ($now - $ts) < 900));
        }
    }
    if (count($attempts) >= 8) {
        http_response_code(429);
        echo json_encode(['error' => 'Muitas tentativas. Aguarde 15 minutos.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $payload = json_decode((string) file_get_contents('php://input'), true);
    $password = (string) ($payload['password'] ?? '');

    $valid = false;
    if ($adminHash !== '') {
        $valid = password_verify($password, $adminHash);
    } elseif ($adminPass !== '') {
        $valid = hash_equals($adminPass, $password);
    }

    if (!$valid) {
        $attempts[] = $now;
        @file_put_contents($rlFile, json_encode($attempts));
        http_response_code(401);
        echo json_encode(['error' => 'Senha inválida.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    @unlink($rlFile);
    session_regenerate_id(true);
    $_SESSION['lawra_admin_auth'] = true;
    echo json_encode(['ok' => true, 'authenticated' => true]);
    exit;
}

// All actions below require authenticated session
if (empty($_SESSION['lawra_admin_auth'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Não autenticado.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$pdo = lawra_pdo();

if ($action === 'list' && $method === 'GET') {
    $rows = $pdo->query('SELECT * FROM conversations ORDER BY updated_at DESC LIMIT 250')->fetchAll();
    $items = [];
    $counts = ['total' => 0, 'completed' => 0, 'active' => 0, 'archived' => 0];
    foreach ($rows as $row) {
        $row['messages'] = json_decode((string) $row['messages_json'], true) ?: [];
        unset($row['messages_json']);
        $items[] = $row;
        $counts['total']++;
        $st = $row['status'] ?? 'active';
        if (isset($counts[$st])) {
            $counts[$st]++;
        }
    }
    echo json_encode(['items' => $items, 'counts' => $counts], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'test-email' && $method === 'POST') {
    $result = lawra_send_test_email($config);
    echo json_encode($result, JSON_UNESCAPED_UNICODE);
    exit;
}

$payload = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($payload) || empty($payload['id'])) {
    http_response_code(400);
    echo json_encode(['error' => 'ID inválido.'], JSON_UNESCAPED_UNICODE);
    exit;
}
$id = lawra_normalize_session_id((string) $payload['id']);

if ($action === 'status' && $method === 'POST') {
    $status = (string) ($payload['status'] ?? 'active');
    if (!in_array($status, ['active', 'completed', 'archived'], true)) {
        http_response_code(400);
        echo json_encode(['error' => 'Status inválido.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $stmt = $pdo->prepare('UPDATE conversations SET status = :status, updated_at = :updated_at WHERE id = :id');
    $stmt->execute([':status' => $status, ':updated_at' => gmdate('c'), ':id' => $id]);
    echo json_encode(['ok' => true]);
    exit;
}

if ($action === 'notify' && $method === 'POST') {
    $conv = lawra_get_conversation($pdo, $id);
    if (!$conv) {
        http_response_code(404);
        echo json_encode(['error' => 'Conversa não encontrada.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $notif = lawra_send_notification($conv, $config);
    if ($notif['sent']) {
        $stmt = $pdo->prepare('UPDATE conversations SET notified_at = :notified_at WHERE id = :id');
        $stmt->execute([':notified_at' => gmdate('c'), ':id' => $id]);
    }
    echo json_encode(['ok' => $notif['sent'], 'channel' => $notif['channel'], 'error' => $notif['error']], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'delete' && $method === 'POST') {
    $stmt = $pdo->prepare('DELETE FROM conversations WHERE id = :id');
    $stmt->execute([':id' => $id]);
    echo json_encode(['ok' => true]);
    exit;
}

http_response_code(400);
echo json_encode(['error' => 'Ação desconhecida.'], JSON_UNESCAPED_UNICODE);
