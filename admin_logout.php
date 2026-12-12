<<<<<<< HEAD
<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
app_start_session();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit('Method not allowed.');
}

require_admin();
require_csrf();
$_SESSION = [];
$params = session_get_cookie_params();
setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
session_destroy();
header('Location: admin_login.php');
exit;
=======
<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
app_start_session();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit('Method not allowed.');
}

require_admin();
require_csrf();
$_SESSION = [];
$params = session_get_cookie_params();
setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
session_destroy();
header('Location: admin_login.php');
exit;
>>>>>>> 57b844be6da4e12c941b4e0bc9c91c6c48d4bc56
