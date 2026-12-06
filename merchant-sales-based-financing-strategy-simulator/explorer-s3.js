'use strict';
const $=id=>document.getElementById(id);
const cd=Boolean(D.g.groups);
const groups=cd?D.g.groups:D.g;
const routes=cd?D.g.routes:D.g.local750.routes;
const arms=['Baseline',cd?'Challenger':'Recession Energy'];
const studies={all:'All five studies',local750:'Local DBeaver · 750',take4:'Local GUI · 750',aws750:'AWS GUI · 750',aws2500:'AWS PowerShell · 2,500',aws25000:'AWS GUI · 25,000'};
const state={key:null,seg:null,cell:null,sel:null,page:0,per:8,rows:[],cohort:null};
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const NA='Unavailable';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(v,d=0)=>finite(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):NA;
const usd=v=>finite(v)?Number(v.toFixed(8)).toLocaleString('en-US',{style:'currency',currency:'USD'}):NA;
const pct=(v,d=2)=>finite(v)?fmt(v*100,d)+'%':NA;
const rat=(v,d=2)=>finite(v)?fmt(v,d)+'×':NA;
const dayCount=v=>finite(v)?fmt(v,Number.isInteger(v)?0:2)+' days':NA;
const signed=(v,f)=>!finite(v)?NA:v>0?'+'+f(v):v<0?'−'+f(-v):f(0);
const compact=v=>!finite(v)?NA:Math.abs(v)>=1e9?'$'+fmt(v/1e9,2)+'B':Math.abs(v)>=1e6?'$'+fmt(v/1e6,2)+'M':usd(v);
const safeDiv=(n,d)=>finite(n)&&finite(d)&&d!==0?n/d:null;
const human=v=>v==null||v===''?NA:String(v).toLowerCase().replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const hyphen=v=>v==null?'—':v;
const raw=v=>v==null?NA:esc(v);
const pairName=(r,i)=>routes[cd?r.sides[i].decision:r.sides[i].route];
const segName=r=>r.product;
const keyOf=r=>cd?String(r.id):r.study+':'+r.id;
const applicant=id=>cd?'APP-'+String(id).padStart(8,'0'):'M'+String(id).padStart(6,'0');
const section=(h,body)=>'<section><h3>'+h+'</h3>'+body+'</section>';
const more=(h,body)=>'<details><summary>'+h+'</summary>'+body+'</details>';
const para=s=>'<p>'+s+'</p>';
const note=s=>'<p class="note">'+s+'</p>';
const stat=(v,l)=>'<div class="stat"><strong>'+v+'</strong><span>'+l+'</span></div>';
function table(heads,rows,cls='',wrap=true) {
  const markup='<table class="'+cls+'"><thead><tr>'+heads.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
  return wrap?'<div class="scroll">'+markup+'</div>':markup;
}
function describeTableScroll(id) {
  const region=$(id),help=$(id==='chart'?'matrix-scroll-help':'accounts-scroll-help');
  const scrollable=region.scrollWidth>region.clientWidth+1;
  help.hidden=!scrollable;
  if(scrollable)region.setAttribute('aria-describedby',help.id);
  else region.removeAttribute('aria-describedby');
}
const tr=(label,items,cls='')=>'<tr'+(cls?' class="'+cls+'"':'')+'><th scope="row">'+label+'</th>'+items.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
const comparison=(rows,first='Recorded measure')=>table([first,...arms],rows,'evidence-table');
const showOpts=(el,opts)=>el.replaceChildren(...opts.map(([id,n])=>new Option(n,id)));
const sum=(items,func)=>items.reduce((t,x)=>t+func(x),0);
const sortedFreq=f=>Object.entries(f).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
function merge(into,from){
 for(const [k,v] of Object.entries(from)){
  if(typeof v==='number')into[k]=(into[k]??0)+v;
  else if(v!=null){into[k]??=Array.isArray(v)?[]:{};merge(into[k],v)}
 }
 return into;
}
const scopeParam = cd ? 'comparison' : 'study';
const segmentParam = cd ? 'product' : 'industry';
const allSegments = cd ? 'All products' : 'All';
const defaultScope = cd ? 'CG18' : 'all';
const idsInRoute = cd ? /^(?:APP-)?(\d{1,8})$/i : /^(?:M)?(\d{1,6})$/i;
const fullSearchId = cd ? /^(?:APP-)?\d{8}$/i : /^(?:M)?\d{6}$/i;
const boundaryOn=()=>$('near-gate').value!=='all';
function readId(text) {
  const match = idsInRoute.exec(text ?? '');
  return match && Number(match[1]) > 0 ? Number(match[1]) : null;
}
function readView() {
  return window.MSBFStudyNav.read();
}
let lastViewQuery='';
function selectionParams() {
  const params = new URLSearchParams({ [scopeParam]:state.key });
  if (state.seg !== allSegments) params.set(segmentParam,state.seg);
  if (!cd && state.source !== 'All') params.set('source',state.source);
  if (state.cell) params.set('cell',state.cell);
  if ($('review-route').value!=='all') params.set('reviewRoute',$('review-route').value);
  if (boundaryOn()) {
    params.set('near','1');
    if(!cd&&$('near-gate').value!=='any')params.set('nearGate',$('near-gate').value);
    if(!cd&&$('near-economy').value!=='either')params.set('nearEconomy',$('near-economy').value);
  }
  const search = $('search').value.trim();
  if (search || state.active) params.set('q',search);
  if (state.active) {
    params.set('app',applicant(state.active.id));
    if (!cd && state.key==='all') params.set('caseStudy',state.active.study);
    if (!cd && $('scrub')) params.set('day',$('scrub').value);
  } else if (state.explicit) {
    params.set('app',state.explicit.raw);
    if (!cd && state.key==='all' && state.explicit.study) params.set('caseStudy',state.explicit.study);
  }
  return params;
}
function refreshChartDestination() {
  const link=$('daily-chart-link');
  if (!link || !state.active) return;
  link.setAttribute('href','portfolio.html?'+selectionParams().toString()+'#monitor');
}
function writeView(anchor='',push=false) {
  if (!state.key) return;
  const params=selectionParams();
  const url=new URL(location.href);
  url.search=params.toString(); url.hash=anchor;
  lastViewQuery=params.toString();
  if (location.href!==url.href) {
    const save=push?'pushState':'replaceState';
    const fragment=new URLSearchParams(params);
    if(anchor)fragment.set('anchor',anchor);
    const offline='#view?'+fragment;
    try { history[save](null,'',readView().fragmented?offline:url.href); }
    catch (_) {
      try{history[save](null,'',offline);}
      catch(restricted){if(push)location.hash=offline;else location.replace(offline);}
    }
  }
  window.MSBFStudyNav.set(params);
  refreshChartDestination();
}
function resetAccounts(keepBoundary=false) {
  state.sel=null;state.active=null;state.explicit=null;state.cell=null;state.page=0;state.linkDay=null;
  $('search').value='';
  if(!keepBoundary){$('near-gate').value='all';$('near-economy').value='either';}
}
function prepareGroup(key) {
  const options=cd?Object.keys(groups[key].segments):Object.keys(D.g.local750.industry);
  state.key=key;$('pair').value=key;
  showOpts($('seg'),options.map(s=>[s,s==='All'?'All industries':s]));
  if (!cd) {
    const ledgers=Object.entries(window.MSBF_PORTFOLIO?.studies||{}).filter(([k])=>key==='all'||k===key);
    const sources=[...new Set(ledgers.flatMap(([,v])=>v.sources))].sort();
    showOpts($('source'),[['All','All acquisition sources'],...sources.map(s=>[s,s])]);
  }
  $('seg').disabled=false;
  if(!cd) $('source').disabled=false;
  $('route-message').hidden=true;
  for(const area of document.querySelectorAll('[data-scope-content]')) area.hidden=false;
}
const sourceFor=r=>r.source||window.MSBF_PORTFOLIO?.studies[r.study]?.caseSources[r.id]||'';
const merchantRecords=(()=>{
  if(cd) return [];
  const list=[...E.cases],known=new Set(list.map(keyOf));
  for(const [study,profiles] of Object.entries(window.MSBF_CASE_PROFILES)) for(const p of profiles) {
    const key=study+':'+p.id;
    if(known.has(key)) continue;
    list.push({study,id:p.id,product:p.industry,source:p.source,request:p.request,sides:p.sides,profileReceipt:true});
    known.add(key);
  }
  for(const [study,accounts] of Object.entries(window.MSBF_MERCHANT_ECONOMICS||{})) for(const [id,data] of Object.entries(accounts)) {
    if(known.has(study+':'+id)) continue;
    list.push({study,id:Number(id),product:data.industry,source:data.source,request:data.request/100,sides:data.sides,profileReceipt:true,basisOnly:true});
  }
  return list;
})();
function loadPortfolio() {
  state.seg=$('seg').value;
  state.source=cd?'All':$('source').value;
  const study=state.key;
  const records=cd?E.cases[study]:merchantRecords;
  state.rows=records.filter(r=>(cd||study==='all'||r.study===study)
    && (state.seg===allSegments||r.product===state.seg)
    && (cd||state.source==='All'||sourceFor(r)===state.source));
  let cells={};
  if (!cd && state.source!=='All') {
    for (const [id,ledger] of Object.entries(window.MSBF_PORTFOLIO.studies)) {
      if (study!=='all' && id!==study) continue;
      for (const row of ledger.cells) {
        if (row.source!==state.source || (state.seg!==allSegments && row.industry!==state.seg)) continue;
        const key=row.from+','+row.to;
        merge(cells[key]??={}, {n:row.n,side:row.sides});
      }
    }
  } else {
    const keys=!cd && study==='all'?Object.keys(E.segments):[study];
    for(const id of keys) for(const [segment,parts] of Object.entries(E.segments[id])) {
      if(state.seg!==allSegments && segment!==state.seg) continue;
      for(const [key,part] of Object.entries(parts)) merge(cells[key]??={},part);
    }
  }
  state.cells=cells;state.cohort=Object.values(cells).reduce(merge,{n:0});

}
function bindGroup() {
  resetAccounts(!cd);prepareGroup($('pair').value);loadPortfolio();paintMatrix();paintAccounts();writeView();
}
function bindSegment() {
  const key=$('pair').value,seg=$('seg').value,src=cd?'All':$('source').value;
  resetAccounts(!cd);prepareGroup(key);if(seg) $('seg').value=seg;if(!cd && src) $('source').value=src;
  loadPortfolio();paintMatrix();paintAccounts();writeView();
}
function scopeError(message, invalidKey) {
  window.MSBFExplorerPrint.setUnavailable(message);
  if (invalidKey) state.key=null;
  state.active=null;state.sel=null;
  if (invalidKey) {
    const label=cd?'Choose a recorded comparison':'Choose a recorded study';
    $('pair').add(new Option(label,'',false,true),0);
    $('seg').disabled=true;
    if(!cd) $('source').disabled=true;
  }
  for(const area of document.querySelectorAll('[data-scope-content]')) area.hidden=true;
  $('route-message').textContent=message;
  $('route-message').hidden=false;
  $('detail').innerHTML='<h2>Requested record unavailable</h2>'+para(esc(message));
}
function highestMove(){return Object.entries(state.cells).filter(([k,v])=>k[0]!==k[2]&&v.n>0).sort((a,b)=>b[1].n-a[1].n)[0]}
function paintMatrix(){
 const max=Math.max(...Object.values(state.cells).map(x=>x.n),1), oth=cd?'Challenger':'Recession Energy';
 $('chart').innerHTML=table(['Baseline ↓ / '+oth+' →',...routes],routes.map((label,i)=>tr(label,routes.map((to,j)=>{
   const k=i+','+j, n=state.cells[k]?.n||0;return '<button type="button" data-cell="'+k+'" '+(n?'':'disabled ')+'aria-label="'+esc(label+' to '+to+', '+fmt(n)+' accounts')+'" aria-pressed="'+(k===state.cell)+'" style="background:rgba(18,116,95,'+(.045+.41*Math.sqrt(n/max))+')">'+fmt(n)+'</button>';
 }))), '',false);
 describeTableScroll('chart');
 drawPricing();drawTransition();drawReports();$('reset').disabled=!state.cell&&!$('search').value&&!boundaryOn();
}
function drawTransition(){
 const pick=state.cell?[state.cell,state.cells[state.cell]]:highestMove();
 if(!state.cohort.n){$('transition').innerHTML='<p>No applications match these filters.</p>';return;}
 if(!pick){$('transition').innerHTML='<h3>Every account kept its decision route</h3>'+para('Select an occupied cell to inspect the amounts and risk behind that route.');return}
 const [k,obj]=pick,[a,b]=k.split(',').map(Number);
 const rowN=sum(Object.entries(state.cells),([key,v])=>key[0]===k[0]?v.n:0);
 $('transition').innerHTML='<h3>'+(state.cell?'Selected transition':'Largest change in decision route')+' · '+routes[a]+' → '+routes[b]+'</h3>'+
 para('<strong>'+fmt(obj.n)+' accounts</strong> · '+pct(obj.n/state.cohort.n,1)+' of this portfolio and '+pct(obj.n/rowN,1)+' of the Baseline '+routes[a].toLowerCase()+' row.')+(state.source==='All'?explainCell(obj,a,b):'')+(state.cell?' <a href="#pricing-heading">See pricing for this transition ↑</a>':'')+
 (state.cell?'':'<button type="button" data-jump="'+k+'">Inspect this transition</button>');
}
function historyCase(id) {
  const history=E.history[id];
  if(!history) return null;
  const pair=groups[state.key].pair.map(i=>history[i]);
  const sides=pair.map(v=>({decision:v[2],amount:v[3],loss:v[4]}));
  return {id,product:pair[0][0],src:{request:pair[0][1]},sides,historyOnly:true};
}
function drawHistory(r) {
  const runs=groups[state.key].pair.map(v=>D.g.runInfo[v].id);
  $('detail').innerHTML='<div class="kicker">'+esc(state.key)+' · '+runs.join(' / ')+'</div><h2>'+applicant(r.id)+' · '+esc(r.product)+'</h2>'
    +para('The retained run history records a '+usd(r.src.request)+' request in this matched comparison. A detailed underwriting receipt for this borrower is unavailable in this sample.')
    +comparison([tr('Policy run',runs),tr('Recorded decision',r.sides.map(s=>routes[s.decision])),
      tr('Offer issued',r.sides.map(s=>s.decision<2?usd(s.amount):'No offer')),tr('Modeled loss on offer',r.sides.map(s=>s.decision<2?usd(s.loss):'—'))]);
}
function describeMissing(wanted) {
  const scope=cd?state.key:studies[state.key];
  if(wanted?.invalid) return {heading:'Account ID unavailable',text:'“'+wanted.raw+'” is not a valid '+(cd?'applicant':'merchant')+' ID. Enter '+(cd?'APP-00040465':'M000749')+' or select a listed account.'};
  if(wanted?.ambiguous) return {heading:'Choose a study for '+applicant(wanted.id),text:'The numerical merchant ID can repeat across studies. Select a study or a study-qualified row to inspect a single merchant.'};
  if(wanted?.id) {
    if(!cd&&boundaryOn()&&(state.key!=='all'||state.explicit?.study)){
      const r=state.rows.find(r=>r.id===wanted.id&&(!state.explicit?.study||r.study===state.explicit.study)&&(!state.cell||r.sides.map(s=>s.route).join(',')===state.cell));
      if(r){
        const gate=$('near-gate').value,economy=$('near-economy').value;
        const a=window.MSBFBoundary.assessment(r,gate,economy);
        if(!a.hit)return {heading:applicant(r.id)+' · '+(a.assessed?'Outside the selected boundary window':'Selected boundary check unassessed'),
          text:studies[r.study]+'. '+(a.assessed?'Its measured gates fall outside the selected proximity window.':'The selected gate and economy have no numeric observation paired with a strict cutoff.'),
          boundary:window.MSBFBoundary.receipt(r,gate,economy,false)};
      }
    }
    if(!cd && state.source==='All' && state.seg===allSegments && !state.cell && !boundaryOn()){
      const key=state.explicit?.study||state.key,links=originalJourneyLinks(key,wanted.id);
      if(links) return {heading:applicant(wanted.id)+' · Original Power BI journey',text:studies[key]+'. This merchant has original Power BI evidence. Its detailed interactive receipt is outside the retained case sample.',links};
    }
    return {heading:applicant(wanted.id)+' · Record unavailable',text:'The selected scope ('+scope+', '+state.seg+(!cd && state.source!=='All'?', '+state.source:'')+') contains no matching example for this ID and the active filters.'};
  }
  if(wanted?.missing) return {heading:'Account ID required',text:'This case link did not identify an account. Enter an ID or select a listed example.'};
  return {heading:'No matching example',text:'Clear the account or boundary filter to inspect the retained cases in this selection.'};
}
const boundaryHelp={
  any:'a cash buffer within 3 days, coverage within 0.10× or annualized return within 2 percentage points of its cutoff qualifies.',
  cash:'the projected cash buffer is within 3 days of the 15-day approval cutoff.',
  coverage:'cash coverage of daily obligations is within 0.10× of the 1.25× approval cutoff.',
  return:'annualized risk-adjusted return is within 2 percentage points of the 18% hurdle.'
};
function describeBoundaryChoice(gate,economy){
  const help=$('boundary-option-help');
  const arm={either:'In either economy',baseline:'In Baseline',stress:'In Recession Energy'}[economy];
  const sentence=boundaryHelp[gate]?arm+', '+boundaryHelp[gate]:'';
  if(sentence){
    help.hidden=false;
    help.setAttribute('aria-live','polite');
  }else{
    help.removeAttribute('aria-live');
    help.hidden=true;
  }
  if(help.textContent!==sentence)help.textContent=sentence;
  for(const control of [$('near-gate'),$('near-economy')]){
    if(sentence)control.setAttribute('aria-describedby',help.id);
    else control.removeAttribute('aria-describedby');
  }
}
function paintAccounts(forcePage=false) {
  const search=$('search').value.trim();
  const explicit=state.explicit;
  const complete=fullSearchId.test(search);
  const exact=complete?readId(search):null;
  const partialMatch=r=>String(r.id).includes(search)||applicant(r.id).toLowerCase().includes(search.toLowerCase());
  const id=explicit?.id??exact;
  const pool=state.rows.slice();
  if(cd && id && !pool.some(r=>r.id===id)){
    const row=historyCase(id);
    if(row && (state.seg===allSegments || state.seg===row.product)) pool.push(row);
  }
  const grouped=pool.filter(r=>!state.cell||r.sides.map(s=>cd?s.decision:s.route).join(',')===state.cell);
  const boundary=boundaryOn(), gate=cd?'any':$('near-gate').value, economy=cd?'either':$('near-economy').value;
  let candidates=grouped.filter(r=>!search||(complete?r.id===exact:partialMatch(r)));
  if(!cd){
    describeBoundaryChoice(gate,economy);
    $('boundary-controls').hidden=!boundary;$('boundary-coverage').hidden=!boundary;
    if(boundary){
      const rated=candidates.map(r=>[r,window.MSBFBoundary.assessment(r,gate,economy)]);
      candidates=rated.filter(([,v])=>v.hit).map(([r])=>r);
      const measured=rated.filter(([,v])=>v.assessed).length;
      $('boundary-coverage').textContent=fmt(candidates.length)+' within the window · '+fmt(measured)+' of '+fmt(rated.length)+' retained examples assessed · '+fmt(rated.length-measured)+' unassessed for the selected checks.';
    }
  }
  let available=candidates.filter(r=>!cd||!boundary||(!r.historyOnly&&near(r)));
  const target=cd?40465:({all:462,local750:749,take4:462,aws750:225,aws2500:2191,aws25000:9886})[state.key];
  const preferred=r=>r.id===target&&(cd||state.key!=='all'||r.study==='take4');
  available.sort((a,b)=>Number(preferred(b))-Number(preferred(a))||a.id-b.id||keyOf(a).localeCompare(keyOf(b)));
  state.page=Math.min(state.page,Math.max(0,Math.ceil(available.length/state.per)-1));
  let missing=null,current=null;
  if(explicit) {
    if(explicit.raw==='') missing={missing:true};
    else if(!explicit.id) missing={invalid:true,raw:explicit.raw};
    else if(!cd && state.key==='all' && !explicit.study) missing={ambiguous:true,id:explicit.id};
    else {
      current=available.find(r=>r.id===explicit.id && (cd||!explicit.study||r.study===explicit.study));
      if(!current) missing={id:explicit.id};
    }
  } else if (!cd && state.key==='all' && exact && available.length>0 && !state.sel) {
    missing={ambiguous:true,id:exact};
  } else {
    current=forcePage?null:available.find(r=>keyOf(r)===state.sel);
    current??=available[state.page*state.per];
    if(!current && exact) missing={id:exact};
  }
  state.sel=current?keyOf(current):null;state.active=current||null;
  if(current) state.page=Math.floor(available.indexOf(current)/state.per);
  const start=state.page*state.per,items=available.slice(start,start+state.per),pop=state.cell?state.cells[state.cell].n:state.cohort.n;
  const searchType=search?(complete?' Exact ID match.':' Partial text match.'):'';
  $('caption').textContent=fmt(available.length)+' matching example'+(available.length===1?'':'s')+' available here.'+searchType+' The chart counts all '+fmt(pop)+' matched accounts in this selection.';
  $('accounts').innerHTML=table([cd?'Application':'Merchant',cd?'Product':'Study / industry / acquisition source','Requested',...arms],items.map(r=>tr('<button type="button" data-id="'+r.id+'" data-key="'+keyOf(r)+'" aria-pressed="'+(keyOf(r)===state.sel)+'">'+applicant(r.id)+'</button>',[cd?esc(r.product)+(r.historyOnly?' · run history':''):studies[r.study]+'<br>'+esc(r.product)+(sourceFor(r)?'<br>'+esc(sourceFor(r)):'')+(r.profileReceipt?'<br><small>Compact source receipt</small>':''),usd(cd?r.src.request:r.request),pairName(r,0),pairName(r,1)],keyOf(r)===state.sel?'chosen':'')),'',false);
  describeTableScroll('accounts');
  const n=available.length;
  $('pager').innerHTML=n>state.per?'<button data-step="-1" '+(state.page===0?'disabled':'')+'>Previous</button><span>'+fmt(start+1)+'–'+fmt(start+items.length)+' of '+fmt(n)+'</span><button data-step="1" '+(start+items.length>=n?'disabled':'')+'>Next</button>':'';
  const hasAccountFilters=Boolean(search||boundaryOn()||explicit);
  $('reset').disabled=!state.cell&&!hasAccountFilters;$('reset').hidden=$('reset').disabled;
  $('reset').textContent=state.cell?(hasAccountFilters?'Clear transition and account filters':'Show all transitions'):'Clear account filters';
  if(current) {
    window.MSBFExplorerPrint.setExampleMessage('');
    MSBFCaseLoader.show(current,boundary,gate,economy);
  }
  else {
    const info=describeMissing(missing);
    window.MSBFExplorerPrint.setExampleMessage(missing||search||boundary?info.heading:'');
    $('detail').innerHTML='<section'+(info.links?' id="monitor"':'')+'><h2>'+esc(info.heading)+'</h2>'+para(esc(info.text))+(info.links?'<div class="report-links">'+info.links+'</div>':'')+'</section>'+(info.boundary||'');
  }
}
function chooseCell(cell) {
  state.cell=cell;state.sel=null;state.explicit=null;state.page=0;state.linkDay=null;
  paintMatrix();paintAccounts();writeView('matrix-title');
}
function boot() {
  if (window.ResizeObserver) {
    const scrollObserver=new ResizeObserver(entries=>entries.forEach(entry=>describeTableScroll(entry.target.id)));
    for(const id of ['chart','accounts'])scrollObserver.observe($(id));
  }
  $('detail').addEventListener('click',event=>{
    if(!event.target.closest('#daily-chart-link')||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(!$('monitor'))return;
    writeView('monitor',true);
    $('monitor').scrollIntoView();
  });
  const scopeOptions=cd?Object.entries(groups).map(([id,g])=>[id,id+' · '+g.name]):Object.entries(studies);
  showOpts($('pair'),scopeOptions);
  $('pair').onchange=bindGroup;$('seg').onchange=bindSegment;
  if(!cd) $('source').onchange=bindSegment;
  $('chart').onclick=e=>{const button=e.target.closest('[data-cell]');if(button) chooseCell(state.cell===button.dataset.cell?null:button.dataset.cell);};
  $('transition').onclick=e=>{const button=e.target.closest('[data-jump]');if(button) chooseCell(button.dataset.jump);};
  $('accounts').onclick=e=>{
    const button=e.target.closest('[data-key]');if(!button)return;
    state.explicit=null;state.linkDay=null;state.sel=button.dataset.key;paintAccounts();writeView('detail');
  };
  $('pager').onclick=e=>{const button=e.target.closest('[data-step]');if(!button)return;state.explicit=null;state.linkDay=null;state.page+=Number(button.dataset.step);paintAccounts(true);writeView('accounts-heading');};
  const updateAccounts=(push=false)=>{state.explicit=null;state.sel=null;state.linkDay=null;state.page=0;paintAccounts();writeView('accounts-heading',push);};
  $('search').oninput=()=>updateAccounts();
  $('near-gate').onchange=()=>{
    if(!boundaryOn())$('near-economy').value='either';
    updateAccounts(true);
  };
  $('near-economy').onchange=()=>updateAccounts(true);
  $('reset').onclick=()=>{resetAccounts();paintMatrix();paintAccounts();writeView('matrix-title');};
  document.addEventListener('msbf-review-queue',()=>writeView('review-economics',true));
  const {params,anchor}=readView();
  lastViewQuery=params.toString();
  let restoring=false;
  function restoreSelection(){
    if(restoring||readView().params.toString()===lastViewQuery)return;
    restoring=true;
    location.reload();
  }
  window.addEventListener('popstate',restoreSelection);
  window.addEventListener('hashchange',restoreSelection);
  const keys=new Set(['study','industry','source','reviewRoute','cell','app','caseStudy','q','near','nearGate','nearEconomy','day']);
  const unsupported=[...params.keys()].find(key=>!keys.has(key)&&!/^utm_[a-z0-9_]+$|^(gclid|fbclid|msclkid|mc_cid|mc_eid)$/i.test(key));
  if(unsupported){scopeError('The saved filter “'+unsupported+'” is unrecognized. Choose a recorded study to begin a new selection.',true);return;}
  if(params.has('near')&&!['0','1'].includes(params.get('near'))){scopeError('The saved boundary filter is unavailable. Choose a recorded study to begin a new selection.',true);return;}
  if(params.has('caseStudy')&&(!params.has('app')||!params.get('caseStudy'))){scopeError('A merchant-specific study must identify a study and an account.',true);return;}
  const routeProblem=window.MSBFStudyNav.problem(params,window.MSBF_PORTFOLIO,true);
  if(routeProblem){scopeError(routeProblem,true);return;}
  $('review-route').value=params.get('reviewRoute')||'all';
  if (!$('review-route').value){
    scopeError('This review queue is unavailable. Choose a recorded study view to continue.',false);
    return;
  }
  if(anchor==='review-economics')$('review-economics').open=true;
  const rawKey=params.get(scopeParam);
  const caseLink=params.has('app')||['detail','monitor','paired-case','decision-studio'].includes(anchor);
  if ((rawKey!==null && !scopeOptions.some(([k])=>k===rawKey)) || (caseLink && !rawKey)) {
    scopeError(rawKey?'The '+(cd?'comparison':'study')+' “'+rawKey+'” is unavailable in this Explorer.':'This case link needs an explicit '+(cd?'comparison':'study')+'.',true);
    return;
  }
  prepareGroup(rawKey??defaultScope);
  if (params.has(segmentParam)) $('seg').value=params.get(segmentParam);
  if (!cd && params.has('source')) $('source').value=params.get('source');
  if (!$('seg').value||(!cd&&!$('source').value)) {scopeError('This view names an unavailable portfolio filter. Choose a recorded selection to continue.',false);return;}
  loadPortfolio();
  const cell=params.get('cell');
  if(cell && !state.cells[cell]) {scopeError('The requested transition has no matched records in this selection.',false);return;}
  state.cell=cell;state.page=0;state.sel=null;
  if(!cd){
    const nearEnabled=params.get('near')==='1';
    $('near-gate').value=nearEnabled?(params.get('nearGate')||'any'):'all';
    $('near-economy').value=params.get('nearEconomy')||'either';
    if(!$('near-gate').value||!$('near-economy').value||(nearEnabled&&!boundaryOn())||(!nearEnabled&&(params.has('nearGate')||params.has('nearEconomy')))){scopeError('This boundary filter is unavailable. Choose an existing study view to continue.',false);return;}
  }
  for(const key of ['app','caseStudy','q','day','near','nearGate','nearEconomy']){
    if(new Set(params.getAll(key)).size>1){scopeError('This view contains conflicting values for '+key+'.',false);return;}
  }
  const raw=params.get('app')??'', id=readId(raw),study=cd?null:params.get('caseStudy')||(state.key!=='all'?state.key:null);
  if (!cd && params.has('caseStudy') && (!Object.hasOwn(E.segments,study)||(state.key!=='all'&&study!==state.key))) {scopeError('The requested merchant study conflicts with the selected portfolio.',false);return;}
  state.explicit=caseLink?{raw,id,study}:null;
  $('search').value=params.get('q')??(id?applicant(id):raw);
  const d=params.get('day');
  state.linkDay=d && /^\d+$/.test(d) && +d>=1 && +d<=120 ? +d : null;
  if (d!==null && state.linkDay===null) {scopeError('The requested servicing day is unavailable. Choose a day from 1 through 120.',false);return;}
  paintMatrix();paintAccounts();
  const target=anchor|| (caseLink?'detail':cd&&params.has('comparison')?'comparison-results':'');
  if(target)requestAnimationFrame(()=>($(target)||(caseLink?$('detail'):null))?.scrollIntoView());
}

function showCampaignReadout(view, cash, transition) {
  const target = $('selection-takeaway');
  const hasPricing = view.acquisition && view.acquisition.n === view.n;
  $('selection-definitions').hidden = !view.n || !hasPricing;
  if (!view.n || !hasPricing) {
    target.textContent = !view.n ? 'No applications match this selection.' : 'Campaign earnings are unavailable for this selection.';
    return;
  }

  const pricing = window.MSBFPricing;
  const amount = value => pricing.amount(Math.abs(value), cash);
  const reviews = window.MSBFReviewEconomics;
  const allReviews = reviews.summary(view, 'all', transition);
  const conditional = index => '<span class="conditional-readout">' + esc(reviews.conditionalNarrative(allReviews?.sides[index])) + '</span>';
  const bothUnfunded = view.sides.every(side => side.funded === 0);
  const balances = view.acquisition.sides.map(side => pricing.onBasis(side, 'net'));
  if (bothUnfunded && balances[0] === balances[1] && balances[0] <= 0) {
    const result = balances[0] < 0
      ? 'Acquisition expense leaves a projected loss of ' + amount(balances[0]) + ' in each economy.'
      : 'Neither economy incurred acquisition expense, so projected contribution is ' + amount(0) + ' in each.';
    const current = 'Neither economy booked an advance. ' + result + ' The earnings target on booked principal is ' + amount(0) + '.';
    if (allReviews?.sides.some(side => side.selectedN)) {
      target.innerHTML = '<p class="shared-current">' + current + '</p>' + arms.map((name, index) => '<p><strong>' + name + '</strong> ' + conditional(index) + '</p>').join('');
    } else {
      target.innerHTML = '<p>' + current + ' ' + conditional(0) + '</p>';
    }
    return;
  }

  target.innerHTML = view.sides.map((side, index) => {
    const net = balances[index];
    const margin = pricing.onBasis(view.acquisition.sides[index], 'surplus');
    const economy = '<strong>' + arms[index] + '</strong>';
    const booking = side.funded
      ? ' booked ' + amount(side.principal) + ' across ' + fmt(side.funded) + (side.funded === 1 ? ' advance.' : ' advances.')
      : ' booked no advances.';
    const result = net < 0 ? 'a projected loss of ' + amount(net) : 'projected contribution of ' + amount(net);
    let targetResult;
    if (!side.funded) {
      targetResult = ' against an earnings target of ' + amount(0);
    } else if (margin === 0) {
      targetResult = ', exactly meeting the earnings target';
    } else {
      targetResult = ', ' + amount(margin) + (margin > 0 ? ' above' : ' below') + ' the earnings target';
    }
    return '<p>' + economy + booking + ' After acquisition costs, the campaign shows ' + result + targetResult + '. ' + conditional(index) + '</p>';
  }).join('');
}

function drawPricing() {
  const filter={study:state.key,industry:state.seg==='All'?'':state.seg,source:state.source==='All'?'':state.source};
  const overview=$('overview-nav'),params=new URLSearchParams();
  if(state.key!=='all'){
    params.set('study',state.key);
    if(filter.industry)params.set('industry',filter.industry);
    if(filter.source)params.set('source',filter.source);
  }
  if($('review-route').value!=='all')params.set('reviewRoute',$('review-route').value);
  overview.href='index.html'+(params.size?'?'+params.toString():'');
  overview.textContent=state.key==='all'?'Overview · choose a study':state.cell?'Overview · all transitions':'Overview';
  const transition=state.cell||'';
  const pricing=window.MSBFPricing;
  const booked=pricing.selection(window.MSBF_PORTFOLIO,filter,transition);
  const acquired=pricing.selection(window.MSBF_ACQUISITION,filter,transition);
  const view={...filter,...booked,acquisition:acquired};
  window.MSBFReviewEconomics.render(view,transition);
  const transitionName=transition?transition.split(',').map((side,i)=>(i?'Recession Energy ':'Baseline ')+routes[Number(side)]).join(' → '):'';
  window.MSBFExplorerPrint.set(view,studies[state.key],transition,transitionName);
  const scope=[studies[state.key],filter.industry||'All industries',filter.source||'All acquisition sources'];
  if(transition){const [a,b]=transition.split(',').map(Number);scope.push(routes[a]+' → '+routes[b]);}
  $('stats').innerHTML='<strong>'+fmt(booked.n)+'</strong> matched applications · '+scope.map(esc).join(' · ');
  const cash=cents=>usd(cents/100);
  showCampaignReadout(view,cash,transition);
  const held=[];
  function line(key,label,values,details=false,emphasize=false) {
    const name=' data-measure="'+key+'"';
    return '<tr'+name+(details?' class="pricing-extra"'+(state.pricingOpen?'':' hidden'):'')+(emphasize?' data-total="true"':'')+'><th scope="row">'+label+'</th>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  }
  const rowAmount=(key,label,details=false,strong=false)=>line(key,label,booked.sides.map(s=>pricing.amount(s[key],cash)),details,strong);
  const denominator=(key,label)=>line(key,label,booked.sides.map(s=>fmt(s[key])+' / '+fmt(s.funded)),true);
  held.push(line('funded','Funded advances',booked.sides.map(s=>fmt(s.funded))));
  held.push(rowAmount('principal','Booked principal'),rowAmount('repayment','Contractual repayment',true),rowAmount('revenue','Contractual financing revenue'));
  held.push(rowAmount('processor','Processing',true),rowAmount('acquisition','Acquisition already included on bookings',true),rowAmount('funding','Funding',true),
    rowAmount('servicing','Servicing',true),rowAmount('operations','Operations',true),rowAmount('costs','Total of the five costs above',true),
    rowAmount('loss','Modeled schedule-adjusted loss',true),rowAmount('capital','Capital charge',true),rowAmount('contribution','Modeled risk-adjusted contribution',false,true));
  if(acquired?.n===booked.n) {
    const additional=acquired.sides.map(s=>pricing.amount(s.incurredUnfunded+pricing.onBasis(s,'fundedIncrement'),cash));
    held.push(line('additionalCampaignExpense','Additional campaign acquisition expense',additional));
  }
  held.push(pricing.acquisitionRows(view,{money:cash,count:x=>fmt(x),row:(label,values,style,key)=>{
    const detail=!['netLow','surplusLow'].includes(key);
    const needed=key==='surplusLow'?rowAmount('required','Required contribution over booked horizons'):'';
    return needed+line(key||'coverage',label,values,detail,!detail);
  }}));
  held.push(rowAmount('collected','Cash collected through day 120',true),denominator('late','Open at each advance’s agreed horizon / funded'),
    rowAmount('lateBalance','Receivable remaining at each agreed horizon',true),denominator('paid120','Paid off by day 120 / funded'),
    denominator('open120','Open at day 120 / funded'),denominator('alert120','Unpaid with a past-horizon alert at day 120 / funded'),
    rowAmount('balance120','Receivable remaining at day 120',true));
  const observed=state.source==='All'?(state.cell?state.cells[state.cell]:state.cohort):null;
  if(observed?.side) {
    held.push(line('requested','Requested principal across applications',arms.map(()=>usd(observed.request)),true));
    held.push(line('capPass','Original-request capacity passed / measured',observed.side.map(x=>covered(x,'capPass',v=>pct(v,1),observed.n)),true));
    held.push(line('econPass','Original-request lender economics passed / measured',observed.side.map(x=>covered(x,'econPass',v=>pct(v,1),observed.n)),true));
    held.push(line('sales','Daily eligible sales / measured applications',observed.side.map(x=>covered(x,'sales',usd,observed.n)),true));
    held.push(line('nsfAny','Any NSF in prior 30 days / measured applications',observed.side.map(x=>covered(x,'nsfAny',pct,observed.n)),true));
    held.push(line('serviceReview','Day-120 reviews · outreach / remittance adjustment',observed.side.map(x=>fmt(total(x,'serviceReview'))+' · '+fmt(total(x,'outreachReview'))+' / '+fmt(total(x,'adjustReview'))),true));
  }
  const context=booked.n && acquired?.sides.some(s=>s.blockedFundedN) ? pricing.overlapExplanation(acquired.sides) : '';
  const chart='<table id="pricing-table"><thead><tr><th scope="col">Recorded measure</th>'+arms.map(a=>'<th scope="col">'+a+'</th>').join('')+'</tr></thead><tbody>'+held.join('')+'</tbody></table>';
  $('econ').innerHTML='<h2 id="pricing-heading">Projected campaign economics</h2>'+ (context?para(context):'')
    +'<button id="pricing-detail" type="button" aria-controls="pricing-table" aria-expanded="'+Boolean(state.pricingOpen)+'">'+(state.pricingOpen?'Hide':'Show')+' cost and servicing detail</button>'
    +'<div class="scroll pricing-scroll" tabindex="0" role="region" aria-labelledby="pricing-heading">'+chart+'</div>'
    +'<p class="note pricing-method"'+(state.pricingOpen?'':' hidden')+'>Booked contribution deducts operating and financing costs, modeled loss and capital. The campaign also covers acquisition expense on unfunded applications. <a data-study-route href="review.html#overlap">Acquisition assumptions and sensitivity</a>' +'</p>';
  $('pricing-detail').onclick=()=>{
    state.pricingOpen=!state.pricingOpen;
    for(const row of $('pricing-table').querySelectorAll('.pricing-extra'))row.hidden=!state.pricingOpen;
    const link=$('pricing-detail');link.textContent=(state.pricingOpen?'Hide':'Show')+' cost and servicing detail';
    link.setAttribute('aria-expanded',String(state.pricingOpen));document.querySelector('.pricing-method').hidden=!state.pricingOpen;
  };
}
