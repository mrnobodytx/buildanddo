# ─── CGRF Header ───────────────────────────────────────────────
# File:        .bits/srs/SRS-BUILDANDDO-TRADES-001.md
# Stage:       04_HYPOTHESIZE
# SRS:         SRS-BUILDANDDO-TRADES-001
# CAPS:        pending
# CK:          pending
# Dispatch:    VCC-BUILDANDDO-TRADES-001
# Seat:        BITS-CODEGEN
# Owner:       Citadel Nexus Inc.
# Created:     2026-12-26
# Depends:     apps/web/trade-pages/render.py
# EnumType:    Doc
# EnumEdges:   EXTENDS apps/web/public
# Intent:      Specify a public page for each of the 41 trades, with its AI agent, its checked rules and a safe task.
# ───────────────────────────────────────────────────────────────

# SRS-BUILDANDDO-TRADES-001 — A public page for each trade

**Status:** draft, waiting for the owner **Risk:** A1 **Seat:** BITS-CODEGEN

## Problem

BuildAndDo teaches by missions, but has nothing for someone who wants to learn a
trade, or to know what to ask before they hire one. The 41 trades have AI agents
and their interview answers, and nowhere public that shows them.

## Intent

One static page for each trade, plus an index, under `/trades/`. Each page shows
the trade's AI agent (named as an AI agent, with no license), the rules that were
checked and where, what to ask first, one worked sum, how the agent did in its
interview including what it left out, and one safe task to try.

## Scope

- `apps/web/trade-pages/`: data, JSON Schema, Jinja2 templates, styles, icons and `render.py`.
- `apps/web/public/trades/`: the 42 rendered pages, one stylesheet, one script.

## Rules the pages keep

1. A rule shows with its publisher and page address. An agent's answer is quoted as the agent's.
2. No page gives an agent a school, employer, license or years of experience.
3. No lesson answer is in this repository. It is public.
4. A page is never edited by hand. Change the data or a template and render again.

## Out of scope, each needs its own yes

- The menu, sitemap and `llms.txt`: they come from `apps/web/src/lib/publicPages.js`, a shared file (A2).
  Suggested entry: path `/trades/`, label `Trades`, type `CollectionPage`, nav false at first.
- The 41 lessons: a private seed and a database migration. `lessons_live` in `site.yaml` stays
  false until they are loaded, so no page links to a lesson that is not there.
- Deployment (A3, a human's).

## Not verified

- Whether the live host serves folders under `/trades/` as the nginx file in this repository does.
- The checks that need a PocketBase binary or a private lesson key file. Neither was available here.

## Merging

A pull request labelled `actor:agent` on a `bits/SRS-*` branch merges itself once GitLab passes it,
unless it is a draft. This one stays a draft until the owner says to merge it.

## Verification

```bash
python3 apps/web/trade-pages/render.py --check
python3 scripts/ci/verify_public_boundary.py
python3 scripts/ci/agent_context.py --check
```
