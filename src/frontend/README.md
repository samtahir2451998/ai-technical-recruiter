# Frontend (P01-05)

React 19 + TypeScript + Vite static SPA for Cloudflare Workers Static Assets. No SSR, no server code.

```
npm ci            # install exact pinned versions
npm run dev       # local dev server
npm test          # Vitest (route guards, public routes, status chip)
npm run build     # type check + production build to dist/
npm run check:bundle   # fail if dist/ contains secrets or inline scripts
```

## What is here
- **Design system** (`src/styles/index.css`): approved Indigo + aqua tokens, fonts Plus Jakarta Sans / Inter / JetBrains Mono (self-hosted, OFL), AI gradient border (`.ai-border`), stagger, pulsing agent dots, reduced-motion off-switch.
- **Building blocks** (`src/components/ui`): `Button`, `Card` (icon-tile header, `ai` variant), `StatusChip` (one line), `AgentChip`.
- **Shells** (`src/components/layout`): public site, staff sidebar portal, candidate portal.
- **Routes** (`src/app/AppRoutes.tsx`): `/` and public pages, `/candidate/*`, `/org/:tenantId/{recruiter|evaluator|admin}/*`, `/platform/*`.

## Security notes
- Portal routes are locked: there is no sign-in until Phase 2, so every portal URL redirects to `/sign-in`. The route guard is UX only; the API enforces permissions and tenant scope.
- Only `VITE_PUBLIC_*` variables reach the bundle. Never put secrets in them.
- `public/_headers` sets a strict CSP (no inline scripts, `connect-src 'self'` until the API origin per environment is decided).
- `wrangler.jsonc` sets SPA fallback for deep links. Nothing is deployed without owner approval.

## Not built yet
Screen content for each portal (later phases), public pages other than the landing page, API client (P01-06 contracts exist on the backend), Playwright tests (browser binaries not installed).
