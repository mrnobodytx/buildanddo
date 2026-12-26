# ─── CGRF Header ───────────────────────────────────────────────
# File:        .bits/queue/VCC-BUILDANDDO-TRADES-001.md
# Stage:       11_COMMIT
# SRS:         SRS-BUILDANDDO-TRADES-001
# CAPS:        pending
# CK:          pending
# Dispatch:    VCC-BUILDANDDO-TRADES-001
# Seat:        BITS-CODEGEN
# Owner:       Citadel Nexus Inc.
# Created:     2026-12-26
# Depends:     .bits/srs/SRS-BUILDANDDO-TRADES-001.md
# EnumType:    Doc
# EnumEdges:   GATES bits/SRS-BUILDANDDO-TRADES-001-* branches
# Intent:      Give the trade pages dispatch a checkable shape.
# ───────────────────────────────────────────────────────────────

# Dispatch VCC-BUILDANDDO-TRADES-001

**SRS:** SRS-BUILDANDDO-TRADES-001 **Risk:** A1 **Seat:** BITS-CODEGEN **Status:** draft, not authorised yet

## Objective

Anyone can open `/trades/` and read a checked, sourced page for each of the 41 trades.

## Task table

| # | Task | Gate command | Status |
|---|------|--------------|--------|
| 1 | Render the pages from data and templates | `python3 apps/web/trade-pages/render.py --check && echo PASS \|\| echo FAIL` | done |
| 2 | Public boundary holds | `python3 scripts/ci/verify_public_boundary.py && echo PASS \|\| echo FAIL` | done |
| 3 | Registry and context lock agree | `python3 scripts/ci/agent_context.py --check && echo PASS \|\| echo FAIL` | done |

## Constraints

- Files this dispatch may touch: `apps/web/trade-pages/`, `apps/web/public/trades/`, `.bits/srs_registry.yml`,
  its spec and queue entry, and the three generated locks in `.bits/`.
- Files it must not touch: `apps/web/src/lib/publicPages.js`, the PocketBase migrations, deployment and CI files, secrets.
- Anything that would raise the risk tier above A1: the menu entry, the lessons, any deploy.

## Definition of done

- [x] Every gate command passes and the output is in the PR.
- [x] Each page was looked at on phone and computer sizes.
