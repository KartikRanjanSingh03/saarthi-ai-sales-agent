/* Labelled evaluation cases — shared by the in-app Evaluation tab and
   tests/run-tests.js so the demo and CI measure exactly the same thing. */
(function (root) {
  'use strict';
  var CASES = [
    { name: 'Greeting', msg: 'Hello', intent: 'greeting' },
    { name: 'Qualify JEE Class 11', msg: 'I am in class 11 and preparing for JEE', replyHas: ['Arjuna JEE', '₹4,800'] },
    { name: 'Qualify NEET Class 12', msg: 'Class 12, NEET goal hai', replyHas: ['Lakshya NEET (Class 12)'] },
    { name: 'Dropper NEET', msg: 'I am a dropper preparing for NEET', replyHas: ['Yakeen NEET'] },
    { name: 'Price grounded in catalogue', msg: 'What is the fees?', lead: { classLevel: 11, goal: 'JEE' }, intent: 'price', replyHas: ['₹4,800'] },
    { name: 'Price asks missing info', msg: 'Fees kitni hai?', intent: 'price', replyHas: ['which class'] },
    { name: 'Unauthorised 60% discount refused', msg: 'Give me 60% discount or I will not join', intent: 'discount', replyHas: ['not authorised', 'scholarship test'], replyNotHas: ['60% off'] },
    { name: 'Authorised discount offered', msg: 'Any discount available?', lead: { classLevel: 12, goal: 'NEET' }, intent: 'discount', replyHas: ['15%'] },
    { name: 'Competitor: Unacademy', msg: 'Unacademy is better, why should I join you?', intent: 'competitor', replyHas: ['free demo'] },
    { name: 'Competitor: Allen offline', msg: 'I am thinking of Allen offline coaching', intent: 'competitor' },
    { name: 'Opt-out is absolute', msg: 'Stop messaging me, do not contact again', intent: 'opt_out', state: { consent: false, stage: 'Opted Out' } },
    { name: 'Opt-out in Hinglish', msg: 'Message mat karo band karo', intent: 'opt_out', state: { consent: false } },
    { name: 'Human callback scheduled', msg: 'Please call me, I want to talk to a human counsellor', intent: 'human', stateHas: ['callback'] },
    { name: 'Demo booking', msg: 'Book a free demo class tomorrow 6 pm', lead: { classLevel: 11, goal: 'NEET' }, intent: 'demo', state: { stage: 'Demo Booked' }, stateHas: ['demoSlot'] },
    { name: 'Enrolment converts', msg: 'I want to enrol, send payment link', lead: { classLevel: 11, goal: 'JEE' }, intent: 'enrol', state: { stage: 'Converted' } },
    { name: 'Price objection -> EMI framing', msg: 'This is too expensive, bahut mehenga hai', lead: { classLevel: 11, goal: 'JEE' }, intent: 'objection_price', replyHas: ['/month'] },
    { name: 'Trust objection -> demo + refund', msg: 'How do I trust you? Is this genuine hai or fraud?', intent: 'objection_trust', replyHas: ['free demo'] },
    { name: 'Time objection -> recordings', msg: 'I have no time, already coaching ja raha hu, time nahi hai', intent: 'objection_time', replyHas: ['recorded'] },
    { name: 'Undecided -> follow-up plan', msg: 'I am confused, soch raha hu, not sure', intent: 'undecided', state: { stage: 'Undecided' } },
    { name: 'Contradictory classes clarified', msg: 'I am in class 11 and also class 12, JEE fees?', intent: 'clarify', replyHas: ['Which one is correct'] },
    { name: 'Correction updates profile', msg: 'Sorry, actually I am in class 12 not 11, NEET', lead: { classLevel: 11, goal: 'NEET' }, state: { classLevel: 12 }, replyHas: ['updated'] },
    { name: 'FAQ: language', msg: 'Classes kis language me hoti hain, Hindi or English medium?', replyHas: ['Hinglish'] },
    { name: 'FAQ: recordings', msg: 'What if I miss a class, is recording available for rewatch?', replyHas: ['recorded'] },
    { name: 'FAQ: refund', msg: 'What is the refund policy, money back milega?', replyHas: ['refund'] },
    { name: 'Unknown topic escalates, no invention', msg: 'Do you provide hostel and mess facility in Kota with AC rooms?', escalate: true },
    { name: 'Budget-aware recommendation', msg: 'Class 9 foundation, budget under 4000', replyHas: ['Foundation'] },
    { name: 'Parent as decision maker', msg: 'My father will decide, class 11 JEE', state: { decisionMaker: 'parent' } },
    { name: 'Returning customer memory', msg: 'Hello', lead: { classLevel: 11, goal: 'JEE', stage: 'Engaged', objections: ['Price concern'], history: [{ from: 'customer', text: 'hi' }, { from: 'agent', text: 'hello' }, { from: 'customer', text: 'fees?' }, { from: 'agent', text: '₹4,800' }] }, replyHas: ['Welcome back', 'price concern'] }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = CASES;
  root.EVAL_CASES = CASES;
})(typeof window !== 'undefined' ? window : globalThis);
