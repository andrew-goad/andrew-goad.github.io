'use strict';
function drawReports() {
  const container = $('report-set');
  const records = window.MSBF_ORIGINALS?.[state.key] || [];
  const filtered = state.seg !== 'All' || state.source !== 'All';
  const exactScope = record => {
    if (state.cell || state.key==='all') return false;
    if (!filtered) return record.scope==='population';
    if (state.seg!=='All' && state.source==='All') return record.scope==='industry' && record.value===state.seg;
    if (state.source!=='All' && state.seg==='All') return record.scope==='source' && record.value===state.source;
    return false;
  };
  const captures = records.filter(r=>['P01','P02','Tableau'].includes(r.report) && exactScope(r));
  $('reports').hidden=!captures.length;
  if (!captures.length) {container.replaceChildren();return;}
  const scopeLabel = [studies[state.key],state.seg==='All'?'All industries':state.seg,state.source==='All'?'All acquisition sources':state.source].join(' · ');
  container.innerHTML = para('<strong>'+esc(scopeLabel)+'</strong>')+(state.key.startsWith('aws')?note('The original reports compare economies under the recorded financing policy. “Analytical challenger” in a report footer names its analytical configuration.'):'')+['P01','P02','Tableau'].map(report=>{
    const selected=captures.filter(x=>x.report===report);
    if(!selected.length) return '';
    const images=selected.map(x=>{
      const scenario=['Both','Paired'].includes(x.scenario)?'Both economies':x.scenario;
      const label=[scopeLabel,scenario,report,x.caption].join(' · ');
      return '<a href="'+esc(x.file)+'"><img loading="lazy" src="'+esc(x.file)+'" alt="'+esc(label)+'"><span>'+esc(scenario)+' · Open full-size report</span></a>';
    }).join('');
    return '<details'+(report==='P01'?' open':'')+'><summary>'+report+(report==='P01'?' · Underwriting and funding':report==='P02'?' · Funded cohort through servicing':' · Industry decision comparison')+'</summary><div class="report-pair">'+images+'</div></details>';
  }).join('');
}
