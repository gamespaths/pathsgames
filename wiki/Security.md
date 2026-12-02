# Security

Everything that gates who can call the API, from what address, and what it renders: guest
identity, admin access, abuse controls, and the frontend/infrastructure hardening around them.

## 1. Guest login and JWT (access + refresh, with rotation)

In V0 every player is a **guest**; Google login is added in V1 (§1.1). `POST /api/auth/guest`
creates one and returns an access token (JWT, 30 min default), a refresh token (JWT, 180 days
for a guest; 250 days for a Google user, see §1.2) and a `guestCookieToken` used to resume the same identity later via
`POST /api/auth/guest/resume`. Full claim tables and DB columns:
[Step12](documentation_v0/Step12_GuestLoginMethod.md).

- **Access token** claims: `sub` (user UUID), `username`, `role` (`PLAYER`/`ADMIN`), `type:
  access`, `iat`, `exp`, `jti`. Sent as `Authorization: Bearer <token>`.
- **Refresh token** is delivered as an **HttpOnly** cookie (`pathsgames.refreshToken`), never
  readable by JavaScript, so an XSS compromise cannot steal it — it can at most steal the
  short-lived access token from memory. `POST /api/auth/refresh` reads that cookie,
  **revokes every previous token for the user (full rotation, not just the presented one)**,
  and issues a new access+refresh pair, resetting the cookie. Full flow and rationale:
  [Step13](documentation_v0/Step13_SessionTokenManagement.md).
- `JwtAuthenticationFilter` runs on every `/api/*` request except a public-path allow-list
  (`/api/echo/**`, `/api/auth/guest`, `/api/auth/guest/resume`, `/api/auth/refresh`). Error
  codes: `MISSING_TOKEN` / `EMPTY_TOKEN` / `INVALID_TOKEN` (401), `FORBIDDEN` (403, non-ADMIN
  hitting `/api/admin/**`).
- `POST /api/auth/logout` / `POST /api/auth/logout/all` revoke one or all sessions and clear
  both HttpOnly cookies.

### 1.1 Google login (V1.2.0, [Steps 2-5](documentation_v1/Step03_GoogleSsoBackendFlow.md))

Passwords no longer exist: a player is a guest or a Google user (`users_identities`).

- **Login**: `POST /api/auth/google` with a Google Identity Services ID token (no client secret) and a
  frontend nonce. Checks: signature (JWKS), `aud` = stage client id, `iss`, `exp`, `nonce`, replay
  (token hash kept until `exp` in `auth_id_token_seen` / `GOOGLEJTI#`), `email_verified`, domain
  `@gmail.com` only (`googlemail.com` refused). The email identifies the user and is never updated;
  identity key = `sub` + email (`IDENTITY_MISMATCH` if the email has another `sub`). The email, name
  and picture are never logged (log sanitizer on the 3 backends).
- **Tokens**: access and refresh JWTs carry `iss` (stage + backend) and `aud`. Refresh revokes only the
  token used (lifetime, grace and cap in §1.2); a revoked session answers `SESSION_REVOKED`. Refresh and guest cookie tokens are stored as SHA-256 hashes (lazy migration).
  `users.state` is checked on every request (60 s cache on Java/Python, evicted on state change);
  the role always comes from the DB; the AWS synthetic user is gone and `ALLOW_MOCK_ACCESS` defaults to
  `false`.
- **Switches**: `GOOGLE_ENABLED` (code default true, false only on test; exposed with the client id in
  `GET /api/echo/status`, button hidden when false) and rate limit `RATE_LIMIT_GOOGLE_PER_IP`.
- **Deletion and retention**: react-game starts it from the logout menu (no profile page). `DELETE /api/auth/me` needs an ID token fresher than 5 minutes
  (`FRESH_TOKEN_REQUIRED`), answers 202 and sets state 7; a chunked idempotent job removes the user,
  personal data, matches and logs (login meanwhile: `ACCOUNT_DELETION_IN_PROGRESS`). A second job
  deletes Google users idle for 24 months (`ts_last_access`). AWS: `AccountJobsFunction`.
