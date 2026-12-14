# Saarthi — End-to-End AI Sales Agent for Physics Wallah

**FDE Assignment 2026–27** · Forward Deployed Engineer take-home

Saarthi is a working AI sales agent that runs a significant part of Physics Wallah's
(JEE / NEET / Foundation coaching) sales workflow end-to-end:

**Lead ingestion → qualification → personalised pitch → objection handling →
free-demo booking / callback / enrolment → autonomous follow-ups →
automated reporting & business intelligence → evaluation.**

It is not a scripted decision tree: intent, entities, sentiment, retrieval,
recommendation, lead scoring, follow-up decisions and report insights are all
computed at runtime from the conversation and the live catalogue.

## Run it (30 seconds)

No build step, no dependencies, no API key required.

```bash
# option 1: just open the file
open index.html            # or double-click it

# option 2: serve it
npm start                  # python3 -m http.server 8000 → http://localhost:8000

# tests (engine evaluation suite)
npm test                   # 33/33 checks
npm i && npm run test:ui   # 16/16 browser-UI checks (jsdom)
```

**Deploy:** drag the project folder onto [Netlify Drop](https://app.netlify.com/drop),
or push to GitHub and import into Vercel/Netlify as a static site. There is no
backend to configure; state persists in the browser (localStorage).

## What to try first (2-minute tour)

1. **Agent Chat** — click the 7 *Mandatory demo scenarios* buttons (undecided,
   competitor, unauthorised discount, returning customer, contradictory info,
   API failure, opt-out). Watch the *Lead intelligence* panel: intent,
   confidence, sentiment, score, actions, price-grounding check.
2. **Pipeline (CRM)** — every lead by funnel stage; click to reopen a chat.
3. **Dashboard** — funnel, objections, product demand, auto-generated insights.
4. **Autonomous Follow-ups** — run the engine; opted-out/converted leads are
   excluded automatically. Advance the simulated clock and run again.
5. **Reports** — generate + download the daily management report.
6. **Evaluation** — run the 28-case labelled suite live in the browser.
7. **Catalog / Admin** — change a price, then ask the agent the fees: it quotes
   the new price instantly. (This is the "evaluator changes product info" test.)

Optional: add a Google Gemini API key in Catalog/Admin and the LLM rephrases
agent replies (guardrail-checked, with automatic fallback). The app is fully
functional without it — see `docs/03-model-selection.md` for why.

## Repository map

| Path | What it is |
|---|---|
| `index.html`, `css/styles.css` | App shell + UI |
| `js/catalog.js` | Product catalogue + FAQ knowledge base (single source of truth for prices) |
| `js/engine.js` | Pure agent engine: intent, entities, TF-IDF retrieval, recommendation, lead scoring, guardrails, follow-up policy, reporting |
| `js/llm.js` | Optional Gemini rephrasing adapter with grounding check + fallback |
| `js/seed.js` | 14 synthetic seed leads (no real customer data) |
| `js/eval-cases.js` | 28 labelled evaluation cases (shared by UI + tests) |
| `js/app.js` | UI wiring: chat, CRM, dashboard, follow-ups, reports, evaluation, admin |
| `tests/run-tests.js` | Engine + policy evaluation suite (`npm test`) |
| `tests/ui-test.js` | End-to-end UI checks in jsdom |
| `docs/` | Business understanding, architecture, model selection, evaluation, unit economics, demo script, limitations, sample report |

## Documentation

1. [Business understanding](docs/01-business-understanding.md)
2. [System architecture](docs/02-architecture.md)
3. [Model selection & benchmarking](docs/03-model-selection.md)
4. [Evaluation framework & results](docs/04-evaluation.md)
5. [Unit economics](docs/05-unit-economics.md)
6. [Demo script (all 7 mandatory scenarios)](docs/06-demo-script.md)
7. [Limitations & improvement roadmap](docs/07-limitations.md)
8. [Sample automated daily report](docs/sample-daily-report.md)

## Honesty notes

- Catalogue prices are **synthetic/indicative**, modelled on affordable online
  coaching positioning, and are editable in Catalog/Admin. The agent may only
  quote prices that exist in the catalogue (grounding rule).
- All leads are synthetic. No real customer is contacted; follow-ups and
  payment links are simulated and labelled as such.
- Measured numbers (latency, eval pass rate) come from running the included
  test suite. Market/cost figures are labelled as estimates/assumptions.
