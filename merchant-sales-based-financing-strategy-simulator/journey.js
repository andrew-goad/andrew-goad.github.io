const alertTitle={PACE:'repayment pace',SALES_DORMANCY:'sales dormancy',NO_REMITTANCE:'missing remittance',LIQUIDITY:'liquidity stress',HORIZON:'overdue receivable'};
const actionTitle={TEMPORARY_REMITTANCE_REVIEW:'Review a temporary remittance adjustment',OUTREACH_REVIEW_QUEUE:'Review targeted merchant outreach',NO_ACTION_CLOSED:'Closed · no further servicing action'};
const alertCheck={PACE:'Compare cumulative collections with the repayment target.',SALES_DORMANCY:'Check the sales feed and the zero-sales streak.',NO_REMITTANCE:'Reconcile the missed remittance with sales and settlement activity.',LIQUIDITY:'Check the available balance and recent NSF activity.',HORIZON:'Review the balance still due beyond the target horizon.'};
const OBS={};
const pathsFor=r=>r.sides.map((s,j)=>s.funded?OBS[r.study+':M'+String(r.id).padStart(6,'0')+':'+['B','S'][j]]:null);
function servicingTip(s,row,day){
 const end=s.endpoint;
 if(day===120&&end?.action&&end.action!=='NO_ACTION_CLOSED'){
  return '<span class="service-action"><strong>Recorded servicing review</strong> · '+esc(actionTitle[end.action]??human(end.action))+'. Queue: '+esc(human(end.queue))+'.</span>';
 }
 if(row[4]!=='NONE'&&alertCheck[row[4]]&&row[2]>0&&row[3]!=='PAID_OFF'){
  return '<span class="service-action"><strong>Suggested servicing check</strong> · '+esc(alertCheck[row[4]])+'</span>';
 }
 if(day===120&&end?.action==='NO_ACTION_CLOSED')return '<span class="service-neutral">Closed · no further action.</span>';
 return '';
}
function postFunding(r){
 const paths=pathsFor(r);
 if(!paths.some(Boolean))return 'Neither economy booked an advance, so servicing never began.';
 const first=paths.map(p=>{if(!p)return null;const ix=p.findIndex(z=>z[4]&&z[4]!=='NONE');return ix<0?null:[ix+1,p[ix][4]]});
 const steps=[];
 if(first[0]&&first[1]&&first[0][0]===first[1][0]&&first[0][1]===first[1][1]){
  steps.push('Both economies first flagged '+(alertTitle[first[0][1]]??human(first[0][1]))+' on day '+first[0][0]+'.');
 }else if(first.some(Boolean)){
  const onset=first.map((v,i)=>v?arms[i]+' first flagged '+(alertTitle[v[1]]??human(v[1]))+' on day '+v[0]:null).filter(Boolean);
  steps.push(onset.join('. ')+'.');
 }
 paths.forEach((path,i)=>{
  if(!path)return;const pay=path.findIndex(z=>z[2]===0),closing=path[119][2],e=r.sides[i].endpoint;
  if(pay>=0){steps.push(arms[i]+' paid off on day '+(pay+1)+'.');return}
  const review=e?.action==='TEMPORARY_REMITTANCE_REVIEW'?' The recorded servicing recommendation was to review a temporary adjustment to the remittance.':e?.action==='OUTREACH_REVIEW_QUEUE'?' The account entered the targeted merchant outreach review queue.':'';
  steps.push(arms[i]+' carried '+usd(closing)+' into the end of day 120.'+review);
 });
 return steps.join(' ');
}
