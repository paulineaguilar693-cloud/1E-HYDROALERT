<<<<<<< HEAD
<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
app_start_session();

function setup_escape(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

$error = '';
$complete = false;
$setupToken = '';
try {
    $setupToken = app_config()['admin_setup_token'];
    $count = (int) app_db()->query('SELECT COUNT(*) FROM admins')->fetchColumn();
    if ($count > 0) {
        http_response_code(410);
        $error = 'Administrator setup is already complete.';
    } elseif ($setupToken === '') {
        http_response_code(503);
        $error = 'Set HA_ADMIN_SETUP_TOKEN or admin_setup_token in config.local.php before using setup.';
    } elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $csrf = (string) ($_POST['csrf_token'] ?? '');
        if ($csrf === '' || !hash_equals($_SESSION['csrf_token'], $csrf)) {
            http_response_code(403);
            $error = 'The form security token expired. Refresh and try again.';
        } elseif (!hash_equals($setupToken, (string) ($_POST['setup_token'] ?? ''))) {
            http_response_code(403);
            $error = 'The one-time setup token is incorrect.';
        } else {
            $username = trim((string) ($_POST['username'] ?? ''));
            $password = (string) ($_POST['password'] ?? '');
            if (!preg_match('/^[A-Za-z0-9._-]{3,80}$/D', $username)) {
                $error = 'Use a username with 3-80 letters, numbers, dots, underscores, or hyphens.';
            } elseif (strlen($password) < 12) {
                $error = 'Choose a password with at least 12 characters.';
            } else {
                $statement = app_db()->prepare('INSERT INTO admins (username, password_hash) VALUES (:username, :password_hash)');
                $statement->execute([
                    'username' => $username,
                    'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                ]);
                $complete = true;
            }
        }
    } elseif ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        http_response_code(405);
        $error = 'Method not allowed.';
    }
} catch (PDOException $exception) {
    error_log('Hydro-Alert admin setup database error: ' . $exception->getMessage());
    http_response_code(500);
    $error = 'Administrator setup failed. Check the PHP/MySQL configuration and server logs.';
} catch (RuntimeException $exception) {
    error_log('Hydro-Alert admin setup configuration error: ' . $exception->getMessage());
    http_response_code(503);
    $error = 'Administrator setup is unavailable. Check the PHP/MySQL configuration.';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hydro-Alert administrator setup</title>
  <style>
    body{margin:0;padding:24px;background:#f3f7f8;color:#19313f;font:16px/1.5 Arial,sans-serif}
    main{max-width:480px;margin:6vh auto;padding:24px;background:#fff;border:1px solid #d8e2e5;border-radius:14px}
    h1{font-size:23px;margin-top:0}label{display:block;margin:12px 0 4px;color:#52666e;font-size:14px}
    input{box-sizing:border-box;width:100%;padding:11px;border:1px solid #d6e0e4;border-radius:8px;font:inherit}
    button{margin-top:16px;padding:10px 15px;border:0;border-radius:8px;background:#167d8d;color:#fff;font:inherit;font-weight:bold}
    .error{padding:10px;background:#fff0f1;border-radius:8px;color:#a52d38}.success{padding:10px;background:#edf7f0;border-radius:8px;color:#25663b}
  </style>
</head>
<body>
<main>
  <h1>Hydro-Alert administrator setup</h1>
  <?php if ($complete): ?>
    <p class="success">Administrator created. Remove the one-time setup token from the server configuration, then sign in.</p>
    <p><a href="admin_login.php">Go to administrator sign in</a></p>
  <?php elseif ($error !== ''): ?>
    <p class="error"><?= setup_escape($error) ?></p>
  <?php else: ?>
    <p>Create the first administrator. This page is disabled after an account is created.</p>
    <form method="post" autocomplete="off">
      <input type="hidden" name="csrf_token" value="<?= setup_escape($_SESSION['csrf_token']) ?>">
      <label for="setup_token">One-time setup token</label>
      <input id="setup_token" name="setup_token" type="password" required autocomplete="off">
      <label for="username">Administrator username</label>
      <input id="username" name="username" maxlength="80" required autocomplete="username">
      <label for="password">Password (at least 12 characters)</label>
      <input id="password" name="password" type="password" minlength="12" required autocomplete="new-password">
      <button type="submit">Create administrator</button>
    </form>
  <?php endif; ?>
</main>
</body>
</html>
=======
<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
app_start_session();

function setup_escape(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

$error = '';
$complete = false;
$setupToken = '';
try {
    $setupToken = app_config()['admin_setup_token'];
    $count = (int) app_db()->query('SELECT COUNT(*) FROM admins')->fetchColumn();
    if ($count > 0) {
        http_response_code(410);
        $error = 'Administrator setup is already complete.';
    } elseif ($setupToken === '') {
        http_response_code(503);
        $error = 'Set HA_ADMIN_SETUP_TOKEN or admin_setup_token in config.local.php before using setup.';
    } elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $csrf = (string) ($_POST['csrf_token'] ?? '');
        if ($csrf === '' || !hash_equals($_SESSION['csrf_token'], $csrf)) {
            http_response_code(403);
            $error = 'The form security token expired. Refresh and try again.';
        } elseif (!hash_equals($setupToken, (string) ($_POST['setup_token'] ?? ''))) {
            http_response_code(403);
            $error = 'The one-time setup token is incorrect.';
        } else {
            $username = trim((string) ($_POST['username'] ?? ''));
            $password = (string) ($_POST['password'] ?? '');
            if (!preg_match('/^[A-Za-z0-9._-]{3,80}$/D', $username)) {
                $error = 'Use a username with 3-80 letters, numbers, dots, underscores, or hyphens.';
            } elseif (strlen($password) < 12) {
                $error = 'Choose a password with at least 12 characters.';
            } else {
                $statement = app_db()->prepare('INSERT INTO admins (username, password_hash) VALUES (:username, :password_hash)');
                $statement->execute([
                    'username' => $username,
                    'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                ]);
                $complete = true;
            }
        }
    } elseif ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        http_response_code(405);
        $error = 'Method not allowed.';
    }
} catch (PDOException $exception) {
    error_log('Hydro-Alert admin setup database error: ' . $exception->getMessage());
    http_response_code(500);
    $error = 'Administrator setup failed. Check the PHP/MySQL configuration and server logs.';
} catch (RuntimeException $exception) {
    error_log('Hydro-Alert admin setup configuration error: ' . $exception->getMessage());
    http_response_code(503);
    $error = 'Administrator setup is unavailable. Check the PHP/MySQL configuration.';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hydro-Alert administrator setup</title>
  <style>
    body{margin:0;padding:24px;background:#f3f7f8;color:#19313f;font:16px/1.5 Arial,sans-serif}
    main{max-width:480px;margin:6vh auto;padding:24px;background:#fff;border:1px solid #d8e2e5;border-radius:14px}
    h1{font-size:23px;margin-top:0}label{display:block;margin:12px 0 4px;color:#52666e;font-size:14px}
    input{box-sizing:border-box;width:100%;padding:11px;border:1px solid #d6e0e4;border-radius:8px;font:inherit}
    button{margin-top:16px;padding:10px 15px;border:0;border-radius:8px;background:#167d8d;color:#fff;font:inherit;font-weight:bold}
    .error{padding:10px;background:#fff0f1;border-radius:8px;color:#a52d38}.success{padding:10px;background:#edf7f0;border-radius:8px;color:#25663b}
  </style>
</head>
<body>
<main>
  <h1>Hydro-Alert administrator setup</h1>
  <?php if ($complete): ?>
    <p class="success">Administrator created. Remove the one-time setup token from the server configuration, then sign in.</p>
    <p><a href="admin_login.php">Go to administrator sign in</a></p>
  <?php elseif ($error !== ''): ?>
    <p class="error"><?= setup_escape($error) ?></p>
  <?php else: ?>
    <p>Create the first administrator. This page is disabled after an account is created.</p>
    <form method="post" autocomplete="off">
      <input type="hidden" name="csrf_token" value="<?= setup_escape($_SESSION['csrf_token']) ?>">
      <label for="setup_token">One-time setup token</label>
      <input id="setup_token" name="setup_token" type="password" required autocomplete="off">
      <label for="username">Administrator username</label>
      <input id="username" name="username" maxlength="80" required autocomplete="username">
      <label for="password">Password (at least 12 characters)</label>
      <input id="password" name="password" type="password" minlength="12" required autocomplete="new-password">
      <button type="submit">Create administrator</button>
    </form>
  <?php endif; ?>
</main>
</body>
</html>
>>>>>>> 57b844be6da4e12c941b4e0bc9c91c6c48d4bc56
