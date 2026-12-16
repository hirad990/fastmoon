<?php
declare(strict_types=1);

$config = require dirname(__DIR__) . '/config.runtime.php';
$url = (string)($config['database']['url'] ?? '');
if ($url === '') { fwrite(STDERR, "DATABASE_URL is required for the Render deployment.\n"); exit(1); }
$parts = parse_url($url);
if (!$parts || !in_array(strtolower((string)($parts['scheme'] ?? '')), ['postgres', 'postgresql'], true)) { fwrite(STDERR, "DATABASE_URL must be a PostgreSQL URL.\n"); exit(1); }
$query = [];
parse_str((string)($parts['query'] ?? ''), $query);
$sslMode = (string)($query['sslmode'] ?? 'prefer');
if (!in_array($sslMode, ['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'], true)) $sslMode = 'prefer';
$dsn = sprintf('pgsql:host=%s;port=%d;dbname=%s;sslmode=%s', $parts['host'] ?? 'localhost', (int)($parts['port'] ?? 5432), ltrim((string)($parts['path'] ?? ''), '/'), $sslMode);
$pdo = null;
$lastError = null;
for ($attempt = 1; $attempt <= 12; $attempt++) {
    try {
        $pdo = new PDO($dsn, rawurldecode((string)($parts['user'] ?? '')), rawurldecode((string)($parts['pass'] ?? '')), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        break;
    } catch (Throwable $e) {
        $lastError = $e;
        sleep(5);
    }
}
if (!$pdo) { fwrite(STDERR, 'Could not connect to PostgreSQL: ' . ($lastError ? $lastError->getMessage() : 'unknown error') . "\n"); exit(1); }
$pdo->exec("SET TIME ZONE 'UTC'");
$sql = file_get_contents(__DIR__ . '/schema.postgres.sql');
if ($sql === false) { fwrite(STDERR, "PostgreSQL schema file missing.\n"); exit(1); }
$sql = preg_replace('/^\s*--.*$/m', '', $sql) ?? $sql;
$statements = array_filter(array_map('trim', explode(';', $sql)));
$pdo->beginTransaction();
try {
    foreach ($statements as $statement) $pdo->exec($statement);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    fwrite(STDERR, 'Database migration failed: ' . $e->getMessage() . "\n");
    exit(1);
}
echo "FastMoon PostgreSQL schema is ready.\n";
