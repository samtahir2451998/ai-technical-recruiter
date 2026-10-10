# ADR-0013 — Candidate access (invitation link + email code) and consent records

- **Status:** Accepted for pilot build (owner 2026-10-10: 12-hour candidate session; draft notice text marked for legal review; link expiry and invite screen per Claude's competitor-based recommendation)
- **Date:** 2026-10-10
- **Related:** D07, D15, D18, D28, ADR-0012, THREAT_MODEL §5, P02-06, P02-07, P02-09

## Decision
1. **No candidate passwords (D07).** A recruiter (permission `candidates.invite`: Owner, Member) invites by email. The link is `{App:PublicBaseUrl}/invite#<token>`: 32 random bytes, base64url; only `HMAC-SHA256(Auth:CodeHmacKey, "invite|"+token)` is stored. The token is in the URL **fragment**, so it never reaches server/CDN logs or Referer headers, and the API never returns it.
2. **Opening a link does nothing by itself** (safe against email link-scanners). The candidate asks for a 6-digit code, sent only to the invited address: hashed, single use, 10 min, 5 attempts per code, 5 codes per 15 min per invitation, plus the per-IP rate limit. Two simultaneous checks of one code: the row's concurrency token lets only one win.
3. **Candidate session** = separate cookie `__Host-aitr-c` (HttpOnly, Secure, SameSite=Strict), 12 hours, not sliding, bound to one invitation. Staff endpoints ignore it; candidate endpoints accept only it. Every candidate request re-checks the invitation (exists, not cancelled, not expired, session stamp matches) — cancelling rotates the stamp, so open sessions end at once.
4. **Link expiry:** recruiter chooses 1–60 days, default 14 (competitor check 2026-10-10: CodeSignal default 14 days; Codility recommends 3–14; HackerRank recruiter-set). "Send a new link" replaces the token (old link dies) and sets a new expiry; a cancelled invitation cannot be resent.
5. **Pre-tenant lookup:** the token carries no tenant, so one narrow `SECURITY DEFINER` function `app.resolve_candidate_invitation(hash)` returns only (invitation id, tenant id) for an exact hash match; everything after runs under the tenant filter and RLS. `EXECUTE` is revoked from PUBLIC and granted to `aitr_app`.
6. **Consent (P02-07, D18):** notices have a key, version and text; each answer is a `consent_records` row with notice version and SHA-256 of the exact text shown. The table is **append-only** (trigger). The latest row per notice is the current answer; a new notice version re-opens onboarding; history is never rewritten. Required notices must be accepted (otherwise "contact the company for an alternative"); camera presence is a real Yes/No.
7. **Notice wording is DRAFT** and labelled "legal review needed" in the text itself. It must be replaced by counsel-approved, per-market notices (with new versions) before any real candidate (D03).

## Consequences
+ A forwarded link alone is useless; revocation is immediate; consent is provable (version + text hash) and tamper-evident.
− Candidates need email access on each new device / after 12 h. One invitation per session (a list of all a person's invitations would need a cross-tenant identity — deliberately not built).
− Production still needs an email provider (open owner decision) and per-workspace notice policies (C1, later).
