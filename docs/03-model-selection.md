# 3. Model Selection & Benchmarking

## Selection principle

For a sales agent, the expensive mistakes are not awkward sentences — they are
**wrong prices, unauthorised discounts, contacting opted-out customers, and
inventing policies**. So each capability uses the cheapest model that is
*reliable and auditable* for that job, and the LLM is kept away from decisions.

| Capability | Chosen | Alternatives considered | Why |
|---|---|---|---|
| Intent classification | Weighted-lexicon classifier (EN + Hinglish), `engine.js` | Fine-tuned BERT/DistilBERT; LLM classification | Zero cost, ~1–2 ms, fully auditable, works offline. 14 intents with a closed vocabulary is a lexicon-sized problem. Upgrade path: DistilBERT once >5k labelled chats exist. |
| Entity extraction | Regex + rules (class, goal, budget, discount %, slot, decision maker) | NER model (spaCy/transformer); LLM extraction | Entities here are structured (numbers, class, goal). Rules are exact and testable; NER adds latency/cost for no accuracy gain on this schema. |
| Retrieval (product/FAQ) | TF-IDF over catalogue + FAQ, keyword-gated | Embedding model + vector DB (e.g. text-embedding-3-small, MiniLM) | Corpus is tiny (8 products, 10 FAQs) and changes live via Admin. TF-IDF rebuilds instantly on price edit; embeddings would need re-indexing and add an API dependency. Revisit at >500 SKUs/docs. |
| Recommendation | Fit-scoring (goal 50 + class 40 + budget 15) | Collaborative filtering; LLM recommendation | Cold-start leads have no history; fit rules are explainable to the customer ("why this fits you") and to management. |
| Lead qualification / conversion prediction | Explainable weighted score 0–100 (goal, class, budget, timeline, parent, demo, engagement − objections) | Logistic regression / gradient boosting on historical CRM data | No labelled historical data in an assignment; weights encode counsellor intuition transparently. Production: train logistic regression on real outcomes, keep this as the feature set + fallback. |
| Sentiment | Lexicon (positive/negative cue words) | Transformer sentiment model | Only used for tone/escalation signals, not decisions. Lexicon is sufficient and free. |
| Conversational generation | Template policy replies (default) + **optional Gemini 2.0 Flash rephrasing** | GPT-4o-mini, Claude Haiku, Llama 3.1 8B self-hosted | See benchmark table below. Gemini Flash: strong Hinglish, low cost, simple API. Rephrase-only role + grounding re-check means model choice cannot break pricing. |
| Speech-to-text / TTS | Browser Web Speech API (Chrome) | Whisper, Deepgram, ElevenLabs | Zero cost/integration for demo; production voice calls would use Whisper/Deepgram + a TTS voice. |

## Benchmarking (measured vs estimated — labelled honestly)

Measured on this machine by running `npm test` and the in-app Evaluation tab:

| Metric | Local engine (measured) | LLM rephrase mode (estimated*) |
|---|---|---|
| Intent/task accuracy (28 labelled cases) | **28/28 (100%)** | Same decisions (LLM cannot change them) |
| Follow-up policy checks | **5/5** | Same |
| Ungrounded-price (hallucination) rate | **0/28 (0%)** | Guard rejects any ungrounded rephrase → falls back |
| Avg response latency | **~2 ms** engine; <400 ms perceived with typing delay | +0.8–2 s typical API round-trip* |
| Cost per conversation | **₹0** | ~₹0.10–0.40* (see unit economics) |
| Works offline / API down | Yes | Falls back to engine automatically |

\* LLM figures are estimates from public per-token pricing and typical latency,
not measured here (no API key was used during development). The architecture
is deliberately insensitive to these numbers: if the LLM is slow, expensive or
down, the customer still gets a correct, grounded answer.

## Trade-offs accepted

- Lexicon intent will miss creative phrasings an LLM would catch. Mitigation:
  low-confidence → honest escalation to a human instead of guessing, and every
  escalated conversation becomes training data for the classifier upgrade.
- Template replies are less varied than pure LLM generation. Mitigation:
  optional LLM rephrasing for tone, with facts locked.
- TF-IDF retrieval is keyword-bound. Mitigation: FAQ keyword gating prevents
  false matches (this was caught by our own eval suite — see evaluation doc).
