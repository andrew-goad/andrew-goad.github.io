/* Explicit recorded comparison routes. Existing historical parsers remain authoritative for legacy selections. */
window.MSBFRC21Route=(()=>{
 'use strict';
 const p=new URLSearchParams(location.search), hash=location.hash;
 const fragment=new URLSearchParams(hash.startsWith('#view?')?hash.slice(6):hash.startsWith('#study=')?hash.slice(1):'');
 const legacy=['all','local750','take4','aws750','aws2500','aws25000'];
 const newValue=v=>typeof v==='string'&&v.startsWith('rc21-');
 const active=p.getAll('mode').length>1||p.get('mode')==='policy'||p.has('policy')||p.has('economy')||newValue(p.get('study'))||newValue(fragment.get('study'))||fragment.get('mode')==='policy'||fragment.has('policy')||(p.has('mode')&&p.get('mode')!=='study');
 let error='';
 const fail=s=>{if(!error)error=s;};
 const mode=p.get('mode')||(newValue(p.get('study'))?'study':'study');
 const runText=mode==='policy'?p.get('policy'):p.get('study');
 const run=/^rc21-r[2-6]$/.test(runText||'')?Number(runText.slice(-1)):null;
 if(active){
  for(const k of new Set(p.keys()))if(p.getAll(k).length!==1)fail('The saved '+k+' is duplicated or conflicting.');
  if(!['study','policy'].includes(mode))fail('The saved mode is unavailable.');
  if(!run)fail('Select one of the five recorded alternatives, Run 2–Run 6. Reference (Run 1) is a control, not another Individual Study.');
  if(mode==='policy'&&(p.has('study')||!['baseline','recession-energy'].includes(p.get('economy'))))fail('Policy Campaign requires one alternative policy and one explicit economic scenario.');
  if(mode==='study'&&(p.has('policy')||p.has('economy')))fail('Individual Study compares both economies within one selected policy. A separate policy/economy parameter conflicts with that scope.');
  const allowed=new Set(['mode','study','policy','economy','app','q','cell','group','reviewRoute']);
  for(const k of p.keys())if(!allowed.has(k))fail('The saved '+k+' is not available in this recorded projection. No other comparison has been substituted.');
  for(const [k,v] of fragment)if(k!=='anchor'&&(!p.has(k)||p.get(k)!==v))fail('The explicit RC21 route conflicts with a saved legacy fragment. Open one complete comparison.');
  if(fragment.has('study')&&legacy.includes(fragment.get('study')))fail('A historical saved selection conflicts with this RC21 comparison.');
  if(p.has('app')&&!/^M000(?:[0-6]\d\d|7[0-4]\d|750)$/.test(p.get('app')))fail('The requested application is unavailable in Local GUI · 750.');
  if(p.get('app')==='M000000')fail('The requested application is unavailable in Local GUI · 750.');
  if(p.has('cell')&&!/^[0-6],[0-6]$/.test(p.get('cell')))fail('The saved decision transition is invalid.');
  if(p.has('group')&&!['same','changed','gained','lost','neither'].includes(p.get('group')))fail('The saved matched-contract group is invalid.');
  if(p.has('reviewRoute')&&!['all','counteroffer','underwriting'].includes(p.get('reviewRoute')))fail('The saved review route is invalid.');
  if(p.get('q')?.length>100)fail('The saved application search is too long.');
  if(location.pathname.endsWith('index.html')&&[...p.keys()].some(k=>!['study','mode'].includes(k)))fail('The Overview accepts one recorded study. Use the Portfolio explorer for the saved comparison filters.');
 }
 return {active,error,mode,run,params:p,economy:p.get('economy')==='recession-energy'?'RECESSION_ENERGY':'BASELINE',legacy};
})();
