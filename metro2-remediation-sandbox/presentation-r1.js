/* Presentation and bounded same-project contextual return; no decision evaluation. */
(() => {
 'use strict';
 const rootReplay=!!document.getElementById('retained-route');
 const queue=!!document.getElementById('queue-app');
 const scale=!rootReplay&&!!document.getElementById('explorer');
 const projectPath=location.pathname.replace(/(?:scale\/|manual-review\/)?(?:index\.html)?$/,'');
 const queuePath=projectPath+'manual-review/index.html';
 const queuePaths=new Set([queuePath,projectPath+'manual-review/']);
 const key='metro2-queue-context:'+projectPath;
 const pairedCases={57:{full_php:'000000000000100000000000000000000000000000000000000000000000',impact_start_date:'2024-05-01',impact_end_date:'2025-06-01',credit_impact_end_date:'2025-06-01',credit_cure_date:'2025-07-01',remediation_treatment:'SIMPLE_DELINQUENCY_PHP_CLEANUP',manual_review_flag:0},975:{full_php:'L654321000000000000000000000000000000000000000000',impact_start_date:'2023-09-01',impact_end_date:'2024-11-01',credit_impact_end_date:'2024-11-01',credit_cure_date:'2024-12-01',remediation_treatment:'NO_IMPACT_CLEAN_PHP_HISTORY',manual_review_flag:0}};
 function publishedReplay(){const d=window.METRO2_DATA;return d?.meta?.snapshotUTC==='2026-11-27T15:57:11Z'&&d.meta.sourceKind==='replay'&&d.meta.policyId==='REVERSAL_AWARE_SEVERE_V2'&&d.meta.cureMonths===3&&d.accounts?.length===1000;}
 function actualExplorer(){
  const h=location.hash.slice(1);
  return h==='explorer'||/^(account|q|treatment|review|months|monthPage)=/.test(h)||(!h&&['account','q','treatment','review','months','monthPage'].some(k=>new URLSearchParams(location.search).has(k)));
 }
 function navigation(){
  const link=document.querySelector('[data-root-replay-link]');
  if(rootReplay&&link){link.textContent=publishedReplay()?'1,000-account replay':'Loaded account export';link.removeAttribute('aria-current');if(actualExplorer()){link.setAttribute('aria-current','location');const target=document.getElementById('explorer');for(let p=target;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}}
 }
 function comparisonReturn(){
  if(!rootReplay)return;
  const ex=document.getElementById('explorer'),heading=document.getElementById('ex-account-heading');
  let box=document.getElementById('comparison-context-return');
  if(!box){box=document.createElement('p');box.id='comparison-context-return';box.className='context-return';ex.before(box);}
  const id=Number(heading?.textContent?.match(/Account (\d+)/)?.[1]),expected=pairedCases[id],row=window.METRO2_DATA?.accounts?.find(a=>a.account===id);
  const matches=publishedReplay()&&expected&&row&&Object.entries(expected).every(([k,v])=>row[k]===v);
  const a=document.createElement('a');a.href=matches?'run.html#'+(id===57?'trial-case':'case-975'):'run.html#comparison';a.textContent=matches?'Compare account '+id+' (three vs four months)':'Recorded cure comparison';box.replaceChildren(a);
  if(!publishedReplay())box.append(document.createTextNode(' · The selected loaded export is separate; the published matched 1,000-account case is not established by its numeric ID alone.'));
 }
 function validateQueue(saved){
  if(!saved)return null;
  try{const u=new URL(saved,location.href);if(u.origin!==location.origin||!queuePaths.has(u.pathname)||u.search)return null;const p=new URLSearchParams(u.hash.slice(1));for(const k of p.keys())if(!['account','reason','page','q'].includes(k))return null;return u;}catch{return null;}
 }
 function returnLink(){
  if(!scale)return;
  let saved;try{saved=validateQueue(sessionStorage.getItem(key));}catch{}
  let box=document.getElementById('queue-context-return');
  if(!box){box=document.createElement('p');box.id='queue-context-return';box.className='context-return';document.getElementById('explorer').before(box);}
  const a=document.createElement('a');a.href=saved?saved.pathname+saved.hash:'../manual-review/index.html';a.textContent=saved?'Return to the selected monthly review queue':'Monthly review queue';box.replaceChildren(a);
 }

 // Preserve the fixed Overview case as readable paper without changing its screen controls.
 function clearFixedCasePrint(){document.querySelector('.metro-fixed-case-print')?.remove();}
 function prepareFixedCasePrint(){
  clearFixedCasePrint();
  const source=document.getElementById('consumer-decision');
  if(!rootReplay||actualExplorer()||!source||document.querySelector('#explorer > .ex-print-record'))return;
  const months=Array.from(source.querySelectorAll('.trace-buttons button'));
  const rows=months.map(button=>({date:button.dataset.date,why:button.dataset.why,codes:button.querySelector('strong')?.textContent.split('→').map(value=>value.trim())}));
  if(rows.length!==6||rows.some(row=>!row.date||!row.why||row.codes?.length!==2))return;
  const copy=source.cloneNode(true);copy.classList.add('metro-fixed-case-print');
  const table=document.createElement('table');table.className='metro-fixed-months-print';
  const caption=document.createElement('caption');caption.textContent='All six recorded months: original and proposed payment history';table.append(caption);
  const head=document.createElement('thead'),headRow=document.createElement('tr');
  for(const title of ['Month','Original','Proposed','Recorded interpretation']){const cell=document.createElement('th');cell.scope='col';cell.textContent=title;headRow.append(cell);}
  head.append(headRow);table.append(head);
  const body=document.createElement('tbody');
  for(const row of rows){
   const tr=document.createElement('tr');
   [row.date,row.codes[0],row.codes[1],row.why].forEach((value,index)=>{const cell=document.createElement(index===0?'th':'td');if(index===0)cell.scope='row';cell.textContent=value;tr.append(cell);});
   body.append(tr);
  }
  table.append(body);copy.querySelector('.trace-grid').replaceWith(table);
  const selected=source.querySelector('.trace-detail h3')?.textContent||'';
  copy.querySelector('.lead-trace figcaption p:last-child').textContent='Selected month before printing: '+selected+'. All six dated records are retained below.';
  for(const details of copy.querySelectorAll('details'))details.open=true;
  for(const control of copy.querySelectorAll('button,input,select'))control.remove();
  for(const node of [copy,...copy.querySelectorAll('*')]){
   for(const attribute of ['id','for','aria-labelledby','aria-describedby','aria-controls','aria-live','aria-atomic','tabindex'])node.removeAttribute(attribute);
  }
  source.after(copy);
 }
 window.addEventListener('beforeprint',prepareFixedCasePrint);
 window.addEventListener('afterprint',clearFixedCasePrint);
 if(queue)document.addEventListener('click',e=>{const a=e.target.closest('a.full-record');if(!a)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin||!u.pathname.endsWith('/scale/index.html'))return;try{sessionStorage.setItem(key,location.pathname+location.hash);}catch{}});
 ['hashchange','popstate','pageshow'].forEach(e=>window.addEventListener(e,()=>{navigation();returnLink();comparisonReturn();}));
 if(rootReplay)new MutationObserver(comparisonReturn).observe(document.getElementById('explorer'),{childList:true,subtree:true});
 navigation();returnLink();comparisonReturn();
})();
