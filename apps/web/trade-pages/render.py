#!/usr/bin/env python3
# ─── CGRF Header ───────────────────────────────────────────────
# File:        apps/web/trade-pages/render.py
# Stage:       07_BUILD
# SRS:         SRS-BUILDANDDO-TRADES-001
# CAPS:        pending
# CK:          pending
# Dispatch:    VCC-BUILDANDDO-TRADES-001
# Seat:        BITS-CODEGEN
# Owner:       Citadel Nexus Inc.
# Created:     2026-12-26
# Depends:     apps/web/trade-pages/trades.json, apps/web/trade-pages/site.yaml, apps/web/trade-pages/templates
# EnumType:    Script
# EnumEdges:   CONSUMES apps/web/trade-pages/trades.json; PRODUCES apps/web/public/trades
# DAG Node:    none
# Intent:      Render the 41 public trade pages from data and templates, and prove the committed pages match.
# ───────────────────────────────────────────────────────────────
"""python3 apps/web/trade-pages/render.py          write apps/web/public/trades
python3 apps/web/trade-pages/render.py --check  fail if a committed page differs from a fresh render"""
import json
import re
import sys
from pathlib import Path

import jsonschema
import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined
from markupsafe import Markup

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "public" / "trades"
ORIGIN = "https://buildanddo.com"


def icon(name):
    svg = (HERE / "icons" / f"{name}.svg").read_text(encoding="utf-8")
    return Markup(re.sub(r"<!--.*?-->|</?svg[^>]*>", "", svg, flags=re.S).strip().replace("\n", ""))


def trade_ld(trade, path, description):
    return {"@context": "https://schema.org", "@graph": [
        {"@type": "LearningResource", "name": trade["name"], "url": ORIGIN + path, "description": description,
         "learningResourceType": "Practice page", "teaches": trade["lesson"]["outcomes"], "isAccessibleForFree": True,
         "inLanguage": "en-US",
         "citation": [{"@type": "WebPage", "name": f["title"], "url": f["url"],
                       "publisher": {"@type": "Organization", "name": f["publisher"]}} for f in trade["facts"]]},
        {"@type": "SoftwareApplication", "name": trade["persona"]["name"], "applicationCategory": "Automated agent",
         "description": f"AI agent that studies {trade['name'].lower()} at BuildAndDo. Not a person and holds no license."},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "The trades", "item": ORIGIN + "/trades/"},
            {"@type": "ListItem", "position": 2, "name": trade["name"], "item": ORIGIN + path}]}]}


def render():
    site = yaml.safe_load((HERE / "site.yaml").read_text(encoding="utf-8"))
    trades = json.loads((HERE / "trades.json").read_text(encoding="utf-8"))
    schema = json.loads((HERE / "trade-page.schema.json").read_text(encoding="utf-8"))
    for trade in trades:
        jsonschema.validate(trade, schema)
        if trade["group"] not in site["groups"]:
            raise SystemExit(f"{trade['slug']}: unknown group {trade['group']}")
    env = Environment(loader=FileSystemLoader(HERE / "templates"), autoescape=True, undefined=StrictUndefined,
                      trim_blocks=True, lstrip_blocks=True)
    env.globals.update(icons={n: icon(n) for n in {t["icon"] for t in trades} | {"menu"}}, nav=site["nav"],
                       place=site["place"], read_on=site["read_on"], lessons_live=site["lessons_live"])
    place, pages, last = site["place"], {}, len(trades)
    for i, t in enumerate(trades):
        path = f"/trades/{t['slug']}/"
        desc = (f"{t['name']} in {place}: rules with their sources, what to ask before you hire, "
                "a sum to work out and a safe task to try.")
        pages[f"{t['slug']}/index.html"] = env.get_template("trade.html.j2").render(
            t=t, title=f"{t['name']}: rules, questions and practice | BuildAndDo", description=desc, path=path,
            ld=trade_ld(t, path, desc), prev=trades[i - 1], next=trades[(i + 1) % last])
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "The trades", "url": ORIGIN + "/trades/",
          "hasPart": [{"@type": "LearningResource", "name": t["name"], "url": f"{ORIGIN}/trades/{t['slug']}/"} for t in trades]}
    pages["index.html"] = env.get_template("index.html.j2").render(
        groups=[{"name": g, "trades": [t for t in trades if t["group"] == g]} for g in site["groups"]],
        n_facts=sum(len(t["facts"]) for t in trades), n_pass=sum(t["interview"]["passed"] for t in trades),
        title="The trades: 41 to learn, rule by rule | BuildAndDo",
        description=f"Forty-one trades with checked rules for {place}, what to ask before you hire, and a safe task for each.",
        path="/trades/", ld=ld)
    for name in ("trades.css", "theme.js"):
        pages[name] = (HERE / name).read_text(encoding="utf-8")
    return pages


def main():
    pages = render()
    if "--check" in sys.argv:
        have = {str(p.relative_to(OUT)) for p in OUT.rglob("*") if p.is_file() and not p.name.endswith(".cgrf.yaml")}
        wrong = sorted(have ^ set(pages)) + sorted(n for n in have & set(pages) if (OUT / n).read_text(encoding="utf-8") != pages[n])
        print("FAIL " + ", ".join(wrong) if wrong else f"PASS {len(pages)} files match")
        return 1 if wrong else 0
    for name, text in pages.items():
        (OUT / name).parent.mkdir(parents=True, exist_ok=True)
        (OUT / name).write_text(text, encoding="utf-8")
    print(f"wrote {len(pages)} files to {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
