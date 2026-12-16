<?php
declare(strict_types=1);

$configFile = dirname(__DIR__) . '/config.php';
$runtimeConfigFile = dirname(__DIR__) . '/config.runtime.php';
if (is_file($configFile)) {
    $config = require $configFile;
} elseif (is_file($runtimeConfigFile)) {
    $config = require $runtimeConfigFile;
} else {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => ['message' => 'API is not configured.']], JSON_UNESCAPED_UNICODE);
    exit;
}

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, private');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = $config['app']['allowed_origins'] ?? [];
if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Max-Age: 600');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    // Reply with an explicit empty 200 response for browser CORS preflights.
    http_response_code(200);
    header('Content-Length: 0');
    exit;
}

final class ApiException extends RuntimeException {
    public int $httpStatus;
    public function __construct(string $message, int $httpStatus = 400) {
        parent::__construct($message);
        $this->httpStatus = $httpStatus;
    }
}

function sendJson(array $payload, int $status = 200): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function ok(mixed $data, int $status = 200): never { sendJson(['data' => $data, 'error' => null], $status); }
function bad(string $message, int $status = 400): never { throw new ApiException($message, $status); }
function body(): array {
    $raw = file_get_contents('php://input') ?: '';
    if ($raw === '') return [];
    $data = json_decode($raw, true);
    if (!is_array($data)) bad('درخواست JSON معتبر نیست.');
    return $data;
}
function db(): PDO {
    global $config;
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $d = $config['database'];
    try {
        if (!empty($d['url'])) {
            $parts = parse_url((string)$d['url']);
            if (!$parts || !in_array(strtolower((string)($parts['scheme'] ?? '')), ['postgres', 'postgresql'], true)) {
                bad('آدرس PostgreSQL معتبر نیست.', 503);
            }
            $query = [];
            parse_str((string)($parts['query'] ?? ''), $query);
            $sslMode = (string)($query['sslmode'] ?? 'prefer');
            if (!in_array($sslMode, ['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'], true)) $sslMode = 'prefer';
            $dsn = sprintf('pgsql:host=%s;port=%d;dbname=%s;sslmode=%s', $parts['host'] ?? 'localhost', (int)($parts['port'] ?? 5432), ltrim((string)($parts['path'] ?? ''), '/'), $sslMode);
            $pdo = new PDO($dsn, rawurldecode((string)($parts['user'] ?? '')), rawurldecode((string)($parts['pass'] ?? '')), [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
            $pdo->exec("SET TIME ZONE 'UTC'");
        } else {
            $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $d['host'], (int)($d['port'] ?? 3306), $d['name'], $d['charset'] ?? 'utf8mb4');
            $pdo = new PDO($dsn, $d['username'], $d['password'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        }
    } catch (Throwable $e) {
        error_log('[FastMoon DB] ' . $e->getMessage());
        bad('اتصال پایگاه داده برقرار نشد. تنظیمات دیتابیس را بررسی کن.', 503);
    }
    return $pdo;
}
function uuid(): string {
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    $hex = bin2hex($bytes);
    return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-' . substr($hex, 12, 4) . '-' . substr($hex, 16, 4) . '-' . substr($hex, 20);
}
function issueToken(PDO $pdo, string $userId): string {
    global $config;
    $token = rtrim(strtr(base64_encode(random_bytes(36)), '+/', '-_'), '=');
    $hash = hash('sha256', $token);
    $days = max(1, min(90, (int)($config['app']['token_ttl_days'] ?? 30)));
    $expiresAt = gmdate('Y-m-d H:i:s', time() + ($days * 86400));
    $stmt = $pdo->prepare('INSERT INTO api_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)');
    $stmt->execute([$userId, $hash, $expiresAt]);
    return $token;
}
function currentUser(PDO $pdo): ?array {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/^Bearer\s+([A-Za-z0-9_-]{30,})$/i', $header, $match)) return null;
    $stmt = $pdo->prepare('SELECT u.id, u.name, u.email FROM api_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ? AND t.expires_at > CURRENT_TIMESTAMP LIMIT 1');
    $stmt->execute([hash('sha256', $match[1])]);
    return $stmt->fetch() ?: null;
}
function requireUser(PDO $pdo): array {
    $user = currentUser($pdo);
    if (!$user) bad('برای ادامه باید دوباره وارد حساب مدیر شوی.', 401);
    return $user;
}
function ownedExam(PDO $pdo, string $examId, string $ownerId): array {
    $stmt = $pdo->prepare('SELECT * FROM exams WHERE id = ? AND owner_id = ? LIMIT 1');
    $stmt->execute([$examId, $ownerId]);
    $exam = $stmt->fetch();
    if (!$exam) bad('آزمون پیدا نشد یا اجازه دسترسی نداری.', 404);
    return $exam;
}
function jsonArray(?string $value): array {
    if (!$value) return [];
    $decoded = json_decode($value, true);
    return is_array($decoded) ? $decoded : [];
}
function normalizeAnswer(string $value): string {
    $value = mb_strtolower(trim($value), 'UTF-8');
    $value = preg_replace('/\s+/u', ' ', $value) ?? $value;
    return $value;
}
function encryptPhone(string $phone): string {
    global $config;
    $secret = (string)($config['app']['phone_encryption_key'] ?? '');
    if (strlen($secret) < 32 || str_starts_with($secret, 'REPLACE_')) bad('کلید رمزنگاری تلفن در تنظیمات سرور تعریف نشده است.', 503);
    $key = hash('sha256', $secret, true);
    $iv = random_bytes(12);
    $tag = '';
    $cipher = openssl_encrypt($phone, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
    if ($cipher === false) bad('رمزنگاری شماره تلفن انجام نشد.', 500);
    return base64_encode($iv . $tag . $cipher);
}
function decryptPhone(?string $payload): ?string {
    global $config;
    if (!$payload) return null;
    $secret = (string)($config['app']['phone_encryption_key'] ?? '');
    if (strlen($secret) < 32 || str_starts_with($secret, 'REPLACE_')) return null;
    $raw = base64_decode($payload, true);
    if ($raw === false || strlen($raw) < 29) return null;
    $iv = substr($raw, 0, 12);
    $tag = substr($raw, 12, 16);
    $cipher = substr($raw, 28);
    $plain = openssl_decrypt($cipher, 'aes-256-gcm', hash('sha256', $secret, true), OPENSSL_RAW_DATA, $iv, $tag);
    return $plain === false ? null : $plain;
}
function validateQuestion(array $question, int $position): array {
    $type = (string)($question['type'] ?? '');
    $prompt = trim((string)($question['prompt'] ?? ''));
    $points = (float)($question['points'] ?? 1);
    $required = !array_key_exists('required', $question) || (bool)$question['required'];
    if (!in_array($type, ['mcq', 'short', 'essay'], true)) bad('نوع یکی از سؤال‌ها معتبر نیست.');
    if ($prompt === '' || mb_strlen($prompt, 'UTF-8') > 4000) bad('متن هر سؤال باید بین ۱ تا ۴۰۰۰ نویسه باشد.');
    if ($points <= 0 || $points > 100) bad('نمره هر سؤال باید بیشتر از صفر و حداکثر ۱۰۰ باشد.');
    $options = [];
    $correct = [];
    if ($type === 'mcq') {
        $options = array_values(array_filter(array_map(fn($v) => trim((string)$v), is_array($question['options'] ?? null) ? $question['options'] : []), fn($v) => $v !== ''));
        if (count($options) < 2 || count($options) > 6 || count(array_unique($options)) !== count($options)) bad('سؤال چهارگزینه‌ای باید ۲ تا ۶ گزینه متفاوت داشته باشد.');
        $answer = trim((string)($question['correct_answer'] ?? ''));
        if ($answer === '' || !in_array($answer, $options, true)) bad('پاسخ صحیح سؤال چهارگزینه‌ای را مشخص کن.');
        $correct = [$answer];
    } elseif ($type === 'short') {
        $correct = array_values(array_filter(array_map(fn($v) => trim((string)$v), is_array($question['accepted_answers'] ?? null) ? $question['accepted_answers'] : []), fn($v) => $v !== ''));
        if (!$correct) bad('برای سؤال پاسخ کوتاه حداقل یک پاسخ قابل‌قبول وارد کن.');
    }
    return [
        'id' => uuid(), 'position' => $position, 'type' => $type, 'prompt' => $prompt,
        'options_json' => $options ? json_encode($options, JSON_UNESCAPED_UNICODE) : null,
        'correct_answers_json' => $correct ? json_encode($correct, JSON_UNESCAPED_UNICODE) : null,
        'points' => $points, 'required' => $required ? 1 : 0,
    ];
}

try {
    $pdo = db();
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $uriPath = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
    $versionPosition = strpos($uriPath, '/v1');
    if ($versionPosition !== false) $path = substr($uriPath, $versionPosition + 3);
    else $path = $uriPath;
    $path = trim($path, '/');
    $parts = $path === '' ? [] : explode('/', $path);
    $input = in_array($method, ['POST', 'PUT', 'PATCH'], true) ? body() : [];

    if ($method === 'GET' && $parts === ['health']) {
        $pdo->query('SELECT 1');
        ok(['service' => 'FastMoon API', 'status' => 'ok', 'version' => '1.0.0', 'database' => 'connected']);
    }

    if ($method === 'GET' && $parts === ['auth', 'status']) {
        global $config;
        $guard = $pdo->query('SELECT claimed_at FROM bootstrap_guard WHERE id = 1')->fetch();
        $usersExist = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn() > 0;
        $available = !empty($config['app']['allow_bootstrap']) && $guard && empty($guard['claimed_at']) && !$usersExist;
        ok(['first_admin_available' => (bool)$available]);
    }

    if ($method === 'POST' && $parts === ['auth', 'bootstrap']) {
        global $config;
        if (empty($config['app']['allow_bootstrap'])) bad('ساخت حساب اولیه غیرفعال است.', 403);
        $name = trim((string)($input['name'] ?? ''));
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $password = (string)($input['password'] ?? '');
        if (mb_strlen($name, 'UTF-8') < 2 || mb_strlen($name, 'UTF-8') > 100) bad('نام مدیر معتبر نیست.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) bad('ایمیل معتبر نیست.');
        if (strlen($password) < 12) bad('گذرواژه باید حداقل ۱۲ نویسه داشته باشد.');

        $pdo->beginTransaction();
        try {
            // Lock the singleton guard row so simultaneous first-signup requests cannot claim the admin account twice.
            $guard = $pdo->query('SELECT claimed_at FROM bootstrap_guard WHERE id = 1 FOR UPDATE')->fetch();
            if (!$guard) bad('تنظیمات ثبت‌نام اولیه آماده نیستند.', 503);

            $usersExist = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn() > 0;
            if (!empty($guard['claimed_at']) || $usersExist) {
                if (empty($guard['claimed_at'])) {
                    $pdo->exec('UPDATE bootstrap_guard SET claimed_at = CURRENT_TIMESTAMP WHERE id = 1');
                }
                $pdo->commit();
                bad('حساب مدیر اصلی قبلاً ساخته شده است. وارد حساب خودت شو.', 409);
            }

            $id = uuid();
            $stmt = $pdo->prepare('INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)');
            $stmt->execute([$id, $name, $email, password_hash($password, PASSWORD_DEFAULT)]);
            $pdo->exec('UPDATE bootstrap_guard SET claimed_at = CURRENT_TIMESTAMP WHERE id = 1');
            $token = issueToken($pdo, $id);
            $pdo->commit();
            ok(['token' => $token, 'user' => ['id' => $id, 'name' => $name, 'email' => $email]], 201);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    if ($method === 'POST' && $parts === ['auth', 'login']) {
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $password = (string)($input['password'] ?? '');
        $stmt = $pdo->prepare('SELECT id, name, email, password_hash FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        if (!$user || !password_verify($password, $user['password_hash'])) bad('ایمیل یا گذرواژه درست نیست.', 401);
        ok(['token' => issueToken($pdo, $user['id']), 'user' => ['id' => $user['id'], 'name' => $user['name'], 'email' => $user['email']]]);
    }

    if ($method === 'GET' && $parts === ['me']) {
        $user = requireUser($pdo);
        ok(['user' => $user]);
    }

    if ($method === 'POST' && $parts === ['auth', 'logout']) {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (preg_match('/^Bearer\s+(.+)$/i', $header, $match)) {
            $stmt = $pdo->prepare('DELETE FROM api_tokens WHERE token_hash = ?');
            $stmt->execute([hash('sha256', $match[1])]);
        }
        ok(['logged_out' => true]);
    }

    if ($method === 'GET' && $parts === ['exams']) {
        $user = requireUser($pdo);
        $stmt = $pdo->prepare('SELECT e.id, e.title, e.description, e.slug, e.duration_minutes, e.is_published, e.collect_phone, e.collect_national_id, e.created_at, (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count, (SELECT COUNT(*) FROM submissions s WHERE s.exam_id = e.id) AS submission_count FROM exams e WHERE e.owner_id = ? ORDER BY e.created_at DESC');
        $stmt->execute([$user['id']]);
        ok(['exams' => $stmt->fetchAll()]);
    }

    if ($method === 'POST' && $parts === ['exams']) {
        $user = requireUser($pdo);
        $title = trim((string)($input['title'] ?? ''));
        $description = trim((string)($input['description'] ?? ''));
        $duration = (int)($input['duration_minutes'] ?? 0);
        $questionsInput = $input['questions'] ?? [];
        if (mb_strlen($title, 'UTF-8') < 3 || mb_strlen($title, 'UTF-8') > 160) bad('عنوان آزمون باید بین ۳ تا ۱۶۰ نویسه باشد.');
        if (mb_strlen($description, 'UTF-8') > 1000) bad('توضیحات آزمون بیش از حد طولانی است.');
        if ($duration < 0 || $duration > 600) bad('مدت آزمون معتبر نیست.');
        if (!is_array($questionsInput) || count($questionsInput) < 1 || count($questionsInput) > 100) bad('آزمون باید حداقل یک و حداکثر ۱۰۰ سؤال داشته باشد.');
        $questions = [];
        foreach ($questionsInput as $index => $question) {
            if (!is_array($question)) bad('ساختار یکی از سؤال‌ها نادرست است.');
            $questions[] = validateQuestion($question, $index + 1);
        }
        $collectPhone = !empty($input['collect_phone']) ? 1 : 0;
        $collectNationalId = !empty($input['collect_national_id']) ? 1 : 0;
        $examId = uuid();
        $slug = bin2hex(random_bytes(6));
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('INSERT INTO exams (id, owner_id, title, description, slug, duration_minutes, collect_phone, collect_national_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([$examId, $user['id'], $title, $description, $slug, $duration, $collectPhone, $collectNationalId]);
            $qStmt = $pdo->prepare('INSERT INTO questions (id, exam_id, position, type, prompt, options_json, correct_answers_json, points, is_required) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
            foreach ($questions as $question) {
                $qStmt->execute([$question['id'], $examId, $question['position'], $question['type'], $question['prompt'], $question['options_json'], $question['correct_answers_json'], $question['points'], $question['required']]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        ok(['exam' => ['id' => $examId, 'title' => $title, 'description' => $description, 'slug' => $slug, 'duration_minutes' => $duration, 'is_published' => 0, 'collect_phone' => $collectPhone, 'collect_national_id' => $collectNationalId, 'question_count' => count($questions), 'submission_count' => 0]], 201);
    }

    if ($method === 'GET' && count($parts) === 2 && $parts[0] === 'exams') {
        $user = requireUser($pdo);
        $exam = ownedExam($pdo, $parts[1], $user['id']);
        $stmt = $pdo->prepare('SELECT id, type, prompt, options_json, correct_answers_json, points, is_required FROM questions WHERE exam_id = ? ORDER BY position ASC');
        $stmt->execute([$exam['id']]);
        $questions = array_map(fn($q) => ['id' => $q['id'], 'type' => $q['type'], 'prompt' => $q['prompt'], 'options' => jsonArray($q['options_json']), 'correct_answers' => jsonArray($q['correct_answers_json']), 'points' => (float)$q['points'], 'required' => (bool)$q['is_required']], $stmt->fetchAll());
        $exam['questions'] = $questions;
        ok(['exam' => $exam]);
    }

    if ($method === 'POST' && count($parts) === 3 && $parts[0] === 'exams' && $parts[2] === 'publish') {
        $user = requireUser($pdo);
        $exam = ownedExam($pdo, $parts[1], $user['id']);
        $stmt = $pdo->prepare('UPDATE exams SET is_published = 1, published_at = COALESCE(published_at, CURRENT_TIMESTAMP) WHERE id = ?');
        $stmt->execute([$exam['id']]);
        ok(['published' => true, 'slug' => $exam['slug']]);
    }

    if ($method === 'GET' && count($parts) === 2 && $parts[0] === 'public') {
        $stmt = $pdo->prepare('SELECT id, title, description, slug, duration_minutes, collect_phone, collect_national_id FROM exams WHERE slug = ? AND is_published = 1 LIMIT 1');
        $stmt->execute([$parts[1]]);
        $exam = $stmt->fetch();
        if (!$exam) bad('آزمون پیدا نشد یا هنوز منتشر نشده است.', 404);
        $qStmt = $pdo->prepare('SELECT id, type, prompt, options_json, points, is_required FROM questions WHERE exam_id = ? ORDER BY position ASC');
        $qStmt->execute([$exam['id']]);
        $exam['questions'] = array_map(fn($q) => ['id' => $q['id'], 'type' => $q['type'], 'prompt' => $q['prompt'], 'options' => jsonArray($q['options_json']), 'points' => (float)$q['points'], 'required' => (bool)$q['is_required']], $qStmt->fetchAll());
        $exam['duration_minutes'] = (int)$exam['duration_minutes'];
        $exam['collect_phone'] = (bool)$exam['collect_phone'];
        $exam['collect_national_id'] = (bool)$exam['collect_national_id'];
        ok($exam);
    }

    if ($method === 'POST' && count($parts) === 3 && $parts[0] === 'public' && $parts[2] === 'submissions') {
        global $config;
        $stmt = $pdo->prepare('SELECT * FROM exams WHERE slug = ? AND is_published = 1 LIMIT 1');
        $stmt->execute([$parts[1]]);
        $exam = $stmt->fetch();
        if (!$exam) bad('آزمون پیدا نشد یا بسته شده است.', 404);
        $name = trim((string)($input['full_name'] ?? ''));
        if (mb_strlen($name, 'UTF-8') < 2 || mb_strlen($name, 'UTF-8') > 100) bad('نام و نام خانوادگی معتبر نیست.');
        $phoneCipher = null;
        if ((bool)$exam['collect_phone']) {
            $phone = trim((string)($input['phone'] ?? ''));
            if (!preg_match('/^[0-9+()\-\s]{7,20}$/', $phone)) bad('شماره تلفن معتبر نیست.');
            $phoneCipher = encryptPhone($phone);
        }
        $nationalHash = null;
        if ((bool)$exam['collect_national_id']) {
            $nationalId = trim((string)($input['national_id'] ?? ''));
            if (!preg_match('/^\d{10}$/', $nationalId)) bad('کدملی باید دقیقاً ۱۰ رقم باشد.');
            $hmacKey = (string)($config['app']['national_id_hmac_key'] ?? '');
            if (strlen($hmacKey) < 32 || str_starts_with($hmacKey, 'REPLACE_')) bad('کلید HMAC کدملی در تنظیمات سرور تعریف نشده است.', 503);
            $nationalHash = hash_hmac('sha256', $nationalId, $hmacKey);
        }
        $answersInput = is_array($input['answers'] ?? null) ? $input['answers'] : [];
        $qStmt = $pdo->prepare('SELECT id, type, prompt, options_json, correct_answers_json, points, is_required FROM questions WHERE exam_id = ? ORDER BY position ASC');
        $qStmt->execute([$exam['id']]);
        $questions = $qStmt->fetchAll();
        $answers = [];
        $score = 0.0;
        $maxScore = 0.0;
        $needsReview = false;
        foreach ($questions as $question) {
            $answer = trim((string)($answersInput[$question['id']] ?? ''));
            if ((bool)$question['is_required'] && $answer === '') bad('به همه سؤال‌های اجباری پاسخ بده.');
            if (mb_strlen($answer, 'UTF-8') > 20000) bad('یکی از پاسخ‌ها بیش از حد طولانی است.');
            $type = $question['type'];
            $points = (float)$question['points'];
            $maxScore += $points;
            if ($type === 'mcq' && $answer !== '') {
                $options = jsonArray($question['options_json']);
                if (!in_array($answer, $options, true)) bad('یکی از گزینه‌های انتخاب‌شده معتبر نیست.');
                $correct = jsonArray($question['correct_answers_json']);
                if (in_array($answer, $correct, true)) $score += $points;
            } elseif ($type === 'short' && $answer !== '') {
                $accepted = jsonArray($question['correct_answers_json']);
                foreach ($accepted as $candidate) {
                    if (normalizeAnswer($answer) === normalizeAnswer((string)$candidate)) { $score += $points; break; }
                }
            } elseif ($type === 'essay') {
                $needsReview = true;
            }
            $answers[] = ['question_id' => $question['id'], 'answer' => $answer];
        }
        $submissionId = uuid();
        $status = $needsReview ? 'pending_review' : 'auto_graded';
        try {
            $insert = $pdo->prepare('INSERT INTO submissions (id, exam_id, full_name, phone_ciphertext, national_id_hash, answers_json, score, max_score, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $insert->execute([$submissionId, $exam['id'], $name, $phoneCipher, $nationalHash, json_encode($answers, JSON_UNESCAPED_UNICODE), $score, $maxScore, $status]);
        } catch (PDOException $e) {
            if (in_array((string)$e->getCode(), ['23000', '23505'], true) && $nationalHash !== null) bad('با این کدملی قبلاً برای این آزمون پاسخ ثبت شده است.', 409);
            throw $e;
        }
        ok(['id' => $submissionId, 'score' => $score, 'max_score' => $maxScore, 'status' => $status], 201);
    }

    if ($method === 'GET' && count($parts) === 3 && $parts[0] === 'exams' && $parts[2] === 'submissions') {
        $user = requireUser($pdo);
        $exam = ownedExam($pdo, $parts[1], $user['id']);
        $stmt = $pdo->prepare('SELECT id, full_name, phone_ciphertext, answers_json, score, max_score, status, submitted_at FROM submissions WHERE exam_id = ? ORDER BY submitted_at DESC');
        $stmt->execute([$exam['id']]);
        $submissionRows = $stmt->fetchAll();
        $qStmt = $pdo->prepare('SELECT id, prompt, type, points FROM questions WHERE exam_id = ?');
        $qStmt->execute([$exam['id']]);
        $questionMap = [];
        foreach ($qStmt->fetchAll() as $q) $questionMap[$q['id']] = $q;
        $results = [];
        foreach ($submissionRows as $row) {
            $answersOut = [];
            foreach (jsonArray($row['answers_json']) as $answer) {
                $question = $questionMap[$answer['question_id']] ?? null;
                if (!$question) continue;
                $answersOut[] = ['question_id' => $question['id'], 'prompt' => $question['prompt'], 'type' => $question['type'], 'answer' => $answer['answer'] ?? '', 'points' => (float)$question['points']];
            }
            $results[] = ['id' => $row['id'], 'full_name' => $row['full_name'], 'phone' => decryptPhone($row['phone_ciphertext']), 'answers' => $answersOut, 'score' => (float)$row['score'], 'max_score' => (float)$row['max_score'], 'status' => $row['status'], 'submitted_at' => $row['submitted_at']];
        }
        ok(['submissions' => $results]);
    }

    if ($method === 'POST' && count($parts) === 3 && $parts[0] === 'submissions' && $parts[2] === 'grade') {
        $user = requireUser($pdo);
        $stmt = $pdo->prepare('SELECT s.*, e.owner_id FROM submissions s JOIN exams e ON e.id = s.exam_id WHERE s.id = ? LIMIT 1');
        $stmt->execute([$parts[1]]);
        $submission = $stmt->fetch();
        if (!$submission || $submission['owner_id'] !== $user['id']) bad('پاسخ‌نامه پیدا نشد.', 404);
        $marks = $input['marks'] ?? [];
        if (!is_array($marks)) bad('فرمت نمره‌ها معتبر نیست.');
        $qStmt = $pdo->prepare('SELECT id, points, type FROM questions WHERE exam_id = ?');
        $qStmt->execute([$submission['exam_id']]);
        $questionMap = [];
        foreach ($qStmt->fetchAll() as $q) $questionMap[$q['id']] = $q;
        $answerScore = 0.0;
        $gradedIds = [];
        foreach ($marks as $mark) {
            if (!is_array($mark) || !isset($questionMap[$mark['question_id'] ?? ''])) bad('شناسه سؤال برای نمره‌دهی معتبر نیست.');
            $question = $questionMap[$mark['question_id']];
            if ($question['type'] !== 'essay') bad('در این مسیر فقط سؤال تشریحی قابل نمره‌دهی دستی است.');
            $points = (float)($mark['score'] ?? -1);
            if ($points < 0 || $points > (float)$question['points']) bad('نمره واردشده خارج از بازه سؤال است.');
            $answerScore += $points;
            $gradedIds[] = $question['id'];
        }
        $essayCount = 0;
        foreach ($questionMap as $q) if ($q['type'] === 'essay') $essayCount++;
        if (count(array_unique($gradedIds)) !== $essayCount) bad('برای همه سؤال‌های تشریحی نمره ثبت کن.');
        $total = (float)$submission['score'] + $answerScore;
        $update = $pdo->prepare('UPDATE submissions SET score = ?, status = \'reviewed\' WHERE id = ?');
        $update->execute([$total, $submission['id']]);
        ok(['id' => $submission['id'], 'score' => $total, 'max_score' => (float)$submission['max_score'], 'status' => 'reviewed']);
    }

    bad('مسیر API پیدا نشد.', 404);
} catch (ApiException $e) {
    sendJson(['data' => null, 'error' => ['message' => $e->getMessage()]], $e->httpStatus);
} catch (Throwable $e) {
    error_log('[FastMoon API] ' . $e->getMessage() . ' at ' . $e->getFile() . ':' . $e->getLine());
    sendJson(['data' => null, 'error' => ['message' => 'خطای داخلی سرور رخ داد. لاگ PHP را بررسی کن.']], 500);
}
