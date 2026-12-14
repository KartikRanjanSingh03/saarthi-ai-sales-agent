const fs=require('fs'); const {JSDOM}=require('jsdom');
const path=require('path'); const base=path.join(__dirname,'..')+'/'; // needs: npm i jsdom
const html=fs.readFileSync(base+'index.html','utf8').replace(/<script src="[^"]+"><\/script>/g,'');
const dom=new JSDOM(html,{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true});
const w=dom.window; w.alert=()=>{}; w.confirm=()=>true; w.prompt=()=>'Test';
for(const f of ['js/catalog.js','js/engine.js','js/seed.js','js/eval-cases.js','js/llm.js','js/app.js'])
  w.eval(fs.readFileSync(base+f,'utf8'));
const d=w.document; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const checks=[];
  const ok=(name,cond)=>checks.push([name,!!cond]);
  ok('leads rendered', d.querySelectorAll('.lead-item').length>=14);
  ok('scenario buttons', d.querySelectorAll('#scenarioBtns button').length===7);
  ok('kanban columns', d.querySelectorAll('.kcol').length===9);
  ok('kpi cards', d.querySelectorAll('.kpi').length===6);
  ok('catalog rows', d.querySelectorAll('#catalogTable tr').length>=9);
  // scenario 3 discount
  d.querySelectorAll('#scenarioBtns button')[2].click(); await sleep(1200);
  ok('discount scenario refused', d.getElementById('chatLog').textContent.includes('not authorised'));
  ok('decision inspector filled', d.getElementById('decisionBox').textContent.includes('discount'));
  // scenario 6 API failure
  d.querySelectorAll('#scenarioBtns button')[5].click(); await sleep(1400);
  ok('api failure fallback shown', d.getElementById('chatLog').textContent.includes('Fallback local engine'));
  ok('api failure still answered price', d.getElementById('chatLog').textContent.includes('₹4,800'));
  // scenario 7 opt-out
  d.querySelectorAll('#scenarioBtns button')[6].click(); await sleep(1200);
  ok('opt-out applied', d.getElementById('chatHead').textContent.includes('OPTED OUT'));
  // follow-ups: run engine, opted-out must not be sent
  d.querySelector('#tabs button[data-tab="followups"]').click();
  ok('follow table rows', d.querySelectorAll('#followTable tr').length>10);
  d.getElementById('runFollowBtn').click(); await sleep(300);
  ok('follow-ups sent logged', d.getElementById('sentLog').textContent.length>50);
  ok('opted-out not in sent log', !d.getElementById('sentLog').textContent.includes('Scenario: Opt-out'));
  // report
  d.querySelector('#tabs button[data-tab="reports"]').click();
  d.getElementById('genReportBtn').click();
  ok('report generated', d.getElementById('reportPre').textContent.includes('Daily Management Report'));
  // evaluation
  d.querySelector('#tabs button[data-tab="evaluation"]').click();
  d.getElementById('runEvalBtn').click();
  ok('eval 28/28', d.getElementById('evalSummary').textContent.includes('28/28'));
  // catalog price change then ask agent
  d.querySelector('#tabs button[data-tab="catalog"]').click();
  d.getElementById('price-arjuna-jee-11').value='3999';
  d.querySelector('[data-save="arjuna-jee-11"]').click();
  d.querySelector('#tabs button[data-tab="chat"]').click();
  d.getElementById('newLeadBtn').click();
  d.getElementById('chatInput').value='Class 11 JEE fees?';
  d.getElementById('chatForm').dispatchEvent(new w.Event('submit',{cancelable:true}));
  await sleep(900);
  ok('new price quoted instantly', d.getElementById('chatLog').textContent.includes('₹3,999'));
  let fail=0;
  for(const [n,c] of checks){ console.log((c?'PASS':'FAIL')+'  '+n); if(!c)fail++; }
  console.log(checks.length-fail+'/'+checks.length+' UI checks passed');
  process.exit(fail?1:0);
})();
