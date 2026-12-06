"use strict";
window.MSBF_RECEIPT_PACKS={};
const Receipts=(()=>{
 const packs=new Map();
 const deepByStudy=new Map();
 const nativeFiles={local750:"historical-detail",take4:"take4-native-components",aws2500:"aws2500-native-components"};
 const moneyUSD=v=>v==null?"Unavailable":Number(v).toLocaleString("en-US",{style:"currency",currency:"USD"});
 const rate=v=>v==null?"Unavailable":(100*Number(v)).toFixed(2)+"%";
 const ratio=v=>v==null?"Unavailable":Number(v).toFixed(4)+"×";
 const decimal=(v,n=2)=>v==null?"Unavailable":Number(v).toLocaleString("en-US",{maximumFractionDigits:n});
 const booleanText=v=>v==null?"Unavailable":[true,1,"true","t","1"].includes(v)?"Yes":"No";
 const dated=v=>v==null?"Unavailable":decimal(v)+(Number(v)===1?" day":" days");
 const words=x=>String(x??"Unavailable").replaceAll("_"," ").toLowerCase().replace(/^./,c=>c.toUpperCase());
 const finite=v=>v!=null&&v!==""&&Number.isFinite(Number(v));
 const safeNumber=v=>finite(v)?Number(v):null;
 function first(obj,...keys){for(const k of keys)if(obj&&obj[k]!=null&&obj[k]!=="")return obj[k];return null;}
 function row(label,value,extra=""){return "<tr><th scope=row>"+esc(label)+"</th><td>"+esc(value)+(extra?"<small>"+esc(extra)+"</small>":"")+"</td></tr>";}
 function table(rows){return '<table class="receipt-table"><tbody>'+rows.join("")+"</tbody></table>";}
 function details(title,body,open=false){return '<details class="receipt-detail"'+(open?" open":"")+'><summary>'+esc(title)+'</summary><div>'+body+"</div></details>";}
 function text(p){return "<p>"+esc(p)+"</p>";}
 const questions=[
  ["evidence","What did the lender know?"],
  ["cost","What would the request cost the business?"],
  ["rule","Which rule was binding?"],
  ["risk","How much of the receivable was at risk?"],
  ["return","What remained after costs and loss?"]
 ];
 function section(ix,question,body){
  const [slug,head]=questions[question];
  const id=(ix===6?"baseline":"stress")+"-"+slug;
  return '<section class="receipt-section" id="'+id+'" aria-labelledby="'+id+'-heading" tabindex="-1"><h4 id="'+id+'-heading">'+head+'</h4>'+body+'</section>';
 }
 function normalizedOutcome(code){return ({APPROVE_AS_REQUESTED_AUTHORIZED:"full approval",COUNTEROFFER_AUTHORIZED:"authorized counteroffer",COUNTEROFFER_REVIEW_REQUIRED:"counteroffer review",MANUAL_UNDERWRITING_REVIEW_REQUIRED:"underwriting review",DECLINE_INSUFFICIENT_EVIDENCE:"insufficient evidence",DECLINE_NO_FEASIBLE_STRUCTURE:"no feasible terms",DECLINE_POLICY_HARD_STOP:"a policy stop"})[code]||words(code);}
 async function unpack(name){
  if(packs.has(name))return packs.get(name);
  const pending=(async()=>{
   await getScript("data/receipts/"+name+".js");const wrapper=MSBF_RECEIPT_PACKS[name];if(!wrapper)throw Error("Missing receipt "+name);
   const bytes=Uint8Array.from(atob(wrapper.base64),c=>c.charCodeAt(0));
   const src=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
   return new Response(src).json();
  })();packs.set(name,pending);return pending;
 }
 const cacheByChunk=new Map(), inFlight=new Map(),errors=new Map();
 const keyFor=(study,id)=>study+"-"+String(Math.floor((id-1)/250)).padStart(3,"0");
 function decode(keys,row){return row?Object.fromEntries(keys.map((k,i)=>[k,row[i]])):{};}
 function ensure(study,id){
  const key=keyFor(study,id);
  if(cacheByChunk.has(key))return Promise.resolve();
  if(!inFlight.has(key)){
   const items=[unpack(key)];if(nativeFiles[study])items.push(unpack(nativeFiles[study]));
   const task=Promise.all(items).then(got=>{cacheByChunk.set(key,got[0]);if(got[1])deepByStudy.set(study,got[1]);}).catch(e=>{errors.set(key,e);});
   inFlight.set(key,task);
  }
  return inFlight.get(key);
 }
 function ready(study,id){return cacheByChunk.has(keyFor(study,id));}
 function failed(study,id){return errors.has(keyFor(study,id));}
 function read(study,a,ix){
  const pack=cacheByChunk.get(keyFor(study,a[0])),offset=(a[0]-pack.first)*2+(ix-6);
  const full="M"+id6(a[0])+(ix===6?":B":":S");
  const app=decode(pack.fields,pack.rows[offset]);
  if(!String(app.merchant_application_id).includes(full.slice(0,-2)+"_")||app.scenario_code!==(ix===6?"BASELINE":"RECESSION_ENERGY"))throw Error("Receipt and selected scenario disagree");
  const deep=deepByStudy.get(study);
  if(deep&&!deep.rows[full])throw Error("Native request decomposition missing for this merchant and scenario");
  const historyFields=deep?decode(deep.field_keys,deep.rows[full]):{};
  const candidates=pack.candidates[offset].map(v=>decode(pack.candidateFields,v));
  const witness=pack.witnesses?.[offset]?decode(pack.witnessFields,pack.witnesses[offset]):null;
  const result={app,history:historyFields,riskWeights:deep?.risk_component_weights,witness,candidates,gates:pack.gates[offset].map(v=>decode(pack.gateFields,v))};
  candidates.forEach(c=>result[c.role]=c);return result;
 }
 function profile(d,a,ix){
  const v=d.app,h=d.history,s=a[ix];
  const name=first(v,"synthetic_business_name"),purpose=first(v,"requested_use_of_proceeds");
  let lead=(name?name+" is a ":"A ")+term(a[2]).toLowerCase()+" "+term(a[1]).toLowerCase()+" business";
  lead+=" with a "+term(a[3]).toLowerCase()+" relationship, applying through "+term(a[4]).toLowerCase()+".";
  if(purpose)lead+=" The request was for "+words(purpose).toLowerCase()+".";
  const sales=first(v,"avg_daily_eligible_sales_30d"),bal=first(v,"average_available_balance_30d");
  const obs=sales==null?"The 30-day eligible daily sales estimate is unavailable.": "Eligible sales averaged "+moneyUSD(sales)+" per day in the decision window.";
  const evidence=s[1]==null||s[2]==null?"":" The lender had "+num(s[1])+" of "+num(s[2])+" required sales days.";
  const bank=bal==null?"":" The available bank balance averaged "+moneyUSD(bal)+".";
  return section(ix,0,text(lead+" "+obs+evidence+bank)+details("Sales, cash and evidence checks",table([
   row("Observed average available balance",moneyUSD(bal)),row("Usable sales days",s[1]==null?"Unavailable":s[1]+" of "+s[2]),
   row("Days with a negative bank balance",rate(first(v,"negative_balance_day_rate_30d"))),row("Insufficient-funds events",decimal(first(v,"nsf_count_30d"),0)),
   row("Evidence confidence",words(first(v,"data_confidence_tier"))),row("Processor continuity",words(first(v,"processor_continuity_status")))
  ]))+details("Additional merchant and source facts",table([
   row("Annualized eligible sales",moneyUSD(first(v,"annualized_eligible_sales"))),row("Recorded source confidence",rate(first(v,"source_confidence_score"))),
   row("Verification disposition",words(first(v,"verification_disposition"))),row("Fraud tier",decimal(first(v,"fraud_risk_tier"),0)),
   row("Obligation stacking depth",decimal(first(v,"stacking_depth"),0)),row("Obligation concentration",rate(first(v,"obligation_concentration_rate"))),
   row("Financing purpose",words(first(v,"requested_use_of_proceeds"))),row("Region",words(first(v,"region_code"))),
   row("Merchant’s annual sales band",words(first(v,"annual_sales_band"))),row("Earlier / completed advances",decimal(v.prior_advance_count,0)+" / "+decimal(v.completed_advance_count,0)),
   row("Earlier financing volume",moneyUSD(v.total_prior_funded_amount)),row("Earlier repayments",moneyUSD(v.total_prior_repaid_amount)),row("Prior recorded default",booleanText(v.prior_default_flag)),row("Prior payment interruption",booleanText(v.prior_payment_interruption_flag)),
   row("Evidence cutoff",term(s[17]))
  ])));
 }
 function capacity(d,a,ix){
  const v=d.app;
  const sales=first(v,"avg_daily_eligible_sales_30d"),rr=first(v,"requested_remittance_rate"),total=first(v,"requested_total_repayment_amount"), horizon=first(v,"requested_horizon_days");
  const rateLeg=sales!=null&&rr!=null?Math.round(sales*rr*100)/100:null,horizonLeg=total!=null&&horizon>0?Math.round(total/horizon*100)/100:null;
  const daily=first(v,"requested_daily_remittance_amount","requested_assessed_daily_remittance");
  const principal=a[5]==null?null:a[5]/100;
  const fee=total!=null&&principal!=null?Math.round((total-principal)*100)/100:null;
  let p=fee==null?"The business requested "+money(a[5])+".":("For "+money(a[5])+" in financing, the business would repay "+moneyUSD(total)+", including a "+moneyUSD(fee)+" finance charge.");
  if(rateLeg!=null&&horizonLeg!=null)p+=" Its "+rate(rr)+" share of daily sales came to "+moneyUSD(rateLeg)+". To finish in "+num(horizon)+" days it would need to pay "+moneyUSD(horizonLeg)+" per day. The lender tested the larger payment.";
  else if(sales==null)p+=" The missing sales evidence prevents a complete sales-based payment calculation.";
  const capacityResult=v.sales_linked_payment_coverage_ratio!=null?" Projected operating cash covered the daily obligations "+ratio(v.sales_linked_payment_coverage_ratio)+".":"";
  return section(ix,1,text(p+capacityResult)+details("Requested payment, cash left and coverage",table([
   row("Requested capacity result",words(v.capacity_gate_outcome)),row("Requested economics result",words(v.economics_gate_outcome)),
   row("Requested share of eligible sales",rate(rr)),row("Requested repayment multiple",ratio(first(v,"requested_payback_multiple"))),row("Requested time to collect",dated(horizon)),
   row("Assessed daily payment on the request",moneyUSD(daily)),row("Requested coverage",ratio(v.sales_linked_payment_coverage_ratio),"Modeled operating cash divided by total daily obligations"),row("Cash left each day after requested obligations",moneyUSD(v.residual_daily_operating_cash_flow)),row("Projected available cash after financing",moneyUSD(v.post_financing_liquidity_buffer_amount))
  ])));
 }
 function decisionAuthority(d,a,ix){
  const v=d.app,s=a[ix],out=s[0],code=term(s[5]);
  const standalone=first(v,"independent_outcome_code"),matched=first(v,"matched_baseline_outcome_code");
  const selectedAmount=s[6],review=out===2||out===3;
  let why="The recorded decision was "+short[out].toLowerCase()+" because "+reasonText(code)+".";
  if(ix===7&&a[8]&&standalone)why+=" Judged on its own, the stress record produced "+normalizedOutcome(standalone)+". The paired policy then applied the Baseline constraint"+(matched?" from "+normalizedOutcome(matched):"")+".";
  else if(code.includes("INSUFFICIENT_DECISION_EVIDENCE"))why+=" The engine could not score all the information it needed. An unavailable feature cannot establish poor repayment performance.";
  if(review)why+=" A person still had to decide whether to proceed.";
  const numbers=decisiveNumbers(d,a,ix);
  const cases={2:"offer sent for review",3:"request sent for review",0:"authorized terms",1:"authorized counteroffer"};
  const selected=selectedAmount==null?"No terms survived final governance.":("The "+(cases[out]||"selected terms")+" carried "+money(selectedAmount)+" at "+rate(s[7])+" of eligible sales over "+s[8]+" days.");
  return text(why)+(numbers?text(numbers):"")+text(selected)+details("Read the source decision and search record",text(term(s[14]))+text(term(s[15]))+text(term(s[16]))+table([
   row("Evaluated candidates in this scenario",num(s[12])),row("Recorded search completion",s[13]?"Complete":"No completed search"),row("Candidate feasibility",words(first(d.selected||d.closest||d.independent,"candidate_feasibility_status"))),
   row("Governing reason",code),row("Judgment conditions in source",term(s[5])===code?(first(v,"human_review_reason_codes")||"See recorded reasons above"):"Unavailable")
  ]));
 }
 function candidateComponent(d,kind){
  const v=d.app,fields=(d[kind]||{});
  return new Proxy(fields,{get(target,field){
   return first(target,field)??first(v,kind+"_"+field,kind==="selected"?"selected_"+field:null);
  }});
 }
 function feeBridge(d,a,ix,kind){
  const v=d.app,h=d.history,s=a[ix],cand=candidateComponent(d,kind);
  const req=kind==="requested",p=req?(a[5]==null?null:a[5]/100):(s[6]==null?null:s[6]/100);
  const total=req?first(v,"requested_total_repayment_amount"):(s[9]==null?null:s[9]/100);
  const horizon=req?first(v,"requested_horizon_days"):s[8];
  function stage(k,...keys){return first(cand,k,...keys)??(req?(first(v,k,...keys)??first(h,k,...keys)):null);}
  const gross=total!=null&&p!=null?Math.round((total-p)*100)/100:null;
  const loss=stage("schedule_adjusted_comparative_expected_loss_amount","comparative_expected_loss_amount");
  const recordedContribution=req?stage("risk_adjusted_contribution_amount"):s[11]==null?null:s[11]/100;
  const hRate=stage("hurdle_annual_return_rate")??first(d.selected,"hurdle_annual_return_rate")??first(d.closest,"hurdle_annual_return_rate")??first(v,"hurdle_annual_return_rate")??first(h,"hurdle_annual_return_rate");
  const heldTarget=req&&finite(recordedContribution)&&finite(v.economic_surplus_amount)?Math.round((recordedContribution-v.economic_surplus_amount)*100)/100:null;
  const target=req&&h.hurdle_required_contribution_amount!=null?h.hurdle_required_contribution_amount:heldTarget!=null?heldTarget:p!=null&&horizon>0&&hRate!=null?Math.round((p*hRate*horizon/365)*100)/100:null;
  const annual=req?stage("annualized_risk_adjusted_return_rate"):first(v,"selected_annualized_rar");
  const nonLoss=stage("total_non_loss_cost_amount"),capital=stage("risk_capital_charge_amount","synthetic_risk_capital_charge_amount");
  const grouped=finite(gross)&&finite(loss)&&finite(recordedContribution)?Math.round((gross-loss-recordedContribution)*100)/100:null;
  const summary=p==null?"There is no governed selected structure to price.":recordedContribution==null?"This record has no supported net contribution. Revenue may still be known before loss and risk are evaluated.":(req?"The request":"The selected structure")+" contributed "+moneyUSD(recordedContribution)+" in the model"+(target!=null?" against "+moneyUSD(target)+" required over "+horizon+" days, "+moneyUSD(Math.abs(recordedContribution-target))+(recordedContribution>=target?" above":" below")+" the hurdle.":".");
  const rows=[row("Principal advanced or proposed",moneyUSD(p)),row("Contractual repayment",moneyUSD(total)),row("Gross finance revenue",moneyUSD(gross),"Repayment less principal")];
  if(nonLoss!=null)rows.push(row("Less non-loss costs",moneyUSD(nonLoss),"Processing, acquisition, funding, servicing and operations"));
  rows.push(row("Less modeled comparative loss",moneyUSD(loss)));
  if(nonLoss!=null&&capital==null&&grouped!=null)rows.push(row("Remaining capital / governance adjustment",moneyUSD(grouped-nonLoss),"Difference after recorded costs and loss; no separate capital-charge field in this source"));
  if(capital!=null)rows.push(row("Less synthetic capital charge",moneyUSD(capital)));
  if(nonLoss==null&&capital==null&&grouped!=null)rows.push(row("Other net deductions, combined",moneyUSD(grouped),"Reconciled remainder after modeled loss; individual costs unavailable in this candidate record"));
  rows.push(row("Risk-adjusted contribution",moneyUSD(recordedContribution)),row("Required contribution over this horizon",moneyUSD(target),hRate==null?(heldTarget!=null?"Contribution less the recorded economic surplus":"Resolved annual hurdle unavailable"):rate(hRate)+" annual × principal × days / 365"),row("Modeled annualized return",rate(annual)));
  return {html:text(summary)+table(rows),summary,loss,contribution:recordedContribution,target};
 }
 function lossBridge(d,a,ix,kind){
  const v=d.app,h=d.history,cand=candidateComponent(d,kind),req=kind==="requested";
  function g(...keys){return first(cand,...keys)??(req?(first(v,...keys)??first(h,...keys)):null);}
  let proxy=g("synthetic_merchant_risk_proxy","synthetic_risk_proxy");
  const score=g("integrated_risk_score");
  const inferred=!req&&proxy==null&&score!=null;
  if(inferred)proxy=score/100;
  const exposure=g("path_weighted_ead_amount"),lgd=g("lgd_input_rate"),loss=g("schedule_adjusted_comparative_expected_loss_amount","comparative_expected_loss_amount");
  const rateLoss=g("schedule_adjusted_comparative_loss_rate","comparative_loss_rate")??(!req?a[ix][19]:null);
  const out=loss==null?"The modeled loss is unavailable for this structure. A blank supplies no dollar-loss estimate.":("The model reports "+moneyUSD(loss)+" in comparative loss"+(rateLoss!=null?", "+rate(rateLoss)+" of contractual repayment.":"."));
  let calc="";if(proxy!=null&&exposure!=null&&lgd!=null){
   const raw=exposure*proxy*lgd;
   calc="Multiplying "+moneyUSD(exposure)+" of exposure by a "+rate(proxy)+" synthetic risk proxy and "+rate(lgd)+" loss severity gives approximately "+moneyUSD(raw)+".";
   if(loss!=null&&Math.abs(loss-raw)>0.02)calc+=" The stored governed loss is "+moneyUSD(loss)+"; the multiplication is the component calculation before any governance differences.";
  }
  return text(out)+(calc?text(calc):"")+table([
   row("Exposure weighted over the repayment path",moneyUSD(exposure)),row("Synthetic risk proxy",rate(proxy),inferred?"Derived from the recorded integrated risk score / 100":"Synthetic input to compare cases"),
   row("Loss severity if a modeled event occurs",rate(lgd)),row("Recorded integrated risk score",decimal(score,5)),row("Evidence status for this loss",words(g("loss_evidence_status"))),
   row("Modeled loss rate",rate(rateLoss),"Denominator: total contractual repayment")
  ]);
 }
 const gateLabels={
  R1_EVIDENCE_AVAILABILITY:"Usable critical evidence",R1_HARD_POLICY_STOP:"Non-remediable policy stop",HUMAN_JUDGMENT:"Human review",R1_PROCESSOR_CONTINUITY:"Processor continuity",
  R1_MIN_COUNTEROFFER_RATIO:"Share of the request offered",R1_SUPPORTED_HORIZON:"Permitted collection horizon",R1_TOTAL_REPAYMENT_GUARDRAIL:"Increase in total repayment",
  R1_CAPACITY_COMPOSITE:"Capacity grade",R1_CAPACITY_COVERAGE:"Cash-flow coverage",R1_CAPACITY_OBLIGATION_BURDEN:"Obligations as a share of sales",R1_CAPACITY_RESIDUAL_CASH_FLOW:"Daily cash left after obligations",
  R1_CAPACITY_LIQUIDITY_BUFFER:"Post-financing cash buffer",R1_CAPACITY_STACKING:"Obligation stacking",R1_RESILIENCE:"Operating resilience tier",R1_INTEGRATED_RISK:"Integrated risk tier",R1_ECONOMICS:"Modeled annualized return"
 };
 function valueForGate(g,x){
  if(x==null||x==="")return "Not specified";if(!finite(x))return words(x);
  switch(g.gate_code){
  case "R1_CAPACITY_COVERAGE":return ratio(x);
  case "R1_CAPACITY_OBLIGATION_BURDEN":case "R1_MIN_COUNTEROFFER_RATIO": case "R1_ECONOMICS":case "R1_TOTAL_REPAYMENT_GUARDRAIL":return rate(x);
  case "R1_CAPACITY_LIQUIDITY_BUFFER":case "R1_SUPPORTED_HORIZON":return dated(x);
  case "R1_CAPACITY_RESIDUAL_CASH_FLOW":return moneyUSD(x);
  default:return decimal(x,5);
  }
 }
 function gatePhrase(g){
  const name=gateLabels[g.gate_code]||words(g.gate_code);
  return name+" was "+valueForGate(g,g.observed_value)+"; the strict threshold was "+valueForGate(g,g.strict_threshold)+(g.review_threshold!=null?" and the review threshold was "+valueForGate(g,g.review_threshold):"")+".";
 }
 function decisiveNumbers(d,a,ix){
  const v=d.app,rr=d.gates,sourceReason=term(a[ix][5]);
  if(sourceReason.includes("MATCHED_BASELINE_ROUTE"))return "The stress evidence on its own points to "+normalizedOutcome(v.independent_outcome_code)+". The paired outcome uses the matched Baseline decision; this scenario evaluated "+num(a[ix][12])+" candidates.";
  if(sourceReason.includes("INSUFFICIENT_DECISION_EVIDENCE"))return "The sales record contains "+num(a[ix][1])+" usable days against "+num(a[ix][2])+" required, including "+num(a[ix][3])+" outage days. "+num(a[ix][12])+" candidates were evaluated in this scenario.";
  if(sourceReason.includes("HARD_POLICY_STOP"))return "A policy stop took precedence. The source allowed no offer to bypass it. The scenario evaluated "+num(a[ix][12])+" candidates.";
  if(sourceReason.includes("NO_EXACT_STRESS"))return "The independent stress assessment found "+normalizedOutcome(v.independent_outcome_code)+". None of the "+num(a[ix][12])+" evaluated candidates also met the matched Baseline term requirements.";
  if(sourceReason.includes("RESELECTED")&&d.independent&&d.selected)return "Two different evaluated structures competed under stress. The independently preferred "+moneyUSD(d.independent.funded_amount)+" structure used "+rate(d.independent.remittance_rate)+" of sales and a "+ratio(d.independent.payback_multiple)+" repayment multiple. The final terms used "+rate(d.selected.remittance_rate)+" and "+ratio(d.selected.payback_multiple)+" after the Baseline term constraint.";
  const proof=v.binding_constraint_distribution;let freq={};try{freq=typeof proof==="string"?JSON.parse(proof):proof||{};}catch(e){}
  if(sourceReason.includes("NO_FEASIBLE_CANDIDATE")&&Object.keys(freq).length===1){const reason=Object.keys(freq)[0];return "All "+num(a[ix][12])+" evaluated candidates failed the "+words(reason).toLowerCase()+" requirement. "+(reason==="ECONOMICS"?"None reached the lender’s required modeled return.":"No candidate satisfied the full policy.");}
  const relevant=["R1_CAPACITY_LIQUIDITY_BUFFER","R1_CAPACITY_COVERAGE","R1_RESILIENCE","R1_INTEGRATED_RISK","R1_ECONOMICS","R1_CAPACITY_OBLIGATION_BURDEN"];
  const gates=rr.filter(g=>relevant.includes(g.gate_code)&&/REVIEW|FAIL/.test(g.gate_status)&&finite(g.observed_value)&&finite(g.strict_threshold));
  gates.sort((x,y)=>(x.gate_status==="FAIL"?0:1)-(y.gate_status==="FAIL"?0:1)||relevant.indexOf(x.gate_code)-relevant.indexOf(y.gate_code));
  if(gates.length){const kind=d.selected?"On the selected terms":d.closest?"On the closest evaluated candidate":"On the independently evaluated candidate";
   return kind+", "+gates.slice(0,2).map(g=>(gateLabels[g.gate_code]||g.gate_code).toLowerCase()+" was "+valueForGate(g,g.observed_value)+" against a strict "+valueForGate(g,g.strict_threshold)+(g.gate_code==="R1_RESILIENCE"||g.gate_code==="R1_INTEGRATED_RISK"?" maximum":" threshold")).join("; ")+".";
  }
  if(a[ix][0]<2&&d.selected){const c=d.selected;return "The selected terms had "+ratio(c.payment_coverage_ratio)+" payment coverage, "+dated(c.post_financing_buffer_days)+" of projected cash buffer, and "+rate(c.annualized_risk_adjusted_return_rate)+" modeled annualized return against the "+rate(c.hurdle_annual_return_rate)+" return requirement.";}
  return "";
 }
 function witnessText(d){
  const w=d.witness;if(!w)return "";
  const contributed=w.risk_adjusted_contribution_amount,termDays=w.horizon_days,amount=w.funded_amount,hurdle=w.hurdle_annual_return_rate,coverage=w.payment_coverage_ratio;
  if(![contributed,termDays,amount,hurdle,coverage].every(finite))return "";
  const required=Math.round(amount*hurdle*termDays/365*100)/100;
  return "One "+moneyUSD(amount)+" candidate passed the merchant capacity test at "+ratio(coverage)+" coverage. Its modeled contribution was "+moneyUSD(contributed)+" against "+moneyUSD(required)+" required over "+termDays+" days at the "+rate(hurdle)+" annual hurdle. This candidate failed only the lender economics test.";
 }
 function gateTests(d,a,ix){
  const appGate=d.gates.filter(g=>String(g.scope).toLowerCase().includes("app")),candidateGate=d.gates.filter(g=>!appGate.includes(g));
  const nearest=d.closest,ind=d.independent,sel=d.selected,candidate=sel||nearest||ind;
  let p=candidate?(sel?"Selected":nearest?"Closest evaluated":"Independently preferred")+" candidate: "+moneyUSD(candidate.funded_amount)+", "+rate(candidate.remittance_rate)+" of sales, "+dated(candidate.horizon_days)+".":(d.app.proof_class==="MATCHED_BASELINE_NO_FEASIBLE_ROUTE_FLOOR"?"The stress decision inherited the matched Baseline outcome. The failed candidate proof belongs to Baseline.":"The workbook has no selected or representative evaluated candidate in this scenario.");
  const checks=candidateGate.filter(g=>["R1_CAPACITY_COVERAGE","R1_CAPACITY_LIQUIDITY_BUFFER","R1_CAPACITY_OBLIGATION_BURDEN","R1_ECONOMICS"].includes(g.gate_code));
  const tableFor=gs=>'<div class="receipt-scroll"><table class="gate-table"><thead><tr><th>Test</th><th>Observed</th><th>Strict</th><th>Review</th><th>Result</th></tr></thead><tbody>'+gs.map(g=>'<tr><th scope=row>'+esc(gateLabels[g.gate_code]||words(g.gate_code))+'</th><td>'+esc(valueForGate(g,g.observed_value))+'</td><td>'+esc(valueForGate(g,g.strict_threshold))+'</td><td>'+esc(valueForGate(g,g.review_threshold))+'</td><td>'+esc(words(g.gate_status))+'</td></tr>').join("")+'</tbody></table></div>';
  const failed=checks.find(g=>g.gate_status==="FAIL")||checks.find(g=>/REVIEW|BLOCK/.test(g.gate_status));
  const authority=first(d.app,"binding_policy_gate_codes");
  const note=failed?text(gatePhrase(failed)):"";
  let proof="";
  if(d.app.proof_class){
   const inherited=String(d.app.proof_class).includes("MATCHED_BASELINE");let counts="";
   if(d.app.binding_constraint_distribution){try{counts=Object.entries(JSON.parse(d.app.binding_constraint_distribution)).map(([k,v])=>words(k)+" "+v).join(", ");}catch(e){counts=words(d.app.binding_constraint_distribution);}}
   proof=text("Proof class: "+words(d.app.proof_class)+". "+(inherited?"The archive points back to Baseline’s search. ":"")+(counts?"Recorded counts of failed checks: "+counts+". Several checks can fail on one candidate.":""));
  }
  const witness=witnessText(d);
  const representative=text(p)+note+(checks.length?tableFor(checks):"");
  return section(ix,2,decisionAuthority(d,a,ix)+ruleResult(a,ix)+(witness?text(witness):"")+
   details("Inspect the representative offer and its cutoffs",representative)+
   details("All retained gate tests and source reasons",(appGate.length?"<h5>Application gates</h5>"+tableFor(appGate):"")+(candidateGate.length?"<h5>Representative offer gates</h5>"+tableFor(candidateGate):"")+proof+
    text("Final governing gates: "+(authority||"unavailable")+". The strict and review columns show the policy thresholds recorded on each test.")));
 }
 function historicalDetail(d){
  const h=d.history;if(!Object.keys(h).length)return "";
  const keys=["operating_resilience_risk_score","capacity_burden_risk_score","liquidity_risk_score","source_confidence_risk_score","verification_fraud_risk_score","processor_continuity_risk_score","industry_relationship_risk_score"];
  const labels=["Operating resilience","Payment capacity","Liquidity","Confidence in the source","Verification and fraud","Processor continuity","Industry and relationship"];
  const weights=d.riskWeights;const weighted=keys.map((k,i)=>[labels[i],h[k],weights[i]]);
  const ranks=weighted.filter(t=>finite(t[1])).sort((a,b)=>b[1]*b[2]-a[1]*a[2]);
  const lead=ranks.length?"The largest observed weighted inputs were "+ranks.slice(0,2).map(t=>t[0].toLowerCase()+" ("+decimal(t[1]*t[2],3)+" points)").join(" and ")+".":"The source withheld the integrated score because the required inputs were incomplete.";
  const risk=table(weighted.map(t=>row(t[0],decimal(t[1],3),rate(t[2])+" policy weight")));
  const loss=table([row("Industry baseline loss severity",rate(h.industry_lgd_baseline_rate)),row("Scenario add-on",rate(h.scenario_lgd_addon_rate)),row("Collateral recovery credit",rate(h.collateral_recovery_credit_rate)),row("Guarantee recovery credit",rate(h.guarantee_recovery_credit_rate)),row("Recovery basis",words(h.recovery_basis_code)),row("Final loss severity",rate(h.lgd_input_rate))]);
  return details("Original request: seven risk factors and recovery assumptions",text(lead)+risk+text("Recovery is limited to the credit supported in this case. Here are the recorded inputs used to establish the original request’s loss severity.")+loss);
 }
 function costDetail(d){const h=d.history;if(!Object.keys(h).length)return "";
  return details("Original request: five cost components",table([["Processing","processor_payment_cost_amount"],["Acquisition partner","partner_acquisition_cost_amount"],["Cost of funding","funding_cost_amount"],["Servicing","servicing_cost_amount"],["Operations","operating_cost_amount"]].map(([l,k])=>row(l,moneyUSD(h[k])))));
 }
 function economics(d,a,ix){
  const request=feeBridge(d,a,ix,"requested"),selected=feeBridge(d,a,ix,"selected"),s=a[ix];
  const smaller=s[6]!=null&&s[6]!==a[5];
  const statement=s[6]!=null?selected.summary:request.summary;
  return section(ix,4,text(statement)+
   details("Original request · revenue, costs and hurdle",request.html+costDetail(d))+
   (s[6]!=null?details((smaller?"Resized":"Selected")+" terms · revenue, costs and hurdle",selected.html):""));
 }
 function risk(d,a,ix){
  const req=d.app,s=a[ix],initial=req.schedule_adjusted_comparative_expected_loss_amount,cand=d.selected;
  const selectedLoss=first(cand,"schedule_adjusted_comparative_expected_loss_amount"),changed=s[6]!=null&&s[6]!==a[5];
  const p=initial==null?"Loss on the original request could not be measured from the available evidence.":"The original request carried "+moneyUSD(initial)+" of modeled loss"+(req.schedule_adjusted_comparative_loss_rate!=null?", or "+rate(req.schedule_adjusted_comparative_loss_rate)+" of the contractual repayment.":".");
  const exposure=req.path_weighted_ead_amount;
  const basis=exposure==null?"":" Across stages of repayment the model used "+moneyUSD(exposure)+" as the amount exposed.";
  return section(ix,3,text(p+basis+(changed&&selectedLoss!=null?" After resizing, the model assigned "+moneyUSD(selectedLoss)+" of loss to the selected terms.":""))+
   details("Original request · exposure, risk and loss severity",lossBridge(d,a,ix,"requested")+historicalDetail(d))+
   (s[6]!=null?details("Selected terms · recomputed loss",lossBridge(d,a,ix,"selected")):"")+
   '<p class="footnote">The synthetic risk proxy compares merchants. The model has no observed default rate or realized loss for this request.</p>');
 }
 function card(study,a,ix){
  const d=read(study,a,ix),side=ix===6?"Baseline":"Recession Energy";
  const route=ix===6?"baseline":"stress";
  const index='<details class="question-index"><summary>Jump to a question</summary><ul>'+
   questions.map(([slug,title])=>'<li>'+storyLink(route+"-"+slug,title)+'</li>').join("")+'</ul></details>';
  const next=ix===6?storyLink("stress","Read the Recession Energy decision"):storyLink("comparison","Compare the two decisions");
  return '<article class="decision-card detailed scenario-story" id="receipt-'+route+'" tabindex="-1" aria-label="'+side+' decision"><p class="eyebrow">'+side+' decision</p><h3>'+esc(decision(a,ix))+'</h3>'+index+profile(d,a,ix)+capacity(d,a,ix)+gateTests(d,a,ix)+risk(d,a,ix)+economics(d,a,ix)+'<div class="story-next">'+next+'</div></article>';
 }
 function comparison(study,a){
  const b=read(study,a,6),s=read(study,a,7),B=b.app,S=s.app,m=a[7];
  const positive=(v0,v1,format)=>format(v0)+" in Baseline and "+format(v1)+" under stress";
  let lead="";
  if(b.app.avg_daily_eligible_sales_30d!=null&&s.app.avg_daily_eligible_sales_30d!=null)lead="The same business applied for "+money(a[5])+" in each scenario. Eligible sales averaged "+positive(B.avg_daily_eligible_sales_30d,S.avg_daily_eligible_sales_30d,moneyUSD)+" per day.";
  else lead="The same business applied for "+money(a[5])+" in each scenario. Usable sales days were "+a[6][1]+" of "+a[6][2]+" in Baseline and "+m[1]+" of "+m[2]+" under stress. "+(B.avg_daily_eligible_sales_30d==null&&S.avg_daily_eligible_sales_30d==null?"Neither scenario produced an eligible daily sales estimate.":(S.avg_daily_eligible_sales_30d==null?"The stress sales estimate was unavailable.":"The Baseline sales estimate was unavailable."));
  const base=normalizedOutcome(B.governed_final_outcome_code),stress=normalizedOutcome(S.governed_final_outcome_code),sr=reasonText(term(m[5]));
  const paired="Baseline returned "+base+". Recession Energy returned "+stress+"; "+sr+".";
  const additional=decisiveNumbers(s,a,7);
  const compare="Requested capacity: "+words(B.capacity_gate_outcome)+" → "+words(S.capacity_gate_outcome)+". Requested economics: "+words(B.economics_gate_outcome)+" → "+words(S.economics_gate_outcome)+".";
  const loss=(finite(B.schedule_adjusted_comparative_expected_loss_amount)&&finite(S.schedule_adjusted_comparative_expected_loss_amount))?" On the same request, modeled loss was "+positive(B.schedule_adjusted_comparative_expected_loss_amount,S.schedule_adjusted_comparative_expected_loss_amount,moneyUSD)+".":"";
  const burden=(finite(B.sales_linked_payment_coverage_ratio)&&finite(S.sales_linked_payment_coverage_ratio))?" Requested payment coverage was "+ratio(B.sales_linked_payment_coverage_ratio)+" and "+ratio(S.sales_linked_payment_coverage_ratio)+", respectively.":"";
  return '<div class="receipt-intro"><p class="eyebrow">Baseline and Recession Energy</p><h3>What changed for this merchant?</h3>'+text(lead)+text(compare+burden+loss)+text(paired)+(additional?text(additional):"")+(S.proof_class==="INDEPENDENT_COMPLETE_SEARCH"&&witnessText(s)?text(witnessText(s)):"")+'</div>'+(window.msbfLossBridge?.(B,S)||'');
 }
 return {ensure,ready,failed,comparison,card};
})();
