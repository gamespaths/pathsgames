# Step 12 — Implement Guest Login Method

This document describes the implementation of **Step 12: Implement Guest Login Method** from the [Roadmap](./Step00_Roadmap.md).

## Summary

| Item | Detail |
|------|--------|
| **Step** | 12 |
| **Goal** | Allow anonymous users to start playing without registration |
| **Pattern** | Hexagonal Architecture (Ports & Adapters) |
| **Auth mechanism** | JWT (access + refresh tokens) via JJWT library |
| **Guest identity** | Anonymous UUID, no email or password required |
| **Session lifetime** | 30 days (configurable) |
| **Cleanup** | Automatic scheduler every 6 hours |


## Sub-steps completed

| # | Sub-step | Description |
|---|----------|-------------|
| 12.1 | Define guest identity model | `GuestSession` domain model with UUID, tokens, expiration |
| 12.2 | Create guest session endpoint | `POST /api/auth/guest` to create, `POST /api/auth/guest/resume` to resume |
| 12.3 | Issue JWT token for guest users | HMAC-SHA256 signed access (30min) and refresh (7 days) tokens |
| 12.4 | Store guest session in database | Uses existing `users` table (state=6) and `users_tokens` table |
| 12.5 | Handle guest session expiration and cleanup | Scheduled task every 6 hours + `guest_expires_at` field |

> **Later change (1.7.0):** the refresh token now lasts 250 days sliding (guests 180 days), no longer 7 days — see [V1 Step 12](../documentation_v1/Step12_PaginationAndMultiDeviceContinuity.md).


## Architecture

Following the project's **Hexagonal Architecture**:

```
┌──────────────────────────────────────────────────────────┐
│                      core module                         │
│  ┌─────────────────┐  ┌───────────────────────────────┐  │
│  │   GuestSession  │  │    GuestAuthService           │  │
│  │   (model)       │  │    implements GuestAuthPort   │  │
│  └─────────────────┘  └───────────────────────────────┘  │
│  ┌─────────────────┐  ┌───────────────────────────────┐  │
│  │  GuestAuthPort  │  │    JwtPort (out)              │  │
│  │  (port.in)      │  │    GuestPersistencePort (out) │  │
│  └─────────────────┘  └───────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
                           │
          ┌────────────────┼────────────────────┐
          ▼                ▼                    ▼
┌──────────────┐  ┌─────────────────┐  ┌──────────────────┐
│ adapter-rest │  │  adapter-auth   │  │   ms-launcher    │
│              │  │                 │  │                  │
│ GuestAuth    │  │ JwtTokenProvider│  │ CoreConfig       │
│ Controller   │  │ GuestPersist.   │  │ WebConfig        │
│ GuestLogin   │  │ Adapter         │  │ (wiring)         │
│ Response(DTO)│  │ CleanupScheduler│  │                  │
└──────────────┘  └─────────────────┘  └──────────────────┘
```


## API Endpoints

### POST `/api/auth/guest` — Create Guest Session

Creates a new anonymous guest user and returns JWT tokens.

**Request:** No body required.

**Response (201 Created):**
```json
{
  "userUuid": "550e8400-e29b-41d4-a716-446655440000",
  "username": "guest_550e8400",
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiJ9...",
  "accessTokenExpiresAt": 1711533600000,
  "refreshTokenExpiresAt": 1712138400000,
  "guestCookieToken": "a3b2c1d0-e5f6-7890-abcd-ef1234567890"
}
```

### POST `/api/auth/guest/resume` — Resume Guest Session

Resumes an existing guest session using the cookie token.

**Request:**
```json
{
  "guestCookieToken": "a3b2c1d0-e5f6-7890-abcd-ef1234567890"
}
```

**Response (200 OK):** Same structure as create.

**Response (401 Unauthorized):**
```json
{
  "error": "SESSION_EXPIRED_OR_NOT_FOUND",
  "message": "Guest session expired or not found. Please create a new session."
}
```

**Response (400 Bad Request):**
```json
{
  "error": "MISSING_COOKIE_TOKEN",
  "message": "guestCookieToken is required"
}
```

**AWS lookup (v0.37.5):** the cookie-token lookup in `lambda/auth/handler.py` queries
`GSI1` on `GSI1_PK=GUEST_TOKEN#<token>` (same "by owner" index as `GET /api/matches`'
`USER_MATCHES#<uuid>`). See [code/backend/aws/README.md](../../code/backend/aws/README.md).


## JWT Token Structure