- **Admin bootstrap**: no admin from the API. AWS `AdminBootstrapFunction` (no route), Java
  `--paths.admin.create=<nick>`, Python `python -m app.scripts.create_admin`; wrapped by
  `code/scripts/dev/create_admin_{java,python}.sh <local|ec2> <nick>` and
  `code/scripts/prod/aws_create_admin.sh <stage> <nick>`. Admin token lasts 365 days, 30 on AWS `prod`.
- **Policies**: static `privacy.html`, `terms.html`, `cookies.html` (react-game `postbuild`) for the Google
  brand; CSP allows `accounts.google.com` and `googleusercontent.com` (profile picture).

### 1.2 Sessions and account protection (V1.7.0, [Steps 10 and 12](documentation_v1/Step12_PaginationAndMultiDeviceContinuity.md))

- **Lifetimes**: refresh token 250 days, sliding (`REFRESH_TOKEN_DAYS`); a guest's stays capped at 180
  days. The cookie follows. Rotation grace for the just-rotated token: 120 s.
- **Cap**: 12 sessions per user (`MAX_TOKENS_PER_USER`; AWS `MaxSessionsPerUser`). The least recently
  refreshed one is revoked with reason `LIMIT` and answers 401 `SESSION_LIMIT`. `users_tokens.revoked_reason`
  (`ROTATED`, `LOGOUT`, `LOGOUT_ALL`, `LIMIT`, `ADMIN`); rows `ROTATED`/`LOGOUT` are purged after 7 days
  (daily job); reusing a rotated token after the grace revokes every session of the user.
- **`sessions_valid_after`** (`users` column, AWS attribute on `USER#`): set by "log out of all devices", ban and
  suspend; an access token issued before it answers 401 `SESSION_REVOKED` (within the 60 s state cache).
  `GET /api/auth/me` returns `activeSessions` (refresh tokens used in the last 30 days).
- **Cookie path**: auth cookies are set with `Path=/api/auth` on all three backends.
- **Cookie `SameSite`**: `COOKIE_SAME_SITE` (AWS `CookieSameSite`), default `Lax`. `None` only when the page
  and the API are on different sites (AWS `test`, whose pages call `execute-api` URLs).
- **Ban and suspend** (admin, Google users only, [Step 10](documentation_v1/Step10_AdminUserManagementBackend.md)):
  ban sets state 4 and stores HMAC-SHA256 hashes of the Google `sub` and of the email in `users_banned_subjects`
  (AWS `BANSUB#<hash>`, `BANEMAIL#<hash>`), keyed with the stage pepper `BANNED_SUBJECT_PEPPER` (AWS
  `BannedSubjectPepper`): one value per stage, never rotated, required outside dev/test (startup refused on
  Java/Python, 500 on AWS). A login with a banned `sub` or email is refused. Suspend sets state 3 with
  `suspended_until` (max 90 days) and lifts itself at the next login or refresh. Both revoke the sessions and
  evict the 60 s state cache; an ADMIN can never be banned or suspended; guests are not bannable. Unblock
  removes the hashes. Every action writes `admin_intervention_log` (admin uuid, action, target uuid, reason
  required, at most 500 chars; no nickname or email; 24-month retention; AWS `ADMINLOG#YYYY-MM`, ttl).
- **Admin users API** (admin port only): `GET /api/admin/users`, `GET /api/admin/users/{identifier}`,
  `POST /api/admin/users/{uuid}/{ban|suspend|unblock|relink-subject|deletion}`. The email is returned by the
  detail only. `relink-subject` arms a one-time replacement of the Google subject for an `IDENTITY_MISMATCH`.

## 2. Admin role and the admin port

Admin access is a **role** (`role: ADMIN` in the JWT) *and* a **network boundary**: the admin
API is never reachable from the public listener.

