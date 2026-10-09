# ADR-0012 — Authentication, sessions and API protection

- **Status:** Accepted (owner approved 2026-10-10: "Yes i totally agree"; "go with current plan" = ASP.NET Core Identity)
- **Date:** 2026-10-10
- **Related:** D07, D21, D22, ADR-0009, THREAT_MODEL TB1/TB2/TB3, P02-01..05, P02-08

## Decision
1. **ASP.NET Core Identity** manages users and sessions: `UserManager`, `SignInManager`, lockout, security-stamp validation. It uses a custom user store over our `app_users` table (no Identity EF tables) and **no password store** — the product is passwordless, so password sign-in is impossible.
2. **Sign-in = one-time 6-digit email code** via a custom Identity token provider: code stored as HMAC-SHA256 (key `Auth:CodeHmacKey` from user secrets / environment), single use, 10-minute expiry, 5 attempts per code, 5 codes per 15 minutes per user, Identity lockout after 5 failures (15 min), per-IP rate limit (10/min). Request endpoint always answers 202 (no account enumeration).
3. **Sessions = secure cookie** `__Host-aitr`: HttpOnly, Secure, SameSite=Strict, host-only, path `/`. 12 hours by default; 30 days sliding with "remember this device". Security stamp checked on **every** request, so sign-out-everywhere takes effect immediately.
4. **API protection:** every endpoint requires a signed-in user unless explicitly anonymous; unsafe methods need the `X-AITR-CSRF: 1` header (OWASP custom-header defence; cross-site callers cannot add it without passing CORS); CORS allow-list from `Cors:AllowedOrigins` with credentials; 401/403 instead of redirects.
5. **Tenant access:** `/api/v1/tenants/{tenantId}/…` requires an active membership in an active workspace (else 404, no existence hint); the tenant scope is set from that membership; each endpoint declares a permission (`PermissionRequirement`), checked against the role map (Owner / Member [+review toggle] / Evaluator) — else 403, audited.
6. **Database second lock:** PostgreSQL row-level security on tenant-owned tables using `app.tenant_id` / `app.user_id` session settings set per connection by `TenantSessionInterceptor`. Writes must match the current tenant; users may read only their own memberships/join requests outside a tenant. The runtime role must never be a superuser or table owner (RLS bypass).
7. **Audit:** `audit_events` (per workspace) and `auth_events` (sign-in/access, no workspace) are append-only (database triggers reject UPDATE/DELETE). No plain-text email, code or IP is stored; email appears only as a keyed fingerprint.
8. **Other callers (later):** ATS/public API via API keys or OAuth client credentials (OpenIddict, separate ADR); webhooks signed; internal AI service private network only.

## Deployment requirement
Website and API must share one registrable domain (e.g. `app.example.com` + `api.example.com`) so the SameSite=Strict cookie works; production CSP `connect-src` must list the API origin. Data Protection keys must be persisted and shared across API instances before production.

## Consequences
+ No passwords to leak or reset; immediate revocation; two independent tenant-isolation locks; tamper-evident audit.
− Email delivery becomes critical (provider is an open owner decision; development uses a local pickup folder). Every request costs one user lookup for the stamp check (acceptable at pilot scale).
