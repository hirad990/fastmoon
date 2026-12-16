<?php
declare(strict_types=1);

$origins = array_values(array_filter(array_map('trim', explode(',', (string)(getenv('ALLOWED_ORIGINS') ?: 'https://hirad990.github.io')))));
return [
    'database' => [
        'url' => (string)(getenv('DATABASE_URL') ?: ''),
    ],
    'app' => [
        'allowed_origins' => $origins,
        'bootstrap_key' => (string)(getenv('BOOTSTRAP_KEY') ?: ''),
        'phone_encryption_key' => (string)(getenv('PHONE_ENCRYPTION_KEY') ?: ''),
        'national_id_hmac_key' => (string)(getenv('NATIONAL_ID_HMAC_KEY') ?: ''),
        'token_ttl_days' => 30,
        'allow_bootstrap' => filter_var(getenv('ALLOW_BOOTSTRAP') ?: 'false', FILTER_VALIDATE_BOOLEAN),
    ],
];