- Java/Python: public port `8042` (dev) / `8080` (prod) 404s any `/api/admin/**` path; only
  the dedicated **admin port `8044`** (`game.admin.port` / env `ADMIN_PORT`) serves it. Lock
  8044 to the owner's IP at the network layer (firewall/security group). Java also rejects non-canonical
  paths and guards admin controllers by port and role (§10).
- react-admin pastes a JWT admin token at login and talks only to the admin port (dev proxy
  `/api/admin/**` → `localhost:8044`).
- AWS: admin endpoints sit behind a **separate API Gateway** (`PathsGamesAdminApi`) with its
  own **Lambda authorizer** doing IP allow-listing (§3) — the equivalent, at the API Gateway
  layer, of the Java/Python per-port firewall. The shared `common/http_utils.check_admin_ip`
  check in each admin-route handler is kept too, as defense-in-depth.

## 3. AWS admin IP allow-list authorizer

`code/backend/aws/lambda/authorizer/handler.py` is an HTTP API request authorizer (payload
format 2.0, simple `{"isAuthorized": bool}` response) attached to `PathsGamesAdminApi`. It
reads `ADMIN_IP_WHITELIST` (comma-separated IPs, the `AdminIpWhitelist` SAM parameter) and
allows the source IP only if it's on the list. `common/http_utils.admin_ip_allowed` /
`check_admin_ip` is the one shared implementation, called by the authorizer and, as
defense-in-depth, by every Lambda with admin routes (auth, story, match); the three private
per-handler copies that used to duplicate this check are gone.

**What an empty list means (v0.41.0):** the SAM parameter `AdminIpEmptyMeans` (env
`ADMIN_IP_EMPTY_MEANS`) chooses `nobody` (default) or `everybody`. `nobody` fails the admin
API closed — including on `dev`/`test` — when no IP is configured, instead of the old
implicit "allow all"; the deploy scripts (`aws_backend_deploy.sh`,
`aws_backend_deploy_stage.sh`) detect the caller's public IP and merge it into
`ADMIN_IP_WHITELIST` so the deployer keeps access.

## 4. Rate limiting and CSRF (v0.37.7, all backends; limits raised and a per-guest bucket added in v0.41.0)

Introduced together in v0.37.7 (Step 41 in the code comments); grep `security_utils.py`
(AWS), `RateLimitService` (Java `core/.../service/security/`), `csrf_token_service.py`
(Python) to find the implementations — no dedicated step file covers this release yet.

- **Per-IP rate limiting**: a fixed-window counter per `(bucket, source IP)`, window start
  stored per counter (v0.41.0, so a periodic sweep no longer resets every bucket's clock at
  once). Buckets: guest creation and match creation, code default **20 per hour each** (was
  0/off). `limit <= 0` disables a bucket entirely — the dev/Robot default, since Robot mints
  hundreds of guests from one address; every Robot launcher script forces the limits to 0
  before starting a local server. Configured via `RATE_LIMIT_GUEST_PER_IP`,
  `RATE_LIMIT_MATCH_PER_IP`, `RATE_LIMIT_WINDOW_SECONDS` (Java `application.yml` / Python
  `config.py`; the AWS test stack takes the `_TEST`-suffixed variants). A blank/unknown
  source key is never limited.
- **Per-guest rate limiting (v0.41.0)**: a second bucket, `match-guest`, keyed by the guest's
  own user uuid rather than the source IP — code default **10 matches per day**
  (`RATE_LIMIT_MATCH_PER_GUEST`, window `RATE_LIMIT_MATCH_PER_GUEST_WINDOW_SECONDS` = 86400).
  A 429 on either bucket answers `{error: "RATE_LIMITED", message, retryAfterSeconds,
  timestamp}` with a `Retry-After` header, exposed by CORS on all three backends;
  react-game shows a translated message with the wait time instead of the raw code.
