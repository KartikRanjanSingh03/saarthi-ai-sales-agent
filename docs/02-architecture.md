# 2. System Architecture

## Principle: policy engine owns truth, LLM owns tone

The single most important design decision: **a deterministic policy engine
owns pricing, discounts, actions and escalation; an LLM (optional) only
rephrases**. A sales agent that can invent a price or promise a 60% discount
is a liability, not an asset. This split gives us natural language *and*
auditability, and it degrades gracefully when the model API fails.

```mermaid
flowchart TD
    C[Customer<br/>WhatsApp / Web chat / Voice] --> UI[Chat UI<br/>index.html + app.js]
    UI --> E[Agent Engine — js/engine.js]
    E --> I[Intent classifier<br/>weighted lexicon, EN + Hinglish]
    E --> X[Entity extraction<br/>class, goal, budget, timeline, slot]
    E --> S[Sentiment]
    E --> R[TF-IDF retrieval<br/>catalogue + FAQ knowledge base]
    E --> REC[Recommendation<br/>goal/class/budget fit scoring]
    E --> LS[Lead scoring<br/>explainable 0-100]
    E --> G[Guardrails<br/>price grounding · discount ceiling<br/>opt-out absolute · escalate on unknown]
    E --> A[Actions<br/>book demo · schedule callback<br/>payment link · escalate · follow-up]
    E -. approved reply .-> LLM[Optional LLM adapter — js/llm.js<br/>Gemini rephrase only]
    LLM -. grounding re-check, fallback on failure .-> UI
    A --> CRM[(Lead store<br/>localStorage in demo;<br/>Postgres/CRM in production)]
    CRM --> F[Follow-up policy engine<br/>who / when / channel / stop rules]
    CRM --> D[Dashboard + daily report<br/>funnel, objections, demand, insights]
    F --> C
    D --> M[Management]
    ADMIN[Catalog/Admin] --> CAT[(Catalogue — js/catalog.js<br/>single source of truth)]
    CAT --> E
```

## Components

| Component | File | Responsibility |
|---|---|---|
| Catalogue / KB | `js/catalog.js` | Products, prices, competitors, FAQs, guardrail constants. Editable live. |
| Engine | `js/engine.js` | Pure, DOM-free, network-free. Intent, entities, sentiment, TF-IDF retrieval, recommendation, lead score, reply policy, follow-up decisions, report generation, grounding check. Fully unit-testable in Node. |
| LLM adapter | `js/llm.js` | Optional Gemini rephrasing of the *approved* reply; 8 s timeout; output re-checked by grounding guard; any failure → engine reply. |
| UI | `index.html`, `js/app.js`, `css/styles.css` | Chat + lead intelligence inspector, CRM pipeline, dashboard, follow-up console, reports, evaluation runner, catalog admin. Voice in/out via Web Speech API. |
| Seed data | `js/seed.js` | 14 synthetic leads across all funnel stages. |
| Evaluation | `js/eval-cases.js`, `tests/` | 28 labelled cases + 5 policy checks, shared by browser and Node. |

## Data model (lead)

`id, name, phone, classLevel, goal, budget, timeline, decisionMaker, language,
stage, score, temperature, consent, channel, touches, lastContactDay,
demoSlot, callback, productId, objections[], disposition, history[]`

Stages: `New → Engaged → Undecided / Demo Booked / Callback Scheduled →
Converted`, with `Lost`, `Opted Out`, `Escalated` as terminal/side states.

## Key flows

**Conversation**: message → entities applied to profile (corrections handled,
contradictions clarified) → intent routed → retrieval/recommendation →
guardrails → reply + actions + score update → persisted → inspector shows the
full decision trace.

**Autonomous follow-up**: policy engine evaluates every lead against
consent, stage, days-since-contact, touches and score → `FOLLOW_UP / WAIT /
STOP` with a reason → message generated with lead context (product, price,
objection) → simulated send logged. Opt-out and converted leads are
structurally excluded; 3 touches without conversion parks the lead.

**Reporting**: funnel, product demand, objection counts, lost reasons, AI
latency/hallucination metrics and rule-based insights ("biggest objection is
X — lead with its counter") generated from live data; downloadable as Markdown;
in production this is a scheduled email/WhatsApp to management.

**Failure recovery**: API-failure toggle simulates the model API dying
mid-conversation. The local engine has already produced a grounded reply, so
the customer sees no breakage; the failure is logged and surfaced in the
inspector. The same path handles real LLM timeouts/errors and
grounding-guard rejections.

## Production evolution (what changes, what doesn't)

The engine, catalogue schema, guardrails and evaluation suite carry over
unchanged. What gets swapped: localStorage → Postgres + CRM sync; simulated
sends → WhatsApp Business API / telephony with consent management; static
hosting → API service + queue for follow-ups and report scheduling; lexicon
classifier → fine-tuned small model once labelled conversation data exists
(the eval suite becomes its regression test).