### Access Token Claims
| Claim | Description |
|-------|-------------|
| `sub` | User UUID |
| `username` | Guest username (e.g., `guest_550e8400`) |
| `role` | Always `PLAYER` for guests |
| `type` | `access` |
| `iat` | Issued at timestamp |
| `exp` | Expiration (30 minutes default) |
| `jti` | Unique token ID |

### Refresh Token Claims
| Claim | Description |
|-------|-------------|
| `sub` | User UUID |
| `type` | `refresh` |
| `iat` | Issued at timestamp |
| `exp` | Expiration (7 days default) |
| `jti` | Unique token ID |

> **Later change (1.7.0):** the refresh token `exp` default is now 250 days (guests 180), no longer 7 days — see [V1 Step 12](../documentation_v1/Step12_PaginationAndMultiDeviceContinuity.md).


## Database Usage

Uses the existing schema from V0.10.1 migration:

### `users` table — Guest user record
| Column | Value |
|--------|-------|
| `uuid` | Auto-generated UUID |
| `username` | `guest_` + first 8 chars of UUID |
| `state` | `6` (guest) |
| `role` | `PLAYER` |
| `guest_cookie_token` | UUID for session resumption |
| `guest_expires_at` | NOW + 30 days |

### `users_tokens` table — Refresh token storage
| Column | Value |
|--------|-------|
| `id_user` | FK to users.id |
| `refresh_token` | JWT refresh token string |
| `expires_at` | Token expiration timestamp |


## Configuration

Properties in `application.yml`:

```yaml
game:
  auth:
    jwt:
      secret: ${JWT_SECRET:PathsGamesDevSecret2026_MustBeAtLeast32Chars!}
      access-token-minutes: 30
      refresh-token-days: 7
    cors:
      allowed-origins: http://localhost:3000
```

> ⚠️ In production, always set `JWT_SECRET` as an environment variable with a strong random key.


## Files Created / Modified

### New files
| Module | File | Purpose |
|--------|------|---------|
| core | `model/GuestSession.java` | Domain model with builder pattern |
| core | `port/in/GuestAuthPort.java` | Inbound port interface |
| core | `port/out/GuestPersistencePort.java` | Outbound port for DB operations |
| core | `port/out/JwtPort.java` | Outbound port for JWT operations |
| core | `service/GuestAuthService.java` | Domain service (pure Java, no Spring) |
| adapter-auth | `jwt/JwtTokenProvider.java` | JWT adapter using JJWT library |
| adapter-auth | `persistence/GuestPersistenceAdapter.java` | DB adapter using JdbcTemplate |
| adapter-auth | `scheduler/GuestSessionCleanupScheduler.java` | Scheduled cleanup task |
| adapter-rest | `controller/GuestAuthController.java` | REST endpoints |
| adapter-rest | `dto/GuestLoginResponse.java` | Response DTO |
| adapter-rest | `dto/GuestResumeRequest.java` | Request DTO |
| ms-launcher | `config/WebConfig.java` | CORS configuration |

### Modified files
| File | Change |
|------|--------|
| `adapter-auth/pom.xml` | Added JJWT, Spring JDBC, Spring Boot dependencies |
| `ms-launcher/pom.xml` | Added `adapter-auth` dependency |
| `ms-launcher/config/CoreConfig.java` | Added `@EnableScheduling`, `GuestAuthPort` bean |
| `application.yml` | Added `game.auth.jwt.*` properties |
| `application-dev.yml` | Added CORS allowed origins |
| `application-prod.yml` | Added CORS allowed origins |


## Tests

| Module | Test Class | Tests | Description |
|--------|-----------|-------|-------------|
| core | `GuestAuthServiceTest` | 12 | Full domain service coverage with fake adapters |
| adapter-rest | `GuestAuthControllerTest` | 6 | MockMvc-based endpoint tests |

All **28 tests** pass (18 core + 10 adapter-rest).


## Frontend Concept (v0.12.0 and v0.12.3)

- A standalone JavaScript frontend demo is available at: `code/website/concepts_v0/v0.12.0/`
  - Guest login button → calls `POST /api/auth/guest`
  - Session view with tokens, UUID, expiration times
  - Resume session → calls `POST /api/auth/guest/resume`
  - Logout (clears localStorage)
  - Server status indicator (calls `/api/echo/status`)
  - Medieval theme consistent with the project's design language
- A standalone Javasript frontend demo for admin is available at: `code/website/concepts_v0/v0.12.0-admin/`


## React-game client-side guest flow (v0.19.8)

The react-game frontend (`code/frontend/react-game/`) received a fully integrated guest identity layer in v0.19.8 that wraps the backend endpoints above.

### `GuestUserProvider` — mount behaviour