- **CSRF token**: issued at guest login/refresh, must be echoed back as the `X-CSRF-TOKEN`
  header on `POST /api/matches` (match creation — the one state-changing, cookie-authenticated
  action that needed it). The token is `base64url(HMAC-SHA256(JWT_SECRET, "csrf:" +
  accessToken))` with no padding — computed identically by Java, Python and AWS from the
  access token, so nothing extra is stored server-side. Toggle: `CSRF_ENFORCED` (`true`
  everywhere by default; `false` only to run an old client against a newer backend during a
  transition).

## 5. HTML sanitization (react-game)

Story and card text comes from the backend and may carry light author markup (`<p>`, `<i>`,
`<b>`, line breaks). `src/utils/sanitizeHtml.js` runs it through **DOMPurify**
(`USE_PROFILES: { html: true }`) before any `dangerouslySetInnerHTML`, stripping
`<script>`, inline event handlers and `javascript:` URLs — so a compromised or malicious
content source cannot inject active content into a player's browser.

## 6. Antibot (Turnstile) and cookie consent

Full detail: [Step20](documentation_v0/Step20_GameWebSiteFirstRun.md).

- **Cloudflare Turnstile** gates three surfaces in react-game: the home story catalog, the
  "Start Game" button, and the guest-matches modal. A pass (`onSuccess`) is cached for
  `VITE_TURNSTILE_PASS_TTL_MINUTES` (default 3000) in the first-party
  `pathsgames.turnstilePass` cookie so a confirmed human isn't re-challenged on every load —
  UX only, **not** the security boundary. The authoritative check is always the server-side
  `turnstileToken` verification on `POST /api/matches`, using a fresh, never-cached token.
  The policy texts and the cookie table show this real lifetime. When no site key is configured the widget is skipped (dev bypass); Robot uses a deployed
  `TURNSTILE_BYPASS_TOKEN`, honored only when the AWS stack's environment isn't `prod`.
- **Cookie consent**: self-hosted `vanilla-cookieconsent` v3.1.0 + Google Consent Mode v2,
  shared between the website and react-game, replacing the former third-party CookieYes.
  Consent starts fully denied; Google tags (via GTM) write no cookies until the user opts
  into the `analytics` category. Strictly-necessary, consent-exempt cookies:
  `pathsgames.guestcookie`, `pathsgames.refreshToken`, `pathsgames.cookiesConsent`,
  `pathsgames.turnstilePass`, `g_state` (set by Google Identity Services on the site after a
  sign-in; remembers the sign-in prompt state, 6 months), plus the `pathsgames.lang` and `pathsgames.preferences` (display choices, never sent to the server) localStorage keys.

- **Smoke test Lambda (V1 step 1, AWS)**: no new code path in the public Lambdas and no route; the
  smoke function is not reachable from the internet (Scheduler and IAM invoke only). It creates its
  match in-process without Turnstile only because that function has no Turnstile secret or bypass token.

## 7. CSP and security headers (website Terraform)

`code/website/terraform-aws/` attaches a CloudFront response-headers policy to every
environment with `Strict-Transport-Security` (1 year, includeSubDomains, preload),
`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`,
`Referrer-Policy: strict-origin-when-cross-origin`, and a **Content-Security-Policy** built
dynamically per `csp_mode`:

| `csp_mode` | Behavior |
|---|---|
| `open` (default) | `default-src *` — no restriction, dev/debug only |
| `restricted` | Per-directive allowlist assembled from SSM `StringList` parameters
  (`/paths-games/csp/{script,style,font,img,connect}-src`, owned by `production`) plus each
  environment's own `csp_extra_domains` |

**Since v0.41.0**, `test.paths.games` runs `csp_mode = "restricted"` (`environments/test.tfvars`),
with `csp_extra_domains` extending `connect` (test API hosts, `cdn.jsdelivr.net`), `script`
(Cloudflare Turnstile), `img` (Unsplash location art) and `frame` (the Turnstile widget) —
`cloudfront.tf` only emits a `frame-src` directive when that list is non-empty. **Since v0.41.2**,
`paths.games` (`environments/production.tfvars`) also runs `csp_mode = "restricted"`, with
`csp_extra_domains` adding `connect = ["cdn.jsdelivr.net"]` (Bootstrap source maps) and
`img = ["unsplash.com"]` (the landing page hero); the static site has no inline scripts, so no
other change was needed. Checked by the owner in the browser (`paths.games/?stay`) after
`terraform apply`.

