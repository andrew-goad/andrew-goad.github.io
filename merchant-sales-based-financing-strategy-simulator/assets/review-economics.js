'use strict';
window.MSBFReviewEconomics=(()=>{
  const titles={all:'Both review routes',counteroffer:'Counteroffer review',underwriting:'Underwriting review'};
  const number=new Intl.NumberFormat('en-US');
  const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const money=cents=>window.MSBFPricing.amount(cents,c=>usd.format(c===0?0:c/100));
  let lastView,lastTransition='';
  function summary(view,key='all',transition=''){
    const all=window.MSBF_REVIEW_PIPELINE?.select(view,transition);
    if(!all||!Object.hasOwn(titles,key)||view.acquisition?.n!==view.n)return null;
    const sides=all.map((q,i)=>{
      const s=q[key],a=view.acquisition.sides[i];
      return {...s,proFormaFunded:view.sides[i].funded+s.selectedN,proFormaPrincipal:view.sides[i].principal+s.principal,currentNet:a.netLow,currentSurplus:a.surplusLow,
        proFormaNet:a.netLow+s.upliftLow,proFormaSurplus:a.surplusLow+s.surplusUpliftLow};
    });
    return {view,key,label:titles[key],all,sides};
  }
  function conditionalNarrative(side) {
    if (!side) return 'Review proposal economics are unavailable for this selection.';
    if (!side.selectedN) return 'Neither review queue has a priced proposal to add to this result.';
    const dollars = cents => usd.format(Math.abs(cents) / 100);
    const proposals = side.selectedN === 1 ? 'the one priced proposal' : 'all ' + number.format(side.selectedN) + ' priced proposals';
    const advances = number.format(side.proFormaFunded) + (side.proFormaFunded === 1 ? ' advance' : ' advances');
    const earnings = side.proFormaNet < 0 ? 'Projected loss' : 'Projected contribution';
    const target = side.proFormaSurplus === 0 ? ', exactly meeting the earnings target'
      : ', ' + dollars(side.proFormaSurplus) + (side.proFormaSurplus > 0 ? ' above' : ' below') + ' the earnings target';
    return 'If reviewers authorized and merchants accepted ' + proposals + ' across both review queues, the campaign would book ' +
      advances + ' totaling ' + dollars(side.proFormaPrincipal) + '. ' + earnings + ' after acquisition would be ' +
      dollars(side.proFormaNet) + target + '.';
  }
  function row(key,label,sides,format,style=''){
    return '<tr data-field="'+key+'"'+(style?' class="'+style+'"':'')+'><th scope="row">'+label+'</th>'+sides.map((s,i)=>'<td>'+format(s,i)+'</td>').join('')+'</tr>';
  }
  function table(label,rows){
    return '<table class="numtable review-ledger"><caption>'+label+'</caption><thead><tr><th scope="col">Measure</th><th scope="col">Baseline</th><th scope="col">Recession Energy</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
  }
  function render(view,transition=''){
    lastView=view;lastTransition=transition;
    const route=document.getElementById('review-route'),target=document.getElementById('review-economics-content');
    if(!route||!target)return null;
    const q=summary(view,route.value,transition);
    if(!q){target.innerHTML='<p>Review proposal evidence is unavailable for this selection.</p>';return null;}
    const ss=q.sides;
    if(!view.n){target.innerHTML='<p id="review-empty">No applications match this selection.</p>';return q;}
    const line=(key,label,source=key,style='')=>row(key,label,ss,s=>money(s[source]),style);
    const pending=[];
    if(q.key==='all'){
      pending.push(row('counterofferN','Counteroffer review',q.all,s=>number.format(s.counteroffer.n)),
        row('underwritingN','Underwriting review',q.all,s=>number.format(s.underwriting.n)));
    }
    pending.push(row('selectedN','Selected proposals / review cases',ss,s=>number.format(s.selectedN)+' / '+number.format(s.n),'total'),
      line('direct','Direct acquisition expense'),line('allocated','Internally allocated acquisition expense'),line('incurred','Acquisition already charged to the campaign'));
    const price=[['principal','Proposed principal'],['repayment','Contractual repayment'],['revenue','Contractual financing revenue'],
      ['costs','Less operating and financing costs'],['loss','Less modeled loss'],['capital','Less capital charge'],
      ['contribution','Expected contract contribution'],['required','Required return on proposed terms']].map(([k,l])=>line(k,l,k,k==='contribution'?'total':''));
    price.push(row('annualized','Annualized contract return / hurdle',ss,s=>s.principalDays?[s.contribution,s.required].map(x=>(36500*x/s.principalDays).toFixed(2)+'%').join(' / '):'No proposals'),
      line('conditional','Acquisition fee triggered by booking'),line('overlap','Acquisition already covered by the price','overlapLow'),
      line('queueNet','Selected proposals · contribution after all acquisition','queueNetLow','total'),
      line('queueSurplus','Selected proposals · surplus / shortfall','queueSurplusLow','total'));
    const costs=[['processor','Processing'],['acquisition','Acquisition in the contract price'],['funding','Funding'],['servicing','Servicing'],['operations','Operations']].map(([k,l])=>line(k,l));
    const whole=[row('proFormaFunded','Total advances if selected proposals book',ss,s=>number.format(s.proFormaFunded)),
      line('proFormaPrincipal','Total principal if selected proposals book'),
      line('currentNet','Current campaign contribution after acquisition','currentNet'),
      line('uplift','Increment from booking the selected proposals','upliftLow'),
      line('proFormaNet','Whole campaign · conditional contribution','proFormaNet','total'),
      line('proFormaSurplus','Whole campaign · conditional surplus / shortfall','proFormaSurplus','total')];
    const empty=ss.every(s=>s.selectedN===0)?'<p id="review-empty">This queue has no selected proposals. Its incremental contribution is zero.</p>':'';
    target.innerHTML=empty+table('Review decisions and costs already charged',pending)
      +table('Selected review proposals only',price)
      +'<p>These figures price only the proposals in the selected queue. They assume human authorization and merchant acceptance at the selected terms.</p>'
      +'<details class="review-parts"><summary>Show the five proposed contract costs</summary>'+table('Selected proposals · contract costs',costs)+'</details>'
      +table('Whole campaign if selected reviews book',whole)
      +'<p>The increment adds back acquisition expense already charged on those applications. Adding the increment to current campaign contribution counts that expense once. Separate handling cost, approval and take-up rates, and collections on unbooked proposals are unmeasured.</p>';
    return q;
  }
  document.addEventListener('change',event=>{
    if(event.target.id!=='review-route'||!lastView)return;
    const q=render(lastView,lastTransition);
    document.dispatchEvent(new CustomEvent('msbf-review-queue',{detail:{key:event.target.value,summary:q}}));
  });
  return {render,summary,titles,conditionalNarrative};
})();
