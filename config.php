<<<<<<< HEAD
<?php
declare(strict_types=1);

function app_config(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }

    $localPath = __DIR__ . '/config.local.php';
    $local = is_file($localPath) ? require $localPath : [];
    if (!is_array($local)) {
        throw new RuntimeException('The local configuration must return an array.');
    }

    $value = static function (string $key, string $environment, string $default = '') use ($local): string {
        if (array_key_exists($key, $local)) {
            return (string) $local[$key];
        }
        $environmentValue = getenv($environment);
        return $environmentValue === false ? $default : $environmentValue;
    };

    $host = $value('db_host', 'HA_DB_HOST');
    $database = $value('db_name', 'HA_DB_NAME');
    $username = $value('db_user', 'HA_DB_USER');
    if ($host === '' || $database === '' || $username === '') {
        throw new RuntimeException('Configure the Hydro-Alert MySQL connection in config.local.php or server environment variables.');
    }

    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $host, $database);
    try {
        $pdo = new PDO($dsn, $username, $value('db_password', 'HA_DB_PASSWORD'), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $error) {
        throw new RuntimeException('Could not connect to the configured MySQL database.', 0, $error);
    }

    $config = [
        'pdo' => $pdo,
        'admin_setup_token' => $value('admin_setup_token', 'HA_ADMIN_SETUP_TOKEN'),
    ];
    return $config;
}

function app_db(): PDO
{
    return app_config()['pdo'];
}
=======
<?php
declare(strict_types=1);

function app_config(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }

    $localPath = __DIR__ . '/config.local.php';
    $local = is_file($localPath) ? require $localPath : [];
    if (!is_array($local)) {
        throw new RuntimeException('The local configuration must return an array.');
    }

    $value = static function (string $key, string $environment, string $default = '') use ($local): string {
        if (array_key_exists($key, $local)) {
            return (string) $local[$key];
        }
        $environmentValue = getenv($environment);
        return $environmentValue === false ? $default : $environmentValue;
    };

    $host = $value('db_host', 'HA_DB_HOST');
    $database = $value('db_name', 'HA_DB_NAME');
    $username = $value('db_user', 'HA_DB_USER');
    if ($host === '' || $database === '' || $username === '') {
        throw new RuntimeException('Configure the Hydro-Alert MySQL connection in config.local.php or server environment variables.');
    }

    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $host, $database);
    try {
        $pdo = new PDO($dsn, $username, $value('db_password', 'HA_DB_PASSWORD'), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $error) {
        throw new RuntimeException('Could not connect to the configured MySQL database.', 0, $error);
    }

    $config = [
        'pdo' => $pdo,
        'admin_setup_token' => $value('admin_setup_token', 'HA_ADMIN_SETUP_TOKEN'),
    ];
    return $config;
}

function app_db(): PDO
{
    return app_config()['pdo'];
}
>>>>>>> 57b844be6da4e12c941b4e0bc9c91c6c48d4bc56
