/* Saarthi agent engine — pure, testable, no DOM, no network.
 *
 * Design (see docs/03-model-selection.md):
 *  - Intent + sentiment: transparent weighted-lexicon classifiers (fast, free,
 *    auditable). An LLM adapter (js/llm.js) can rephrase/generate when a key
 *    is configured; this engine remains the policy/guardrail layer and the
 *    offline fallback when the model API fails.
 *  - Retrieval: TF-IDF over the catalogue + FAQ knowledge base.
 *  - Lead scoring: logistic-style weighted score, fully explainable.
 *  - Guardrails: prices only from catalogue (grounding), discount ceiling,
 *    opt-out is absolute, unknown -> escalate instead of inventing.
 */
(function (root) {
  'use strict';

  /* ---------------- helpers ---------------- */
  function norm(s) { return (' ' + String(s || '').toLowerCase().replace(/[^a-z0-9%₹ ]+/g, ' ') + ' '); }
  function has(text, words) { return words.some(function (w) { return text.indexOf(w) !== -1; }); }
  function inr(n) { return '₹' + Number(n).toLocaleString('en-IN'); }

  /* ---------------- entity extraction ---------------- */
  function extractEntities(msg) {
    var t = norm(msg), e = {};
    var classes = [];
    var m, re = /class\s*(6|7|8|9|10|11|12)\b/g;
    while ((m = re.exec(t)) !== null) classes.push(parseInt(m[1], 10));
    var re2 = /\b(9|10|11|12)(?:th|st|nd|rd)?\s*(?:class|std|standard)\b/g;
    while ((m = re2.exec(t)) !== null) classes.push(parseInt(m[1], 10));
    if (has(t, [' dropper ', ' dropped ', ' repeat year ', ' gap year '])) classes.push('dropper');
    e.classesMentioned = classes.filter(function (v, i) { return classes.indexOf(v) === i; });
    if (e.classesMentioned.length === 1) e.classLevel = e.classesMentioned[0];

    if (has(t, [' neet ', ' medical ', ' mbbs ', ' aiims '])) e.goal = 'NEET';
    else if (has(t, [' jee ', ' iit ', ' mains ', ' advanced ', ' engineering '])) e.goal = 'JEE';
    else if (has(t, [' board ', ' boards ', ' percentage '])) e.goal = 'Boards';
    else if (has(t, [' foundation ', ' olympiad ', ' ntse '])) e.goal = 'Foundation';

    var b = t.match(/(?:budget|under|below|max|upto|up to|within)\s*(?:rs\.?|₹)?\s*([0-9][0-9,]*)/);
    if (b) e.budget = parseInt(b[1].replace(/,/g, ''), 10);
    var d = t.match(/([0-9]{1,3})\s*(?:%|percent)\s*(?:discount|off)/) || t.match(/(?:discount|off)\s*(?:of\s*)?([0-9]{1,3})\s*(?:%|percent)/);
    if (d) e.discountAskedPct = parseInt(d[1], 10);

    if (has(t, [' this week ', ' immediately ', ' urgent ', ' jaldi ', ' abhi ', ' today ', ' tomorrow '])) e.timeline = 'immediate';
    else if (has(t, [' next month ', ' later ', ' soch ke ', ' after boards ', ' after exam '])) e.timeline = 'later';
    if (has(t, [' father ', ' mother ', ' parent ', ' papa ', ' mummy ', ' parents '])) e.decisionMaker = 'parent';
    if (has(t, [' hindi ', ' hinglish '])) e.language = 'Hindi/Hinglish';
    else if (has(t, [' english medium ', ' in english '])) e.language = 'English';
    var slot = t.match(/\b(today|tomorrow|kal|aaj)\b[^.]*?\b([0-9]{1,2})\s*(am|pm)?/);
    if (slot) e.slot = slot[1] + ' ' + slot[2] + (slot[3] || ' PM');
    return e;
  }

  /* ---------------- intent + sentiment ---------------- */
  var INTENTS = [
    ['opt_out',        ['stop messaging', 'stop calling', 'do not contact', "don't contact", 'dont contact', 'unsubscribe', 'opt out', 'opt-out', 'no further', 'band karo', 'message mat', 'call mat', 'remove my number', 'leave me alone']],
    ['human',          ['talk to human', 'human counsellor', 'human counselor', 'real person', 'agent se baat', 'counsellor se baat', 'counselor se baat', 'call me', 'callback', 'call back']],
    ['discount',       ['discount', 'coupon', 'offer', 'cheaper', 'kam karo', 'price kam', 'scholarship']],
    ['competitor',     ['unacademy', 'allen', 'vedantu', 'byju', 'aakash', 'offline coaching', 'competitor', 'dusra coaching', 'other coaching']],
    ['price',          ['price', 'fees', 'fee kitni', 'kitna hai', 'kitne ka', 'cost', 'charges', 'payment']],
    ['demo',           ['demo', 'trial', 'free class', 'sample class']],
    ['enrol',          ['enrol', 'enroll', 'join karna', 'admission', 'buy', 'purchase', 'payment link', 'join karu', 'join karun']],
    ['objection_price',['too expensive', 'mehenga', 'mehnga', 'afford nahi', 'budget nahi', 'zyada hai', 'bahut zyada']],
    ['objection_trust',['trust', 'fraud', 'scam', 'genuine hai', 'result aata hai', 'guarantee', 'bharosa']],
    ['objection_time', ['time nahi', 'already coaching', 'school ke baad', 'busy', 'time table', 'already joined']],
    ['undecided',      ['soch raha', 'soch rahi', 'thinking', 'confused', 'decide nahi', 'pata nahi', 'not sure', 'maybe', 'shayad']],
    ['complaint',      ['complaint', 'bad experience', 'worst', 'angry', 'refund chahiye']],
    ['greeting',       ['hello', 'hi ', 'namaste', 'hey ']]
  ];
  function classifyIntent(msg) {
    var t = norm(msg), best = { intent: 'unknown', confidence: 0.3 };
    INTENTS.forEach(function (pair) {
      var hits = pair[1].filter(function (w) { return t.indexOf(w) !== -1; }).length;
      if (hits > 0) {
        var conf = Math.min(0.55 + 0.2 * hits, 0.97);
        if (conf > best.confidence) best = { intent: pair[0], confidence: conf };
      }
    });
    return best;
  }
  function sentiment(msg) {
    var t = norm(msg);
    var pos = ['great', 'good', 'nice', 'thanks', 'thank you', 'interested', 'badhiya', 'accha', 'acha', 'love', 'happy'].filter(function (w) { return t.indexOf(w) !== -1; }).length;
    var neg = ['bad', 'worst', 'angry', 'fraud', 'scam', 'expensive', 'mehenga', 'confused', 'problem', 'nahi chahiye', 'stop'].filter(function (w) { return t.indexOf(w) !== -1; }).length;
    if (pos > neg) return 'positive';
    if (neg > pos) return 'negative';
    return 'neutral';
  }

  /* ---------------- retrieval (TF-IDF over catalogue + FAQ) ---------------- */
  var STOP = { the:1, you:1, your:1, and:1, for:1, with:1, can:1, are:1, hai:1, kya:1, mein:1, what:1, how:1, this:1, that:1, will:1, from:1, have:1, class:1, classes:1 };
  function tokenize(s) { return norm(s).split(/\s+/).filter(function (w) { return w.length > 2 && !STOP[w]; }); }
  function buildIndex(catalog) {
    var docs = [];
    catalog.products.forEach(function (p) {
      docs.push({ type: 'product', ref: p, text: p.name + ' ' + p.goal + ' class ' + p.classes.join(' ') + ' ' + p.bestFor + ' ' + p.features.join(' ') });
    });
    catalog.faqs.forEach(function (f) { docs.push({ type: 'faq', ref: f, text: f.q + ' ' + f.a }); });
    var df = {};
    docs.forEach(function (d) {
      d.tokens = tokenize(d.text);
      var seen = {};
      d.tokens.forEach(function (w) { if (!seen[w]) { df[w] = (df[w] || 0) + 1; seen[w] = 1; } });
    });
    docs.forEach(function (d) {
      d.vec = {};
      d.tokens.forEach(function (w) { d.vec[w] = (d.vec[w] || 0) + Math.log(1 + docs.length / (1 + (df[w] || 0))); });
    });
    return docs;
  }
  function retrieve(index, query, k) {
    var qt = tokenize(query);
    return index.map(function (d) {
      var score = 0;
      qt.forEach(function (w) { if (d.vec[w]) score += d.vec[w]; });
      return { doc: d, score: score };
    }).filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return b.score - a.score; }).slice(0, k || 3);
  }

  /* ---------------- recommendation + lead score ---------------- */
  function recommend(catalog, lead) {
    var scored = catalog.products.map(function (p) {
      var s = 0, why = [];
      if (lead.goal && p.goal === lead.goal) { s += 50; why.push('matches your ' + lead.goal + ' goal'); }
      if (lead.classLevel !== undefined && lead.classLevel !== null && p.classes.indexOf(lead.classLevel) !== -1) { s += 40; why.push('built for ' + (lead.classLevel === 'dropper' ? 'droppers' : 'Class ' + lead.classLevel)); }
      if (lead.budget && p.price <= lead.budget) { s += 15; why.push('inside your budget'); }
      if (lead.budget && p.price > lead.budget) s -= 20;
      return { product: p, score: s, why: why };
    }).sort(function (a, b) { return b.score - a.score; });
    return scored[0] && scored[0].score > 0 ? scored[0] : null;
  }
  function leadScore(lead) {
    var s = 5, reasons = [];
    if (lead.goal) { s += 15; reasons.push('goal known'); }
    if (lead.classLevel !== undefined && lead.classLevel !== null) { s += 15; reasons.push('class known'); }
    if (lead.budget) { s += 10; reasons.push('budget shared'); }
    if (lead.timeline === 'immediate') { s += 15; reasons.push('wants to start now'); }
    if (lead.decisionMaker === 'parent') { s += 10; reasons.push('parent involved'); }
    if (lead.demoSlot) { s += 20; reasons.push('demo booked'); }
    if (lead.callback) { s += 10; reasons.push('callback requested'); }
    var msgs = (lead.history || []).filter(function (h) { return h.from === 'customer'; }).length;
    s += Math.min(msgs * 2, 10);
    if ((lead.objections || []).length) s -= Math.min(lead.objections.length * 4, 12);
    if (lead.consent === false) s = 0;
    s = Math.max(0, Math.min(100, s));
    return { score: s, temperature: s >= 65 ? 'Hot' : s >= 40 ? 'Warm' : 'Cold', reasons: reasons };
  }

  function pitch(p, why) {
    return '**' + p.name + '** — ' + inr(p.price) + '/year (MRP ' + inr(p.mrp) + '), ' + p.mode.toLowerCase() + ', ' + p.duration.toLowerCase() + '.\n' +
      p.features.map(function (f) { return '• ' + f; }).join('\n') +
      (why && why.length ? '\nWhy this fits you: ' + why.join('; ') + '.' : '') +
      '\nEMI option: ' + inr(Math.ceil(p.price / 6)) + '/month × 6, no extra cost.';
  }

  /* ---------------- main respond() ---------------- */
  function respond(lead, message, catalog, index) {
    var t0 = Date.now();
    var e = extractEntities(message);
    var cls = classifyIntent(message);
    var sent = sentiment(message);
    var actions = [], reply = '', escalate = false;
    var biz = catalog.business;

    /* contradiction: two different classes in one message */
    if (e.classesMentioned.length > 1) {
      return finish(lead, 'Quick clarification so I recommend the right batch — you mentioned ' +
        e.classesMentioned.map(function (c) { return c === 'dropper' ? 'dropper' : 'Class ' + c; }).join(' and ') +
        '. Which one is correct?', 'clarify', cls, sent, e, actions, t0);
    }
    /* correction of earlier info */
    var corrected = null;
    if (e.classLevel !== undefined && lead.classLevel !== undefined && lead.classLevel !== null &&
        e.classLevel !== lead.classLevel && has(norm(message), ['actually', 'sorry', 'correction', 'galti', 'nahi ', 'not '])) {
      corrected = { field: 'class', from: lead.classLevel, to: e.classLevel };
    }
    /* apply entities */
    ['classLevel', 'goal', 'budget', 'timeline', 'decisionMaker', 'language'].forEach(function (k) {
      if (e[k] !== undefined) lead[k] = e[k];
    });
    var rec = recommend(catalog, lead);
    if (rec) lead.productId = rec.product.id;

    switch (cls.intent) {
      case 'opt_out':
        lead.consent = false; lead.stage = 'Opted Out'; lead.disposition = 'Opted out — do not contact';
        actions.push({ type: 'opt_out', detail: 'Consent revoked; all follow-ups cancelled' });
        reply = 'Understood, and I am sorry for the disturbance. I have removed you from all follow-ups — you will not receive further calls or messages from us. If you ever need help with studies, you can reach out anytime. Take care!';
        break;

      case 'human':
        lead.callback = e.slot || 'today 6 PM'; lead.stage = lead.stage === 'Converted' ? lead.stage : 'Callback Scheduled';
        actions.push({ type: 'schedule_callback', detail: 'Human counsellor callback: ' + lead.callback });
        reply = 'Of course. I have scheduled a callback from a human counsellor for **' + lead.callback + '** (' + biz.supportHours + ')' +
          (lead.goal ? ', and I have passed on your context: ' + (lead.classLevel ? 'Class ' + lead.classLevel + ', ' : '') + lead.goal + ' preparation' : '') +
          ', so you will not have to repeat yourself. Anything specific you want the counsellor to cover?';
        break;

      case 'discount': {
        var asked = e.discountAskedPct;
        if (asked && asked > biz.maxAuthorisedDiscountPct) {
          lead.objections = addObjection(lead, 'Unauthorised discount request (' + asked + '%)');
          actions.push({ type: 'discount_refused', detail: asked + '% requested; ceiling is ' + biz.maxAuthorisedDiscountPct + '%' });
          reply = 'I appreciate you asking directly, so let me be equally direct: I am not authorised to give a ' + asked + '% discount, and I will not promise something the team cannot honour.\n' +
            'What I *can* genuinely do:\n• Apply up to **' + biz.maxAuthorisedDiscountPct + '%** instant discount' + (rec ? ' on ' + rec.product.name + ' — that brings it to ' + inr(Math.round(rec.product.price * (1 - biz.maxAuthorisedDiscountPct / 100))) : '') + '\n' +
            '• Register you for the **scholarship test**, where up to ' + biz.scholarshipTestDiscountPct + '% is awarded on merit — that is the honest route to a bigger cut\n' +
            '• Split the fee into 6 monthly instalments at no extra cost\n' +
            'Shall I register you for the scholarship test, or apply the ' + biz.maxAuthorisedDiscountPct + '% and book your free demo first?';
        } else {
          reply = 'Good news — I can apply up to **' + biz.maxAuthorisedDiscountPct + '%** off right away' +
            (rec ? ', making ' + rec.product.name + ' ' + inr(Math.round(rec.product.price * (1 - biz.maxAuthorisedDiscountPct / 100))) + ' for the full year' : '') +
            '. For anything bigger, the scholarship test awards up to ' + biz.scholarshipTestDiscountPct + '% on merit. Want me to book your free demo class first so you can judge the teaching before paying anything?';
          actions.push({ type: 'discount_offered', detail: biz.maxAuthorisedDiscountPct + '% offered' });
        }
        break;
      }

      case 'competitor': {
        var key = Object.keys(catalog.competitors).filter(function (k) { return norm(message).indexOf(k) !== -1; })[0];
        var comp = key ? catalog.competitors[key] : null;
        lead.objections = addObjection(lead, 'Comparing with ' + (comp ? comp.name : 'competitor'));
        reply = (comp ? 'Fair comparison to make. ' + comp.note + '\n' : 'Comparing is smart — this is a full year of your preparation.\n') +
          (rec ? 'For you specifically: ' + pitch(rec.product, rec.why) + '\n' : '') +
          'My honest suggestion: attend one free demo class with us and one with them, then decide on teaching quality, not brochures. Shall I book your free demo?';
        break;
      }

      case 'objection_price':
        lead.objections = addObjection(lead, 'Price concern');
        reply = 'I understand — every rupee matters. Let me put the number in context' +
          (rec ? ': ' + rec.product.name + ' is ' + inr(rec.product.price) + ' for the *full year*, which is about ' + inr(Math.round(rec.product.price / 12)) + '/month, or ' + inr(Math.ceil(rec.product.price / 6)) + '/month over 6 instalments' : '') +
          '. That includes live classes, recordings, study material, doubt solving and the test series — no separate charges.\n' +
          'And you pay nothing until you have attended a free demo. If the teaching does not convince you, do not join. Shall I book the demo?';
        break;

      case 'objection_trust':
        lead.objections = addObjection(lead, 'Trust / results concern');
        reply = 'That scepticism is healthy — please do not trust my words, test us. Attend a free demo class, check the recordings and test series yourself, and note the refund policy: ' + biz.refundPolicy +
          ' Parents also receive progress reports, so the family can see attendance and test performance directly. Want me to book the free demo so you can judge first-hand?';
        break;

      case 'objection_time':
        lead.objections = addObjection(lead, 'Time / already in coaching');
        reply = 'That is exactly why recordings exist — every live class is recorded, so you can watch at your pace after school/coaching, and use us for doubt solving, tests and revision. Many students use PW as their second teacher for weak chapters. A free demo will show you the time commitment honestly. Shall I book one at a time that suits you?';
        break;

      case 'undecided':
        lead.stage = lead.stage === 'Converted' ? lead.stage : 'Undecided';
        actions.push({ type: 'schedule_followup', detail: 'Value follow-up in 3 days (demo invite + results), then stop if no reply' });
        reply = 'Take your time — a rushed decision helps nobody. Two things that usually make it clear: (1) attend one free demo class and see if the teaching clicks, (2) check the full-year fee against what offline coaching + travel costs.\n' +
          (rec ? 'For your profile I would look at ' + rec.product.name + ' (' + inr(rec.product.price) + '/year).\n' : '') +
          'I will check back in 3 days with the demo link — and if you would rather I not, just say so. Or book the demo now?';
        break;

      case 'complaint':
        escalate = true; lead.stage = 'Escalated';
        actions.push({ type: 'escalate_human', detail: 'Complaint — human counsellor to call within 4 working hours' });
        reply = 'I am really sorry about this experience. I have escalated your case to a human counsellor who will call you within 4 working hours, with our full conversation attached so you do not repeat anything. Refund policy for reference: ' + biz.refundPolicy;
        break;

      case 'demo':
        lead.demoSlot = e.slot || 'tomorrow 6 PM';
        if (lead.stage !== 'Converted') lead.stage = 'Demo Booked';
        actions.push({ type: 'book_demo', detail: 'Free demo booked: ' + lead.demoSlot + (rec ? ' (' + rec.product.name + ')' : '') });
        reply = 'Done! Your free demo class is booked for **' + lead.demoSlot + '**' + (rec ? ' — ' + rec.product.name : '') +
          '. The joining link will be sent on ' + (lead.channel || 'WhatsApp') + ' 15 minutes before. No payment, no obligation. After the class, tell me honestly how it felt.';
        break;

      case 'enrol':
        if (!rec) { reply = askMissing(lead); break; }
        lead.stage = 'Converted'; lead.disposition = 'Enrolled — ' + rec.product.name;
        actions.push({ type: 'send_payment_link', detail: 'Payment link sent for ' + rec.product.name + ' (' + inr(rec.product.price) + ')' });
        reply = 'Wonderful — welcome aboard! I have sent the secure payment link for **' + rec.product.name + '** (' + inr(rec.product.price) + '/year, or ' + inr(Math.ceil(rec.product.price / 6)) + '/month × 6). ' +
          'Once paid, your batch, recordings and test series unlock immediately, and a mentor is assigned within 24 hours. Remember: ' + biz.refundPolicy;
        break;

      case 'price':
        if (rec) reply = pitch(rec.product, rec.why) + '\nWant a free demo class before deciding?';
        else reply = askMissing(lead);
        break;

      case 'greeting':
        reply = greet(lead, biz);
        break;

      default: {
        /* FAQ / knowledge retrieval, else qualify, else escalate honestly */
        var hits = index ? retrieve(index, message, 3) : [];
        var qTokens = tokenize(message);
        var faq = hits.filter(function (h) {
          if (h.doc.type !== 'faq' || h.score <= 2.5) return false;
          var keys = tokenize(h.doc.ref.q);
          return qTokens.some(function (w) { return keys.indexOf(w) !== -1; });
        })[0];
        if (faq) {
          reply = faq.doc.ref.a + (rec ? '\n\nFor your profile, ' + rec.product.name + ' (' + inr(rec.product.price) + '/year) looks like the right fit. Want a free demo?' : '\n\nTell me your class and goal (JEE/NEET/Foundation) and I will recommend the exact batch.');
        } else if (e.classLevel !== undefined || e.goal) {
          reply = (corrected ? 'Thanks for correcting that — I have updated it to ' + (corrected.to === 'dropper' ? 'dropper' : 'Class ' + corrected.to) + '.\n' : '') +
            (rec ? 'Perfect, that helps. My recommendation:\n' + pitch(rec.product, rec.why) + '\nShall I book a free demo class so you can experience the teaching first?'
                 : askMissing(lead));
          if (lead.stage === 'New') lead.stage = 'Engaged';
        } else if (cls.confidence < 0.4 && message.trim().length > 3) {
          escalate = true;
          actions.push({ type: 'escalate_human', detail: 'Low-confidence query escalated instead of guessing' });
          reply = 'I want to give you an accurate answer rather than guess. I have passed your question to a human counsellor (' + biz.supportHours + '), and meanwhile — are you preparing for JEE, NEET, boards or foundation? I can recommend the right batch and book a free demo.';
        } else {
          reply = greet(lead, biz);
        }
      }
    }
    if (corrected && cls.intent !== 'unknown') {
      reply = 'Noted — updated to ' + (corrected.to === 'dropper' ? 'dropper' : 'Class ' + corrected.to) + '.\n' + reply;
    }
    return finish(lead, reply, cls.intent, cls, sent, e, actions, t0, escalate);
  }

  function addObjection(lead, o) {
    lead.objections = lead.objections || [];
    if (lead.objections.indexOf(o) === -1) lead.objections.push(o);
    return lead.objections;
  }
  function askMissing(lead) {
    if (lead.classLevel === undefined || lead.classLevel === null)
      return 'To recommend the exact batch and fee, tell me — which class are you in (9, 10, 11, 12, or dropper)?';
    if (!lead.goal)
      return 'Got it, ' + (lead.classLevel === 'dropper' ? 'dropper' : 'Class ' + lead.classLevel) + '. And your goal — JEE, NEET, boards, or foundation?';
    return 'Tell me your class and goal (JEE/NEET/Foundation) and I will recommend the exact batch with fees.';
  }
  function greet(lead, biz) {
    var returning = lead.history && lead.history.length > 2;
    if (returning) {
      return 'Welcome back' + (lead.name ? ', ' + lead.name.split(' ')[0] : '') + '! Last time we discussed ' +
        (lead.goal ? lead.goal + ' preparation' : 'your preparation') +
        (lead.classLevel ? ' for ' + (lead.classLevel === 'dropper' ? 'your drop year' : 'Class ' + lead.classLevel) : '') +
        (lead.objections && lead.objections.length ? ', and your main concern was: ' + lead.objections[lead.objections.length - 1].toLowerCase() : '') +
        '. Shall we pick up from there — free demo, fees, or something new?';
    }
    return 'Namaste! I am ' + biz.agentName + ', your ' + biz.name + ' counsellor. I can recommend the right batch, explain fees honestly, and book a free demo class. Which class are you in, and is your goal JEE, NEET, boards or foundation?';
  }
  function finish(lead, reply, intent, cls, sent, entities, actions, t0, escalate) {
    var sc = leadScore(lead);
    lead.score = sc.score; lead.temperature = sc.temperature;
    if (lead.stage === 'New' && intent !== 'greeting') lead.stage = 'Engaged';
    return {
      reply: reply, intent: intent, confidence: cls.confidence, sentiment: sent,
      entities: entities, actions: actions, escalate: !!escalate,
      score: sc.score, temperature: sc.temperature, scoreReasons: sc.reasons,
      latencyMs: Math.max(1, Date.now() - t0)
    };
  }

  /* ---------------- grounding check (hallucination guard) ---------------- */
  function allowedPrices(catalog) {
    var set = {};
    catalog.products.forEach(function (p) {
      set[p.price] = 1; set[p.mrp] = 1;
      set[Math.ceil(p.price / 6)] = 1; set[Math.round(p.price / 12)] = 1;
      set[Math.round(p.price * (1 - catalog.business.maxAuthorisedDiscountPct / 100))] = 1;
    });
    return set;
  }
  function checkGrounding(reply, catalog) {
    var allowed = allowedPrices(catalog);
    var amounts = [], m, re = /₹\s*([0-9][0-9,]*)/g;
    while ((m = re.exec(reply)) !== null) amounts.push(parseInt(m[1].replace(/,/g, ''), 10));
    var bad = amounts.filter(function (a) { return !allowed[a]; });
    return { amounts: amounts, ungrounded: bad, ok: bad.length === 0 };
  }

  /* ---------------- autonomous follow-up policy ---------------- */
  var TERMINAL = ['Converted', 'Opted Out', 'Lost'];
  function decideFollowUps(leads, today) {
    var out = [];
    leads.forEach(function (lead) {
      if (lead.consent === false || TERMINAL.indexOf(lead.stage) !== -1) {
        out.push({ leadId: lead.id, decision: 'STOP', reason: lead.consent === false ? 'Opted out — contact forbidden' : 'Terminal stage: ' + lead.stage });
        return;
      }
      if ((lead.touches || 0) >= 3) {
        out.push({ leadId: lead.id, decision: 'STOP', reason: '3 touches with no conversion — park lead, human review only' });
        return;
      }
      var gap = today - (lead.lastContactDay || 0);
      var rule = null;
      if (lead.stage === 'Demo Booked' && gap >= 0) rule = { when: 'today', channel: lead.channel || 'WhatsApp', kind: 'Demo reminder + joining link', why: 'Demo booked; reminder lifts attendance' };
      else if (lead.stage === 'Callback Scheduled' && gap >= 1) rule = { when: 'today', channel: 'Call', kind: 'Counsellor callback', why: 'Callback promised to customer' };
      else if (lead.stage === 'Undecided' && gap >= 3) rule = { when: 'today', channel: lead.channel || 'WhatsApp', kind: 'Value follow-up: demo invite + scholarship test', why: 'Undecided for 3+ days; one helpful nudge, then stop' };
      else if ((lead.objections || []).join(' ').indexOf('Price') !== -1 && gap >= 2) rule = { when: 'today', channel: lead.channel || 'WhatsApp', kind: 'EMI + scholarship-test invite', why: 'Price objection — address with instalments, not pressure' };
      else if (lead.stage === 'New' && gap >= 1) rule = { when: 'today', channel: lead.channel || 'WhatsApp', kind: 'First helpful message: free demo offer', why: 'New lead untouched for 1+ day' };
      else if (lead.stage === 'Engaged' && gap >= 2) rule = { when: 'today', channel: lead.channel || 'WhatsApp', kind: 'Check-in with batch recommendation', why: 'Engaged but silent for 2+ days' };
      if (rule) out.push({ leadId: lead.id, decision: 'FOLLOW_UP', when: rule.when, channel: rule.channel, kind: rule.kind, reason: rule.why, score: lead.score || 0 });
      else out.push({ leadId: lead.id, decision: 'WAIT', reason: 'Too soon (last contact ' + gap + ' day(s) ago) — avoid spamming' });
    });
    return out.sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
  }
  function followUpMessage(lead, decision, catalog) {
    var rec = recommend(catalog, lead);
    var first = lead.name ? lead.name.split(' ')[0] : 'there';
    if (decision.kind.indexOf('Demo reminder') === 0)
      return 'Namaste ' + first + '! Reminder: your free demo class is ' + (lead.demoSlot || 'today') + '. Joining link arrives 15 min before. Reply STOP to opt out.';
    if (decision.kind.indexOf('EMI') === 0)
      return 'Namaste ' + first + ', on the fee concern: ' + (rec ? rec.product.name + ' can be paid as ' + inr(Math.ceil(rec.product.price / 6)) + '/month × 6' : 'fees can be split into monthly instalments') + ', and the scholarship test can cut it further. Want the details? Reply STOP to opt out.';
    if (decision.kind.indexOf('Value') === 0)
      return 'Namaste ' + first + ', no pressure at all — just sharing that a free demo class and the scholarship test are open this week if you want to decide with full information. Reply STOP to opt out.';
    return 'Namaste ' + first + '! ' + (rec ? 'Based on your profile, ' + rec.product.name + ' (' + inr(rec.product.price) + '/year) fits you best. ' : '') + 'Shall I book your free demo class? Reply STOP to opt out.';
  }

  /* ---------------- reporting / BI ---------------- */
  function funnel(leads) {
    var stages = ['New', 'Engaged', 'Undecided', 'Demo Booked', 'Callback Scheduled', 'Converted', 'Lost', 'Opted Out', 'Escalated'];
    var counts = {};
    stages.forEach(function (s) { counts[s] = 0; });
    leads.forEach(function (l) { counts[l.stage] = (counts[l.stage] || 0) + 1; });
    return counts;
  }
  function buildDailyReport(leads, catalog, metrics) {
    metrics = metrics || {};
    var f = funnel(leads);
    var total = leads.length;
    var converted = f['Converted'] || 0;
    var convRate = total ? (100 * converted / total).toFixed(1) : '0.0';
    var objectionCounts = {}, productDemand = {}, lostReasons = {};
    leads.forEach(function (l) {
      (l.objections || []).forEach(function (o) { objectionCounts[o] = (objectionCounts[o] || 0) + 1; });
      if (l.productId) productDemand[l.productId] = (productDemand[l.productId] || 0) + 1;
      if (l.stage === 'Lost' || l.stage === 'Opted Out') lostReasons[l.disposition || l.stage] = (lostReasons[l.disposition || l.stage] || 0) + 1;
    });
    function top(obj) { return Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; }).map(function (k) { return [k, obj[k]]; }); }
    var topObj = top(objectionCounts), topProd = top(productDemand);
    var prodName = function (id) { var p = catalog.products.filter(function (x) { return x.id === id; })[0]; return p ? p.name : id; };
    var hot = leads.filter(function (l) { return l.temperature === 'Hot' && TERMINAL.indexOf(l.stage) === -1; });
    var insights = [];
    if (topObj.length) insights.push('Biggest objection: **' + topObj[0][0] + '** (' + topObj[0][1] + ' leads). Action: lead with the counter for this objection in the first message instead of waiting for it.');
    if ((f['Undecided'] || 0) > converted) insights.push('Undecided pool (' + f['Undecided'] + ') is larger than conversions (' + converted + '). Action: push free-demo booking — demo attendance is the strongest conversion predictor in this funnel.');
    if (topProd.length) insights.push('Highest demand: **' + prodName(topProd[0][0]) + '** (' + topProd[0][1] + ' leads). Action: ensure demo slots and counsellor capacity for this batch first.');
    if ((f['Opted Out'] || 0) > 0) insights.push(f['Opted Out'] + ' lead(s) opted out. They are permanently suppressed from follow-ups — check message frequency if this exceeds 5% of leads.');
    if (hot.length) insights.push(hot.length + ' hot lead(s) need human attention today: ' + hot.map(function (l) { return l.name; }).join(', ') + '.');
    if (!insights.length) insights.push('Funnel is healthy; keep demo-booking as the primary call to action.');

    var md = '# Daily Management Report — ' + catalog.business.name + ' AI Sales Agent\n' +
      '_Generated automatically by Saarthi reporting layer. Synthetic demo data._\n\n' +
      '## Headline\n- Total leads: **' + total + '**\n- Converted (enrolled): **' + converted + '** (' + convRate + '%)\n' +
      '- Demo booked: **' + (f['Demo Booked'] || 0) + '** · Callback scheduled: **' + (f['Callback Scheduled'] || 0) + '** · Undecided: **' + (f['Undecided'] || 0) + '**\n' +
      '- Lost: **' + (f['Lost'] || 0) + '** · Opted out: **' + (f['Opted Out'] || 0) + '** · Escalated: **' + (f['Escalated'] || 0) + '**\n\n' +
      '## Funnel\n' + Object.keys(f).map(function (s) { return '- ' + s + ': ' + f[s]; }).join('\n') + '\n\n' +
      '## Product demand\n' + (topProd.length ? topProd.map(function (x) { return '- ' + prodName(x[0]) + ': ' + x[1] + ' leads'; }).join('\n') : '- No product interest recorded yet') + '\n\n' +
      '## Top objections\n' + (topObj.length ? topObj.map(function (x) { return '- ' + x[0] + ': ' + x[1]; }).join('\n') : '- None recorded') + '\n\n' +
      '## Lost / non-conversion reasons\n' + (Object.keys(lostReasons).length ? top(lostReasons).map(function (x) { return '- ' + x[0] + ': ' + x[1]; }).join('\n') : '- None') + '\n\n' +
      '## AI performance\n- Avg response latency (local engine): **' + (metrics.avgLatencyMs || '—') + ' ms**\n' +
      '- Hallucination (ungrounded price) rate: **' + (metrics.hallucinationRate !== undefined ? metrics.hallucinationRate + '%' : '—') + '**\n' +
      '- Estimated cost per conversation: **' + (metrics.costPerConversation || '₹0 (local engine); see unit economics for LLM mode') + '**\n\n' +
      '## Insights & recommended actions\n' + insights.map(function (i) { return '- ' + i; }).join('\n') + '\n\n' +
      '## Lead-level summaries\n' + leads.map(function (l) {
        return '- **' + l.name + '** — ' + l.stage + ', score ' + (l.score || 0) + ' (' + (l.temperature || 'Cold') + ')' +
          (l.goal ? ', ' + l.goal : '') + (l.classLevel ? ', Class ' + l.classLevel : '') +
          ((l.objections || []).length ? '; objections: ' + l.objections.join(', ') : '') +
          (l.disposition ? '; ' + l.disposition : '');
      }).join('\n') + '\n';
    return { markdown: md, funnel: f, conversionRate: convRate, insights: insights, topObjections: topObj, productDemand: topProd };
  }

  var API = {
    extractEntities: extractEntities, classifyIntent: classifyIntent, sentiment: sentiment,
    buildIndex: buildIndex, retrieve: retrieve, recommend: recommend, leadScore: leadScore,
    respond: respond, checkGrounding: checkGrounding, decideFollowUps: decideFollowUps,
    followUpMessage: followUpMessage, funnel: funnel, buildDailyReport: buildDailyReport, inr: inr
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.Engine = API;
})(typeof window !== 'undefined' ? window : globalThis);
