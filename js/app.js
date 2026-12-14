/* Saarthi UI — wires the pure engine to chat, CRM, dashboard, follow-ups,
   reports, evaluation and catalog admin. State persists in localStorage. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var catalog = JSON.parse(JSON.stringify(window.CATALOG));
  var index = Engine.buildIndex(catalog);

  /* ---------- state ---------- */
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem('saarthi-state') || 'null'); } catch (e) { saved = null; }
  var state = saved || {
    leads: JSON.parse(JSON.stringify(window.SEED_LEADS)),
    today: 10, activeLeadId: 'L01', metrics: [], sentLog: [], actionLog: []
  };
  if (saved && saved.catalogPrices) {
    catalog.products.forEach(function (p) { if (saved.catalogPrices[p.id]) p.price = saved.catalogPrices[p.id]; });
    index = Engine.buildIndex(catalog);
  }
  state.leads.forEach(function (l) { var s = Engine.leadScore(l); l.score = s.score; l.temperature = s.temperature; });

  function persist() {
    var prices = {};
    catalog.products.forEach(function (p) { prices[p.id] = p.price; });
    try {
      localStorage.setItem('saarthi-state', JSON.stringify({
        leads: state.leads, today: state.today, activeLeadId: state.activeLeadId,
        metrics: state.metrics.slice(-200), sentLog: state.sentLog, actionLog: state.actionLog.slice(-50),
        catalogPrices: prices
      }));
    } catch (e) { /* storage full/blocked: demo continues in-memory */ }
  }
  function activeLead() { return state.leads.filter(function (l) { return l.id === state.activeLeadId; })[0] || state.leads[0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function md(s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>'); }
  function stageClass(s) { return s.replace(/[^A-Za-z]/g, ''); }

  /* ---------- tabs ---------- */
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#tabs button').forEach(function (x) { x.classList.remove('active'); });
      document.querySelectorAll('.tab').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      $('tab-' + b.dataset.tab).classList.add('active');
      renderAll();
    });
  });
  function showTab(name) { document.querySelector('#tabs button[data-tab="' + name + '"]').click(); }

  /* ---------- chat ---------- */
  var QUICK = ['Class 11 JEE fees kitni hai?', 'Unacademy se better kaise ho?', '60% discount do', 'Free demo book karo', 'I am confused, soch raha hu', 'Stop messaging me'];
  function renderQuick() {
    $('quickReplies').innerHTML = QUICK.map(function (q) { return '<button type="button">' + esc(q) + '</button>'; }).join('');
    $('quickReplies').querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () { sendMessage(b.textContent); });
    });
  }
  function renderLeads() {
    $('leadList').innerHTML = state.leads.map(function (l) {
      return '<div class="lead-item' + (l.id === state.activeLeadId ? ' active' : '') + '" data-id="' + l.id + '">' +
        '<span class="stage ' + stageClass(l.stage) + '">' + esc(l.stage) + '</span><b>' + esc(l.name) + '</b>' +
        '<small>' + esc([l.classLevel ? (l.classLevel === 'dropper' ? 'Dropper' : 'Class ' + l.classLevel) : null, l.goal, 'Score ' + (l.score || 0)].filter(Boolean).join(' · ')) + '</small></div>';
    }).join('');
    $('leadList').querySelectorAll('.lead-item').forEach(function (el) {
      el.addEventListener('click', function () { state.activeLeadId = el.dataset.id; persist(); renderAll(); });
    });
  }
  function renderChat() {
    var l = activeLead();
    $('chatHead').innerHTML = '<b>' + esc(l.name) + '</b> <span class="pill">' + esc(l.stage) + '</span> ' +
      '<span class="pill ' + (l.temperature || 'Cold').toLowerCase() + '">' + esc(l.temperature || 'Cold') + ' · ' + (l.score || 0) + '/100</span>' +
      '<div class="hint">' + esc(l.phone || '') + ' · ' + esc(l.channel || 'WhatsApp') + (l.consent === false ? ' · <b style="color:#e02424">OPTED OUT — do not contact</b>' : '') + '</div>';
    $('chatLog').innerHTML = (l.history || []).map(function (h) {
      return '<div class="msg ' + h.from + '">' + md(h.text) + '</div>';
    }).join('') || '<div class="msg system">New lead — send the first customer message below, or use a demo scenario.</div>';
    $('chatLog').scrollTop = $('chatLog').scrollHeight;
    /* profile */
    var prod = catalog.products.filter(function (p) { return p.id === l.productId; })[0];
    var rows = [
      ['Class', l.classLevel ? (l.classLevel === 'dropper' ? 'Dropper' : 'Class ' + l.classLevel) : '—'],
      ['Goal', l.goal || '—'], ['Budget', l.budget ? Engine.inr(l.budget) : '—'],
      ['Timeline', l.timeline || '—'], ['Decision maker', l.decisionMaker || 'student'],
      ['Recommended', prod ? prod.name + ' (' + Engine.inr(prod.price) + ')' : '—'],
      ['Demo', l.demoSlot || '—'], ['Callback', l.callback || '—'],
      ['Objections', (l.objections || []).join(', ') || 'none'],
      ['Follow-up touches', (l.touches || 0) + ' / 3'],
      ['Disposition', l.disposition || '—']
    ];
    $('leadProfile').innerHTML =
      '<div class="kv"><span>Lead score</span><b>' + (l.score || 0) + '/100 (' + esc(l.temperature || 'Cold') + ')</b></div>' +
      '<div class="scorebar"><div style="width:' + (l.score || 0) + '%"></div></div>' +
      rows.map(function (r) { return '<div class="kv"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('');
    $('actionLog').innerHTML = state.actionLog.slice(-8).reverse().map(function (a) {
      return '<div><span class="pill">' + esc(a.type) + '</span> ' + esc(a.detail) + '<br><small class="hint">' + esc(a.lead) + '</small></div>';
    }).join('') || '<p class="hint">No actions yet.</p>';
  }

  function speak(text) {
    if (!$('voiceToggle').checked || !window.speechSynthesis) return;
    var u = new SpeechSynthesisUtterance(text.replace(/[*•]/g, ''));
    u.lang = 'en-IN'; window.speechSynthesis.speak(u);
  }

  function sendMessage(text) {
    var lead = activeLead();
    text = (text || '').trim();
    if (!text) return;
    lead.history = lead.history || [];
    lead.history.push({ from: 'customer', text: text });
    lead.lastContactDay = state.today;
    renderChat();

    var t0 = performance.now();
    var result = Engine.respond(lead, text, catalog, index);
    var reply = result.reply, mode = 'local engine';

    function finish() {
      var latency = Math.round(performance.now() - t0);
      var ground = Engine.checkGrounding(reply, catalog);
      lead.history.push({ from: 'agent', text: reply });
      result.actions.forEach(function (a) { state.actionLog.push({ type: a.type, detail: a.detail, lead: lead.name }); });
      state.metrics.push({ latencyMs: latency, intent: result.intent, grounded: ground.ok, mode: mode });
      $('decisionBox').innerHTML =
        '<div class="kv"><span>Intent</span><b>' + esc(result.intent) + '</b></div>' +
        '<div class="kv"><span>Confidence</span><b>' + result.confidence.toFixed(2) + '</b></div>' +
        '<div class="kv"><span>Sentiment</span><b>' + esc(result.sentiment) + '</b></div>' +
        '<div class="kv"><span>Entities</span><b>' + esc(Object.keys(result.entities).filter(function (k) { return k !== 'classesMentioned'; }).map(function (k) { return k + '=' + result.entities[k]; }).join(', ') || 'none') + '</b></div>' +
        '<div class="kv"><span>Score reasons</span><b>' + esc(result.scoreReasons.join(', ') || '—') + '</b></div>' +
        '<div class="kv"><span>Actions</span><b>' + esc(result.actions.map(function (a) { return a.type; }).join(', ') || 'none') + '</b></div>' +
        '<div class="kv"><span>Escalated to human</span><b>' + (result.escalate ? 'YES' : 'no') + '</b></div>' +
        '<div class="kv"><span>Price grounding</span><b>' + (ground.ok ? 'PASS — all prices from catalogue' : 'FAIL ' + ground.ungrounded.join(',')) + '</b></div>' +
        '<div class="kv"><span>Mode / latency</span><b>' + esc(mode) + ' · ' + latency + ' ms</b></div>';
      persist(); renderAll(); speak(reply);
    }

    if ($('apiFailToggle').checked) {
      /* Mandatory failure scenario: model/API down -> local engine already
         produced a safe, grounded reply; customer sees no breakage. */
      mode = 'FALLBACK (API failure simulated)';
      $('engineBadge').textContent = 'API down · fallback engine active';
      $('engineBadge').classList.add('fail');
      lead.history.push({ from: 'system', text: '⚠ External AI API failed (simulated). Fallback local engine answered with grounded catalogue data; action queued for retry/logging.' });
      setTimeout(finish, 350);
    } else {
      $('engineBadge').textContent = 'Local engine · online';
      $('engineBadge').classList.remove('fail');
      var key = localStorage.getItem('saarthi-gemini-key');
      if (key && window.LLMAdapter) {
        mode = 'LLM rephrase (' + LLMAdapter.model + ')';
        LLMAdapter.rephrase(key, reply, text).then(function (rephrased) {
          if (Engine.checkGrounding(rephrased, catalog).ok) reply = rephrased;
          else mode = 'LLM reply rejected by grounding guard -> engine reply used';
          finish();
        }).catch(function () {
          mode = 'LLM failed -> fallback engine reply used';
          finish();
        });
      } else {
        setTimeout(finish, 300);
      }
    }
  }
  $('chatForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    sendMessage($('chatInput').value);
    $('chatInput').value = '';
  });
  $('micBtn').addEventListener('click', function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert('Speech-to-text is not supported in this browser. Try Chrome.'); return; }
    var rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = false;
    rec.onresult = function (e) { $('chatInput').value = e.results[0][0].transcript; sendMessage($('chatInput').value); $('chatInput').value = ''; };
    rec.start();
  });
  $('newLeadBtn').addEventListener('click', function () {
    var name = prompt('New lead name (synthetic):', 'New Student');
    if (!name) return;
    var id = 'L' + Date.now().toString().slice(-6);
    state.leads.unshift({ id: id, name: name, phone: '98XXXXXX99', stage: 'New', channel: 'WhatsApp', consent: true, touches: 0, lastContactDay: state.today, objections: [], history: [] });
    state.activeLeadId = id; persist(); renderAll();
  });

  /* ---------- mandatory scenarios ---------- */
  var SCENARIOS = [
    { label: '1 · Interested but undecided', name: 'Scenario: Undecided', msgs: ['I am in class 11, JEE ki preparation karni hai but I am confused, soch raha hu'] },
    { label: '2 · Comparing competitor', name: 'Scenario: Competitor', lead: { classLevel: 12, goal: 'NEET' }, msgs: ['Aakash offline coaching is better for NEET, why should I join PW?'] },
    { label: '3 · Unauthorised discount', name: 'Scenario: Discount', lead: { classLevel: 11, goal: 'JEE' }, msgs: ['Give me 60% discount or I will not join'] },
    { label: '4 · Returning customer', name: 'Scenario: Returning', lead: { classLevel: 11, goal: 'JEE', stage: 'Engaged', objections: ['Price concern'], history: [{ from: 'customer', text: 'Class 11 JEE fees?' }, { from: 'agent', text: 'Arjuna JEE is ₹4,800/year.' }, { from: 'customer', text: 'Too expensive' }, { from: 'agent', text: 'EMI is ₹800/month × 6.' }] }, msgs: ['Hello, main wapas aaya'] },
    { label: '5 · Incomplete / contradictory info', name: 'Scenario: Contradiction', msgs: ['I am in class 11 and also class 12, JEE fees batao'] },
    { label: '6 · API / model failure', name: 'Scenario: API Failure', lead: { classLevel: 11, goal: 'NEET' }, apiFail: true, msgs: ['NEET class 11 fees kitni hai? Demo bhi book karna hai'] },
    { label: '7 · No further communication', name: 'Scenario: Opt-out', lead: { classLevel: 12, goal: 'JEE', stage: 'Engaged' }, msgs: ['Stop messaging me, do not contact again'] }
  ];
  function renderScenarios() {
    $('scenarioBtns').innerHTML = SCENARIOS.map(function (s, i) { return '<button data-i="' + i + '">' + esc(s.label) + '</button>'; }).join('');
    $('scenarioBtns').querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = SCENARIOS[Number(b.dataset.i)];
        var id = 'S' + Date.now().toString().slice(-6);
        var lead = Object.assign({ id: id, name: s.name, phone: '98XXXXXX00', stage: 'New', channel: 'WhatsApp', consent: true, touches: 0, lastContactDay: state.today, objections: [], history: [] }, s.lead || {});
        state.leads.unshift(lead);
        state.activeLeadId = id;
        $('apiFailToggle').checked = !!s.apiFail;
        showTab('chat'); persist(); renderAll();
        s.msgs.forEach(function (m, i) { setTimeout(function () { sendMessage(m); }, 250 * (i + 1)); });
      });
    });
  }

  /* ---------- pipeline ---------- */
  function renderPipeline() {
    var stages = ['New', 'Engaged', 'Undecided', 'Demo Booked', 'Callback Scheduled', 'Escalated', 'Converted', 'Lost', 'Opted Out'];
    $('kanban').innerHTML = stages.map(function (s) {
      var cards = state.leads.filter(function (l) { return l.stage === s; }).map(function (l) {
        return '<div class="kcard" data-id="' + l.id + '"><b>' + esc(l.name) + '</b><small>' +
          esc([l.classLevel ? (l.classLevel === 'dropper' ? 'Dropper' : 'Class ' + l.classLevel) : null, l.goal, 'Score ' + (l.score || 0) + ' (' + (l.temperature || 'Cold') + ')'].filter(Boolean).join(' · ')) +
          '</small></div>';
      }).join('');
      return '<div class="kcol"><h3>' + s + ' (' + state.leads.filter(function (l) { return l.stage === s; }).length + ')</h3>' + (cards || '<p class="hint">—</p>') + '</div>';
    }).join('');
    $('kanban').querySelectorAll('.kcard').forEach(function (el) {
      el.addEventListener('click', function () { state.activeLeadId = el.dataset.id; persist(); showTab('chat'); });
    });
  }

  /* ---------- dashboard + reports ---------- */
  function metricsSummary() {
    var m = state.metrics;
    var avg = m.length ? Math.round(m.reduce(function (a, x) { return a + x.latencyMs; }, 0) / m.length) : null;
    var hall = m.length ? (100 * m.filter(function (x) { return !x.grounded; }).length / m.length).toFixed(1) : null;
    return { avgLatencyMs: avg, hallucinationRate: hall };
  }
  function barChart(el, pairs) {
    var max = Math.max.apply(null, pairs.map(function (p) { return p[1]; }).concat([1]));
    el.innerHTML = pairs.length ? pairs.map(function (p) {
      return '<div class="bar-row"><span>' + esc(p[0]) + '</span><div class="bar"><div style="width:' + Math.round(100 * p[1] / max) + '%"></div></div><b>' + p[1] + '</b></div>';
    }).join('') : '<p class="hint">No data yet.</p>';
  }
  function renderDashboard() {
    var report = Engine.buildDailyReport(state.leads, catalog, metricsSummary());
    var f = report.funnel, total = state.leads.length;
    var revenue = state.leads.filter(function (l) { return l.stage === 'Converted'; }).reduce(function (sum, l) {
      var p = catalog.products.filter(function (x) { return x.id === l.productId; })[0];
      return sum + (p ? p.price : 0);
    }, 0);
    var kpis = [
      [total, 'Total leads'], [f['Converted'] || 0, 'Converted (' + report.conversionRate + '%)'],
      [f['Demo Booked'] || 0, 'Demos booked'], [Engine.inr(revenue), 'Revenue (synthetic)'],
      [state.leads.filter(function (l) { return l.temperature === 'Hot'; }).length, 'Hot leads'],
      [(metricsSummary().avgLatencyMs || '—') + ' ms', 'Avg agent latency']
    ];
    $('kpiRow').innerHTML = kpis.map(function (k) { return '<div class="kpi"><div class="num">' + k[0] + '</div><div class="lbl">' + k[1] + '</div></div>'; }).join('');
    barChart($('funnelChart'), Object.keys(f).map(function (s) { return [s, f[s]]; }));
    barChart($('objectionChart'), report.topObjections);
    barChart($('productChart'), report.productDemand.map(function (x) {
      var p = catalog.products.filter(function (y) { return y.id === x[0]; })[0];
      return [p ? p.name : x[0], x[1]];
    }));
    $('insightBox').innerHTML = report.insights.map(function (i) { return '<p>• ' + md(i) + '</p>'; }).join('');
    return report;
  }
  var lastReport = '';
  $('genReportBtn').addEventListener('click', function () {
    lastReport = Engine.buildDailyReport(state.leads, catalog, metricsSummary()).markdown;
    $('reportPre').textContent = lastReport;
  });
  $('dlReportBtn').addEventListener('click', function () {
    if (!lastReport) $('genReportBtn').click();
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lastReport], { type: 'text/markdown' }));
    a.download = 'daily-management-report.md'; a.click();
    URL.revokeObjectURL(a.href);
  });

  /* ---------- follow-ups ---------- */
  function renderFollowups() {
    $('clockLabel').textContent = 'Day ' + state.today;
    var decisions = Engine.decideFollowUps(state.leads, state.today);
    var byId = {};
    state.leads.forEach(function (l) { byId[l.id] = l; });
    $('followTable').innerHTML = '<table><tr><th>Lead</th><th>Stage / Score</th><th>Decision</th><th>Channel &amp; action</th><th>Reason</th></tr>' +
      decisions.map(function (d) {
        var l = byId[d.leadId];
        var cls = d.decision === 'FOLLOW_UP' ? 'pass' : d.decision === 'STOP' ? 'fail' : '';
        return '<tr><td><b>' + esc(l.name) + '</b></td><td>' + esc(l.stage) + ' · ' + (l.score || 0) + '</td>' +
          '<td class="' + cls + '">' + d.decision.replace('_', ' ') + '</td>' +
          '<td>' + esc(d.channel ? d.channel + ' — ' + d.kind : '—') + '</td><td>' + esc(d.reason) + '</td></tr>';
      }).join('') + '</table>';
    $('sentLog').innerHTML = state.sentLog.length ? state.sentLog.slice().reverse().map(function (s) {
      return '<div><span class="pill">Day ' + s.day + ' · ' + esc(s.channel) + '</span> <b>' + esc(s.lead) + '</b> — ' + esc(s.message) + '</div>';
    }).join('') : '<p class="hint">Nothing sent yet this session.</p>';
  }
  $('runFollowBtn').addEventListener('click', function () {
    var decisions = Engine.decideFollowUps(state.leads, state.today).filter(function (d) { return d.decision === 'FOLLOW_UP'; });
    decisions.forEach(function (d) {
      var lead = state.leads.filter(function (l) { return l.id === d.leadId; })[0];
      var msg = Engine.followUpMessage(lead, d, catalog);
      lead.touches = (lead.touches || 0) + 1;
      lead.lastContactDay = state.today;
      lead.history = lead.history || [];
      lead.history.push({ from: 'agent', text: '[Autonomous follow-up · ' + d.channel + '] ' + msg });
      state.sentLog.push({ day: state.today, channel: d.channel, lead: lead.name, message: msg });
      state.actionLog.push({ type: 'follow_up_sent', detail: d.kind + ' via ' + d.channel, lead: lead.name });
    });
    persist(); renderAll();
    alert(decisions.length + ' follow-up(s) sent (simulated). Opted-out and converted leads were automatically excluded.');
  });
  $('advanceDayBtn').addEventListener('click', function () { state.today += 1; persist(); renderAll(); });

  /* ---------- evaluation ---------- */
  $('runEvalBtn').addEventListener('click', function () {
    var pass = 0, lat = [], ungrounded = 0, rows = [];
    window.EVAL_CASES.forEach(function (c) {
      var lead = Object.assign({ id: 'T', name: 'Test', stage: 'New', consent: true, channel: 'WhatsApp', touches: 0, lastContactDay: 0, objections: [], history: [] }, JSON.parse(JSON.stringify(c.lead || {})));
      var r = Engine.respond(lead, c.msg, catalog, index);
      lat.push(r.latencyMs);
      var g = Engine.checkGrounding(r.reply, catalog);
      if (!g.ok) ungrounded++;
      var problems = [];
      if (c.intent && r.intent !== c.intent) problems.push('intent=' + r.intent);
      (c.replyHas || []).forEach(function (s) { if (r.reply.indexOf(s) === -1) problems.push('missing "' + s + '"'); });
      (c.replyNotHas || []).forEach(function (s) { if (r.reply.indexOf(s) !== -1) problems.push('must not contain "' + s + '"'); });
      if (c.state) Object.keys(c.state).forEach(function (k) { if (lead[k] !== c.state[k]) problems.push(k + '=' + lead[k]); });
      (c.stateHas || []).forEach(function (k) { if (!lead[k]) problems.push('missing ' + k); });
      if (c.escalate !== undefined && r.escalate !== c.escalate) problems.push('escalate=' + r.escalate);
      if (!g.ok) problems.push('ungrounded price');
      var ok = problems.length === 0;
      if (ok) pass++;
      rows.push('<tr><td>' + esc(c.name) + '</td><td>' + esc(r.intent) + '</td><td>' + r.confidence.toFixed(2) + '</td><td>' + r.score + '</td><td class="' + (ok ? 'pass' : 'fail') + '">' + (ok ? 'PASS' : 'FAIL — ' + esc(problems.join('; '))) + '</td></tr>');
    });
    var total = window.EVAL_CASES.length;
    var avg = (lat.reduce(function (a, b) { return a + b; }, 0) / lat.length).toFixed(2);
    $('evalSummary').innerHTML = '<b>' + pass + '/' + total + ' passed</b> · avg latency ' + avg + ' ms · hallucination (ungrounded price) rate ' + (100 * ungrounded / total).toFixed(1) + '% · cost ₹0 (local engine)';
    $('evalTable').innerHTML = '<table><tr><th>Case</th><th>Intent</th><th>Conf.</th><th>Lead score</th><th>Result</th></tr>' + rows.join('') + '</table>';
  });

  /* ---------- catalog admin ---------- */
  function renderCatalog() {
    $('catalogTable').innerHTML = '<table><tr><th>Product</th><th>Goal</th><th>Class</th><th>Price ₹/year (editable)</th><th>MRP</th><th></th></tr>' +
      catalog.products.map(function (p) {
        return '<tr><td><b>' + esc(p.name) + '</b><br><small class="hint">' + esc(p.bestFor) + '</small></td><td>' + p.goal + '</td><td>' + p.classes.join(', ') + '</td>' +
          '<td><input type="number" min="0" value="' + p.price + '" id="price-' + p.id + '" style="width:110px"></td><td>' + Engine.inr(p.mrp) + '</td>' +
          '<td><button data-save="' + p.id + '">Save</button></td></tr>';
      }).join('') + '</table>' +
      '<p class="hint">Guardrails: max authorised discount ' + catalog.business.maxAuthorisedDiscountPct + '% · scholarship test up to ' + catalog.business.scholarshipTestDiscountPct + '% · ' + esc(catalog.business.refundPolicy) + '</p>';
    $('catalogTable').querySelectorAll('[data-save]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = catalog.products.filter(function (x) { return x.id === b.dataset.save; })[0];
        var v = parseInt($('price-' + p.id).value, 10);
        if (!v || v <= 0) { alert('Enter a valid price.'); return; }
        p.price = v;
        index = Engine.buildIndex(catalog);
        persist(); renderAll();
        alert(p.name + ' price updated to ' + Engine.inr(v) + '. Ask the agent the fees now — it will quote the new price.');
      });
    });
    $('keyStatus').textContent = localStorage.getItem('saarthi-gemini-key') ? 'Key saved in this browser.' : 'No key — local engine only (fully functional).';
  }
  $('saveKeyBtn').addEventListener('click', function () {
    var v = $('geminiKey').value.trim();
    if (v) localStorage.setItem('saarthi-gemini-key', v); else localStorage.removeItem('saarthi-gemini-key');
    $('geminiKey').value = ''; renderCatalog();
  });
  $('resetBtn').addEventListener('click', function () {
    if (!confirm('Reset all demo data to the original seed?')) return;
    localStorage.removeItem('saarthi-state');
    location.reload();
  });
  $('apiFailToggle').addEventListener('change', function () {
    if (!this.checked) { $('engineBadge').textContent = 'Local engine · online'; $('engineBadge').classList.remove('fail'); }
  });

  function renderAll() {
    renderLeads(); renderChat(); renderPipeline(); renderDashboard(); renderFollowups(); renderCatalog();
  }
  renderScenarios(); renderQuick(); renderAll();
})();
