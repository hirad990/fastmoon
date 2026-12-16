<?php
/**
 * Copy this file to config.php and replace every placeholder.
 * Keep config.php outside the public web root whenever possible.
 */
return [
    'database' => [
        'host' => 'localhost',
        'port' => 3306,
        'name' => 'fastmoon',
        'username' => 'DB_USERNAME',
        'password' => 'DB_PASSWORD',
        'charset' => 'utf8mb4',
    ],
    'app' => [
        // Exact origins only. Add your production Pages URL and local development URL.
        'allowed_origins' => [
            'https://hirad990.github.io',
            'http://localhost:3000',
        ],
        // A random value of at least 32 characters. Used only for first admin setup.
        'bootstrap_key' => 'REPLACE_WITH_A_LONG_RANDOM_SETUP_KEY',
        // Independent random secrets; never commit real values to Git.
        'phone_encryption_key' => 'REPLACE_WITH_A_LONG_RANDOM_PHONE_ENCRYPTION_SECRET',
        'national_id_hmac_key' => 'REPLACE_WITH_A_DIFFERENT_LONG_RANDOM_HMAC_SECRET',
        'token_ttl_days' => 30,
        'allow_bootstrap' => true,
    ],
];