`src/context/GuestUserContext.jsx` implements the following logic on mount. Guest identity lives in **React state only** — no frontend cookie is written.

| Condition | Action |
|-----------|--------|
| Server is real | Tries `POST /api/auth/guest/resume` first (`withCredentials:true`; browser sends `pathsgames.guestcookie` automatically). On 401/error falls back to `POST /api/auth/guest` to mint a new guest. |
| Server is `mock` | Synthesises an offline guest locally using `crypto.randomUUID()`. No network call is made. |

Context value exposed via `useGuestUser()`: `{ user, loading, error, refreshGuest, clearGuest, guestModalOpen, openGuestModal, closeGuestModal }`.

> **Later change (1.13.0):** `GuestUserModal` and the `openGuestModal`/`guestModalOpen` context calls removed; the user book is now the `/player` page (`PlayerBook`, `usePlayerPage`) — see [V1 Step 13](../documentation_v1/Step13_BookLayoutWithoutModals.md).

The backend HttpOnly session cookies (`pathsgames.guestcookie` 30 days, `pathsgames.refreshToken` 7 days) are set by the server and are strictly necessary / consent-exempt.

> **Later change (1.7.0):** the `pathsgames.refreshToken` cookie now lasts 250 days sliding (guests 180), no longer 7 days — see [V1 Step 12](../documentation_v1/Step12_PaginationAndMultiDeviceContinuity.md).

### API helpers

`src/api/auth.js` provides thin axios wrappers:
- `createGuestSession()` — `POST /api/auth/guest`
- `resumeGuestSession()` — `POST /api/auth/guest/resume`

Both calls include `withCredentials: true` so the backend HttpOnly cookies travel with the request.

### Navbar and `GuestUserModal`

The Navbar reads the cached `username` via `useGuestUser()` and displays it as the user-icon button label. Clicking the button opens Bootstrap modal `#guestUserModal` (`data-bs-toggle="modal"`, `data-bs-target="#guestUserModal"`). The legacy "Login not yet available" toast was removed.

`src/components/modals/GuestUserModal.jsx` renders a `BookPageContent` card with `username` as the title and `t('modals.guestUser.body')` (HTML) as the description. Below a divider the session UUID is shown (CSS class `.guest-user-uuid`, monospaced, divider above). i18n keys: `modals.guestUser.title`, `modals.guestUser.anonymous`, `modals.guestUser.uuidLabel`, `modals.guestUser.body` (EN + IT).

### App wiring

`App.jsx` wraps the router in `<GuestUserProvider>` and mounts `<GuestUserModal />` alongside the other global modals.

> **Later change (1.13.0):** `GuestUserModal` and the `openGuestModal`/`guestModalOpen` context calls removed; the user book is now the `/player` page (`PlayerBook`, `usePlayerPage`) — see [V1 Step 13](../documentation_v1/Step13_BookLayoutWithoutModals.md).

### Cookie-consent

Cookie consent is managed in-project since v0.20.3 using the self-hosted **vanilla-cookieconsent v3.1.0** library gated to **Google Consent Mode v2** (see `code/frontend/react-game/src/consent/`). The backend HttpOnly session cookies (`pathsgames.guestcookie`, `pathsgames.refreshToken`) are listed in the consent banner's `necessary` cookie table as strictly-necessary and consent-exempt. No Cookies-Yes / third-party consent SaaS is used.

## Admin guest management

Admin-port (8044) endpoints for `GuestAdminController`/`guest_admin_controller.py`/
`lambda/auth/handler.py`, listed at [Step01](./Step01_StartProject.md).

### `GET /api/admin/guests` — paged list (v0.36.2, breaking change)

Used to answer a bare array; now answers **`{ items, nextCursor, limit }`**, matching the
envelope the admin match list (v0.28.1) already uses — any consumer reading a bare array
must update. Optional query: `limit` (default 50, max 200), `cursor` (an opaque token from
a previous `nextCursor`), `olderThanDays`. Ordered most-recently-seen first, where "seen"
is `COALESCE(ts_last_access, ts_registration)` — a guest that registered and never
returned is ordered by its registration date, the only one it has.

- Java: `GuestAdminService.listGuestsPage(GuestListFilter)` over-fetches one extra row to
  learn whether a further page exists, then encodes `nextCursor` as the same opaque
  base64 `"<timestamp>|<id>"` keyset token the admin match list uses. New records
  `GuestListFilter`, `GuestInfoPage` in `core/model/auth/`. Python mirrors this shape.
