/* Hosted presentation wrapper. Original generated data and receipts are unchanged. */
(()=>{"use strict";const anchors={"A-001":"#pair-3","A-002":"#pair-4","A-003":"#pair-2","A-004":"#pair-1","A-005":"#pair-5","A-006":"#unmatched","A-007":"#unmatched"};
function render(){const q=new URLSearchParams(location.search),m=q.getAll('comparison'),s=q.getAll('sample'),valid=m.length===1&&s.length===1&&['fields','decision'].includes(m[0])&&Object.hasOwn(anchors,s[0]);
const mode=valid?m[0]:'fields',key=valid?s[0]:'A-003',label=mode==='decision'?'decision only':'full fields',target='../index.html?'+new URLSearchParams({comparison:mode,sample:key})+'#comparison-contract';
const prefix=valid?(location.hash===anchors[key]?'Return to selected comparison':'Open specified comparison'):'Open default comparison';
document.querySelectorAll('.report-return a[href^="../index.html"],.sample-context-return').forEach(a=>{a.href=target;a.textContent=prefix+' — '+label+', '+key;});
const n=document.getElementById('report-context-status');const supplied=m.length+s.length>0;n.hidden=valid||!supplied;n.textContent='The comparison context is incomplete, invalid or repeated. The report section is unchanged; the return opens the labeled default comparison.';}
render();addEventListener('hashchange',render);addEventListener('popstate',render);})();
