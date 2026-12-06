'use strict';
window.MSBFMerchantProof=(()=>{
  const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const dollars=cents=>currency.format(cents===0?0:cents/100);
  const {amount,onBasis}=window.MSBFPricing;
  const cash=v=>amount(v,dollars);
  const rates=v=>Number.isFinite(v)?(v*100).toFixed(2)+'%':'Unmeasured';
  const get=(study,id)=>window.MSBF_MERCHANT_ECONOMICS?.[study]?.[id];
  const withheldReasons={ATTRIBUTION_CONFLICT:'Conflicting campaign assignments',UNRESOLVED_LEGACY_SCOPE:'Unresolved scope of earlier costs'};
  const statuses={supported:'Supported by recorded evidence',estimated:'Estimated under policy',withheld:'Withheld · $0 overlap credit',unfunded:'No booking'};
  function rows(ss,row,specs) {return specs.map(([label,render,style])=>row(label,ss.map(render),style)).join('');}
  function campaignRows(ss,row){
    return rows(ss,row,[
      ['Booked contribution after cost, loss and capital',s=>s.booked?cash(s.booked.contribution):'No booking'],
      ['Additional application acquisition expense',s=>cash(onBasis(s.acquisition,'increment'))],
      ['Contribution after campaign acquisition',s=>cash(onBasis(s,'net')),'total'],
      ['Required contribution on booked terms',s=>s.booked?cash(s.booked.required):cash(0)],
      ['Campaign surplus / shortfall',s=>cash(onBasis(s,'surplus')),'total']
    ]);
  }
  function caseDetail(data,row,makeTable){
    if(!data) return '';
    const ss=data.sides;
    const detail=rows(ss,row,[
      ['Principal actually booked',s=>s.booked?cash(s.booked.principal):'No booking'],
      ['Contractual repayment',s=>s.booked?cash(s.booked.repayment):'—'],
      ['Contractual financing revenue',s=>s.booked?cash(s.booked.revenue):'—'],
      ...[['Processing','processor'],['Acquisition already in booked terms','acquisition'],['Funding','funding'],['Servicing','servicing'],['Operations','operations'],['Modeled loss','loss'],['Capital charge','capital']].map(([label,k])=>[label,s=>s.booked?cash(s.booked[k]):'—']),
      ['Direct pre-application expense',s=>cash(s.acquisition.direct)],
      ['Internally allocated pre-application expense',s=>cash(s.acquisition.allocated)],
      ['Conditional acquisition fee on booked principal',s=>cash(s.acquisition.conditional)],
      ['Acquisition expense already counted in booked terms',s=>cash(onBasis(s.acquisition,'overlap'))],
      ['Evidence for funded overlap',s=>s.acquisition.status==='withheld'?(withheldReasons[s.acquisition.reason]||'Withheld')+' · $0 overlap credit':statuses[s.acquisition.status]||'Unmeasured']
    ]);
    return '<section id="merchant-campaign"><h3>What did this decision contribute to the campaign?</h3>'
      +'<p>Booked contribution uses the terms actually advanced. A referral or decline can still carry the cost of acquiring the application.</p>'
      +makeTable(campaignRows(ss,row))+'<details><summary>Trace booked revenue, risk and acquisition costs</summary>'+makeTable(detail)+'</details></section>';
  }
  function requestRows(ss,row) {
    return rows(ss,row,[
      ['Original request · expected contribution',s=>cash(s.request.contribution)],
      ['Original request · required contribution',s=>cash(s.request.required)],
      ['Original request · return result',s=>s.request.gate||'Unmeasured']
    ]);
  }
  function overviewRows(ss,row) {
    return rows(ss,row,[
      ['Requested terms · expected / required contribution',s=>cash(s.request.contribution)+' / '+cash(s.request.required)],
      ['Booked contribution after cost, loss and capital',s=>s.booked?cash(s.booked.contribution):'No booking'],
      ['Contribution after campaign acquisition',s=>cash(onBasis(s,'net')),'total']
    ]);
  }
  return {get,caseDetail,requestRows,overviewRows,amount:cash,rates};
})();
