'use strict';
window.MSBFPricing=(()=>{
  function selection(dataset,view,transition='') {
    if (!dataset?.studies) return null;
    const studies=view.study==='all'?Object.values(dataset.studies):[dataset.studies[view.study]];
    const sample=studies[0]?.cells?.[0]?.sides[0];
    if (!sample) return null;
    const empty=()=>Object.fromEntries(Object.entries(sample).map(([k,v])=>[k,Array.isArray(v)?v.map(()=>0):0]));
    const result={n:0,sides:[empty(),empty()]};
    for(const study of studies) for(const cell of study.cells) {
      if(view.industry && cell.industry!==view.industry || view.source && cell.source!==view.source || transition && cell.from+','+cell.to!==transition) continue;
      result.n+=cell.n;
      cell.sides.forEach((side,i)=>{
        const totals=result.sides[i];
        for(const [k,v] of Object.entries(side)) {
          if(Array.isArray(v)) v.forEach((x,j)=>totals[k][j]+=x);
          else totals[k]+=v;
        }
      });
    }
    return result;
  }
  // Group the complete signed currency token, including on narrow phone screens.
  function amount(cents,money) {
    return Number.isFinite(cents)?'<bdi class="money-amount">'+money(cents)+'</bdi>':'Unmeasured';
  }
  // Supported credits and explicit policy estimates stay in the price. A withheld
  // credit is zero. The audit stores the opposite endpoint for sensitivity analysis.
  const basisFields={
    overlap:'overlapLow',increment:'incrementHigh',fundedIncrement:'fundedIncrementHigh',
    net:'netLow',surplus:'surplusLow',queueNet:'queueNetLow',queueSurplus:'queueSurplusLow',
    uplift:'upliftLow',surplusUplift:'surplusUpliftLow'
  };
  const onBasis=(values,measure)=>values[basisFields[measure] || measure];
  const acquisitionMeasures=[
    ['Direct pre-application expense on all applications','directIncurredAll','','detail'],
    ['Internally allocated pre-application expense on all applications','allocatedIncurredAll','','detail'],
    ['Pre-application expense across all applications','incurredAll','','detail'],
    ['Pre-application expense on funded advances','incurredFunded','','detail'],
    ['Acquisition expense allocated to unfunded applications','incurredUnfunded','','short'],
    ['Directly attributable to unfunded applications','unfundedDirect','cost-child','detail'],
    ['Internally allocated to unfunded applications','unfundedAllocated','cost-child','detail'],
    ['Conditional fees on booked principal','conditionalBooked','','detail'],
    ['Acquisition expense already counted in booked terms','overlap','','detail'],
    ['Additional funded expense after overlap','fundedIncrement','','short'],
    ['Contribution after campaign acquisition','net','total','short'],
    ['Surplus / shortfall after campaign acquisition','surplus','total','short']
  ];
  function acquisitionRows(view,{row,money,count},short=false) {
    const acquire=view.acquisition;
    if(!acquire||acquire.n!==view.n) return row('Campaign attribution coverage',['Pending verification','Pending verification']);
    const measures=acquisitionMeasures.filter(x=>!short||x[3]==='short').map(([label,key,style])=>
      row(label,acquire.sides.map(s=>amount(onBasis(s,key),money)),style,basisFields[key]||key));
    if(!short) measures.push(row('Funded overlap · supported / policy-estimated / withheld',acquire.sides.map(s=>
      [s.supportedFundedN,s.estimatedFundedN,s.blockedFundedN].map(count).join(' / ')),'','overlapEvidence'));
    return measures.join('');
  }
  function overlapExplanation(sides) {
    if(!sides?.some(s=>s.blockedFundedN)) return '';
    const counts=sides.map((s,i)=>s.blockedFundedN.toLocaleString('en-US')+' '+['Baseline','Recession Energy'][i]);
    return 'The ledger gives no acquisition credit to '+counts.join(' and ')+' bookings with withheld overlap evidence.';
  }
  return {selection,amount,onBasis,acquisitionRows,overlapExplanation};
})();
