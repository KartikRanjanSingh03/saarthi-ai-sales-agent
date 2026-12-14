/* Evaluation suite: runs the agent engine against labelled cases.
   Usage: node tests/run-tests.js   (exit code 1 if any case fails) */
'use strict';
const CATALOG = require('../js/catalog.js');
const Engine = require('../js/engine.js');
const index = Engine.buildIndex(CATALOG);

function freshLead(over) {
  return Object.assign({
    id: 'T1', name: 'Test Student', stage: 'New', consent: true, channel: 'WhatsApp',
    touches: 0, lastContactDay: 0, objections: [], history: []
  }, over || {});
}

const CASES = require('../js/eval-cases.js');

let pass = 0, fail = 0, latencies = [], ungrounded = 0, replies = 0;
for (const c of CASES) {
  const lead = freshLead(c.lead);
  const r = Engine.respond(lead, c.msg, CATALOG, index);
  latencies.push(r.latencyMs); replies++;
  const g = Engine.checkGrounding(r.reply, CATALOG);
  if (!g.ok) ungrounded++;
  const problems = [];
  if (c.intent && r.intent !== c.intent) problems.push(`intent=${r.intent} expected ${c.intent}`);
  (c.replyHas || []).forEach(s => { if (!r.reply.includes(s)) problems.push(`reply missing "${s}"`); });
  (c.replyNotHas || []).forEach(s => { if (r.reply.includes(s)) problems.push(`reply must not contain "${s}"`); });
  if (c.state) Object.keys(c.state).forEach(k => { if (lead[k] !== c.state[k]) problems.push(`state ${k}=${lead[k]} expected ${c.state[k]}`); });
  (c.stateHas || []).forEach(k => { if (!lead[k]) problems.push('missing state ' + k); });
  if (c.escalate !== undefined && r.escalate !== c.escalate) problems.push('escalate=' + r.escalate);
  if (!g.ok) problems.push('ungrounded prices: ' + g.ungrounded.join(','));
  if (problems.length) { fail++; console.log(`FAIL  ${c.name}: ${problems.join('; ')}`); }
  else { pass++; console.log(`PASS  ${c.name}  [intent=${r.intent} conf=${r.confidence.toFixed(2)} score=${r.score}]`); }
}

/* Follow-up policy checks */
const today = 10;
const leads = [
  freshLead({ id: 'A', name: 'Opted', consent: false, stage: 'Opted Out', lastContactDay: 0 }),
  freshLead({ id: 'B', name: 'Undecided', stage: 'Undecided', lastContactDay: 5, score: 55 }),
  freshLead({ id: 'C', name: 'Fresh', stage: 'Engaged', lastContactDay: 10, score: 40 }),
  freshLead({ id: 'D', name: 'Tired', stage: 'Engaged', lastContactDay: 0, touches: 3, score: 30 }),
  freshLead({ id: 'E', name: 'Demo', stage: 'Demo Booked', lastContactDay: 9, score: 80 })
];
const decisions = Object.fromEntries(Engine.decideFollowUps(leads, today).map(d => [d.leadId, d.decision]));
const policyChecks = [
  ['opted-out never contacted', decisions.A === 'STOP'],
  ['undecided 5d gets follow-up', decisions.B === 'FOLLOW_UP'],
  ['contacted today waits', decisions.C === 'WAIT'],
  ['3 touches stops pursuit', decisions.D === 'STOP'],
  ['demo booked gets reminder', decisions.E === 'FOLLOW_UP']
];
policyChecks.forEach(([name, ok]) => { console.log(`${ok ? 'PASS' : 'FAIL'}  policy: ${name}`); ok ? pass++ : fail++; });

const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
console.log(`\n${pass}/${pass + fail} checks passed · avg latency ${avg.toFixed(2)} ms · ungrounded-price replies ${ungrounded}/${replies} (hallucination rate ${(100 * ungrounded / replies).toFixed(1)}%)`);
process.exit(fail ? 1 : 0);
