'use strict';
window.MSBFBoundary=(()=>{
  const measures={
    cash:{name:'Cash buffer',code:'R1_CAPACITY_LIQUIDITY_BUFFER',window:3,scale:1,unit:' days',deltaUnit:' days'},
    coverage:{name:'Payment coverage',code:'R1_CAPACITY_COVERAGE',window:.10,scale:1,unit:'×',deltaUnit:'×'},
    return:{name:'Annualized return',code:'R1_ECONOMICS',window:.02,scale:100,unit:'%',deltaUnit:' pp'}
  };
  const economies={baseline:0,stress:1};
  const titles=['Baseline','Recession Energy'];
  const roles={selected:'Selected structure',closest:'Closest evaluated alternative',independent:'Independently preferred alternative'};
  const seen=new Map();
  function basis(record) {
    if (record.indexedBoundary) return record.indexedBoundary;
    const key=record.study+':'+record.id;
    if(seen.has(key))return seen.get(key);
    let sides;
    if(record.profileReceipt){
      sides=window.MSBF_BOUNDARY_GATES?.[record.study]?.[record.id]?.sides;
    }else{
      sides=record.sides.map(s=>{
        const role=['selected','closest','independent'].find(k=>s.candidates[k]);
        const gates={};
        for(const [key,m] of Object.entries(measures)){
          const g=s.gates.find(g=>g.scope===role&&g.gate_code===m.code);
          if(g&&Number.isFinite(g.observed_value)&&Number.isFinite(g.strict_threshold)){
            gates[key]=[g.observed_value,g.strict_threshold,g.governed_binding_flag,g.gate_status];
          }
        }
        return {role,gates,referenceRole:s.candidates.closest_baseline?'closest_baseline':null};
      });
    }
    if(!sides)sides=[{role:null,gates:{}},{role:null,gates:{}}];
    seen.set(key,sides);return sides;
  }
  const armsFor=which=>Object.hasOwn(economies,which)?[economies[which]]:[0,1];
  const gatesFor=what=>Object.hasOwn(measures,what)?[what]:Object.keys(measures);
  // Align the recorded decimal values in their original units. This keeps either
  // endpoint inclusive without admitting the next measurable value outside it.
  function decimalParts(value){
    const [digits,exponent='0']=String(value).split('e');
    const fraction=digits.split('.')[1]||'';
    return {units:BigInt(digits.replace('.','')),places:fraction.length-Number(exponent)};
  }
  function evaluateGate(key,values){
    if(!values||!Number.isFinite(values[0])||!Number.isFinite(values[1]))return null;
    const parts=[values[0],values[1],measures[key].window].map(decimalParts);
    const places=Math.max(...parts.map(part=>part.places));
    const [observed,cutoff,width]=parts.map(part=>part.units*10n**BigInt(places-part.places));
    const distance=observed-cutoff;
    return {hit:distance>=-width&&distance<=width,delta:Number(distance)/10**places};
  }
  function assessment(record,what,which){
    let assessed=false,hit=false;
    const sides=basis(record);
    for(const i of armsFor(which))for(const k of gatesFor(what)){
      const result=evaluateGate(k,sides[i]?.gates?.[k]);
      if(!result)continue;
      assessed=true;
      if(result.hit)hit=true;
    }
    return {assessed,hit};
  }
  const number=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:8});
  const value=(x,m)=>number.format(x*m.scale)+m.unit;
  function row(key,vals){
    const m=measures[key];
    const result=evaluateGate(key,vals);
    if(!result)
      return '<tr data-gate="'+key+'" data-assessed="false"><th scope="row">'+m.name+'</th><td colspan="3">Unassessed · no numeric observation and strict threshold on this structure</td></tr>';
    const [obs,cut,binding,status]=vals;
    const {delta,hit}=result;
    const signed=(delta>0?'+':delta<0?'−':'')+number.format(Math.abs(delta)*m.scale);
    const direction=delta>0?'above':delta<0?'below':'at cutoff';
    const gateStatus=typeof status==='string'?esc(status.toLowerCase()):'status unavailable';
    const flag=binding===true?'binding flag on':binding===false?'binding flag off':'binding flag unavailable';
    return '<tr data-gate="'+key+'" data-assessed="true" data-match="'+hit+'"><th scope="row">'+m.name+'<small>'+gateStatus+' · '+flag+'</small></th><td data-label="Observed">'+value(obs,m)+'</td><td data-label="Strict cutoff">'+value(cut,m)+'</td><td data-label="Distance"><bdi>'+signed+'</bdi>'+m.deltaUnit+' '+direction+'<small>'+(hit?'Within research window':'Outside research window')+'</small></td></tr>';
  }
  function receipt(record,what,which,match=true){
    const sides=basis(record),finance=window.MSBFMerchantProof.get(record.study,record.id);
    const cards=armsFor(which).map(i=>{
      const s=sides[i],booked=finance?.sides[i]?.booked;
      const label=(roles[s?.role]||(s?.referenceRole==='closest_baseline'?'Matched Baseline reference only · no local tested structure':'No retained test structure'))+' · '+(booked?'Booked '+usd(booked.principal/100):'No booking');
      return '<article data-economy="'+(i===0?'baseline':'stress')+'"><h4>'+titles[i]+'</h4><p>'+label+'</p><table><thead><tr><th>Check</th><th>Observed</th><th>Strict cutoff</th><th>Distance</th></tr></thead><tbody>'+gatesFor(what).map(k=>row(k,s?.gates?.[k])).join('')+'</tbody></table></article>';
    }).join('');
    return '<section id="boundary-readout"><h3>'+(match?'Why this merchant matched':'Recorded boundary checks')+'</h3><p>Distance is the observed value minus its strict approval cutoff. The binding flag comes from the recorded underwriting check. The filter windows are analytical search settings, not policy review bands.</p>'+cards+'</section>';
  }
  function selectionNote(record,what,which){
    const windows=gatesFor(what).map(k=>{const m=measures[k];return m.name.toLowerCase()+' ±'+number.format(m.window*m.scale)+m.deltaUnit;}).join(' · ');
    const scope=armsFor(which).map(i=>titles[i]).join(' or '),a=assessment(record,what,which);
    return '<section data-boundary-research class="decision-search-note"><h3>Boundary filter · research selection</h3><p>'+esc(scope)+' · '+windows+'. '+(a.hit?'At least one retained check is inside the selected search window.':a.assessed?'The retained checks are outside the selected search windows.':'No retained numeric check can assess this selection.')+' These search windows are not policy review bands. Recorded underwriting evidence remains labelled by structure below.</p></section>';
  }
  function decisionReceipt(record){
    const sides=basis(record),finance=window.MSBFMerchantProof.get(record.study,record.id);
    const cards=[0,1].map(i=>{
      const s=sides[i],f=finance?.sides[i],checks=Object.entries(measures).filter(([k])=>evaluateGate(k,s?.gates?.[k]));
      const role=roles[s?.role]||(s?.referenceRole==='closest_baseline'?'Matched Baseline reference only · no local tested structure':'No retained test structure');
      const context=role+(f?.selected&&Number.isFinite(f.selected.principal)?' · selected '+usd(f.selected.principal/100):'')+' · '+(f?.booked?'Booked '+usd(f.booked.principal/100):'No booking');
      const rows=checks.map(([k,m])=>{
        const [obs,cut,binding,status]=s.gates[k],delta=evaluateGate(k,s.gates[k]).delta;
        const distance=(delta>0?'+':delta<0?'−':'')+number.format(Math.abs(delta)*m.scale)+m.deltaUnit;
        return '<tr data-gate="'+k+'"><th scope="row">'+m.name+'</th><td data-label="Observed / status">'+value(obs,m)+'<small>Recorded status: '+esc(human(status))+'</small></td><td data-label="Retained strict cutoff">'+value(cut,m)+'<small>Observed minus cutoff: '+distance+'</small></td><td data-label="Review / applicability"><small>Numeric review cutoff: not retained in this receipt</small><small>'+window.MSBFDecisionEvidence.binding(binding)+'</small></td></tr>';
      }).join('');
      return '<article data-economy="'+(i===0?'baseline':'stress')+'"><h4>'+titles[i]+'</h4><p>'+context+'</p>'+(checks.length?'<table><thead><tr><th>Retained check</th><th>Observed / status</th><th>Retained strict cutoff</th><th>Review / applicability</th></tr></thead><tbody>'+rows+'</tbody></table>':'<p>No retained numeric checks for this structure. Absence of a check does not establish that it passed.</p>')+'</article>';
    }).join('');
    return '<section class="msbf-decision-basis" data-decision-basis="msbf" data-decision-print-section="underwriting"><h3>Decision basis · retained structure checks</h3><p>These tests describe the labelled selected or evaluated structure, separately from original-request coverage above. The compact receipt retains strict cutoffs and recorded statuses, but not the comparison operators or numeric review cutoffs. The final route considers the full underwriting record.</p>'+cards+'</section>';
  }
  return {assessment,receipt,selectionNote,decisionReceipt};
})();
