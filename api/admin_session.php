<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';
app_start_session();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    json_response(200, [
        'authenticated' => !empty($_SESSION['admin_id']),
        'username' => $_SESSION['admin_username'] ?? null,
        'csrf_token' => $_SESSION['csrf_token'],
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_admin();
    require_csrf();
    $_SESSION = [];
    session_destroy();
    json_response(200, ['authenticated' => false]);
}

header('Allow: GET, POST');
json_response(405, ['error' => 'Method not allowed.']);
