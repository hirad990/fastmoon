# FastMoon deployment guide

This repository intentionally separates the static frontend from the PHP API. The frontend does not need a Node.js server at runtime.

## 1. Prepare the database

For a shared PHP host, use MySQL as described below. For Render, use the PostgreSQL Docker setup in section 4.

Create a database and a dedicated database user in your hosting panel. Grant that user access only to the FastMoon database. Import `fapi/database/schema.sql` through phpMyAdmin or the hosting database tool.

## 2. Configure and upload `fapi`

Make a server-side copy of `fapi/config.example.php` named `fapi/config.php`. Do not upload the placeholder file as the live configuration.

Set:

- Database host, database name, user and password.
- `allowed_origins` to your exact public frontend origin(s), without a trailing slash.
- `bootstrap_key` to a random secret of at least 32 characters.
- `phone_encryption_key` and `national_id_hmac_key` to two other independent random secrets.
- `allow_bootstrap` to `true` only while creating the first admin. Turn it off immediately afterwards.

A quick way to generate random hex secrets on a PHP host is:

```bash
php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
```

Upload the `fapi` directory. Recommended API host layout:

```text
/home/account/api-site/       # configured as the domain document root
└── public/                   # document root points here
    ├── index.php
    └── .htaccess
```

The private `config.php` and `database/schema.sql` should remain one directory above the public root. When your host forces the document root to `public_html`, you can upload the whole `fapi` folder and use the included root `.htaccess` for `/fapi/v1/*` routing. Confirm the private files are not accessible over HTTP.

Health check:

```text
GET https://api.example.com/v1/health
```

A successful response contains `status: ok` and `database: connected`.

## 3. Create the first admin account

Visit `https://hirad990.github.io/fastmoon/login/?mode=setup`. Enter the configured setup key, admin name, email and a strong password (at least 12 characters). The API issues a bearer token. After the first account is created, turn `allow_bootstrap` off in `config.php`.

## 4. Configure GitHub Pages

Create a Pages project named `fastmoon`. In the GitHub repository, open Settings → Secrets and variables → Actions and add:

| Name | Type | Value |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Variable | Render API URL ending in `/v1` |

The workflow builds with Node 22, runs TypeScript checks, runs `next build`, then publishes the `out` directory using the official GitHub Pages Actions. Push to `main` to deploy.

## 5. Deploy the API to Render

Create a Docker Web Service from this repository with root directory `fapi`, Dockerfile `./Dockerfile`, region Frankfurt, and a health check at `/v1/health`. Add a PostgreSQL database in the same region and set `DATABASE_URL` to its internal connection URL. Set the environment variables `BOOTSTRAP_KEY`, `PHONE_ENCRYPTION_KEY`, `NATIONAL_ID_HMAC_KEY`, `ALLOWED_ORIGINS=https://hirad990.github.io`, and `ALLOW_BOOTSTRAP=true` for initial setup. After creating the first admin, set `ALLOW_BOOTSTRAP=false`. The container installs the PostgreSQL schema automatically at startup.

**Free database notice:** Render Free Postgres expires after 30 days. Use it only for temporary testing; use a durable database plan before storing real assessment records.

## 6. CORS and HTTPS

The API's `allowed_origins` must exactly match the frontend host, e.g. `https://hirad990.github.io`. Add a custom domain later as another exact origin. Serve both the website and API over HTTPS. Do not use wildcard CORS for an authenticated admin API.

## 7. Smoke-test checklist

- `GET /v1/health` reports a database connection.
- First-admin setup succeeds once, then refuses another bootstrap.
- Admin login and logout work.
- A test exam can be created, published, and opened using `/exam/?code=...`.
- A candidate can send an MCQ, short-answer, and essay response.
- The dashboard can read the submission list.
- The server's PHP error log contains no warnings or fatal errors.

## 8. Data safety

Do not collect national ID or phone number unless your organization has a clear need and an appropriate notice/permission process. The raw national ID is never stored, but its HMAC fingerprint is still personal data and should be protected and deleted when no longer needed. Phone numbers are encrypted with AES-256-GCM. Losing the phone encryption secret prevents decryption of previously stored numbers.
