'use strict';
const boundaryMeaning='An account qualifies when a retained structure is within 3 cash-buffer days, 0.10× coverage or 2 percentage points of the strict return hurdle.';
const gateNames={R1_CAPACITY_LIQUIDITY_BUFFER:'Projected cash buffer',R1_CAPACITY_COVERAGE:'Payment coverage',R1_CAPACITY_OBLIGATION_BURDEN:'Daily obligations / eligible sales',R1_CAPACITY_RESIDUAL_CASH_FLOW:'Residual daily operating cash',R1_CAPACITY_STACKING:'Existing obligation count',R1_ECONOMICS:'Annualized risk-adjusted return',R1_RESILIENCE:'Operating resilience tier',R1_INTEGRATED_RISK:'Integrated risk tier',R1_MIN_COUNTEROFFER_RATIO:'Candidate share of request',R1_TOTAL_REPAYMENT_GUARDRAIL:'Repayment increase vs reference',R1_SUPPORTED_HORIZON:'Collection horizon',R1_EVIDENCE_AVAILABILITY:'Decision evidence',R1_HARD_POLICY_STOP:'Non-remediable policy stop',R1_PROCESSOR_CONTINUITY:'Processor continuity'};
const reasonMap={SUPPORTED_STRUCTURE:'the requested structure met the strict tests',HARD_POLICY_STOP:'a non-remediable policy stop',INSUFFICIENT_DECISION_EVIDENCE:'insufficient evidence to complete underwriting',NO_FEASIBLE_CANDIDATE_AFTER_COMPLETE_SEARCH:'no feasible structure after the completed search',CAPACITY_REVIEW_FRONTIER:'merchant capacity in the review band',RESILIENCE_REVIEW_FRONTIER:'operating resilience in the review band',MEDIUM_DATA_CONFIDENCE:'medium confidence in the evidence',TOTAL_REPAYMENT_REVIEW_ONLY:'a repayment change requiring review',EXACT_STRESS_CANDIDATE_RESELECTED_UNDER_BASELINE_TERM_FLOOR:'stress terms reselected against the matched Baseline terms',MATCHED_BASELINE_ROUTE_NONIMPROVEMENT:'the matched Baseline restriction on the final route',ECONOMIC_REVIEW_FRONTIER:'lender economics in the review band',RISK_REVIEW_FRONTIER:'integrated risk in the review band'};
const prettyReason=s=>s?String(s).split('|').map(k=>reasonMap[k]??human(k).toLowerCase()).join(' and '):NA;
const statN=(s,k)=>s[k]?.[1]??0;
const total=(s,k)=>s[k]?.[0]??0;
const mean=(s,k)=>statN(s,k)?total(s,k)/statN(s,k):null;
const covered=(s,k,f,den)=>!statN(s,k)?'No measured records':f(mean(s,k))+' ('+fmt(statN(s,k))+' of '+fmt(den)+')';
const gatesFor=s=>s.gates.filter(g=>g.scope===(s.candidates.selected?'selected':s.candidates.closest?'closest':'independent'));
const testFor=(s,name)=>gatesFor(s).find(g=>g.gate_code===name);
const choice=s=>s.candidates.selected??s.candidates.closest??s.candidates.independent;
const choiceRole=s=>s.candidates.selected?(s.funded?'Booked structure':'Selected for review'):s.candidates.closest?'Closest evaluated structure':s.candidates.independent?'Independently preferred structure':'No priced candidate retained';
const fvalue=(gate,v)=>{if(v==null)return '—';if(!finite(v))return esc(human(v));switch(gate){
 case 'R1_CAPACITY_LIQUIDITY_BUFFER': return dayCount(v);
 case 'R1_CAPACITY_COVERAGE':return rat(v,3);
 case 'R1_CAPACITY_RESIDUAL_CASH_FLOW':return usd(v);
 case 'R1_CAPACITY_OBLIGATION_BURDEN':case 'R1_MIN_COUNTEROFFER_RATIO':case 'R1_ECONOMICS':case 'R1_TOTAL_REPAYMENT_GUARDRAIL':return pct(v);
 default:return fmt(v,0);
}};
function near(r){return r.sides.some(s=>gatesFor(s).some(g=>finite(g.observed_value)&&finite(g.strict_threshold)&&Math.abs(g.observed_value-g.strict_threshold)<=({R1_CAPACITY_LIQUIDITY_BUFFER:3,R1_CAPACITY_COVERAGE:.10,R1_ECONOMICS:.02}[g.gate_code]??-1)))}
function explainCell(q,a,b){
 const [x,y]=q.side;const [reason,count]=sortedFreq(y.reason)[0];
 const sentence='The '+fmt(q.n)+' merchants in this transition requested '+compact(q.request)+'. The most frequent stress decision reason was '+prettyReason(reason)+' ('+fmt(count)+' of '+fmt(q.n)+').';
 return para(sentence)+comparison([tr('Mean original daily eligible sales',q.side.map(s=>covered(s,'sales',usd,q.n))),tr('Mean requested coverage',q.side.map(s=>covered(s,'coverage',rat,q.n))),tr('Any NSF event in the 30-day lookback',q.side.map(s=>covered(s,'nsfAny',v=>pct(v,1),q.n))),tr('Average modeled lender contribution on the request',q.side.map(s=>covered(s,'reqContribution',usd,q.n)))])+note('Parentheses give the number with a measured value out of the matched accounts. Both sides follow the same merchants; available observations can differ.');
}
function requestEconomics(s){
 const a=s.app,h=s.hist,c=choice(s)||{};
 const principal=a.requested_amount,days=a.requested_horizon_days,con=a.risk_adjusted_contribution_amount;
 const hurdle=h.hurdle_annual_return_rate??c.hurdle_annual_return_rate;
 const req=h.hurdle_required_contribution_amount??(finite(con)&&finite(a.economic_surplus_amount)?Math.round((con-a.economic_surplus_amount)*100)/100:null);
 const gross=a.gross_finance_revenue_amount??(finite(principal)&&finite(a.requested_total_repayment_amount)?a.requested_total_repayment_amount-principal:null);
 const capital=h.risk_capital_charge_amount;
 const loss=a.schedule_adjusted_comparative_expected_loss_amount;
 const reconciled=finite(con)&&finite(gross)&&finite(loss)&&finite(a.total_non_loss_cost_amount)?Math.round((gross-loss-a.total_non_loss_cost_amount-con)*100)/100:null;
 return {gross,loss,con,req,hurdle,days,principal,capital,rem:reconciled,margin:finite(req)&&finite(con)?con-req:null};
}
function gateSentence(s){
 const selected=choice(s),reason=prettyReason(s.binding);
 if(s.binding.includes('INSUFFICIENT_DECISION_EVIDENCE'))return 'The evidence gate stopped the request. The file had '+fmt(s.usable)+' of '+fmt(s.required)+' required usable sales observations. '+(s.app.avg_daily_eligible_sales_30d==null?'The eligible-sales estimate was withheld. ':'')+'The final route was '+routes[s.route].toLowerCase()+'.';
 if(s.binding==='HARD_POLICY_STOP')return 'A non-remediable policy or verification stop took precedence. The search evaluated '+fmt(s.count)+' structures. The recorded reason does not identify the underlying event.';
 if(s.binding.includes('MATCHED_BASELINE')&&!s.candidates.selected)return 'The final stress route inherited the matched Baseline restriction. Its independent result was '+human(s.app.independent_outcome_code).toLowerCase()+'. No independently priced stress booking followed.';
 if(s.binding.includes('RESELECTED')&&s.candidates.independent&&s.candidates.selected)return 'The original request received '+human(s.app.capacity_gate_outcome).toLowerCase()+' on capacity and '+human(s.app.economics_gate_outcome).toLowerCase()+' on economics. Stress alone favored '+usd(s.candidates.independent.funded_amount)+'. Matching the Baseline terms selected '+usd(s.terms[0])+' at '+pct(s.terms[1],4)+' of sales for '+s.terms[2]+' days.';
 const tests=gatesFor(s);const order=['R1_CAPACITY_LIQUIDITY_BUFFER','R1_RESILIENCE','R1_CAPACITY_COVERAGE','R1_ECONOMICS','R1_CAPACITY_OBLIGATION_BURDEN','R1_INTEGRATED_RISK','R1_CAPACITY_RESIDUAL_CASH_FLOW'];
 const failed=order.map(k=>tests.find(g=>g.gate_code===k&&/FAIL|REVIEW|BLOCK/.test(g.gate_status)&&finite(g.observed_value)&&finite(g.strict_threshold))).filter(Boolean);
 if(failed.length){
  const why=failed.slice(0,2).map(g=>{const below=g.comparison_operator.includes('>');return gateNames[g.gate_code].toLowerCase()+' was '+fvalue(g.gate_code,g.observed_value)+' against an approval '+(below?'minimum':'maximum')+' of '+fvalue(g.gate_code,g.strict_threshold)+(finite(g.review_threshold)&&g.review_threshold!==g.strict_threshold?' (review boundary '+fvalue(g.gate_code,g.review_threshold)+')':'')});
  return choiceRole(s)+' · '+(selected?usd(selected.funded_amount)+'. ':'')+why.join('. ')+'. '+(s.funded?'This scenario booked terms.':s.route===5?'The search examined '+fmt(s.count)+' structures and none received funding.':'These terms required review and no advance booked.');
 }
 if(s.funded&&selected){const cov=testFor(s,'R1_CAPACITY_COVERAGE'),buf=testFor(s,'R1_CAPACITY_LIQUIDITY_BUFFER');
  return 'Booked '+usd(s.terms[0])+' for '+usd(s.terms[3])+' of contractual repayment at '+pct(s.terms[1],4)+' of eligible sales over a '+fmt(s.terms[2])+'-day target.'+(cov&&buf?' Coverage was '+rat(cov.observed_value)+' against '+rat(cov.strict_threshold)+' required, and the '+dayCount(buf.observed_value)+' cash buffer cleared the '+dayCount(buf.strict_threshold)+' minimum.':'');
 }
 return 'The recorded reason was '+reason+'. '+fmt(s.count)+' proposed structures were evaluated. '+(s.terms[0]!=null?'The retained terms were '+usd(s.terms[0])+' at '+pct(s.terms[1],4)+' over '+fmt(s.terms[2])+' days. ':'')+(s.funded?'A booking followed.':'No advance booked.');
}
function drawAccount(r){
 const ss=r.sides,[x,y]=ss;const metrics=ss.map(requestEconomics);
 const fields=(arr)=>arr.map(([name,f,cl])=>tr(name,ss.map(f),cl));
 const hmoney=k=>s=>usd(s.hist[k]);const ap=(k,form=usd)=>s=>form(s.app[k]);const cf=(k,form=usd)=>s=>form(choice(s)?.[k]);
 const calc=(s,fn)=>fn(requestEconomics(s));
 const ev=ss.map(s=>s.feature.active);const sales=ss.map(s=>s.app.avg_daily_eligible_sales_30d);
 let lead=para('<strong>'+usd(r.request)+' requested'+(x.app.requested_use_of_proceeds?' for '+human(x.app.requested_use_of_proceeds).toLowerCase():'')+'.</strong> '+(sales.every(finite)?'The same merchant averaged '+usd(sales[0])+' in eligible sales per day in Baseline and '+usd(sales[1])+' under stress. ':'')+(ev.every(finite)?'Sales occurred on '+(ev[0]===ev[1]?fmt(ev[0])+' days in both 30-day windows':fmt(ev[0])+' Baseline days and '+fmt(ev[1])+' stress days')+'. ':'')+(ss.every(s=>finite(s.app.nsf_count_30d))?'The bank file recorded '+(x.app.nsf_count_30d===y.app.nsf_count_30d?fmt(x.app.nsf_count_30d)+' NSF events in each window':fmt(x.app.nsf_count_30d)+' and '+fmt(y.app.nsf_count_30d)+' NSF events, respectively')+'.':''));
 let bDecision=gateSentence(x),rDecision=gateSentence(y);
 if(bDecision===rDecision){
  lead+=para('<strong>Both economies.</strong> '+bDecision);
 }else{
  const shared=bDecision.match(/^Booked .*?-day target\./)?.[0];
  if(shared && rDecision.startsWith(shared)){
   lead+=para('<strong>Both economies.</strong> '+shared);
   bDecision=bDecision.slice(shared.length).trim();rDecision=rDecision.slice(shared.length).trim();
  }
  if(bDecision)lead+=para('<strong>Baseline.</strong> '+bDecision);
  if(rDecision)lead+=para('<strong>Recession Energy.</strong> '+rDecision);
 }
 if(metrics.every(e=>finite(e.con)&&finite(e.req))){
  let line='On the original request, modeled contribution moved from '+usd(metrics[0].con)+' to '+usd(metrics[1].con)+'. '+(metrics[0].req===metrics[1].req?'The lender required '+usd(metrics[0].req)+' in both economies':'The required contribution moved from '+usd(metrics[0].req)+' to '+usd(metrics[1].req))+', leaving margins of '+signed(metrics[0].margin,usd)+' and '+signed(metrics[1].margin,usd)+'.';
  const delta=metrics[1].con-metrics[0].con,ld=metrics[1].loss-metrics[0].loss;
  if(metrics.every(m=>finite(m.loss))&&Math.abs(delta+ld)<.025&&Math.abs(delta)>.02)line+=' The '+usd(Math.abs(ld))+' '+(ld>0?'increase':'decrease')+' in modeled loss accounts for the entire contribution change to rounding.';
  lead+=para(line);
 }
 const journey=postFunding(r);
 const w=ss.find(s=>s.witness?.funded_amount)?.witness;
 if(w){const target=w.funded_amount*w.hurdle_annual_return_rate*w.horizon_days/365;
  lead+=para('One evaluated alternative illustrates the economics. At '+usd(w.funded_amount)+', coverage reached '+rat(w.payment_coverage_ratio)+' and the merchant capacity gate passed. Its '+usd(w.risk_adjusted_contribution_amount)+' contribution missed the '+usd(target)+' lender hurdle by '+usd(target-w.risk_adjusted_contribution_amount)+'.');}
 lead+=para('<strong>After funding.</strong> '+journey+(ss.some(s=>s.funded)?' <a id="daily-chart-link" href="portfolio.html">Explore the daily chart ↓</a>':''));
 const source=window.MSBF_PORTFOLIO?.studies[r.study]?.caseSources[r.id];
 const context=fields([...(source?[['Acquisition source',()=>esc(source)]]:[]),['Origination channel',()=>raw(r.channel)],['Application date / evidence cutoff',s=>raw(s.app.application_date)+' / '+raw(s.app.as_of_date)],['Eligible sales per day · trailing 30 days',ap('avg_daily_eligible_sales_30d'),'keyrow'],['Days with sales / usable days / required days',s=>fmt(s.feature.active)+' / '+fmt(s.usable)+' / '+fmt(s.required)],['Observed zero-sales days / missing sales days',s=>fmt(s.feature.zero)+' / '+fmt(s.missing)],['NSF events in trailing 30 days',ap('nsf_count_30d',fmt)],['Average available bank balance',ap('average_available_balance_30d')],['Share of bank days with negative balance',ap('negative_balance_day_rate_30d',pct)],['Confidence / processor continuity',s=>human(s.app.data_confidence_tier)+' / '+human(s.app.processor_continuity_status)]]);
 const extra=fields([['Eligible sales per day · 7 days / 90 days',s=>usd(s.feature.avg_daily_eligible_sales_7d)+' / '+usd(s.feature.avg_daily_eligible_sales_90d)],['Sales volatility · coefficient of variation',s=>pct(s.feature.daily_sales_cv_30d)],['Minimum bank balance',s=>usd(s.feature.minimum_balance_30d)],['Deposits / eligible sales',s=>pct(s.feature.deposit_to_eligible_sales_rate_30d)],['POS-to-deposit reconciliation',s=>pct(s.feature.pos_deposit_reconciliation_rate_30d)],['Refund / chargeback rates',s=>pct(s.feature.refund_rate_30d)+' / '+pct(s.feature.chargeback_rate_30d)],['Risk verification / data completeness',s=>human(s.app.verification_disposition)+' / '+human(s.app.feature_completeness_status)],['Prior advances / completed',s=>fmt(s.app.prior_advance_count)+' / '+fmt(s.app.completed_advance_count)],['Existing obligation count / concentration',s=>fmt(s.app.stacking_depth)+' / '+pct(s.app.obligation_concentration_rate)]]);
 const prices=fields([['Original amount / contractual repayment',s=>usd(r.request)+' / '+usd(s.app.requested_total_repayment_amount)],['Requested share of sales / repayment factor',s=>pct(s.app.requested_remittance_rate,4)+' / '+rat(s.app.requested_payback_multiple,4)],['Original target / assessed daily remittance',s=>dayCount(s.app.requested_horizon_days)+' / '+usd(s.app.requested_daily_remittance_amount)],['Original coverage / residual operating cash per day',s=>rat(s.app.sales_linked_payment_coverage_ratio)+' / '+usd(s.app.residual_daily_operating_cash_flow)],['Original capacity / original lender economics',s=>human(s.app.capacity_gate_outcome)+' / '+human(s.app.economics_gate_outcome)],['Final decision',s=>routes[s.route],'keyrow'],['Recorded decision reason',s=>window.MSBFDecisionEvidence.reason(s.binding)],['Selected amount / sales share / horizon',s=>s.terms[0]!=null?usd(s.terms[0])+' / '+pct(s.terms[1],4)+' / '+dayCount(s.terms[2]):'No final structure'],['Booked principal / contractual repayment',s=>s.funded?usd(s.terms[0])+' / '+usd(s.terms[3]):'No booking'],['Number of evaluated structures',s=>fmt(s.count)]]);
 const returnRows=fields([['Contractual repayment less requested advance',s=>usd(s.app.requested_total_repayment_amount)+' − '+usd(r.request)+' = '+usd(requestEconomics(s).gross)],['Less processing, acquisition, funding, servicing and operations',ap('total_non_loss_cost_amount')],['Less modeled schedule-adjusted loss',ap('schedule_adjusted_comparative_expected_loss_amount')],['Less capital charge / reconciled other deduction',s=>{const m=requestEconomics(s);return finite(m.capital)?usd(m.capital)+' · recorded capital charge':finite(m.rem)?usd(m.rem)+' · residual after recorded costs and loss':NA}],['Risk-adjusted contribution',ap('risk_adjusted_contribution_amount'),'keyrow'],['Required contribution over the requested horizon',s=>usd(requestEconomics(s).req)],['Surplus / shortfall against requirement',s=>signed(requestEconomics(s).margin,usd),'keyrow'],['Annualized return / hurdle',s=>pct(s.app.annualized_risk_adjusted_return_rate)+' / '+pct(requestEconomics(s).hurdle)],['Original-request economics result',s=>human(s.app.economics_gate_outcome)]]);
 const risk=fields([['Integrated risk tier / score',s=>fmt(s.app.integrated_risk_tier)+' / '+fmt(s.app.integrated_risk_score,2)],['Synthetic risk proxy',ap('synthetic_merchant_risk_proxy',pct)],['Exposure weighted over the repayment path',ap('path_weighted_ead_amount')],['Recovery assumption / loss given default',s=>pct(s.app.recovery_rate_assumption)+' / '+pct(s.app.lgd_input_rate)],['Exposure × risk proxy × severity',s=>{const a=s.app;return [a.path_weighted_ead_amount,a.synthetic_merchant_risk_proxy,a.lgd_input_rate].every(finite)?usd(a.path_weighted_ead_amount)+' × '+pct(a.synthetic_merchant_risk_proxy,3)+' × '+pct(a.lgd_input_rate)+' ≈ '+usd(a.path_weighted_ead_amount*a.synthetic_merchant_risk_proxy*a.lgd_input_rate):NA}],['Recorded governed loss / contractual repayment',s=>usd(s.app.schedule_adjusted_comparative_expected_loss_amount)+' / '+pct(s.app.schedule_adjusted_comparative_loss_rate)],['Loss evidence',s=>human(s.app.loss_evidence_status)]]);
 const cost=fields([['Processing cost',hmoney('processor_payment_cost_amount')],['Partner acquisition',hmoney('partner_acquisition_cost_amount')],['Funding cost',hmoney('funding_cost_amount')],['Servicing cost',hmoney('servicing_cost_amount')],['Operating cost',hmoney('operating_cost_amount')]]);
 const choices=ss.map(choice);
 const terms=fields([['Terms used for the tests below',choiceRole],['Amount / contractual repayment',s=>choice(s)?usd(choice(s).funded_amount)+' / '+usd(choice(s).total_repayment_amount):'—'],['Sales share / factor / horizon',s=>choice(s)?pct(choice(s).remittance_rate,4)+' / '+rat(choice(s).payback_multiple,4)+' / '+dayCount(choice(s).horizon_days):'—'],['Share-based payment / daily amount needed to hit horizon',s=>usd(choice(s)?.rate_based_daily_remittance)+' / '+usd(choice(s)?.horizon_required_daily_repayment)],['Total daily obligations / residual daily cash',s=>usd(choice(s)?.total_daily_obligation_burden)+' / '+usd(choice(s)?.residual_daily_cash_flow)],['Modeled loss / risk-adjusted contribution',s=>usd(choice(s)?.schedule_adjusted_comparative_expected_loss_amount)+' / '+usd(choice(s)?.risk_adjusted_contribution_amount)],['Modeled contribution / term-specific hurdle',s=>{const c=choice(s);return c&&[c.funded_amount,c.hurdle_annual_return_rate,c.horizon_days].every(finite)?usd(c.risk_adjusted_contribution_amount)+' / '+usd(c.funded_amount*c.hurdle_annual_return_rate*c.horizon_days/365):'—'}]]);
 const codes=['R1_CAPACITY_LIQUIDITY_BUFFER','R1_CAPACITY_COVERAGE','R1_ECONOMICS','R1_RESILIENCE','R1_INTEGRATED_RISK','R1_CAPACITY_OBLIGATION_BURDEN','R1_CAPACITY_RESIDUAL_CASH_FLOW','R1_CAPACITY_STACKING','R1_MIN_COUNTEROFFER_RATIO','R1_TOTAL_REPAYMENT_GUARDRAIL','R1_SUPPORTED_HORIZON'];const mainGates=[],restGates=[];
 for(const [i,code] of codes.entries()){
  const gs=ss.map(s=>testFor(s,code));if(gs.every(g=>!g))continue;
  const parts=gs.map(g=>window.MSBFDecisionEvidence.gateCell(code,g));
  (i<5?mainGates:restGates).push(tr(gateNames[code],parts).replace('<tr','<tr data-policy-gate="'+code+'"'));
 }
 const appTests=ss.map(s=>s.gates.filter(g=>g.scope==='application'));const gateCodes=[...new Set(appTests.flat().map(g=>g.gate_code))];
 const appRows=gateCodes.map(k=>tr(gateNames[k]??human(k),appTests.map(gs=>{const g=gs.find(v=>v.gate_code===k);return g?raw(g.observed_value)+' · '+human(g.gate_status):'—'})));
 const evidenceBasis=[...new Set(ss.map(s=>s.feature.basis).filter(Boolean))];let proviso=evidenceBasis.length?'Sales-day source: '+evidenceBasis.join(' / ')+'.':'The recorded decision receipts give usable sales observations. The count of positive-sales days was not retained for these paths.';
 if(ss.some(s=>s.feature.active==null)&&ss.some(s=>s.feature.active!=null))proviso+=' The other economy has no verified positive-sales count.';
 const costPresent=ss.some(s=>finite(s.hist.funding_cost_amount));
 $('detail').innerHTML='<div class="kicker">'+studies[r.study]+' · '+r.product+'</div><h2>'+applicant(r.id)+' · '+routes[x.route]+' → '+routes[y.route]+'</h2>'+window.MSBFDecisionEvidence.toolbar()+'<div class="decision-lead">'+lead+'</div>'+
 window.MSBFDecisionEvidence.section('What the lender could see',comparison(context)+note(proviso+' A zero-sales day is observed. A missing day is a gap in evidence.')+more('Sales quality, deposits and prior financing',comparison(extra)),'evidence')+
 window.MSBFDecisionEvidence.section('What was requested, selected and booked?',comparison(prices),'request')+
 window.MSBFMerchantProof.caseDetail(window.MSBFMerchantProof.get(r.study,r.id),tr,markup=>comparison([markup]))+
 section('Why did this application’s requested return pass or fail?',note('Original requested structure. Required dollars use the annual hurdle over the requested financing horizon. The contractual premium covers costs, modeled loss and capital before any contribution remains.')+comparison(returnRows)+more('Trace the modeled loss to exposure, risk and recovery',comparison(risk)+note('The risk proxy is a synthetic model input. The recorded governed loss can incorporate scenario constraints.'))+(costPresent?more('Break out the operating costs of the original request',comparison(cost)):'') )+
 window.MSBFDecisionEvidence.section('Which underwriting limits governed the decision?',(choices.some(Boolean)?more('Inspect the tested structure and its economics',comparison(terms)):'')+(mainGates.length?comparison(mainGates,'Test on the representative structure'):note('There is no independently tested structure with numeric thresholds in this decision record.'))+(restGates.length?more('Other applicable term and capacity checks',comparison(restGates)):'')+(appRows.length?more('Application evidence and policy checks',comparison(appRows)):'') ,'underwriting')+
 '<section id="monitor" class="daychart" aria-label="Daily remittance and active monitoring"></section>'+note('Source: matched underwriting and booking receipts, as-of cash-flow snapshots where available, and the recorded daily servicing and bank ledgers. Dollar amounts and comparisons use displayed rounding.');
 monitorAccount(r);
}