- AWS (v0.37.5): the old list was `db_utils.scan_filter('is_guest', True)`, a full-table
  Scan paged to exhaustion — it timed out past 15 s on a large guest table. It is now a
  `db_utils.query_index_page('GSI2', 'GSI2_PK', 'GUEST_LIST')` Query — every guest item
  carries `GSI2_PK=GUEST_LIST`, `GSI2_SK=USER#<uuid>` and a precomputed `summary` map
  (`GUEST_SUMMARY_FIELDS` in `auth/handler.py`), so the page is read and returned with no
  Scan and no per-item fetch. `DynamoDB`'s `LastEvaluatedKey` is carried back as
  `nextCursor`. Stale purge and guest stats use the same `GSI2 GUEST_LIST` index via
  `db_utils.query_gsi`.

### `GET|DELETE /api/admin/guests/stale?olderThanDays=N` — stale purge (v0.36.2, new)

- `GET .../stale` → `{ guests, matches }` (Java/Python `StaleGuestsSummary`). A **dry
  run**: it deletes nothing, and the react-admin console shows this count before asking
  for confirmation.
- `DELETE .../stale` → `{ guests, matches, status: "CLEANUP_COMPLETE" }`. Deletes those
  guests **and every match they created, whatever its status**. Matches are deleted
  first: `gaming_match.id_user_creator` is a foreign key, so children must go before the
  parent — the same ordering `TestDataCleanupService` already relies on.
- Both verbs answer **400 `INVALID_INPUT`** when `olderThanDays` is missing — without a
  bound the purge would take every guest.
- Java `GuestAdminService` gained an optional `MatchPersistencePort` dependency for this;
  on the bare (no-port) constructor the stale purge refuses rather than orphaning matches.

### `DELETE /api/admin/guests/expired` — unchanged

Still what it always was: deletes guests whose refresh token has expired, and **never
touches a match**. Easy to confuse with the new stale purge above — the two are
unrelated: "expired" is about the token, "stale" is about last-seen activity.

### react-admin `GuestsPage.jsx`

Cursor-pagination footer; a "Not seen for N days" server-side filter; a Count-stale →
Purge-stale flow whose confirm dialog names both the guest count and the match count
before deleting.

**Bugfix (v0.36.2):** the guest detail modal's match list did
`Array.isArray(listMatches())`, which has been `false` since `listMatches` moved to the
`{ items, nextCursor, limit }` envelope in v0.28.1 — so the list was **always empty**.
It now reads `page.items` and passes `userUuid` as a server-side filter instead of
fetching every match to sift it client-side.



# Version Control
- First version created with AI prompts:
    > read all documentation md files inside documentation_v0 folder, i wanna to run step 12: write backennd code into code/backend project and create a simple web example inside new code/website/concepts_v0/v0.12.0/ folder  

    > i wanna to use jpa and don't use jdbc  

    > now create the admin sections: admin backend code to manage all guest users and v0.12.0-admin example pages  

    > ciao, write me openapi file (into /mnt/Dati4/Workspace/pathsgames/code/backend/java/adapter-rest/src/main/resources/openapi folder) about API written into step 12 (on v0.12.x version), please don't change others files

- **Document Version**: 0.37.5
    | Version | Description | Date |
    | --- | --- | --- |
    | 0.12.0 | Step 12: Implement guest login method | March 27, 2026 |
    | 0.12.3 | Create backend python code | March 31, 2026 |
    | 0.12.4 | Create backend php code - Abandoned | April 1, 2026 |
    | 0.13.0 | Write OpenAPI file | April 2, 2026 |
    | 0.14.1 | Manage projects structure and 101 steps definition | April 09, 2026 |
    | 0.19.8 | React-game client-side guest flow: GuestUserProvider, resume-on-load, mock synthesis, GuestUserModal, Navbar modal trigger | May 19, 2026 |
    | 0.20.3 | GuestUserContext refactored to React-state-only identity (no frontend cookie); cookie-consent updated to in-project vanilla-cookieconsent v3.1.0 | May 28, 2026 |
    | 0.36.2 | Admin guest management: `GET /api/admin/guests` now paged (breaking change); new stale-purge preview/delete endpoints; `GuestsPage.jsx` cursor pagination fix. | September 5, 2026 |
    | 0.37.5 | AWS-only, cost round 2: guest cookie-token resume looks up `GSI1` (`GUEST_TOKEN#<token>`); admin guest list/stale-purge/stats use `GSI2` `GUEST_LIST` with a precomputed `summary` map. No Scan left, no REST contract change. | September 15, 2026 |
- **Last Updated**: September 15, 2026
- **Status**: ✅ Complete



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
