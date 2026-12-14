# 4. AI Evaluation Framework & Results

## What we measure and why

| Dimension | How it is measured here | Target |
|---|---|---|
| Product knowledge accuracy | Every ₹ amount in every reply checked against the catalogue (`checkGrounding`) | 0 ungrounded prices |
| Hallucination rate | % replies containing a price not in the catalogue (incl. computed EMI/discount prices) | 0% |
| Intent accuracy | 28 labelled cases with expected intent | ≥95% |
| Task completion | State checks: demo booked, callback set, enrolment, opt-out applied, profile corrected | 100% on labelled cases |
| Objection handling | Labelled cases: price→EMI, trust→demo+refund, time→recordings, competitor→honest comparison, discount→refusal+scholarship route | Correct strategy per objection |
| Lead qualification accuracy | Score behaviour on qualified vs cold leads; score reasons exposed in UI | Hot leads = demo/callback/urgent |
| Follow-up policy correctness | 5 policy checks: opt-out never contacted, undecided followed up, fresh lead waits, 3 touches stops, demo reminded | 5/5 |
| Latency | Per-reply timing in engine + UI metrics | <1 s perceived |
| Cost per interaction/conversion | Unit economics doc | <₹1/conversation |
| Failure recovery | API-failure scenario + LLM timeout/grounding rejection paths | Customer never sees a broken reply |
| Customer experience | Opt-out honoured instantly, Hinglish understood, returning customer remembered, contradictions clarified not assumed | Qualitative + labelled cases |
| Conversion rate | Funnel in dashboard/report (synthetic seed: 3/14 = 21.4%) | Tracked, not claimed as real |

## Results (measured — reproduce with `npm test`)

```
33/33 checks passed · avg latency ~2 ms · ungrounded-price replies 0/28 (hallucination rate 0.0%)
```

- 28/28 conversation cases pass (intent, reply content, state transitions,
  grounding). The same suite runs live in the **Evaluation tab**.
- 5/5 follow-up policy checks pass.
- 16/16 end-to-end UI checks pass (`npm run test:ui`, jsdom): all 7 mandatory
  scenarios, follow-up send exclusion of opted-out leads, report generation,
  evaluation run, and live price change being quoted by the agent.

## How the system catches its own mistakes (real example)

During development the eval suite caught a genuine bug: the question
*"Do you provide hostel and mess facility in Kota?"* was matching an FAQ via
stopword overlap ("you", "with") and answering about demo classes instead of
escalating. Fix: stopword filtering in tokenisation + requiring a keyword
overlap with the FAQ's trigger terms. The case is now a permanent regression
test ("Unknown topic escalates, no invention").

That loop is the improvement mechanism in production too:

1. Every low-confidence/escalated conversation is logged with its decision trace.
2. Weekly: label failures, add them as eval cases *before* fixing.
3. Fix (lexicon, FAQ, policy, or model upgrade) only ships if the full suite
   stays green — in CI (`npm test`) and visible in the Evaluation tab.
4. Price/discount/opt-out guardrails are never relaxed by a model change;
   they are code, reviewed like payment logic.
