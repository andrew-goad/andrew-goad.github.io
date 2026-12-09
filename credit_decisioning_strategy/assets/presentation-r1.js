(() => {
const route=window.CDSPolicyRoute;
document.addEventListener('keydown',event=>{if(event.key==='Escape'){const open=document.querySelector('.sps-resources[open]');if(open){open.open=false;open.querySelector('summary').focus();}}});
const file=location.pathname.split('/').pop();
if(!route||!['architecture.html','review.html','workstreams.html'].includes(file))return;
const raw=route.read().params;
const nested=raw.get('policyView');
let view=new URLSearchParams(nested||'');
let issue=route.filterProblem(view,false);
if(new Set(raw.getAll('policyView')).size>1)issue='Conflicting values for selection field “policyView”.';
if(!issue&&view.has('comparison')&&!/^CG(?:0[1-9]|1[0-9]|20)$/.test(view.get('comparison')))issue='The comparison “'+view.get('comparison')+'” is unavailable in this Explorer.';
if(!issue&&view.has('app')&&!view.get('comparison'))issue='This case link needs an explicit comparison.';
if(!issue&&view.has('app')&&(!/^(?:APP-)?\d+$/.test(view.get('app'))||+view.get('app').replace(/^APP-/,'')<1||+view.get('app').replace(/^APP-/,'')>50000))issue='This application ID is unavailable in the recorded population.';
const main=document.querySelector('main');
const returns=document.createElement('nav');returns.className='cds-context-returns';returns.setAttribute('aria-label','Selected policy returns');
if(issue){const error=document.createElement('p');error.id='selection-error';error.setAttribute('role','alert');error.textContent=issue+' No selected record has been substituted.';main.prepend(error);view=new URLSearchParams();route.nav(view);}
function link(label,target){const a=document.createElement('a');a.textContent=label;a.href=target;returns.append(a);}
if(!issue&&view.get('comparison')){if(view.has('app'))link('Return to selected application',route.target('portfolio.html',view,'detail'));link('Return to selected comparison',route.target('portfolio.html',view,'comparison-results'));}
else link('Open portfolio explorer','portfolio.html');
main.append(returns);
for(const old of document.querySelectorAll('.field-return'))old.hidden=true;
if(file==='architecture.html'){const a=document.createElement('a');a.textContent='Review policy assumptions and boundary evidence';a.href=route.target('review.html',view,'decision-boundary');returns.append(a);}
})();
