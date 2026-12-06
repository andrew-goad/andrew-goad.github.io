/* Presentation of retained underwriting evidence. No route or price is computed here. */
'use strict';
window.MSBFDecisionEvidence=(()=>{
  const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:8});
  const percentages=new Set(['R1_CAPACITY_OBLIGATION_BURDEN','R1_MIN_COUNTEROFFER_RATIO','R1_ECONOMICS','R1_TOTAL_REPAYMENT_GUARDRAIL']);
  function value(code,v){
    if(v==null||v==='')return 'Not retained';
    if(!Number.isFinite(v))return esc(String(v));
    if(code==='R1_CAPACITY_COVERAGE')return number.format(v)+'×';
    if(code==='R1_CAPACITY_LIQUIDITY_BUFFER')return number.format(v)+' days';
    if(code==='R1_CAPACITY_RESIDUAL_CASH_FLOW')return usd(v);
    if(percentages.has(code))return number.format(v*100)+'%';
    return number.format(v);
  }
  function binding(flag){return 'Binding flag: '+(flag===true?'true':flag===false?'false':'not retained');}
  function gateCell(code,g){
    if(!g)return 'No retained test for this structure';
    const op=({'<=':'≤','>=':'≥'})[g.comparison_operator]??(g.comparison_operator?esc(g.comparison_operator):'operator not retained');
    let html='<strong>'+value(code,g.observed_value)+' · '+esc(human(g.gate_status))+'</strong><br>Approval '+op+' '+value(code,g.strict_threshold);
    if(Number.isFinite(g.review_threshold)){
      if(g.review_threshold!==g.strict_threshold)html+=' · review '+op+' '+value(code,g.review_threshold);
    }else if(typeof g.review_threshold==='string'&&g.review_threshold.trim()){
      html+='<br><span class="recorded-exception">Recorded applicability: '+esc(g.review_threshold)+'</span>';
    }else html+='<br><small>Numeric review cutoff: not retained in this receipt</small>';
    html+='<br><small>'+binding(g.governed_binding_flag)+'</small>';
    if(Number.isFinite(g.observed_value)&&Number.isFinite(g.strict_threshold)){
      const d=g.observed_value-g.strict_threshold;
      const delta=percentages.has(code)?number.format(Math.abs(d)*100)+' pp':value(code,Math.abs(d));
      const relation=d<0?'below':d>0?'above':'at';
      html+='<br><small>'+delta+' '+relation+' strict cutoff'+(!d&&['<','>'].includes(g.comparison_operator)?' · equality is excluded by '+esc(g.comparison_operator):'')+'</small>';
    }
    return html;
  }
  function reason(value){
    if(value==null||value==='')return 'Not retained in this receipt';
    if(value==='NONE')return 'None recorded';
    return esc(prettyReason(value));
  }
  function section(title,body,kind){return '<section data-decision-print-section="'+kind+'"'+(kind==='underwriting'?' data-decision-basis="msbf"':'')+'><h3>'+esc(title)+'</h3>'+body+'</section>';}
  const toolbar=()=>'<div class="decision-print-control"><button type="button" data-decision-print>Print this merchant’s decision evidence</button><p data-decision-print-status role="status"></p></div>';
  const paperCSS='@page{size:Letter;margin:.5in}*{box-sizing:border-box}body{margin:0;color:#173c3d;background:#fff;font:11pt/1.35 Arial,sans-serif}main{max-width:980px;margin:auto;padding:20px}h1{font:normal 24pt/1.15 Georgia,serif;margin:.3em 0}h2,h3{font:normal 16pt/1.2 Georgia,serif;margin:1em 0 .4em}h4{margin:.6em 0 .2em}p{margin:.4em 0}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:.5em 0}td,th{text-align:left;vertical-align:top;border-bottom:1px solid #c6d1c9;padding:5px;font:inherit;overflow-wrap:anywhere}thead th{font-weight:bold}th:first-child{width:35%}small{font-size:.86em}.msbf-decision-basis small{display:block}.scroll{overflow:visible}.kicker{font-weight:bold}.note{font-size:.9em}button{padding:.5em 1em;font:inherit}.print-tools{max-width:980px;margin:auto;padding:12px 20px;border-bottom:1px solid #c6d1c9}details>summary{font-weight:bold;list-style:none;margin:.6em 0}tr{break-inside:avoid}section,article{break-inside:auto}h2,h3,h4{break-after:avoid}.decision-print-control{display:none}@media(max-width:600px){main{padding:12px}td,th{font-size:9pt;padding:4px}h1{font-size:20pt}}@media print{main{padding:0}.print-tools{display:none}body{font-size:9pt}td,th{font-size:8.5pt;padding:3pt}.scroll{overflow:visible}a{color:inherit;text-decoration:none}details>summary{font-size:10pt}}';
  function documentHTML(title,body){
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' · decision evidence</title><style>'+paperCSS+'</style></head><body><div class="print-tools"><button id="print-decision-paper" type="button">Print / save PDF</button></div><main><p class="kicker">Andrew R. Goad · Merchant sales-based financing</p>'+body+'<p class="note">Read each check with its labelled structure, recorded final route and applicability. Review proposals require human approval and merchant acceptance before funding.</p></main></body></html>';
  }
  function openPrint(){
    const detail=document.getElementById('detail'),status=detail.querySelector('[data-decision-print-status]');
    if(detail.getAttribute('aria-busy')==='true')return;
    const sections=[...detail.querySelectorAll('[data-decision-print-section]')];
    if(!sections.length)return;
    const heading=detail.querySelector('h2'),kicker=detail.querySelector('.kicker');
    const body=(kicker?'<p class="kicker">'+esc(kicker.textContent)+'</p>':'')+'<h1>'+esc(heading?.textContent||'Merchant decision evidence')+'</h1>'+sections.map(section=>{
      const copy=section.cloneNode(true);
      copy.querySelectorAll('details').forEach(el=>{el.open=true;});
      copy.querySelectorAll('button').forEach(el=>el.remove());
      return copy.outerHTML;
    }).join('');
    const paper=window.open('','_blank');
    if(!paper){if(status)status.textContent='Allow this page to open the decision-evidence print view, then try again.';return;}
    paper.document.open();paper.document.write(documentHTML(heading?.textContent||'Merchant',body));paper.document.close();
    paper.document.getElementById('print-decision-paper').addEventListener('click',()=>paper.print());
    if(status)status.textContent='Decision-evidence print view opened.';
  }
  document.addEventListener('click',event=>{if(event.target.closest?.('[data-decision-print]'))openPrint();});
  return {value,binding,gateCell,reason,section,toolbar,documentHTML,openPrint};
})();
