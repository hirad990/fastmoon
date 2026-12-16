# FastMoon API

## Shared PHP hosting (MySQL)

1. Import `database/schema.sql` into MySQL/MariaDB.
2. Copy `config.example.php` to `config.php` and configure the database plus independent random secrets.
3. Point the domain document root to `public/`; enable Apache rewrite and headers modules.
4. Restrict CORS to the exact frontend origin.

## Render deployment (Docker + PostgreSQL)

Render should use this directory as its service root, `Dockerfile` as its Dockerfile, and `/v1/health` as its HTTP health check. Set `DATABASE_URL`, `PHONE_ENCRYPTION_KEY`, `NATIONAL_ID_HMAC_KEY`, `ALLOWED_ORIGINS=https://hirad990.github.io`, and `ALLOW_BOOTSTRAP=true` in the Render dashboard. The Docker startup command runs `database/migrate.php` to create the PostgreSQL schema, including the atomic one-time first-admin guard, then starts Apache on port 10000. The first admin can register with a name, email, and password; no setup key is needed.

Render's Free Postgres database expires after 30 days. It is only suitable for a temporary test deployment, not long-term storage of assessment submissions.

Required PHP extensions: `pdo_mysql` (shared-host mode), `pdo_pgsql` (Render mode), `openssl`, `mbstring`, and `json`. PHP 8.1+ is required. Never commit the live `config.php`.