An optional **WAF v2** (`enable_waf`, off by default to save cost) adds rate limiting (1000
req/5min per IP) and AWS Managed Rules (OWASP Top 10, known bad inputs). See
[Environments §2](./Environments.md) for how the certificate and CSP allowlists are shared
across environments.

## 8. API security headers, secrets and dependency scanning (v0.41.0)

- **Headers on every API response**, all three backends: `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`,
  `Strict-Transport-Security: max-age=31536000`, plus `Cache-Control: no-store` on
  `/api/auth/**` and `/api/admin/**` only (public story reads stay cacheable). Java:
  `SecurityHeadersFilter` (order -1, before the JWT filter). Python:
  `security_headers_middleware.py`, skipping `/docs`, `/redoc` and `/openapi.json` so Swagger
  UI keeps its CDN assets. AWS: `common/response.py` `HEADERS` + `finalize(resp, path)`.
- **Python dev endpoints**: `/docs`, `/redoc` and `/openapi.json` are served only on dev/test
  (see the env rule in [Environments §4](./Environments.md)); `dev_test_endpoints_enabled` and
  the CORS default (Java's dev allowlist, not `*`) follow the same rule.
- **Secrets refused outside dev/test**: the committed JWT secret default is refused at
  startup outside dev/test (Java `StartupSecretsGuard`, Python `check_secrets()` in `_serve`,
  AWS `jwt_utils.misconfigured()` → 500 `MISCONFIGURED`); the Turnstile bypass is honoured
  only on dev/test everywhere; AWS `AllowMockAccess` now defaults to `"false"` in SAM (was
  `"true"`).
- **JWT rotation procedure**: `code/scripts/dev/mint_admin_token.sh [--days 365]` prints a
  long-lived admin token signed with the `.env` `JWT_SECRET`, HMAC via the Python stdlib. To
  rotate: set a new `JWT_SECRET` (`openssl rand -base64 48`), run the mint script for the new
  `ROBOT_VAR_ADMIN_TOKEN`, then redeploy the affected stack(s) — all four
  `run_robot_with_*.sh` and the local starter/stress scripts read `JWT_SECRET` from `.env`, so
  every local tool signs with the same secret.
- **Dependency scanning**: `.github/workflows/dependency-scan.yml` runs OSV-Scanner v2 over
  every backend/frontend manifest (`osv-scanner.toml` at the repo root), on push to `develop`
  touching a manifest and on a weekly schedule (GitHub only runs scheduled workflows on the
  default branch, `main`), uploading SARIF to the GitHub Security tab. For an on-demand local
  run: `code/scripts/dev/run_dependency_scan.sh` (same config, checks `osv-scanner` is on the
  `PATH` and exits 2 with install instructions if not).

## 9. Match export and import (v0.41.4)

- **Admin only**: `GET /api/admin/matches/{uuidMatch}/export` and `POST /api/admin/matches/import`
  live on the admin port 8044 (AWS: admin routes behind the allow-list). No export in react-game or
  the public API.
- **Nothing secret travels**: users are copied with role forced to `PLAYER`, no password hash, no
  tokens, so copied guests cannot resume and SSO users log in again. The file carries a SHA-256
  checksum and is validated against a JSON Schema before any write.
- **Size cap**: `MATCH_EXPORT_MAX_BYTES` (default 5000000), above it the import answers 413.
- **V1.7.0**: the file adds `match.playMs` (missing = 0) and the statuses `CANCELLED`/`BANNED`; every stopped match (`ENDED`, `GAMEOVER`, `CANCELLED`, `BANNED`) is imported with its own status and no time-start runs for it.
- A story with the same id but another fingerprint is refused with 409 `STORY_DIFFERS` unless the
  admin chooses `storyMode`. Details: [Step 41 §9](./documentation_v0/Step41_AlphaPreparation.md).
- **Owner move (v0.41.6)**: `GET`/`PUT /api/admin/matches/{uuidMatch}/owner` and `GET /api/admin/users/{identifier}` are admin-only on port 8044 and behind the AWS allow-list.

## 10. Security review fixes (V1.10.0, [OpenAPI](../code/backend/java/adapter-rest/src/main/resources/openapi/v1.10.0-security-fixes-api.yaml))

- **Java path guard (critical)**: the admin API was reachable on the public port with an encoded or
  `;`-padded path (`/api/%61dmin/...`). `PathGuardFilter` (first filter, both ports) now answers 400
  `INVALID_PATH` to any non-canonical path: `;`, `\`, dot segments, broken escapes, escapes of unreserved
  characters or of `/`, `\`, `;`, `%`; valid escapes such as `%40`, `%2B` and UTF-8 stay. `RequestPaths.routed()`
  makes `AdminPortFilter` and `JwtAuthenticationFilter` decide on the decoded path, and
  `AdminHandlerInterceptor` refuses admin controllers off the admin port (404) or without the ADMIN role (403),
  and dev controllers off the admin port. Robot: `admin_path_guard.robot`.
- **Logout-all**: a refresh token issued before `sessions_valid_after` is refused with 401 `SESSION_REVOKED`
  also inside the rotation grace; `ACCOUNT_DISABLED` is checked first (3 backends).
- **Mock tokens (AWS test stack)**: `AllowMockAccess` follows `AWS_TEST_LAMBDA_ALLOW_MOCK_ACCESS` (default
  `false`); `true` is refused by `aws_backend_deploy.sh` unless `AWS_TEST_LAMBDA_GOOGLE_ENABLED=false`.
- **Python fail-closed**: the Docker image sets `ENV=production`; `check_secrets` refuses the committed JWT
  secret whenever `HOST` is not loopback, even in dev/test; `null` left the default CORS list; a CORS `*`
  means no credentials; the EC2 Python test scripts use `AWS_TEST_APIGW_CORS_ORIGINS` instead of `*`.
- **`X-Forwarded-For` (Java, Python)**: believed only behind a trusted proxy. `TRUSTED_PROXIES` (comma-separated
  CIDRs, default empty = the socket peer is the client); the right-most hop that is not a proxy is the client.
  Set it when a load balancer or CDN sits in front; unset, a forged header cannot fake the address of the
  per-IP limits of §4, but every client then shows the proxy address.
- **CI IAM** (`code/scripts/prod/aws_create_policy_github_actions.sh`): `iam:UpdateAssumeRolePolicy` and
  `DeleteRolePermissionsBoundary` are always denied. Optional permissions boundary
  `paths-games-alpha-lambda-boundary` for the Lambda roles, in two phases: `--boundary prepare`, one alpha
  deploy with `AWS_ALPHA_IAM_PERMISSIONS_BOUNDARY_ARN` (also a GitHub Variable; SAM parameter
  `PermissionsBoundaryArn`, empty = none, on every Lambda and schedule role), then `--boundary enforce`.
  Scoping the CI policy to the API Gateway resources is not done yet.
- **Planned**: `JWT_SECRET`, the ban pepper and the Turnstile secrets still travel as Lambda environment
  variables; moving them to SSM SecureString is [V1 step 38](documentation_v1/Roadmap.md).
- **Local AWS**: `start_local.sh` passes empty Turnstile keys to `sam local`, so Turnstile is always off there.

### 10.1 Low items of the review (V1.11.0)

- **Owner only**: `GET /api/matches/{uuid}/weather` and `POST /api/matches/{uuid}/join` answer 404 `MATCH_NOT_FOUND` to anyone but the match creator, on Java (`WeatherController`, `CharacterCommandService`), Python and AWS (`_require_owned_match`, `_join_match`). The `If-Match` check of `join` comes after the owner check. One human player per match until V4 ([GameRules](GameRules.md)).
- **Cookie path**: Python auth cookies use `Path=/api/auth` like Java and AWS; the legacy `Path=/` copy is deleted at the next set or clear.
- **react-game links**: copyright and credit links (`linkCopyright`) open only when `http` or `https` (`src/utils/safeUrl.js` `safeExternalUrl`, used by `Card.jsx` and `PolicyChapter.jsx`).
- **AWS tokens**: access and refresh tokens without `exp` are refused (`common/jwt_utils.py`).
- **Deploy log**: `aws_backend_deploy_stage.sh` masks `BannedSubjectPepper` in the printed parameters.
- **npm**: react-game `dompurify` 3.4.17 and `axios` 1.21.0, react-admin `axios` 1.21.0. Open audit items: `follow-redirects` (Node only) and `react-router` (v7 migration planned later).

# Version Control
- **Document Version**: 1.16.0

  | Version | Description | Date |
  |---------|-------------|------|
  | 0.40.0 | First shared write-up of every security control in one place | September 25, 2026 |
  | 0.41.0 | API headers, allow-list default, guest limits, dependency scan | September 28, 2026 |
  | 0.41.2 | Production website CSP switched to restricted | September 29, 2026 |
  | 0.41.4 | Admin-only match export and import, no secrets copied; owner move | October 3, 2026 |
  | 1.1.0 | Smoke test function noted as not public | October 13, 2026 |
  | 1.2.0 | Google login, hashed sessions, account deletion | October 20, 2026 |
  | 1.7.0 | Session limits, bans, suspensions and cookie rules | October 23, 2026 |
  | 1.10.0 | Security review fixes and proxy settings | October 28, 2026 |
  | 1.11.0 | Owner-only match reads, safer links and tokens; cookie list | October 29, 2026 |
  | 1.14.0 | Display preferences stored in the browser | November 25, 2026 |
  | 1.16.0 | Account deletion starts from the logout menu | December 2, 2026 |

- **Last Updated**: December 2, 2026 (v1.16.0)

# &lt; Paths Games /&gt;
All source code and informations in this repository are the result of careful and patient development work by developer team, who has made every effort to verify their correctness to the greatest extent possible. If part of the code or any content has been taken from external sources, the original provenance is always cited, in respect of transparency and intellectual property.

Some content and portions of code in this repository were also produced with the support of artificial intelligence tools, whose contribution helped enrich and accelerate the creation of the material. Every piece of information and code fragment has nevertheless been carefully checked and validated with the goal of ensuring the highest quality and reliability of the provided content.

For all details, in-depth information, or requests for clarification, please visit [Paths.Games](https://paths.games/) website



## License
Made with ❤️ by <a href="https://github.com/gamespaths/pathsgames">paths.games dev team</a>
&bull; 
Public projects 
<a href="https://www.gnu.org/licenses/gpl-3.0"  valign="middle"> <img src="https://img.shields.io/badge/License-GPL%20v3-blue?style=plastic" alt="GPL v3" valign="middle" /></a>
*Free Software!*


The software is distributed under the terms of the GNU General Public License v3.0. Use, modification, and redistribution are permitted, provided that any copy or derivative work is released under the same license. The content is provided "as is", without any warranty, express or implied.


Narrative Content & Assets: The story, dialogues, characters, sounds, musics, paint, all artist contents and world-building (located on /data folder) are NOT open source. They are licensed under Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 (CC BY-NC-ND 4.0).


(ITA) Il software è distribuito secondo i termini della GNU General Public License v3.0. L'uso, la modifica e la ridistribuzione sono consentiti, a condizione che ogni copia o lavoro derivato sia rilasciato con la stessa licenza. Il contenuto è fornito "così com'è", senza alcuna garanzia, esplicita o implicita.
