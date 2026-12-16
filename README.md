<div align="center">
  <img src="public/fastmoon-logo.svg" width="380" alt="FastMoon" />
  <h3>Assessment publishing, made clear.</h3>
  <p>سامانه رسمی ساخت، انتشار و مدیریت آزمون‌های آنلاین</p>
  <p>
    <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" />
    <img alt="React" src="https://img.shields.io/badge/React-19-149eca?logo=react" />
    <img alt="PHP" src="https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php" />
    <img alt="MySQL" src="https://img.shields.io/badge/MySQL-8.0%2B-4479a1?logo=mysql" />
    <img alt="GitHub Pages" src="https://img.shields.io/badge/Deploy-GitHub%20Pages-222222?logo=github" />
    <img alt="License" src="https://img.shields.io/badge/License-MIT-2e8b70" />
  </p>
</div>

FastMoon is a Persian-first, RTL assessment platform with a statically exported Next.js frontend and a standalone PHP REST API with MySQL (shared-host) and PostgreSQL (Render) support. It is designed for ordinary shared hosting on the API side and GitHub Pages on the frontend side.

## Product capabilities

- Four-choice, short-answer, and essay questions.
- Private administrator account with one-time first-admin setup.
- Draft and publish workflow; every published exam receives a shareable URL.
- Public candidate page with name and optional contact fields.
- Automatic grading for multiple-choice and exact accepted short answers.
- Essay answers are stored for manual review; the API exposes an essay-grading endpoint.
- Dashboard list, publish action, share-link copy, and response review.
- Light theme by default and a persistent light/dark switch.
- Persian RTL interface, responsive layouts, and a 1024 × 1024 SVG brand icon.
- PHP API uses prepared statements, password hashing, opaque bearer tokens, exact-origin CORS, encrypted phone storage, and HMAC-only national-ID fingerprints.

## Repository layout

```text
fastmoon/
├── app/                         # Next.js App Router pages
├── components/                  # Shared UI
├── lib/                         # API client and TypeScript types
├── public/                      # Brand assets and static files
├── fapi/
│   ├── config.example.php       # Copy to config.php and configure
│   ├── database/schema.sql      # MySQL schema
│   └── public/index.php         # PHP REST API entry point
├── docs/
│   ├── API.md                   # API reference
│   └── DEPLOYMENT.md            # Hosting and setup guide
└── .github/workflows/
    └── deploy-pages.yml         # Build + GitHub Pages deployment
```

## Quick start (frontend)

Requirements: Node.js 22 or newer.

```bash
npm install
```

Create `.env.local` from `.env.example` and set your API URL:

```env
NEXT_PUBLIC_API_BASE_URL=https://api.example.com/v1
```

Then run:

```bash
npm run dev
```

Build the static site:

```bash
npm run typecheck
npm run build
```

The production-ready static website is generated into `out/`.

## Backend setup

The API requires PHP 8.1+, MySQL 8.0+ with PDO MySQL for shared hosting, or PostgreSQL with PDO PostgreSQL for Render, plus OpenSSL, JSON, mbstring, and Apache `mod_rewrite` when using the included `.htaccess` files.

1. Create a MySQL database and import `fapi/database/schema.sql`.
2. Copy `fapi/config.example.php` to `fapi/config.php`.
3. Set database credentials and replace all three long secret placeholders with independent random values.
4. Add the exact frontend origin (for example `https://hirad990.github.io`) to `allowed_origins`.
5. Upload the `fapi` folder to your PHP host.
6. Prefer setting the API document root to `fapi/public`. If your shared host cannot set a custom document root, the included `fapi/.htaccess` also maps `/fapi/v1/*` to the public API entry point and blocks access to private folders.
7. Check `https://your-api-host/v1/health` (or `https://your-domain.example/fapi/v1/health`).
8. Open `/login/?mode=setup` on the website and create the first administrator with a name, email, and password. No setup key is needed; the database allows this first-admin registration exactly once.

The first-admin endpoint uses a database lock and a permanent one-time claim, so simultaneous requests cannot create competing initial admins. Disable `allow_bootstrap` after the initial setup.

## GitHub Pages deployment

The workflow at `.github/workflows/deploy-pages.yml` builds a static Next.js export and deploys `out/` to GitHub Pages at `https://hirad990.github.io/fastmoon/`. It uses the `/fastmoon` base path required for a repository Pages site. In repository Settings → Pages, choose **GitHub Actions** as the build and deployment source. Add the following repository variable:

- `NEXT_PUBLIC_API_BASE_URL` — the Render API base URL ending in `/v1`.

Push to `main` or run the workflow manually from the Actions tab. The PHP API is deployed separately to Render from the `fapi/` directory using Docker and PostgreSQL.


## Render API deployment

The PHP API runs as a Docker Web Service using `fapi/Dockerfile`. The container exposes port 10000, installs PDO PostgreSQL and mbstring, and applies the idempotent PostgreSQL schema at startup. Configure `DATABASE_URL`, `PHONE_ENCRYPTION_KEY`, `NATIONAL_ID_HMAC_KEY`, `ALLOWED_ORIGINS` (`https://hirad990.github.io`) and `ALLOW_BOOTSTRAP` in Render. The database URL should be the internal PostgreSQL URL from the same Render region.

**Free-tier warning:** Render Free Postgres expires 30 days after creation and the data is deleted after the additional grace period unless upgraded. Do not use a free expiring database for real exam submissions or long-term records.

## Important operational notes

- The browser countdown is a user-interface timer, not server-enforced exam security. Do not present this version as a proctoring or anti-cheating system.
- SMS delivery, phone ownership verification, official national-ID validation, password reset, and automated email notifications are not included.
- National ID collection is disabled by default. When enabled, FastMoon stores only an HMAC fingerprint (not the raw ID) and uses it to prevent repeat submissions within the same exam. This is not identity verification.
- Phone numbers are encrypted at rest using AES-256-GCM. The encryption secret must be backed up securely; changing or losing it makes older stored phone numbers unreadable.
- Admins can view candidate names and answers. Treat access tokens and hosting credentials as secrets.
- Before real school or organizational use, set a retention policy, inform participants, obtain any required permission, and check applicable privacy rules.

## License

MIT. See [LICENSE](LICENSE).
