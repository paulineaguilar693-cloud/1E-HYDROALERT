<<<<<<< HEAD
<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
app_start_session();

function login_escape(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

if (!empty($_SESSION['admin_id'])) {
    header('Location: index.html');
    exit;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $csrf = (string) ($_POST['csrf_token'] ?? '');
    $now = time();
    $lockedUntil = (int) ($_SESSION['admin_login_locked_until'] ?? 0);
    if ($lockedUntil > $now) {
        $error = 'Too many unsuccessful attempts. Try again later.';
    } elseif ($csrf === '' || !hash_equals($_SESSION['csrf_token'], $csrf)) {
        http_response_code(403);
        $error = 'The form security token expired. Refresh and try again.';
    } else {
        $username = trim((string) ($_POST['username'] ?? ''));
        $password = (string) ($_POST['password'] ?? '');
        try {
            $statement = app_db()->prepare('SELECT id, username, password_hash FROM admins WHERE username = :username LIMIT 1');
            $statement->execute(['username' => $username]);
            $admin = $statement->fetch();
            if ($admin && password_verify($password, $admin['password_hash'])) {
                session_regenerate_id(true);
                $_SESSION['admin_id'] = (int) $admin['id'];
                $_SESSION['admin_username'] = $admin['username'];
                $_SESSION['admin_login_attempts'] = 0;
                $_SESSION['admin_login_locked_until'] = 0;
                $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
                header('Location: index.html');
                exit;
            }
            $attempts = (int) ($_SESSION['admin_login_attempts'] ?? 0) + 1;
            $_SESSION['admin_login_attempts'] = $attempts >= 5 ? 0 : $attempts;
            if ($attempts >= 5) {
                $_SESSION['admin_login_locked_until'] = $now + 900;
            }
            $error = 'The username or password is incorrect.';
        } catch (PDOException $exception) {
            error_log('Hydro-Alert administrator login database error: ' . $exception->getMessage());
            http_response_code(503);
            $error = 'Administrator sign-in is unavailable. Check the PHP/MySQL configuration.';
        } catch (RuntimeException $exception) {
            error_log('Hydro-Alert administrator login configuration error: ' . $exception->getMessage());
            http_response_code(503);
            $error = 'Administrator sign-in is unavailable. Check the PHP/MySQL configuration.';
        }
    }
} elseif ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    $error = 'Method not allowed.';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hydro-Alert administrator sign in</title>
  <style>
    body{margin:0;padding:24px;background:#f3f7f8;color:#19313f;font:16px/1.5 Arial,sans-serif}
    main{max-width:440px;margin:8vh auto;padding:24px;background:#fff;border:1px solid #d8e2e5;border-radius:14px}
    h1{font-size:23px;margin-top:0}label{display:block;margin:12px 0 4px;color:#52666e;font-size:14px}
    input{box-sizing:border-box;width:100%;padding:11px;border:1px solid #d6e0e4;border-radius:8px;font:inherit}
    button{margin-top:16px;padding:10px 15px;border:0;border-radius:8px;background:#167d8d;color:#fff;font:inherit;font-weight:bold}
    .error{padding:10px;background:#fff0f1;border-radius:8px;color:#a52d38}
  </style>
</head>
<body>
<main>
  <h1>Administrator sign in</h1>
  <p>Sign in here to manage per-barangay sensor stations. Public flood readings remain viewable without this sign-in.</p>
  <?php if ($error !== ''): ?><p class="error"><?= login_escape($error) ?></p><?php endif; ?>
  <form method="post" autocomplete="on">
    <input type="hidden" name="csrf_token" value="<?= login_escape($_SESSION['csrf_token']) ?>">
    <label for="username">Username</label>
    <input id="username" name="username" maxlength="80" required autocomplete="username">
    <label for="password">Password</label>
    <input id="password" name="password" type="password" required autocomplete="current-password">
    <button type="submit">Sign in</button>
  </form>
  <p><a href="index.html">Return to Hydro-Alert</a></p>
</main>
</body>
</html>
=======
<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
app_start_session();

function login_escape(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

if (!empty($_SESSION['admin_id'])) {
    header('Location: index.html');
    exit;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $csrf = (string) ($_POST['csrf_token'] ?? '');
    $now = time();
    $lockedUntil = (int) ($_SESSION['admin_login_locked_until'] ?? 0);
    if ($lockedUntil > $now) {
        $error = 'Too many unsuccessful attempts. Try again later.';
    } elseif ($csrf === '' || !hash_equals($_SESSION['csrf_token'], $csrf)) {
        http_response_code(403);
        $error = 'The form security token expired. Refresh and try again.';
    } else {
        $username = trim((string) ($_POST['username'] ?? ''));
        $password = (string) ($_POST['password'] ?? '');
        try {
            $statement = app_db()->prepare('SELECT id, username, password_hash FROM admins WHERE username = :username LIMIT 1');
            $statement->execute(['username' => $username]);
            $admin = $statement->fetch();
            if ($admin && password_verify($password, $admin['password_hash'])) {
                session_regenerate_id(true);
                $_SESSION['admin_id'] = (int) $admin['id'];
                $_SESSION['admin_username'] = $admin['username'];
                $_SESSION['admin_login_attempts'] = 0;
                $_SESSION['admin_login_locked_until'] = 0;
                $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
                header('Location: index.html');
                exit;
            }
            $attempts = (int) ($_SESSION['admin_login_attempts'] ?? 0) + 1;
            $_SESSION['admin_login_attempts'] = $attempts >= 5 ? 0 : $attempts;
            if ($attempts >= 5) {
                $_SESSION['admin_login_locked_until'] = $now + 900;
            }
            $error = 'The username or password is incorrect.';
        } catch (PDOException $exception) {
            error_log('Hydro-Alert administrator login database error: ' . $exception->getMessage());
            http_response_code(503);
            $error = 'Administrator sign-in is unavailable. Check the PHP/MySQL configuration.';
        } catch (RuntimeException $exception) {
            error_log('Hydro-Alert administrator login configuration error: ' . $exception->getMessage());
            http_response_code(503);
            $error = 'Administrator sign-in is unavailable. Check the PHP/MySQL configuration.';
        }
    }
} elseif ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    $error = 'Method not allowed.';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hydro-Alert administrator sign in</title>
  <style>
    body{margin:0;padding:24px;background:#f3f7f8;color:#19313f;font:16px/1.5 Arial,sans-serif}
    main{max-width:440px;margin:8vh auto;padding:24px;background:#fff;border:1px solid #d8e2e5;border-radius:14px}
    h1{font-size:23px;margin-top:0}label{display:block;margin:12px 0 4px;color:#52666e;font-size:14px}
    input{box-sizing:border-box;width:100%;padding:11px;border:1px solid #d6e0e4;border-radius:8px;font:inherit}
    button{margin-top:16px;padding:10px 15px;border:0;border-radius:8px;background:#167d8d;color:#fff;font:inherit;font-weight:bold}
    .error{padding:10px;background:#fff0f1;border-radius:8px;color:#a52d38}
  </style>
</head>
<body>
<main>
  <h1>Administrator sign in</h1>
  <p>Sign in here to manage per-barangay sensor stations. Public flood readings remain viewable without this sign-in.</p>
  <?php if ($error !== ''): ?><p class="error"><?= login_escape($error) ?></p><?php endif; ?>
  <form method="post" autocomplete="on">
    <input type="hidden" name="csrf_token" value="<?= login_escape($_SESSION['csrf_token']) ?>">
    <label for="username">Username</label>
    <input id="username" name="username" maxlength="80" required autocomplete="username">
    <label for="password">Password</label>
    <input id="password" name="password" type="password" required autocomplete="current-password">
    <button type="submit">Sign in</button>
  </form>
  <p><a href="index.html">Return to Hydro-Alert</a></p>
</main>
</body>
</html>
>>>>>>> 57b844be6da4e12c941b4e0bc9c91c6c48d4bc56
