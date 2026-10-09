# ADR-0010 — Claude Design workflow and originality rule

- **Status:** Accepted (owner decisions 2026-10-09, D25, D27)
- **Date:** 2026-10-09
- **Decision owner:** Project owner (samtahir2451998); proposed by Claude Code (coordinator)
- **Related:** D25, D27, UI_BLUEPRINT §14–15

## Context
The owner requires a unique, competitive product and uses Claude Design for screens.

## Decision
Screens are designed in Claude Design from the approved UI blueprint; the owner approves before frontend code; designs sync via /design-sync. Never duplicate competitor screens, layouts, workflows or feature names; each screen records the closest competitor pattern and how it differs (UI_BLUEPRINT §14). Browser work runs only on the owner's laptop.

## Consequences
− Claude Design is moving into Artifacts (current version usable until December 14); export or sync approved designs before then.
