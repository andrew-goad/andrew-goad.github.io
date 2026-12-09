'use strict';
/* E6 presentation of selected, archived public decisions. No underwriting execution. */
window.CDSDecisionBasis=(()=>{
 const names=['Baseline','Challenger'];
 const finite=v=>typeof v==='number'&&Number.isFinite(v);
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const money=v=>finite(v)?v.toLocaleString('en-US',{style:'currency',currency:'USD'}):'Not recorded';
 const ratio=v=>finite(v)?(v*100).toLocaleString('en-US',{maximumFractionDigits:4})+'%':'Not recorded';
 const points=v=>finite(v)?(Math.abs(v)*100).toLocaleString('en-US',{maximumFractionDigits:4})+' percentage points':'Not recorded';
 const number=v=>finite(v)?v.toLocaleString('en-US',{maximumFractionDigits:2}):'Not recorded';
 const app=id=>'APP-'+String(id).padStart(8,'0');
 const human=v=>v?String(v).toLowerCase().replaceAll('_',' ').replace(/^./,c=>c.toUpperCase()):'Not recorded';
 const reasonNames={
  APPROVED_AS_REQUESTED:'Request approved as submitted',
  COUNTEROFFER_PRODUCT_EXPOSURE_LIMIT:'Product exposure required a smaller offer',
  COUNTEROFFER_AFFORDABILITY_ADJUSTMENT:'Requested payment required an affordability adjustment',
  COUNTEROFFER_EXPECTED_LOSS_LIMIT:'Requested modeled loss required a smaller offer',
  COUNTEROFFER_ELEVATED_SYNTHETIC_RISK:'Modeled default risk required a smaller offer',
  COUNTEROFFER_MULTIPLE_CONSTRAINTS:'Several constraints required a smaller offer',
  MANUAL_REVIEW_BORDERLINE_PROFILE:'Borderline profile referred for review',
  MANUAL_REVIEW_DTI_REVIEW:'Existing debt burden referred for review',
  MANUAL_REVIEW_SYNTHETIC_RISK_REVIEW:'Modeled default risk referred for review',
  MANUAL_REVIEW_AFFORDABILITY_REVIEW:'Requested affordability referred for review',
  MANUAL_REVIEW_EXPECTED_LOSS_REVIEW:'Requested modeled loss referred for review',
  MANUAL_REVIEW_FAILED_COUNTEROFFER:'Failed smaller-offer feasibility referred for review',
  MANUAL_REVIEW_AGGRESSIVE_COUNTEROFFER_NOT_FEASIBLE:'Expanded smaller-offer search did not pass feasibility',
  MANUAL_REVIEW_SEVERE_REQUESTED_STRUCTURE:'Severe requested structure referred for review',
  POLICY_STOP_SEVERE_SYNTHETIC_RISK:'Severe modeled default risk stopped the request',
  POLICY_STOP_SEVERE_DTI:'Severe existing debt burden stopped the request',
  POLICY_STOP_REQUESTED_PTI_SEVERE:'Severe requested payment burden stopped the request',
  POLICY_STOP_FAILED_COUNTEROFFER:'Failed smaller-offer feasibility resolved to decline',
  POLICY_STOP_SEVERE_DELINQUENCY:'Recorded severe delinquency triggered a policy stop',
  POLICY_STOP_MAJOR_DEROGATORY:'Recorded major derogatory history triggered a policy stop',
  POLICY_STOP_BANKRUPTCY:'Recorded bankruptcy history triggered a policy stop'
 };
 const reasonLabel=code=>reasonNames[code]||human(code);
 const routeLabel={APPROVE:'Approved',COUNTEROFFER:'Counteroffer',MANUAL_REVIEW:'Manual review',DECLINE:'Declined'};
 function decimalParts(v){const m=finite(v)&&/^(-?)(\d+)(?:\.(\d+))?$/.exec(String(v));return m?{value:BigInt((m[1]||'')+m[2]+(m[3]||'')),places:(m[3]||'').length}:null;}
 function capRelation(request,cap,band){const v=[request,cap,band].map(decimalParts);if(v.some(x=>!x))return{gap:null,within:null};const places=Math.max(...v.map(x=>x.places)),[r,c,b]=v.map(x=>x.value*10n**BigInt(places-x.places)),gap=r-c;return{gap:Number(gap)/10**places,within:(gap<0n?-gap:gap)<=b};}
 function model(key,record){
  const resolved=window.CDSRecordedEvidence?.resolve(key,record);
  if(!resolved?.available)return{available:false,key,id:record?.id,product:record?.product,code:resolved?.code||'EVIDENCE_ASSET_UNAVAILABLE',message:resolved?.message||'The selected recorded explanation could not be loaded.'};
  return{...resolved,assessment:window.CDSBoundary.assess(key,record,'either','either'),receipt:{status:record.historyOnly?'not-retained':'loading',rows:[],reconstructed:false},
   sides:resolved.sides.map((s,i)=>({...s,name:names[i],arm:i===0?'baseline':'challenger',route:routeLabel[s.outcome.outcome]||human(s.outcome.outcome),relation:capRelation(s.source.request,s.productPolicy?.cap,s.productPolicy?.capBand)}))};
 }
 function issued(s){const o=s.outcome;return o.outcome==='MANUAL_REVIEW'?'Unresolved — no issued offer':o.outcome==='DECLINE'?'No offer — declined':money(o.approved);}
 const hasOffer=s=>['APPROVE','COUNTEROFFER'].includes(s.outcome.outcome);
 function threshold(s,field){const t=s.thresholds?.[field];return t&&finite(t.value)?t:null;}
 // Decimal-aligned display only: round the absolute difference to cents, half away from zero.
 // Original source precision, proximity tests, feasibility and recorded outcomes stay unchanged.
 function moneyDistance(a,b){
  const parts=v=>{const[coefficient,exponent='0']=String(v).toLowerCase().split('e'),[whole,fraction='']=coefficient.split('.');let value=BigInt(whole+fraction),places=fraction.length-Number(exponent);if(places<0){value*=10n**BigInt(-places);places=0;}return{value,places};};
  const x=parts(a),y=parts(b),places=Math.max(x.places,y.places,2),delta=x.value*10n**BigInt(places-x.places)-y.value*10n**BigInt(places-y.places),absolute=delta<0n?-delta:delta,divisor=10n**BigInt(places-2),cents=(absolute*2n+divisor)/(divisor*2n);
  return'$'+(cents/100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+(cents%100n).toString().padStart(2,'0');
 }
 function margin(v,limit,unit){if(!finite(v)||!finite(limit))return'Not established';if(v===limit)return'At the threshold';return(unit==='money'?moneyDistance(v,limit):points(v-limit))+(v>limit?' above':' below');}
 function ruleFact(s,field,v,label){const t=threshold(s,field);if(!t)return{label:label||field,value:'Threshold not retained in the selected public context',context:'No pass/fail result is inferred.'};const f=t.unit==='money'?money:ratio;return{label:label||t.label,value:f(v)+' against '+f(t.value),context:margin(v,t.value,t.unit)+' this level. Recorded route and priority remain authoritative.'};}
 function capFacts(s){const p=s.productPolicy||{},r=s.relation;return[
  {label:'Product range',value:money(p.minimum)+' to '+money(p.cap)},
  {label:'Cap proximity window',value:finite(p.capBand)?'±'+money(p.capBand):'Not recorded',context:'Inclusive absolute-distance diagnostic; it does not change the product maximum.'},
  {label:'Request’s distance from cap',value:finite(r.gap)?money(Math.abs(r.gap))+(r.gap<0?' below':r.gap>0?' above':' — at cap'):'Not established',context:r.within===null?'Proximity not established.':r.within?'Inside the retained proximity window.':'Outside the retained proximity window.'}
 ];}
 function relevantFacts(s,data){
  const p=s.outcome.primary,v=s.source;
  if(p==='POLICY_STOP_SEVERE_SYNTHETIC_RISK')return[ruleFact(s,'decline_min_estimated_pd_proxy',v.pd,'Severe-risk decline threshold')];
  if(p==='POLICY_STOP_SEVERE_DTI')return[ruleFact(s,'decline_min_dti',v.dti,'Severe-DTI decline threshold')];
  if(p==='POLICY_STOP_REQUESTED_PTI_SEVERE')return[ruleFact(s,'product_decline_min_pti',v.pti,'Severe requested-PTI decline threshold')];
  if(p==='MANUAL_REVIEW_BORDERLINE_PROFILE'){
   const near=data.assessment.rows.filter(x=>x.stage==='requested'&&x.arm===s.arm),rows=near.some(x=>x.field==='product_max_approved_amount')?capFacts(s):[];
   for(const x of near.filter(x=>x.field!=='product_max_approved_amount').slice(0,3))rows.push({label:x.label,value:(x.unit==='money'?money(x.value):ratio(x.value))+' against '+(x.unit==='money'?money(x.threshold):ratio(x.threshold)),context:margin(x.value,x.threshold,x.unit)+' the cutoff; retained window ±'+(x.unit==='money'?money(x.band):points(x.band))+'.'});
   return rows.length?rows:[{label:'Borderline-profile evidence',value:'Review reason and path retained',context:'The specific matching proximity condition is not present in this selected observation layer.'}];
  }
  if(p==='COUNTEROFFER_PRODUCT_EXPOSURE_LIMIT')return[{label:'Requested principal / product cap',value:money(v.request)+' / '+money(s.productPolicy?.cap),context:'This identifies the route trigger. The final amount also depends on sizing and feasibility.'}];
  if(p==='COUNTEROFFER_AFFORDABILITY_ADJUSTMENT'||p==='MANUAL_REVIEW_AFFORDABILITY_REVIEW')return[ruleFact(s,'product_approve_max_pti',v.pti,'Requested payment share / direct-approval level')];
  if(p==='COUNTEROFFER_EXPECTED_LOSS_LIMIT'||p==='MANUAL_REVIEW_EXPECTED_LOSS_REVIEW')return[ruleFact(s,'product_approve_max_requested_el',v.requestEL,'Requested loss / direct-approval level')];
  if(p==='COUNTEROFFER_ELEVATED_SYNTHETIC_RISK'||p==='MANUAL_REVIEW_SYNTHETIC_RISK_REVIEW')return[ruleFact(s,'approve_max_estimated_pd_proxy',v.pd,'Modeled default probability / direct-approval level')];
  if(p==='MANUAL_REVIEW_DTI_REVIEW')return[ruleFact(s,'approve_max_dti',v.dti,'Existing DTI / direct-approval level'),ruleFact(s,'review_max_dti',v.dti,'Existing DTI / review level')];
  if(p==='MANUAL_REVIEW_SEVERE_REQUESTED_STRUCTURE')return[{label:'Requested payment and modeled loss',value:money(v.payment)+' monthly · '+ratio(v.pti)+' of income · '+money(v.requestEL)+' expected loss',context:'The archived reason concerns the requested structure. This does not establish which unrecorded intermediate check was decisive.'}];
  if(/FAILED_COUNTEROFFER|NOT_FEASIBLE/.test(p||''))return[{label:'Recorded resolution',value:human(s.outcome.resolution),context:'A failed feasibility route is recorded. Blank intermediate fields are not additional passed or failed tests.'}];
  if(p==='APPROVED_AS_REQUESTED')return[{label:'Requested and issued principal',value:money(v.request)+' → '+money(s.outcome.approved),context:'The archived policy approved the original request.'}];
  return[{label:'Recorded stopping reason',value:reasonLabel(p),context:'A detailed raw-flag or precedence trace is available only where retained in the original workpaper.'}];
 }
 function narrative(s,data){
  const o=s.outcome,v=s.source,p=o.primary;
  if(p==='APPROVED_AS_REQUESTED')return'The policy approved the '+money(v.request)+' request as submitted. The issued payment is '+money(o.payment)+' per month ('+ratio(o.pti)+' of gross income), with '+money(o.approvedEL)+' modeled loss on the offer.';
  if(p==='POLICY_STOP_SEVERE_SYNTHETIC_RISK'){const t=threshold(s,'decline_min_estimated_pd_proxy');return'The recorded reason is the severe modeled-risk stop. The synthetic default-probability proxy is '+ratio(v.pd)+(t?', '+margin(v.pd,t.value,'ratio')+' the '+ratio(t.value)+' decline threshold':'; the exact decline threshold is not retained in this selected public context')+'. No offer was issued. This explains the use of the recorded risk measure, not how every upstream risk contribution was calculated.';}
  if(p==='POLICY_STOP_SEVERE_DTI'){const t=threshold(s,'decline_min_dti');return'Existing debt used '+ratio(v.dti)+' of gross income'+(t?', '+margin(v.dti,t.value,'ratio')+' the '+ratio(t.value)+' severe-DTI decline threshold':'')+'. The recorded policy stopped the request on that debt-burden rule; no offer was issued.';}
  if(p==='MANUAL_REVIEW_BORDERLINE_PROFILE'){const cap=data.assessment.rows.find(x=>x.stage==='requested'&&x.arm===s.arm&&x.field==='product_max_approved_amount');return'The policy recorded a borderline-profile referral, leaving the final terms unresolved.'+(cap?' Its '+money(v.request)+' request was '+money(Math.abs(cap.gap))+(cap.gap<0?' below':' above')+' the '+money(cap.threshold)+' product cap and inside the inclusive ±'+money(cap.band)+' proximity window.':' The retained threshold observations below show the available proximity evidence.')+' Proximity supports this recorded review explanation; eligibility and rule priority still matter.';}
  if(p==='COUNTEROFFER_PRODUCT_EXPOSURE_LIMIT')return'The recorded product-exposure reason sent the request into smaller-offer sizing. The request was '+money(v.request)+' and this policy’s product maximum was '+money(s.productPolicy?.cap)+'. The final issued counteroffer was '+money(o.approved)+'. The product cap alone does not establish the complete sizing calculation.';
  if(p==='COUNTEROFFER_AFFORDABILITY_ADJUSTMENT')return'The recorded route calls for a smaller offer to adjust affordability. The original payment was '+money(v.payment)+' per month ('+ratio(v.pti)+' of gross income); the issued '+money(o.approved)+' offer has a '+money(o.payment)+' payment ('+ratio(o.pti)+').';
  if(p==='COUNTEROFFER_EXPECTED_LOSS_LIMIT')return'The recorded modeled-loss constraint sent the request into smaller-offer sizing. Expected loss on the request was '+money(v.requestEL)+'. The issued '+money(o.approved)+' offer carries '+money(o.approvedEL)+' modeled loss; the retained sizing evidence identifies any available intermediate bounds.';
  if(p==='COUNTEROFFER_ELEVATED_SYNTHETIC_RISK')return'The recorded modeled-risk reason required consideration of a smaller offer. The request’s default-probability proxy was '+ratio(v.pd)+'. The policy ultimately issued '+money(o.approved)+', with '+money(o.approvedEL)+' modeled loss on those offered terms.';
  if(p==='MANUAL_REVIEW_DTI_REVIEW')return'The policy referred the request for review of existing debt burden: '+ratio(v.dti)+' of gross income was already committed to debt. The recorded result leaves the offered amount and payment unresolved.';
  if(p==='MANUAL_REVIEW_SYNTHETIC_RISK_REVIEW')return'The policy referred the request for review of its '+ratio(v.pd)+' modeled default-probability proxy. The record establishes a review route, not an issued offer or a completed reviewer decision.';
  if(p==='MANUAL_REVIEW_FAILED_COUNTEROFFER'||p==='MANUAL_REVIEW_AGGRESSIVE_COUNTEROFFER_NOT_FEASIBLE')return'A smaller-offer candidate did not pass feasibility, and the recorded resolution sent the application to manual review. Final offered terms remain unresolved. A failed feasibility result must be distinguished from the separate question of which candidate or test caused that failure.';
  if(p==='MANUAL_REVIEW_SEVERE_REQUESTED_STRUCTURE')return'The requested structure was referred for review before an offer was issued. Its modeled payment was '+money(v.payment)+' ('+ratio(v.pti)+' of gross income), with '+money(v.requestEL)+' expected loss on the request. The archived path identifies this structure-review route; it does not establish an unrecorded smaller-offer test.';
  if(p==='POLICY_STOP_FAILED_COUNTEROFFER')return'A smaller-offer candidate failed feasibility, and the recorded resolution was decline. No offer was issued. The original workpaper, where retained, distinguishes the tested candidate and failed checks from this final routing decision.';
  if(['POLICY_STOP_BANKRUPTCY','POLICY_STOP_MAJOR_DEROGATORY','POLICY_STOP_SEVERE_DELINQUENCY'].includes(p))return reasonLabel(p)+'. No offer was issued. The saved primary reason establishes this stopping rule; raw indicator values and other checks should be read only from a retained detailed workpaper.';
  return'The recorded primary reason is “'+reasonLabel(p)+'”. The final route is '+s.route.toLowerCase()+'. Inspect the saved path, terms and retained workpaper below for the available supporting evidence.';
 }
 function consequence(d){const[a,b]=d.sides,request=money(a.source.request);if(a.outcome.outcome==='DECLINE'&&b.outcome.outcome==='DECLINE')return'Both policies declined the '+request+' request.';if(a.outcome.outcome==='MANUAL_REVIEW'&&b.outcome.outcome==='COUNTEROFFER')return'The Baseline left the '+request+' request in review. The Challenger issued a '+money(b.outcome.approved)+' counteroffer.';if(hasOffer(a)&&hasOffer(b))return a.outcome.approved===b.outcome.approved?'Both policies issued '+money(a.outcome.approved)+'. Compare the reasons and rules behind that shared amount.':'Issued principal changed from '+money(a.outcome.approved)+' to '+money(b.outcome.approved)+' on the same '+request+' request.';return'For this '+request+' request: Baseline '+a.route.toLowerCase()+'; Challenger '+b.route.toLowerCase()+'.';}
 function dollars(t){return Array.from(String(t).matchAll(/\$([\d,]+(?:\.\d+)?)/g),m=>Number(m[1].replaceAll(',','')));}
 function parseReceipt(packet){
  const template=document.createElement('template');template.innerHTML=packet.html;const rows=[];
  for(const table of template.content.querySelectorAll('table')){const source=Array.from(table.querySelectorAll('tr'));if(!source.some(r=>r.cells?.[0]?.textContent.trim()==='Primary reason'))continue;for(const r of source){const cells=Array.from(r.cells||[]);if(cells.length!==3)continue;const label=cells[0].textContent.trim();if(/Principal permitted|Target payment|Tightest principal|Round-down increment|Minimum retained|Candidate less|Tested payment|Payment-to-income ceiling/.test(label))rows.push({label,values:cells.slice(1).map(x=>x.textContent.trim())});}}
  const reconstructed=/reconstructed from the archived request/.test(template.content.textContent||'');
  return{status:'ready',rows,reconstructed,provenanceNote:reconstructed?'Original workpaper preserved below. Some bounds are reconstructed from archived request and product terms, checked against the recorded result; they are not additional native outputs.':'Original workpaper preserved below. These rows reproduce its retained values; no additional candidate calculation has been supplied.'};
 }
 function sizingText(s,data){
  const type=s.outcome.outcome,failed=/FAILED_COUNTEROFFER|NOT_FEASIBLE/.test(s.outcome.primary||'');
  if(type!=='COUNTEROFFER'&&!failed)return type==='MANUAL_REVIEW'?'No final offered amount is established by this review outcome.':'No additional counteroffer workpaper is required to read this recorded route.';
  const r=data.receipt;
  if(r.status==='loading')return'Loading the retained sizing workpaper. The recorded route and issued terms above are already available.';
  if(r.status==='unavailable')return'The retained sizing workpaper could not be loaded. The recorded route and final terms above remain available; retry the workpaper to inspect its intermediate evidence.';
  if(r.status==='not-retained')return'This comparison summary retains the route and final terms but does not supply a detailed candidate-sizing workpaper. The specific binding ceiling, rounding and failed or passed intermediate tests are not established by this summary.';
  const index=s.arm==='baseline'?0:1,value=label=>r.rows.find(x=>x.label===label)?.values[index]||'',ceilings=dollars(value('Principal permitted by product / payment / loss')),round=dollars(value('Round-down increment / candidate tested')),floor=dollars(value('Minimum retained principal'));
  if(ceilings.length===3&&round.length===2){const binding=Math.min(...ceilings),tied=['product','payment','loss'].filter((_,i)=>Math.abs(ceilings[i]-binding)<0.005).join(' and ');return'The retained workpaper'+(r.reconstructed?' reconstructs':' shows')+' a '+money(binding)+' tightest ceiling ('+tied+'), compared with product / payment / loss bounds of '+ceilings.map(money).join(' / ')+'. Rounding by '+money(round[0])+' gives the '+money(round[1])+' tested candidate'+(floor.length?', against a '+money(floor[0])+' minimum retained-principal floor':'')+'. The recorded final resolution remains '+human(s.outcome.resolution).toLowerCase()+'.';}
  return'The original detailed workpaper is retained. Its available candidate and feasibility rows appear below; unavailable fields must not be treated as completed tests.';
 }
 function factList(f){return'<dl class="basis-facts">'+f.map(x=>'<div><dt>'+esc(x.label)+'</dt><dd>'+esc(x.value)+(x.context?'<small>'+esc(x.context)+'</small>':'')+'</dd></div>').join('')+'</dl>';}
 function armHTML(s,d){return'<section class="basis-route" data-arm="'+s.arm+'" data-primary="'+esc(s.outcome.primary)+'" data-path="'+esc(s.outcome.path)+'" data-resolution="'+esc(s.outcome.resolution)+'"><h4>'+esc(s.name+' · '+s.run)+'</h4><p class="basis-route-result">'+esc(s.route)+' · '+esc(issued(s))+'</p><p>'+esc(narrative(s,d))+'</p>'+factList(relevantFacts(s,d))+'<p class="basis-sizing-note" data-route-sizing>'+esc(sizingText(s,d))+'</p></section>';}
 function row(field,label,sides,get){return'<tr data-basis-field="'+field+'"><th scope="row">'+esc(label)+'</th>'+sides.map(s=>'<td data-arm="'+s.arm+'" data-label="'+esc(s.name+' · '+s.run)+'">'+esc(get(s))+'</td>').join('')+'</tr>';}
 function comparison(rows){return'<table class="basis-comparison"><thead><tr><th scope="col">Recorded evidence</th><th scope="col">Baseline</th><th scope="col">Challenger</th></tr></thead><tbody>'+rows+'</tbody></table>';}
 function disclosure(id,title,body,paper){return paper?'<section class="basis-paper-section"><h4>'+esc(title)+'</h4>'+body+'</section>':'<details id="'+id+'" class="basis-disclosure"><summary>'+esc(title)+'</summary>'+body+'</details>';}
 function ruleTable(d){
  const fields=Array.from(new Set(d.sides.flatMap(s=>Object.keys(s.thresholds||{}))));
  const rows=fields.map(field=>{const t=d.sides.map(s=>threshold(s,field)),sample=t.find(Boolean);return'<tr><th scope="row">'+esc(sample?.label||human(field))+'</th>'+t.map((x,i)=>'<td data-label="'+names[i]+'">'+esc(x?(x.unit==='money'?money(x.value):ratio(x.value)):'Not retained in this public context')+'</td>').join('')+'</tr>';}).join('');
  return comparison(rows)+'<p class="note">These are applicable policy-context values retained in public observations. Their presence is not a claim that every test ran or passed. Approval ceilings, review levels and severe-decline thresholds serve different purposes.</p>';
 }
 function observations(result){
  if(!result.rows.length)return'<p class="note">No matching near-cutoff observation is retained for this selection. That does not mean every policy test passed; the recorded reason and path above still apply.</p>';
  return'<div class="basis-observations">'+['baseline','challenger'].map((arm,i)=>{const lines=result.rows.filter(r=>r.arm===arm);if(!lines.length)return'';return'<h5>'+names[i]+' · retained near-cutoff observations</h5><dl class="basis-facts">'+lines.map(r=>'<div><dt>'+esc((r.stage==='sizing'?'Candidate sizing · ':'Requested profile · ')+r.label)+'</dt><dd>'+esc((r.unit==='money'?money(r.value):ratio(r.value))+' against '+(r.unit==='money'?money(r.threshold):ratio(r.threshold)))+'<small>'+esc(margin(r.value,r.threshold,r.unit)+'; '+(r.stage==='sizing'?'research search window':'policy proximity band')+' ±'+(r.unit==='money'?money(r.band):points(r.band)))+'</small></dd></div>').join('')+'</dl>';}).join('')+'<p class="note">Requested-profile proximity is an inclusive absolute-distance diagnostic. Candidate research search windows are not extra policy referral bands.</p></div>';
 }
 function sizingHTML(d){
  if(d.receipt.status!=='ready')return'<p>'+esc(d.receipt.status==='loading'?'Loading the original detailed workpaper…':d.receipt.status==='unavailable'?'The detailed workpaper could not be loaded. The original loading message below provides a retry.':'This comparison summary does not supply a detailed sizing workpaper. Recorded final terms and reasons remain available above.')+'</p>';
  const rows=d.receipt.rows.map(r=>'<tr><th scope="row">'+esc(r.label)+'</th>'+r.values.map((v,i)=>'<td data-label="'+names[i]+'">'+esc(v||'Not recorded')+'</td>').join('')+'</tr>').join('');
  return(rows?comparison(rows):'<p>No candidate-sizing rows are retained in this workpaper.</p>')+'<p class="note">'+esc(d.receipt.provenanceNote)+' A dash or unavailable value does not by itself establish whether a test was reached.</p>';
 }
 function acceptedCaseContext(d){if(d.key!=="CG18")return "";return {"29": "<section class=\"cds-case-context\"><h3>Observed policy thresholds for this run/product</h3><p><strong>These are retained policy observations, not tests established as reached by this applicant.</strong> APP29's requested PTI is 3.7798%, below the separately retained Baseline 12% and Challenger 11% direct-approval observations. DTI 22.59% is below 43% approval and 60% severe-stop levels; PD proxy 3.2170% is below 8% approval and 35% severe-stop levels.</p><p>Challenger's requested modeled loss $521.37 is below its $1,700 requested-EL approval cutoff. That cutoff is distinct from the $1,400 reduced-offer loss budget. The Baseline requested-EL approval cutoff is unavailable. Its original receipt's direct-approval PTI cell remains unavailable; the contextual 12% observation does not replace it or explain away the recorded borderline-profile review.</p><p>The original requested amount is $933.18 below Baseline's $20,000 cap, inside its ±$1,000 diagnostic window. Challenger's $17,500 product ceiling binds the retained sizing reconstruction; the feasible $17,500 candidate is $9,873.27 above the $7,626.73 retained floor. Baseline has no issued amount, payment or offer loss.</p><p class=\"sps-caption\">Source: retained selected policy context and requested-boundary observations for the named run/product, alongside the unchanged original CG18/29 workpaper. Context, observed case tests, reconstructed bounds and unavailable evidence remain distinct.</p></section>", "40465": "<section class=\"cds-case-context\"><h3>Search eligibility, binding size and final issuance are separate</h3><p>APP40465 requests $47,475.39. Retained hard-stop observations are bankruptcy absent, major derogatory absent, zero recent delinquencies against four, PD proxy 14.9718% below 35% and DTI 39.19% below 60%.</p><p>Challenger ordinary counteroffer entry is blocked: the request exceeds 1.5 × $30,000 = $45,000 by $2,475.39. The documented requested-structure exception admits sizing only. It does not waive protections or establish a feasible offer.</p><div class=\"sps-table-wrap\" role=\"region\" tabindex=\"0\" aria-label=\"APP40465 recorded sizing and feasibility\"><table><thead><tr><th>Retained stage</th><th>Baseline M2-01</th><th>Challenger M2-37</th></tr></thead><tbody><tr><td>Product / payment / loss ceilings</td><td>$35,000 / $33,582.37 / $23,854.37</td><td>$30,000 / $29,707.48 / $19,083.50</td></tr><tr><td>Binding loss ceiling → $500 down-rounded candidate</td><td>$23,854.37 → $23,500</td><td>$19,083.50 → $19,000</td></tr><tr><td>Retained floor / candidate margin</td><td>$23,737.70 / −$237.70</td><td>$18,990.16 / +$9.84</td></tr><tr><td>Tested PTI / modeled offer loss</td><td>9.10% / $2,462.86</td><td>7.36% / $1,991.25</td></tr><tr><td>Recorded result</td><td>Failed feasibility → manual review; no issued terms</td><td>Feasible → issued $19,000, $456.50/month</td></tr></tbody></table></div><p>The Baseline candidate satisfies the displayed payment/loss tests but misses its floor. Challenger's recorded primary affordability-adjustment reason is distinct from the binding modeled-loss ceiling. The original receipt and reason sequence remain authoritative; the arithmetic bridge explains retained values and is not a new native run. Not every admitted exception passes feasibility.</p></section>"}[String(d.id)]||"";}
 function html(d,paper=false){
  if(!d.available)return'<div class="basis-heading"><h3>Recorded explanation unavailable</h3></div><p>'+esc(d.message)+'</p><p>The selected policy and application could not be verified for this explanation. No other record has been substituted. The original detailed workpaper remains below where supplied.</p><button type="button" data-basis-reload>Reload this selection</button>';
  const s=d.sides,core=row('requested','Requested principal',s,x=>money(x.source.request))+row('offered','Issued principal / unresolved terms',s,issued)+row('route','Recorded final route',s,x=>x.route)+row('reason','Recorded primary reason',s,x=>reasonLabel(x.outcome.primary));
  const profile=row('source-population','Matched source population',s,x=>x.sourceRun+' · '+x.population)+row('tier-score','Recorded risk tier / credit score',s,x=>human(x.source.band)+' / '+number(x.source.score))+row('income','Annual gross income',s,x=>money(x.source.income))+row('debt','Existing debt-to-income',s,x=>ratio(x.source.dti))+row('request-payment','Monthly payment on original request',s,x=>money(x.source.payment))+row('request-pti','Requested payment-to-income',s,x=>ratio(x.source.pti))+row('request-pd','Synthetic default-probability proxy',s,x=>ratio(x.source.pd))+row('request-lgd','Modeled loss severity',s,x=>ratio(x.source.lgd))+row('request-loss','Expected loss on requested terms',s,x=>money(x.source.requestEL))+row('offer-payment','Monthly payment on issued terms',s,x=>hasOffer(x)?money(x.outcome.payment):x.outcome.outcome==='MANUAL_REVIEW'?'Unresolved':'No issued terms')+row('offer-pti','Payment-to-income on issued terms',s,x=>hasOffer(x)?ratio(x.outcome.pti):x.outcome.outcome==='MANUAL_REVIEW'?'Unresolved':'No issued terms')+row('offer-loss','Expected loss on issued terms',s,x=>hasOffer(x)?money(x.outcome.approvedEL):x.outcome.outcome==='MANUAL_REVIEW'?'Unresolved':'No issued terms');
  const provenance=row('policy','Policy run',s,x=>x.run+' · '+x.policyName)+row('primary-code','Original primary code',s,x=>x.outcome.primary||'Not recorded')+row('secondary','Additional recorded reasons',s,x=>[x.outcome.secondary,x.outcome.tertiary].filter(Boolean).map(human).join(' · ')||'None recorded')+row('path','Recorded decision path',s,x=>human(x.outcome.path))+row('resolution','Recorded final resolution',s,x=>human(x.outcome.resolution));
  return'<div class="basis-heading"><h3>What the policies decided</h3>'+(!paper?'<button type="button" data-print-decision-basis>Print this decision basis</button>':'')+'</div><p class="basis-context">'+esc(d.key+' · '+d.sourceRun+' · '+d.population)+'. Saved underwriting decisions for the same request.</p><p class="basis-consequence">'+esc(consequence(d))+'</p><div class="basis-routes">'+s.map(x=>armHTML(x,d)).join('')+'</div>'+comparison(core)+acceptedCaseContext(d)+
   disclosure('basis-profile','Inspect the request, risk and offered economics',comparison(profile)+'<p class="note">Requested loss uses requested terms; offer loss uses issued terms. Manual-review terms remain unresolved. These archived underwriting quantities are separate from the editable earnings illustration below, which cannot change the recorded decisions.</p>',paper)+
   disclosure('basis-rules','Inspect the policy levels and boundary observations',ruleTable(d)+observations(d.assessment),paper)+
   disclosure('basis-sizing-workpaper','Inspect the retained sizing evidence','<div data-basis-sizing>'+sizingHTML(d)+'</div>',paper)+
   disclosure('basis-provenance','Inspect the recorded path and evidence limits',comparison(provenance)+'<p class="note">The primary reason, path and final resolution describe the archived route. Additional reasons can be status annotations: “residual strategy review” does not by itself prove a residual routing branch. Recorded, reconstructed, not reached and not recorded evidence must remain distinct.</p><p class="note">This explanation uses the already-public selected application ledger, policy context and retained workpapers. It does not rerun underwriting or reconstruct the native engine. Upstream risk-generation detail and unretained candidate calculations are not inferred.</p>',paper);
 }
 function openPaper(d){
  let dialog=document.getElementById('decision-basis-paper');
  if(!dialog){dialog=document.createElement('dialog');dialog.id='decision-basis-paper';dialog.setAttribute('aria-labelledby','decision-basis-paper-title');dialog.addEventListener('close',()=>{delete document.body.dataset.cdsCasePaper;});document.body.append(dialog);}
  dialog.innerHTML='<div class="basis-paper-controls"><button type="button" data-case-paper-print>Print or save PDF</button><button type="button" data-case-paper-close>Return to case</button></div><article><p>Andrew R. Goad · Credit Decisioning Strategy Simulator</p><h1 id="decision-basis-paper-title">'+esc(app(d.id)+' · '+d.product)+'</h1><section class="decision-basis" data-decision-basis-print="cds">'+html(d,true)+'</section></article>';
  dialog.querySelector('[data-case-paper-print]').addEventListener('click',()=>window.print());dialog.querySelector('[data-case-paper-close]').addEventListener('click',()=>dialog.close());document.body.dataset.cdsCasePaper='true';dialog.showModal();
 }
 function insert(key,record,target){
  target.querySelector('[data-decision-basis="cds"]')?.remove();const d=model(key,record),section=document.createElement('section');section.id='decision-basis';section.className='decision-basis';section.dataset.decisionBasis='cds';section.dataset.evidenceStatus=d.available?'ready':'unavailable';section.dataset.comparison=key;section.dataset.appId=String(record.id);section.dataset.receiptStatus=d.available?d.receipt.status:'unavailable';section._cdsEvidence=d;section.innerHTML=html(d);section.querySelector('[data-print-decision-basis]')?.addEventListener('click',()=>openPaper(section._cdsEvidence));section.querySelector('[data-basis-reload]')?.addEventListener('click',()=>location.reload());const heading=target.querySelector('h2');if(heading)heading.after(section);else target.prepend(section);return section;
 }
 function refreshReceipt(section){
  const d=section._cdsEvidence;section.dataset.receiptStatus=d.receipt.status;
  for(const side of d.sides){const p=section.querySelector('.basis-route[data-arm="'+side.arm+'"] [data-route-sizing]');if(p)p.textContent=sizingText(side,d);}
  const body=section.querySelector('[data-basis-sizing]');if(body)body.innerHTML=sizingHTML(d);
 }
 function markReceiptLoading(key,record,target){
  const section=target.querySelector('#decision-basis');if(!section||section.dataset.comparison!==key||section.dataset.appId!==String(record.id)||!section._cdsEvidence?.available)return false;
  section._cdsEvidence.receipt={status:'loading',rows:[]};refreshReceipt(section);return true;
 }
 function attachReceipt(key,record,target,packet,error=false){
  const section=target.querySelector('#decision-basis');if(!section||section.dataset.comparison!==key||section.dataset.appId!==String(record.id)||!section._cdsEvidence?.available)return false;if(!error&&(packet?.key!==key||packet?.id!==record.id||typeof packet.html!=='string'))return false;
  const d=section._cdsEvidence;d.receipt=error?{status:'unavailable',rows:[]}:parseReceipt(packet);refreshReceipt(section);return true;
 }
 return{model,html,insert,attachReceipt,markReceiptLoading,parseReceipt,capRelation,openPaper,narrative,relevantFacts,reasonLabel,sizingText};
})();
