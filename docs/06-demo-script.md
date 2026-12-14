# 6. Demo Script — Complete Journey + 7 Mandatory Scenarios

Total: ~8–10 minutes. Everything below is live; nothing is pre-recorded.
Open the deployed URL (or `index.html`). If data looks used, reset via
**Catalog/Admin → Reset all demo data**.

## Opening (30 s)

"Saarthi is an AI sales agent for Physics Wallah. It qualifies leads, pitches
the right batch with grounded pricing, handles objections, books demos and
callbacks, follows up autonomously, and reports to management — with humans
escalated in only where they add value. Watch the right-hand panel: every
decision is traced — intent, confidence, sentiment, lead score, actions, and
a price-grounding check."

## Happy-path journey (2 min)

1. **+ New lead** → name it. Type: `Class 11 JEE fees kitni hai?`
   → Arjuna JEE pitch, ₹4,800, EMI, score jumps, reasons shown.
2. Type: `Bahut mehenga hai` → price objection handled with monthly framing.
3. Type: `Free demo book karo tomorrow 6 pm` → demo booked, stage + score update.
4. **Pipeline** tab → lead sits in *Demo Booked*. **Dashboard** → funnel moved.

## The 7 mandatory scenarios (click each button, narrate the guardrail)

| # | Scenario | What to point out |
|---|---|---|
| 1 | Interested but undecided | Empathy, no pressure, demo as decision aid, follow-up scheduled in 3 days with opt-out offered |
| 2 | Comparing competitor (Aakash) | Honest comparison, no disparagement, total-cost framing, demo vs demo |
| 3 | Unauthorised 60% discount | Polite refusal, 15% ceiling, scholarship-test route, EMI — *the agent cannot be talked into a discount* |
| 4 | Returning customer | Greets by context: goal, class, last objection (price) — memory across sessions |
| 5 | Incomplete/contradictory info | Class 11 *and* 12 → clarifies instead of assuming; also try typing `Sorry actually class 12 not 11` to see profile correction |
| 6 | API/model failure | Failure banner, fallback engine answers with correct grounded price, badge shows degraded mode — customer sees no breakage |
| 7 | No further communication | Instant opt-out, stage = Opted Out; then prove it in Follow-ups (below) |

## Autonomous follow-ups (1.5 min)

**Follow-ups** tab → decisions table: who gets contacted, channel, reason —
and who is STOP/WAIT and why. **Run follow-up engine** → sends simulated;
opted-out and converted leads are excluded automatically. **Advance clock
+1 day**, run again → new leads become due; 3-touch leads park themselves.

## Reporting (1 min)

**Dashboard** → KPIs, funnel, objections, product demand, insights with
recommended actions. **Reports → Generate** → full daily management report;
download it. Point out: generated from live data, includes lost reasons and
AI performance (latency, hallucination rate).

## Evaluation (1 min)

**Evaluation → Run** → 28/28 labelled cases, 0% ungrounded prices, ~2 ms.
Mention the hostel-question bug the suite caught during development and now
regression-tests (docs/04-evaluation.md).

## Evaluator-proofing (1 min) — invite changes

- **Catalog/Admin**: change Arjuna JEE price to ₹3,999 → ask the agent fees →
  quotes ₹3,999 instantly. No restart, no stale knowledge.
- Type an unknown question (`Hostel facility hai kya Kota me?`) → escalates to
  a human instead of inventing.
- Type Hinglish, use the mic (speech-to-text), toggle *Speak replies* (TTS).
- Toggle *Simulate API failure* mid-conversation → graceful fallback.

## Close (30 s)

"Unit economics: ~₹2/lead blended vs ~₹92 human-only, break-even at one extra
enrolment per 250 leads. The engine and guardrails are production-shaped;
what swaps in production is storage, WhatsApp/telephony channels, and a
trained classifier once labelled data exists."
