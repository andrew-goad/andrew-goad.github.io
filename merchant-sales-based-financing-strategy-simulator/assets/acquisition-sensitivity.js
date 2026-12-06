'use strict';
(async()=>{
  const navigation=window.MSBFStudyNav;
  const params=navigation.normalized(navigation.read().params);
  const data=await window.MSBFSensitivity.load(params.get('study')||'local750');
  const problem=navigation.problem(params,data,true);
  if(problem){navigation.unavailable(problem);return;}
  const study=params.get('study')||'local750';
  const scope={study,industry:params.get('industry')||'',source:params.get('source')||''};
  const transition=params.get('cell')||'';
  const queue=params.get('reviewRoute')||'all';
  const routes=['Full approval','Counteroffer authorized','Counteroffer review','Underwriting review','Evidence decline','No feasible terms','Policy stop'];
  const queues={all:'Both review routes',counteroffer:'Counteroffer review',underwriting:'Underwriting review'};
  const selection=document.getElementById('sensitivity-scope');
  const container=document.getElementById('sensitivity-tables');
  const current=window.MSBFSensitivity.sum(data,scope,transition);
  if(!current||!Object.hasOwn(queues,queue)||(transition&&!/^[0-6],[0-6]$/.test(transition))){
    selection.textContent='This link names an unavailable selection.';return;
  }
  const review=current.queues;
  const trail=[current.n.toLocaleString('en-US')+' matched application'+(current.n===1?'':'s')];
  if(transition)trail.push(transition.split(',').map(key=>routes[key]).join(' → '));
  trail.push(queues[queue]);selection.textContent=trail.join(' · ');
  if(!current.n)return;
  const fmt=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const money=v=>'<bdi class="money-amount">'+fmt.format(v/100)+'</bdi>';
  const row=(label,actual,against)=>'<tr><th scope="row">'+label+'</th><td>'+money(actual)+'</td><td>'+money(against)+'</td></tr>';
  container.innerHTML=current.sides.map((s,i)=>{
    const q=review[i][queue];
    const currentRows=row('Overlap credit on bookings',s.overlapLow,s.overlapHigh)
      +row('Additional funded acquisition expense',s.fundedIncrementHigh,s.fundedIncrementLow)
      +row('Current campaign contribution',s.netLow,s.netHigh)
      +row('Current campaign surplus / shortfall',s.surplusLow,s.surplusHigh);
    const projected=q.n?row('Review-pool contribution if booked',q.queueNetLow,q.queueNetHigh)
      +row('Increment over current campaign',q.upliftLow,q.upliftHigh)
      +row('Whole campaign contribution if booked',s.netLow+q.upliftLow,s.netHigh+q.upliftHigh)
      +row('Whole campaign surplus if booked',s.surplusLow+q.surplusUpliftLow,s.surplusHigh+q.surplusUpliftHigh):'';
    return '<table data-audit-economy="'+i+'"><caption>'+['Baseline','Recession Energy'][i]+' · '+q.n.toLocaleString('en-US')+' review proposal'+(q.n===1?'':'s')+'</caption><thead><tr><th scope="col">Measure</th><th scope="col">Displayed basis</th><th scope="col">Maximum eligible credit</th></tr></thead><tbody>'+currentRows+projected+'</tbody></table>';
  }).join('');
} )().catch(()=>{document.getElementById('sensitivity-scope').textContent='The sensitivity data could not be loaded.';});
