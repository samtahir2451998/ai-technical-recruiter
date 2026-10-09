# ADR-0002 — React + TypeScript + Vite SPA on Cloudflare

- **Status:** Accepted (binding stack 2026-10-08)
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** CLAUDE.md, FRONTEND_CLOUDFLARE_DEPLOYMENT.md, D25

## Context
Five role portals; frontend code is untrusted; static hosting is cheap and fast.

## Decision
One React + TypeScript + Vite SPA (Tailwind, shadcn/ui, Radix, React Router, TanStack, React Hook Form + Zod, Monaco) deployed to Cloudflare Workers Static Assets. Business data only via versioned APIs; no secrets in bundles. Workers Builds produce previews; going live needs owner approval.

## Consequences
+ Free static hosting (Cloudflare: requests to static assets are free). − CORS, CSP and token strategy must be designed in P02. Frontend work is blocked until UI approval.
