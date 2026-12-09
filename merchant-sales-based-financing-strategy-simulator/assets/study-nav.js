'use strict';
window.MSBFStudyNav=(()=>{
 const labels={local750:'Local DBeaver · 750',take4:'Local GUI · 750',aws750:'AWS GUI · 750',aws2500:'AWS PowerShell · 2,500',aws25000:'AWS GUI · 25,000',all:'All five studies'};
 const page=location.pathname.split('/').pop();
 // A fragment view is a complete saved selection. An older query can remain in
 // a local-file address when the browser permits changing only its fragment.
 function read(){
   const fragmented=location.hash.startsWith('#view?');
   const query=new URLSearchParams(location.search);
   const inline=new URLSearchParams(fragmented?location.hash.slice(6):'');
   let params=query;
   if(fragmented){
     if(inline.has('study'))params=inline;
     else{
       // A fragment carrying only a jump or partial filters can accompany a normal query.
       for(const key of new Set(inline.keys())){params.delete(key);for(const value of inline.getAll(key))params.append(key,value);}
     }
   }
   const anchor=fragmented?(inline.get('anchor')||''):location.hash.slice(1);
   params.delete('anchor');
   if(params.get('mode')==='study' && (!params.has('study') || Object.hasOwn(labels,params.get('study'))))params.delete('mode');
   return {params,anchor,fragmented};
 }
 function signature(params){
   const copy=new URLSearchParams(params);
   copy.sort();
   return copy.toString();
 }
 let rendered=signature(read().params);
 function normalized(params){
   const result=new URLSearchParams(params);
   for(const key of ['industry','source'])if(result.getAll(key).every(value=>value===''||value==='All'))result.delete(key);
   return result;
 }
 function problem(params,dataset,allowPooled){
   const names={study:'study',industry:'industry',source:'acquisition source',reviewRoute:'review queue',cell:'decision transition'};
   for(const [key,label] of Object.entries(names)){
     const values=params.getAll(key);
     if(values.length&&(!values[0]||new Set(values).size>1))
       return 'The saved '+label+' is empty or conflicting.';
   }
   const study=params.get('study')??'local750';
   const pool=study==='all'&&allowPooled;
   if(!pool&&!Object.hasOwn(dataset.studies,study))return 'The saved study “'+study+'” is unavailable on this page.';
   const studies=pool?Object.values(dataset.studies):[dataset.studies[study]];
   for(const key of ['industry','source']){
     const value=params.get(key);
     if(value&&!studies.some(s=>s.cells.some(c=>c[key]===value)))return 'The saved '+names[key]+' “'+value+'” is unavailable in this study.';
   }
   const queue=params.get('reviewRoute')??'all';
   if(!['all','underwriting','counteroffer'].includes(queue))return 'The saved review queue “'+queue+'” is unavailable.';
   if(params.has('cell')){
     const cell=params.get('cell');
     if(!allowPooled)return 'The saved decision transition “'+cell+'” belongs to the Portfolio explorer.';
     if(!/^[0-6],[0-6]$/.test(cell)||!studies.some(s=>s.cells.some(c=>
       c.from+','+c.to===cell&&(!params.has('industry')||params.get('industry')===c.industry)&&(!params.has('source')||params.get('source')===c.source))))
       return 'The saved decision transition “'+cell+'” is unavailable in this selection.';
   }
   return '';
 }
 function unavailable(message){
   const main=document.querySelector('main');
   const panel=document.createElement('section');
   panel.className='inner section';panel.id='selection-unavailable';panel.setAttribute('role','alert');
   const head=document.createElement('h1');head.textContent='Selection unavailable';
   const detail=document.createElement('p');detail.textContent=message;
   const restart=document.createElement('a');restart.href=page;restart.textContent='Open the default Local DBeaver study';
   panel.append(head,detail,restart);main.replaceChildren(panel);
   const sheet=document.getElementById('print-sheet');
   if(sheet)sheet.textContent='Selection unavailable. '+message;
 }
 function jump(anchor){
   const section=document.getElementById(anchor);
   if(!section)return;
   for(let node=section;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
   section.scrollIntoView();
 }
 function bindJumps(input){
   const fragmented=read().fragmented;
   for(const a of document.querySelectorAll('main a[href^="#"],main a[data-msbf-jump]')){
     const anchor=a.dataset.msbfJump||a.getAttribute('href').slice(1);
     if(!document.getElementById(anchor))continue;
     a.dataset.msbfJump=anchor;
     if(fragmented){
       const link=new URLSearchParams(input);link.set('anchor',anchor);
       a.setAttribute('href','#view?'+link);
     }else a.setAttribute('href','#'+anchor);
   }
 }
 function write(params,anchor){
   const url=new URL(location.href);
   url.search=params.toString();url.hash=anchor;
   const fragment=new URLSearchParams(params);
   if(anchor)fragment.set('anchor',anchor);
   const offline='#view?'+fragment;
   rendered=signature(params);
   try{history.replaceState(null,'',read().fragmented?offline:url.href);}
   catch(error){
     try{history.replaceState(null,'',offline);}
     catch(restricted){location.replace(offline);}
   }
 }
 function restore(){
   if(window.MSBFRC21Route?.active)return;
   const route=read();
   if(page==='portfolio.html'){if(route.fragmented&&route.anchor)jump(route.anchor);return;}
   if(signature(route.params)!==rendered){location.reload();return;}
   if(route.fragmented&&route.anchor)jump(route.anchor);
 }
 window.addEventListener('hashchange',restore);
 window.addEventListener('popstate',restore);
 function set(query){
   if(window.MSBFRC21Route?.active)return;
   const input=new URLSearchParams(query);
   bindJumps(input);
   if(!input.has('study')){
     if(page==='index.html'||page==='review.html')input.set('study','local750');
     else if(page==='portfolio.html'&&document.getElementById('pair')?.value)input.set('study',document.getElementById('pair').value);
   }
   const study=input.get('study');
   // Overview has one population at a time. The Explorer also accepts the combined study.
   const valid=Object.hasOwn(labels,study);
   const filters=new URLSearchParams();
   if(valid){
     filters.set('study',study);
     for(const k of ['industry','source'])if(input.get(k)&&input.get(k)!=='All')filters.set(k,input.get(k));
   }
   const route=input.get('reviewRoute');
   if(['counteroffer','underwriting'].includes(route))filters.set('reviewRoute',route);
   const explorer=new URLSearchParams(filters);
   for(const k of ['cell','app','caseStudy','q','day','near','nearGate','nearEconomy'])if(valid&&input.has(k))explorer.set(k,input.get(k));
   for(const link of document.querySelectorAll('.topnav nav a[href],a[data-study-route]')){
     if(link.hasAttribute('aria-current'))continue;
     const target=new URL(link.getAttribute('href'),location.href);
     const file=target.pathname.split('/').pop();
     if(!['index.html','portfolio.html','architecture.html','research.html','review.html'].includes(file))continue;
     if(link.id==='inspect-boundary'){
       const near=new URLSearchParams(filters);
       if(explorer.has('cell'))near.set('cell',explorer.get('cell'));
       near.set('near','1');
       if(explorer.get('near')==='1'){for(const key of ['nearGate','nearEconomy'])if(explorer.has(key))near.set(key,explorer.get(key));}
       link.setAttribute('href','portfolio.html?'+near+'#accounts-heading');
       continue;
     }
     if(link.id==='return-economics'&&(explorer.has('cell')||study==='all')){
       link.href='portfolio.html?'+explorer+'#review-economics';
       link.textContent='Return to this selection’s campaign economics';
       continue;
     }
     if(file==='index.html'&&link.closest('.topnav')){
       link.textContent=study==='all'?'Overview · choose a study':explorer.has('cell')?'Overview · all transitions':'Overview';
     }
     const params=file==='index.html'&&study==='all'?new URLSearchParams(filters.has('reviewRoute')?{reviewRoute:route}:{}):file==='index.html'?filters:explorer;
     link.setAttribute('href',file+(params.size?'?'+params:'')+target.hash);
   }
   if(page!=='review.html')return;
   if(!document.getElementById('review-selection'))return;
   if(read().anchor==='near-boundary')document.getElementById('near-boundary').open=true;
   const original=(!study||study==='local750')&&!filters.has('industry')&&!filters.has('source')&&!input.get('cell');
   document.getElementById('original-overlap').hidden=!original;
   document.getElementById('open-original').hidden=original;
   const scope=document.getElementById('review-selection');
   scope.hidden=!valid;
   if(valid)scope.textContent='Selected results · '+[labels[study],filters.get('industry'),filters.get('source')].filter(Boolean).join(' · ');
 }
 function initial(){
   if(window.MSBFRC21Route?.active)return;
   const route=read();
   set(route.params);
   if(page!=='portfolio.html'&&route.fragmented&&route.anchor)requestAnimationFrame(()=>jump(route.anchor));
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initial,{once:true});
 else initial();
 return {set,read,write,normalized,problem,unavailable};
})();
