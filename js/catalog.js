/* Product catalogue + knowledge base.
   IMPORTANT: prices below are SYNTHETIC / indicative, modelled on the public
   positioning of affordable online JEE/NEET coaching in India. They are the
   single source of truth for the agent: the agent may only quote prices that
   exist here (grounding rule). Edit them live from the Catalog/Admin tab —
   the agent picks up changes instantly, with no restart. */
(function (root) {
  'use strict';

  var CATALOG = {
    business: {
      name: 'Physics Wallah (PW)',
      agentName: 'Saarthi',
      tagline: 'Affordable, quality coaching for JEE, NEET and Foundation',
      conversion: 'Free demo class booked -> counsellor callback -> paid enrolment',
      maxAuthorisedDiscountPct: 15,      // agent guardrail: never promise more
      scholarshipTestDiscountPct: 40,    // only via scholarship test, not agent
      emiMonths: 6,
      refundPolicy: '7-day full refund from batch start, no questions asked (synthetic policy for demo).',
      supportHours: 'Human counsellors: 9 AM - 9 PM IST, all days.'
    },
    products: [
      { id: 'arjuna-jee-11', name: 'Arjuna JEE (Class 11)', goal: 'JEE', classes: [11], mode: 'Live online',
        price: 4800, mrp: 12000, duration: 'Full academic year',
        features: ['Live classes 6 days/week', 'Recordings of every class', 'DPPs with solutions', 'Doubt engine + mentor', 'Test series + rank predictor'],
        bestFor: 'Class 11 students starting JEE preparation from basics' },
      { id: 'lakshya-jee-12', name: 'Lakshya JEE (Class 12)', goal: 'JEE', classes: [12], mode: 'Live online',
        price: 4800, mrp: 12000, duration: 'Full academic year',
        features: ['Live classes 6 days/week', 'Board + JEE dual preparation', 'Previous-year questions', 'Doubt engine + mentor', 'All-India test series'],
        bestFor: 'Class 12 students balancing boards with JEE' },
      { id: 'prayas-jee-dropper', name: 'Prayas JEE (Dropper)', goal: 'JEE', classes: ['dropper'], mode: 'Live online',
        price: 5500, mrp: 14000, duration: 'Full academic year',
        features: ['Advanced problem solving', 'Daily practice + rank tests', 'Personal mentor', 'Revision modules'],
        bestFor: 'Droppers targeting a top IIT rank in one focused year' },
      { id: 'lakshya-neet-11', name: 'Lakshya NEET (Class 11)', goal: 'NEET', classes: [11], mode: 'Live online',
        price: 4800, mrp: 12000, duration: 'Full academic year',
        features: ['Live Biology-first teaching', 'NCERT line-by-line coverage', '180-question mock tests', 'Doubt engine + mentor'],
        bestFor: 'Class 11 students building a strong NEET foundation' },
      { id: 'lakshya-neet-12', name: 'Lakshya NEET (Class 12)', goal: 'NEET', classes: [12], mode: 'Live online',
        price: 4800, mrp: 12000, duration: 'Full academic year',
        features: ['Live classes + recordings', 'NCERT + PYQ drilling', 'Weekly full-syllabus tests', 'Doubt engine + mentor'],
        bestFor: 'Class 12 students in their final NEET push' },
      { id: 'yakeen-neet-dropper', name: 'Yakeen NEET (Dropper)', goal: 'NEET', classes: ['dropper'], mode: 'Live online',
        price: 5500, mrp: 14000, duration: 'Full academic year',
        features: ['High-yield revision cycles', 'Daily MCQ practice', 'Personal mentor', 'All-India rank tests'],
        bestFor: 'NEET droppers who need structure and test discipline' },
      { id: 'foundation-9-10', name: 'Foundation (Class 9-10)', goal: 'Foundation', classes: [9, 10], mode: 'Live online',
        price: 3600, mrp: 9000, duration: 'Full academic year',
        features: ['Maths + Science concept building', 'Olympiad / NTSE orientation', 'Homework + parent reports'],
        bestFor: 'Class 9-10 students building concepts before JEE/NEET' },
      { id: 'boards-12', name: 'Board Excellence (Class 12)', goal: 'Boards', classes: [12], mode: 'Live online',
        price: 2400, mrp: 6000, duration: 'Till board exams',
        features: ['Chapter-wise board preparation', 'Sample-paper practice', 'Answer-writing sessions'],
        bestFor: 'Class 12 students focused only on board percentage' }
    ],
    competitors: {
      'unacademy': { name: 'Unacademy', note: 'Strong live-class platform, typically priced higher per course; PW batches bundle test series + doubt engine in one flat fee.' },
      'allen': { name: 'Allen', note: 'Excellent offline classroom system; total cost with hostel/relocation is far higher than learning from home.' },
      'vedantu': { name: 'Vedantu', note: 'Good live teaching, smaller batches; compare total yearly fee and test-series depth before deciding.' },
      'byju': { name: "BYJU'S", note: 'Recorded-video heavy model; PW is live-first, so doubts are resolved in class itself.' },
      'aakash': { name: 'Aakash', note: 'Strong NEET offline brand; PW offers the same syllabus coverage online at a fraction of the fee.' },
      'offline coaching': { name: 'local offline coaching', note: 'Offline gives in-person discipline; PW gives recordings, rewatch, and no travel time — many students combine both.' }
    },
    faqs: [
      { q: 'language hindi english medium', a: 'Classes are taught in Hinglish (Hindi + English mix) so concepts land easily, with study material and tests in English. Pure-English batches are available for JEE/NEET Class 11-12.' },
      { q: 'recorded recording missed class rewatch', a: 'Every live class is recorded and available in the app within a few hours, so a missed class can be watched anytime.' },
      { q: 'doubt doubts doubt solving', a: 'Doubts can be asked live in class, or anytime through the doubt engine where faculty/mentors reply with step-by-step solutions.' },
      { q: 'study material notes modules books', a: 'Digital modules, DPPs (daily practice problems) and previous-year questions are included in the fee. Printed modules can be ordered separately.' },
      { q: 'test series mock test rank', a: 'A full test series with All-India ranking is included — chapter tests, part tests and full-syllabus mocks on the exam pattern.' },
      { q: 'refund money back guarantee', a: 'There is a 7-day full refund window from batch start (synthetic policy for this demo). After that, a counsellor can explain pro-rata options.' },
      { q: 'emi instalment installment pay monthly', a: 'Fees can be split into monthly instalments over up to 6 months at no extra cost in this demo catalogue.' },
      { q: 'demo free class trial', a: 'You can attend a free demo class before paying anything. I can book one for you right now.' },
      { q: 'parent parents report progress', a: 'Parents get progress reports on attendance, tests and homework, and can speak to a counsellor anytime between 9 AM and 9 PM.' },
      { q: 'scholarship discount offer coupon', a: 'Scholarships up to 40% are awarded through the scholarship test — that is the honest route to a big discount. I can register you for it.' }
    ]
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CATALOG;
  root.CATALOG = CATALOG;
})(typeof window !== 'undefined' ? window : globalThis);
