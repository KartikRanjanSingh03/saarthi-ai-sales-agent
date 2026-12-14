# 5. Estimated Unit Economics

All figures below are **estimates/assumptions for planning**, labelled as such.
Measured facts from this build: local-engine cost ₹0/conversation, latency ~2 ms.

## Assumptions

| Input | Value | Basis |
|---|---|---|
| Average enrolment fee | ₹4,800/year | Catalogue mid-point |
| Gross margin on fee | 70% | Assumption (teaching/content largely fixed cost) |
| Human counsellor fully-loaded cost | ₹35,000/month ≈ ₹220/hour | Assumption, Tier-2 city |
| Human time per lead (calls + follow-ups) | ~25 min | Assumption |
| Agent conversation | ~8 messages | Observed in demo flows |
| LLM rephrase cost (if enabled) | ~₹0.02/message | Estimate from public Flash-class per-token pricing, ~600 tokens/message |
| WhatsApp template message | ~₹0.30–0.80/message | Estimate, India utility/marketing rates vary |
| Lead → enrolment conversion | 5–10% human-only; agent target +2–4 pts | Assumption to be validated in pilot |

## Cost per lead handled

| Path | Cost/lead | Notes |
|---|---|---|
| Human-only | ~₹92 | 25 min × ₹220/hr |
| Agent (local engine) | ~₹1–3 | Hosting + WhatsApp messages; compute ≈ ₹0 |
| Agent + LLM rephrase | ~₹1.20–3.20 | +8 × ₹0.02 |
| Agent + human only for hot/escalated (~20% of leads) | ~₹20 | Blended: 0.8×₹2 + 0.2×₹92 |

## Value per 1,000 leads/month (illustrative)

- Human-only: cost ~₹92,000; at 7% conversion → 70 enrolments × ₹4,800 = ₹3,36,000 revenue.
- Agent-blended: cost ~₹20,000; if faster response + disciplined follow-up lifts
  conversion to 9% → 90 enrolments = ₹4,32,000 revenue.
- **Delta: ~₹72,000 cost saved + ~₹96,000 incremental revenue per 1,000 leads**,
  before counting counsellor capacity redeployed to hot leads.
- Break-even: the agent pays for itself if it produces **one extra enrolment
  per ~250 leads** at these assumptions — a deliberately low bar.

## Sensitivity / what could break this

- If conversion lift is zero, the case still holds on cost alone (~₹72/lead saved).
- WhatsApp pricing or template-approval rules change → channel mix shifts to
  in-app/web chat; engine is channel-agnostic.
- LLM prices rise → turn rephrasing off; unit cost returns to ~₹0 compute with
  no capability loss on decisions.
- The real risk is trust: one wrong price or a message after opt-out costs more
  than a year of API bills. That is why guardrails, not generation quality,
  got the engineering budget.
