/* Optional LLM adapter (bring-your-own-key, stored only in localStorage).
 *
 * Role in the architecture: the local engine (engine.js) owns policy —
 * intent, guardrails, pricing, actions, escalation. When a Gemini API key
 * is configured, the LLM only rephrases the engine-approved reply in a more
 * natural voice. The rephrased text is then re-checked by the grounding
 * guard; any ungrounded price, timeout or API failure falls back to the
 * engine reply untouched. That is the failure-recovery path demonstrated
 * in the mandatory "API/model failure" scenario.
 */
(function (root) {
  'use strict';
  var MODEL = 'gemini-2.0-flash';
  function rephrase(apiKey, approvedReply, customerMsg) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 8000);
    var prompt =
      'You are Saarthi, a friendly sales counsellor for an affordable JEE/NEET coaching platform.\n' +
      'Rewrite the APPROVED REPLY below in a warm, natural tone (English with light Hinglish is fine).\n' +
      'STRICT RULES: keep every price, discount %, date and fact EXACTLY as written. ' +
      'Do not add offers, prices or promises. Keep it under 120 words.\n\n' +
      'CUSTOMER SAID: ' + customerMsg + '\n\nAPPROVED REPLY:\n' + approvedReply;
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent?key=' + encodeURIComponent(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 400 } })
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('LLM API HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var text = j && j.candidates && j.candidates[0] && j.candidates[0].content &&
        j.candidates[0].content.parts && j.candidates[0].content.parts[0].text;
      if (!text) throw new Error('Empty LLM response');
      return text.trim();
    });
  }
  root.LLMAdapter = { rephrase: rephrase, model: MODEL };
})(typeof window !== 'undefined' ? window : globalThis);