function drawScopedMerchant(r){
 const receipt=window.MSBFMerchantProof.get(r.study,r.id);
 const records=window.MSBF_SCOPED_DECISIONS?.[r.study]?.[r.id];
 const compareRows=rows=>comparison([rows]);
 const routing=tr('Recorded decision',r.sides.map(s=>esc(routes[s.route])));
 const head='<div class="kicker">'+esc(studies[r.study])+' · '+esc(r.product)+' · '+esc(sourceFor(r))+'</div><h2>'+applicant(r.id)+' · '+esc(routes[r.sides[0].route])+' → '+esc(routes[r.sides[1].route])+'</h2>';
 let decisions=routing;
 if(records){
   decisions+=tr('Original request · capacity result',records.map(s=>esc(human(s.capacity))))
     +tr('Original request · payment coverage',records.map(s=>window.MSBFDecisionEvidence.value('R1_CAPACITY_COVERAGE',s.requestCoverage)))
     +tr('Original request · coverage cutoffs',records.map(()=> 'Not retained in this receipt'))
     +tr('Recorded review reason',records.map(s=>window.MSBFDecisionEvidence.reason(s.review)))
     +tr('Binding policy checks',records.map(s=>s.binding?esc(String(s.binding).split('|').map(x=>gateNames[x]||human(x.replace(/^R1_/,''))).join(' · ')):'None recorded'))
     +tr('Structures evaluated',records.map(s=>fmt(s.count)));
   if(records.some(s=>String(s.binding||'').includes('TOTAL_REPAYMENT_GUARDRAIL')))decisions+=tr('Total-repayment limit',records.map(()=> 'Not retained in this receipt'));
 }
 if(!receipt){$('detail').innerHTML=head+para(usd(r.request)+' requested.')+comparison([decisions]);return;}
 const ss=receipt.sides, proof=window.MSBFMerchantProof;
 const requested=proof.requestRows(ss,tr);
 const requests=tr('Financing revenue on requested terms',ss.map(s=>proof.amount(s.request.revenue)))
   +tr('Operating and financing costs',ss.map(s=>proof.amount(s.request.costs)))
   +tr('Modeled loss',ss.map(s=>proof.amount(s.request.loss)))
   +tr('Capital charge',ss.map(s=>proof.amount(s.request.capital)))
   +tr('Annualized return on original request',ss.map(s=>proof.rates(s.request.annualReturn)));
 const terms=tr('Selected advance',ss.map(s=>s.selected?proof.amount(s.selected.principal):'No selected structure'))
   +tr('Principal actually booked',ss.map(s=>s.booked?proof.amount(s.booked.principal):'No booking'));
 const payoff=tr('Contractual repayment',ss.map(s=>s.booked?proof.amount(s.booked.repayment):'—'))
   +tr('Target collection horizon',ss.map(s=>s.booked?dayCount(s.booked.term):'—'))
   +tr('Payoff day',ss.map((s,i)=>{
     if(!s.booked) return '—';
     const p=r.sides[i];
     if(!r.basisOnly&&p.hasPath) return p.payday?'Day '+p.payday:'Open at 120';
     return s.booked.payoffDay?'Day '+s.booked.payoffDay:s.booked.paid120?'Paid by day 120':'Open at 120';
   }))
   +tr('Receivable at day 120',ss.map(s=>s.booked?proof.amount(s.booked.balance120):'—'));
 const hasRunoff=ss.some(s=>Array.isArray(s.booked?.runoff));
 const balances=hasRunoff?more('Inspect the balance at booking and every 30 days',comparison([0,30,60,90,120].map((day,i)=>
   tr(day?'Day '+day:'At booking',ss.map(s=>s.booked?proof.amount(s.booked.runoff?.[i]):'—'))))):'';
 const images=originalJourneyLinks(r.study,r.id);
 $('detail').innerHTML=head+window.MSBFDecisionEvidence.toolbar()+para('<strong>'+usd(r.request)+' requested.</strong> '+esc(r.product)+' · '+esc(sourceFor(r))+'.')
   +window.MSBFDecisionEvidence.section('How did the request price and route?',compareRows(decisions+requested+terms)+more('Trace the original request economics',compareRows(requests)),'request')
   +window.MSBFBoundary.decisionReceipt(r)
   +proof.caseDetail(receipt,tr,compareRows)
   +'<section id="monitor"><h3>What remained at the end of servicing?</h3>'+compareRows(payoff)+balances+(images?sourceCaptureContext(r)+'<div class="report-links">'+images+'</div>':'')+'</section>';
}
