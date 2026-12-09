"use strict";
(() => {
  if (window.MSBFRC21Route?.active) return;
  const studyTitles = {
    local750: "Local DBeaver · 750 applications",
    take4: "Local GUI · 750 applications",
    aws750: "AWS GUI · 750 applications",
    aws2500: "AWS PowerShell · 2,500 applications",
    aws25000: "AWS GUI · 25,000 applications"
  };
  const routes = ["Approved as requested","Counteroffer authorized","Counteroffer review","Underwriting review","Evidence decline","No feasible structure","Policy hard stop"];
  const featured = {local750:749,take4:462,aws750:2,aws2500:479,aws25000:9886};
  const stories = {
    local750: ["Why did a profitable request go to review?", "A professional services firm asked for $17,700. Projected cash fell from 19.02 days to 7.11 under stress, below the 15-day automatic approval threshold. At the requested price, stress contribution was $876.18, or $90.59 above the required return. The cash buffer still required an underwriter.", "Under Baseline, the booked contract contributed $1,249.03 before an additional $42.19 in acquisition expense. Stress booked no advance and still incurred $56.25 on the application."],
    take4: ["What happens when the final payment is smaller than the sales share?", "Both economies booked $146,600 with $184,463.41 due over a 90-day target. On Baseline day 111, eligible sales supported about $3,030 of remittance. Only $1,486.49 remained, so collections stopped at that amount.", "Baseline closed on day 111. The stress path still owed $3,743.44 on day 120 and the servicing record recommended reviewing a temporary remittance adjustment."],
    aws750: ["How quickly can a 90-day advance pay off?", "A transportation business booked the same $9,300 advance in both economies. Its sales share of 10.4403% continued until it had paid $10,890.94. Both paths closed on day 16.", "The contract specifies the sales share and the total owed. Strong daily sales can retire the balance well before the 90-day target."],
    aws2500: ["What if the evidence for a counteroffer disappears?", "A professional services firm requested $72,900. Baseline had 30 usable days and booked a $67,100 counteroffer. The stress record had 28 of the required 30 days and routed to an evidence decline.", "On the one funded path, $31,966.43 remained at day 120. The application appears in both decision mixes. Only Baseline produced an advance to collect."],
    aws25000: ["How much can the lender earn on identical terms?", "A restaurant received $150,000 in each economy with the same $26,143.65 contractual premium. Modeled loss rose by $4,569.66 under stress. The expected surplus above the lender’s hurdle fell from $5,690.80 to $1,121.14.", "Baseline paid off on day 118. Under stress, $10,736.08 was still due on day 120. The projected surplus and the actual balance measure different parts of the financing decision."]
  };
  const $ = id => document.getElementById(id);
  const fmt = new Intl.NumberFormat("en-US");
  const moneyFormat = new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:2});
  const money = cents => Number.isFinite(cents) ? moneyFormat.format(cents / 100) : "—";
  const usd = dollars => Number.isFinite(dollars) ? moneyFormat.format(dollars) : "—";
  const whole = dollars => Number.isFinite(dollars) ? "$" + fmt.format(dollars) : "—";
  const pct = (a,b) => b ? (100*a/b).toFixed(1)+"%" : "—";
  const esc = v => String(v).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
  const tag = n => "M" + String(n).padStart(6,"0");
  const text = (id,value) => { $(id).textContent=value; };
  const navigation=window.MSBFStudyNav;
  const params=navigation.normalized(navigation.read().params);
  const ledger = window.MSBF_PORTFOLIO;
  if (!ledger || !ledger.studies) {
    text("campaign-verdict","The portfolio ledger could not be loaded. Open this overview from the fully extracted private review.");
    return;
  }
  const overviewKeys=new Set(["study","industry","source","reviewRoute","cell"]);
  const unknownKey=Array.from(params.keys()).find(key=>!overviewKeys.has(key)&&!/^utm_[a-z0-9_]+$|^(gclid|fbclid|msclkid|mc_cid|mc_eid)$/i.test(key));
  const problem=unknownKey?'The saved filter “'+unknownKey+'” is unrecognized on the Overview.':navigation.problem(params,ledger,false);
  if(problem){navigation.unavailable(problem);return;}
  const selection = {study:params.get("study")??"local750",industry:params.get("industry")||"",source:params.get("source")||""};
  let current;
  function options(el,items,all) {
    el.replaceChildren();
    if (all) el.add(new Option(all,""));
    items.forEach(([value,name])=>el.add(new Option(name,value)));
  }
  options($("overview-study"),Object.entries(studyTitles));
  function setScopeOptions() {
    const study=ledger.studies[selection.study];
    for(const [id,key,items,all] of [["overview-industry","industry",study.industries,"All industries"],["overview-source","source",study.sources,"All sources"]]) {
      options($(id),items.map(item=>[item,item]),all);
      if(!items.includes(selection[key])) selection[key]="";
      $(id).value=selection[key];
    }
    $("overview-study").value=selection.study;
  }
  function addSide(out,s) {
    for(const [key,value] of Object.entries(s)) {
      if(typeof value==="number") out[key]=(out[key] || 0)+value;
      else if(Array.isArray(value)) {
        if(!out[key]) out[key]=Array(value.length).fill(0);
        value.forEach((n,i)=>{out[key][i]+=n;});
      }
    }
  }
  function summarise() {
    const study=ledger.studies[selection.study];
    const empty=()=>Object.fromEntries(Object.entries(study.cells[0].sides[0]).map(([k,v])=>[k,Array.isArray(v)?Array(v.length).fill(0):typeof v==="number"?0:null]));
    const sides=[empty(),empty()], counts=[Array(7).fill(0),Array(7).fill(0)];
    let n=0, changed=0;
    for(const cell of study.cells) {
      if((selection.industry && cell.industry!==selection.industry)||(selection.source && cell.source!==selection.source)) continue;
      n+=cell.n;
      if(cell.from!==cell.to) changed+=cell.n;
      counts[0][cell.from]+=cell.n;counts[1][cell.to]+=cell.n;
      cell.sides.forEach((s,i)=>addSide(sides[i],s));
    }
    return {...selection,n,changed,sides,routes:counts,story:chooseCase(study),filtered:Boolean(selection.source||selection.industry)};
  }
  function chooseCase(study) {
    const candidates=(window.MSBF_CASE_PROFILES[selection.study]||[]).filter(c=>
      (!selection.industry||c.industry===selection.industry) &&
      (!selection.source||((study.caseSources||{})[c.id] || c.source)===selection.source));
    const chosen=candidates.find(c=>c.id===featured[selection.study]); if(chosen) return chosen;
    const illustrated=new Set((window.MSBF_ORIGINALS?.[selection.study]||[]).filter(i=>i.scope==="merchant").map(i=>i.merchant));
    function score(c) {
      const [b,r]=c.sides;
      const routeDifference=b.route!==r.route?8:0;
      const fundingDifference=b.funded!==r.funded?5:0;
      const paths=c.sides.filter(s=>s.hasPath).length;
      return routeDifference+fundingDifference+paths*2+(illustrated.has(c.id)?5:0)+(b.amount && r.amount && b.amount!==r.amount?4:0)+(b.balance>0 || r.balance>0?1:0);
    }
    return candidates.sort((a,b)=>score(b)-score(a)||a.id-b.id)[0]||null;
  }
  function annualReturn(s) {return s.principalDays ? (100*s.contribution*365/s.principalDays).toFixed(2)+"%" : "—";}
  function hurdle(s) {return s.principalDays ? (100*s.required*365/s.principalDays).toFixed(2)+"%" : "—";}
  function pricingMoneyTokens(v) {
    if(typeof v!=="string"||v.includes("money-amount")) return v;
    return v.replace(/(?:[−-]\s*)?\$[\d,]+(?:\.\d+)?/g,value=>'<bdi class="money-amount">'+value+'</bdi>');
  }
  function row(label,values,kind="") {
    return '<tr'+(kind?' class="'+kind+'"':'')+'><th scope="row">'+esc(label)+'</th>'+values.map(v=>'<td>'+pricingMoneyTokens(v)+'</td>').join("")+'</tr>';
  }
  const tableHead='<thead><tr><th scope="col">Measure</th><th scope="col">Baseline</th><th scope="col">Recession Energy</th></tr></thead>';
  function econRows(sides) {
    const specs=[["Booked principal","principal","total"],["Contractual repayment","repayment",""],["Contractual finance revenue","revenue","total"],["Less operating and financing costs","costs",""]];
    specs.push(["Less modeled loss","loss",""],["Less capital charge","capital",""]);
    if(sides.some(s=>s.adjustment)) specs.push(["Less reconciliation adjustment","adjustment",""]);
    specs.push(["Risk-adjusted contribution","contribution","total"],["Required return in dollars","required",""],["Surplus above hurdle","surplus","total"]);
    let rows=specs.map(([l,k,c])=>row(l,sides.map(s=>money(s[k])),c)+(k==="revenue"?row("Contractual premium per $100 advanced",sides.map(s=>s.principal?usd(100*s.revenue/s.principal):"No booked terms")):"")).join("");
    if(sides.every(s=>"principalDays" in s)) rows+=row("Annualized return / hurdle",sides.map(s=>s.principalDays?annualReturn(s)+" / "+hurdle(s):"No booked terms"));
    return rows;
  }
  function pairCount(n,d) {return fmt.format(n)+" / "+fmt.format(d)+'<small>'+(d?pct(n,d):'No funded advances')+'</small>';}
  function payRows(sides,short=false) {
    const rows=[];
    if(!short) rows.push(row("Funded advances",sides.map(s=>fmt.format(s.funded))));
    rows.push(row("Unpaid at contractual target / funded",sides.map(s=>pairCount(s.late,s.funded))));
    rows.push(row("Amount still due at contractual target",sides.map(s=>money(s.lateBalance))));
    rows.push(row("Collected through day 120",sides.map(s=>money(s.collected)),"total"));
    rows.push(row("Paid off by day 120 / funded",sides.map(s=>pairCount(s.paid120,s.funded))));
    rows.push(row("Unpaid with a past-horizon alert / funded",sides.map(s=>pairCount(s.alert120,s.funded))));
    rows.push(row("Receivables still due at day 120",sides.map(s=>money(s.balance120)),"total"));
    return rows.join("");
  }
  const pricing=window.MSBFPricing;
  const acquisitionSelection=v=>pricing.selection(window.MSBF_ACQUISITION,v);
  const acquisitionRows=(v,short=false)=>pricing.acquisitionRows(v,{row,money,count:n=>fmt.format(n)},short);
  function renderAcquisition(v) {
    const a=v.acquisition, complete=a&&a.n===v.n;
    $("acquisition-body").innerHTML=acquisitionRows(v,true);
    const componentRows=[
      ["Processing","processor"],["Partner acquisition on booked terms","acquisition"],["Funding","funding"],["Servicing","servicing"],["Operations","operations"]
    ].map(([label,k])=>row(label,v.sides.map(s=>money(s[k])))).join("");
    let detailed=componentRows;
    if(complete) {
      const amounts=(label,k)=>row(label,a.sides.map(s=>money(s[k])));
      detailed+=amounts("Directly attributable pre-application expense","directIncurredAll")
        +amounts("Internally allocated pre-application expense","allocatedIncurredAll")
        +amounts("Pre-application expense on funded contracts","incurredFunded")
        +amounts("Directly attributable to unfunded applications","unfundedDirect")
        +amounts("Internally allocated to unfunded applications","unfundedAllocated")
        +amounts("Conditional fees on selected booked principal","conditionalBooked")
        +row("Funded overlap · supported / policy-estimated / withheld",a.sides.map(s=>[s.supportedFundedN,s.estimatedFundedN,s.blockedFundedN].map(x=>fmt.format(x)).join(" / ")))
        +row("Overlap with the acquisition cost already deducted",a.sides.map(s=>money(s.overlapLow)));
    }
    $("pricing-components").innerHTML=detailed;
    text("campaign-acq-narrative","Campaign acquisition includes direct and internally allocated expenses on funded and unfunded applications. The funded adjustment credits acquisition already included in contract pricing.");
    text("campaign-acq-boundary",v.n?"Conservative basis throughout: supported and policy-estimated credits are retained. Withheld acquisition overlap receives zero credit.":"No applications match this selection.");
    text("campaign-acq-method","The credited overlap is the minimum supported by the recorded treatment. The resulting additional expense is charged in full.");
  }
  function campaignSentence(s,a,showEarnings) {
    if(!s.funded){
      if(!showEarnings) return "The booked portfolio has no principal or required return.";
      if(a.netLow<0)return "No advances booked. Acquisition on the evaluated applications leaves a modeled loss of "+money(-a.netLow)+".";
      return "No advances booked. Modeled contribution after acquisition is "+money(a.netLow)+".";
    }
    const verdict=a.surplusLow>0?"Cleared the hurdle by "+money(a.surplusLow):a.surplusLow<0?"Missed the hurdle by "+money(-a.surplusLow):"Met the hurdle exactly";
    const earnings=a.netLow<0?"a projected loss of "+money(-a.netLow):"projected contribution of "+money(a.netLow);
    return verdict+". Booked "+money(s.principal)+" across "+fmt.format(s.funded)+(s.funded===1?" advance":" advances")+(showEarnings?", with "+earnings+" after acquisition.":".");
  }
  function meetingReadout(v,q){
    if(!v.n)return {arms:[],driver:"No recorded applications match this selection. Choose another industry or acquisition source."};
    if(!q)return {arms:[],driver:"The recorded campaign pricing is unavailable for this selection."};
    const arms=v.sides.map((side,i)=>campaignSentence(side,v.acquisition.sides[i],i===0));
    const stress=v.sides[1], acquisition=v.acquisition.sides[1];
    const funded=stress.funded, paid=stress.paid120;
    const payoff=!funded?"No stress advances booked"
      :paid===funded?(funded===1?"The one stress advance paid off by day 120":"All "+fmt.format(funded)+" stress advances paid off by day 120")
      :fmt.format(paid)+" of "+fmt.format(funded)+" funded stress "+(funded===1?"advance":"advances")+" paid off by day 120";
    const earns=acquisition.netLow<0?"a "+money(-acquisition.netLow)+" loss":money(acquisition.netLow)+" in contribution";
    const joins=funded&&paid===funded&&acquisition.netLow<0?", yet the campaign projects ":". The stress campaign projects ";
    let driver=payoff+joins+earns+" after acquisition.";
    const unfunded=v.n-funded;
    if(acquisition.surplusLow<0&&unfunded&&acquisition.incurredUnfunded>0){
      driver+=" Acquisition expense of "+money(acquisition.incurredUnfunded)+" was allocated to "+fmt.format(unfunded)+" unfunded "+(unfunded===1?"application.":"applications.");
    }
    return {arms,driver};
  }
  function showOpening(v,q){
    const read=meetingReadout(v,q);
    // The opening case always includes both review queues. The detail and print
    // tables retain the reviewer-selected queue and its own conditional result.
    const all=v.n&&q?(q.key==="all"?q:window.MSBFReviewEconomics.summary(v,"all")):null;
    const scenarios=read.arms.map((sentence,i)=>{
      const side=i===0?"baseline":"stress";
      const narrative=window.MSBFReviewEconomics.conditionalNarrative(all.sides[i]);
      return '<p class="scenario-readout"><strong>'+["Baseline","Recession Energy"][i]+'</strong> '+pricingMoneyTokens(esc(sentence))+
        '<br><span data-review-scenario="'+side+'">'+pricingMoneyTokens(esc(narrative))+'</span></p>';
    });
    const takeaway='<p class="campaign-driver">'+pricingMoneyTokens(esc(read.driver))+'</p>';
    $("campaign-verdict").innerHTML=takeaway+scenarios.join("");
    return read;
  }
  function pathCounts(v){
    return v.routes.map(r=>{
      const authorized=r[0]+r[1],review=r[2]+r[3];
      return {authorized,review,total:authorized+review};
    });
  }
  function pathShare(n,total){return fmt.format(n)+(total?' ('+pct(n,total)+')':'');}
  function renderPaths(v){
    const paired=pathCounts(v);
    const specs=[['Authorized and booked','authorized'],['Additional review-only','review'],['Total supportable','total']];
    $('supportable-paths').tBodies[0].innerHTML=specs.map(([name,k])=>row(name,paired.map(s=>pathShare(s[k],v.n)),k==='total'?'total':'')).join('');
    text('path-basis',v.n?'Each share uses '+(v.n===1?'the one matched application':'all '+fmt.format(v.n)+' matched applications')+'. Total supportable includes authorized advances and applications with a review path. Funding a review case would require human authorization.':'No applications match this selection, so there is no percentage denominator.');
  }
  function printPaths(v){
    if(!v.n)return 'No applications match this selection.';
    const sides=pathCounts(v);
    return sides.map((s,i)=>(i?'Recession Energy':'Baseline')+' · '+pathShare(s.authorized,v.n)+' authorized + '+pathShare(s.review,v.n)+' review-only = '+pathShare(s.total,v.n)+' supportable.').join(' ')+' Review requires human authorization.';
  }
  function decisionRows(v,short=false) {
    const max=Math.max(1,...v.routes[0],...v.routes[1]);
    return routes.map((l,i)=>row(l,v.routes.map(r=>fmt.format(r[i])+(short?"":'<i aria-hidden="true" style="width:'+r[i]/max*100+'%"></i>')))).join("")+row("Applications", [fmt.format(v.n),fmt.format(v.n)],"total");
  }
  function caseReading(v) {
    const c=v.story;
    if(!c) return ["Which merchant illustrates this selection?",v.n?"No detailed merchant is retained for this selection.":"No application matched this combination of filters.",""];
    if(c.id===featured[v.study]) return stories[v.study];
    const [b,r]=c.sides;
    const request='This '+c.industry.toLowerCase()+' business requested '+whole(c.request)+'. ';
    const both=b.funded&&r.funded;
    if(both&&b.amount!==r.amount) return ["How did stress change the size of the advance?",request+"Baseline booked "+whole(b.amount)+" and Recession Energy booked "+whole(r.amount)+".","Each column shows the amount actually advanced and the repayment it generated."];
    if(b.funded&&!r.funded) return ["Why did only one economy book this request?",request+"Baseline booked "+whole(b.amount)+". Recession Energy routed the merchant to "+routes[r.route].toLowerCase()+".",r.route===4?"The stress case had "+r.usable+" usable days against "+r.required+" required. No advance entered servicing for that decision.":"Only the Baseline decision contributes to the funded denominators and servicing dollars above."];
    if(r.funded&&!b.funded) return ["Why did only the stress economy book this request?",request+"Baseline recorded "+routes[b.route].toLowerCase()+". Recession Energy booked "+whole(r.amount)+".","The stress decision contributes to the funded denominator and servicing dollars above."];
    if(both) return ["How did the same merchant repay in each economy?",request+"Both economies booked "+whole(b.amount)+" against the merchant’s sales.","The booked amount, repayment target and observed day-120 balance below keep the comparison on the same merchant."];
    return ["Why did this request stay outside the funded cohort?",request+"Baseline recorded "+routes[b.route].toLowerCase()+" and Recession Energy recorded "+routes[r.route].toLowerCase()+".","The request contributes to the underwriting routes above. Neither economy booked a financing contract for this merchant."];
  }
  function caseTable(c,study) {
    const s=c.sides;
    const data=[
      ["Final route",s.map(x=>esc(routes[x.route]))],["Usable / required days",s.map(x=>fmt.format(x.usable)+" / "+fmt.format(x.required))],
      ["Principal actually booked",s.map(x=>x.funded?whole(x.amount):"No booking")],["Contractual repayment",s.map(x=>x.funded?usd(x.agreed):"—")],
      ["Contractual target",s.map(x=>x.funded?x.target+" days":"—")],["Payoff day",s.map(x=>x.hasPath?(x.payday?"Day "+x.payday:"Open at 120"):(x.funded?"Path unavailable":"—"))],
      ["Balance on day 120",s.map(x=>x.hasPath?usd(x.balance):x.funded?"Path unavailable":"—")]
    ];
    const ledger=window.MSBFMerchantProof.get(study,c.id);
    const performance=data.slice(0,4).map(([l,values])=>row(l,values)).join("");
    const earnings=ledger?window.MSBFMerchantProof.overviewRows(ledger.sides,row):"";
    return performance+earnings+data.slice(4).map(([l,values])=>row(l,values)).join("");
  }
  function chart(v) {
    const el=$("runoff-chart");if(!v.sides.every(s=>Array.isArray(s.runoff) && s.runoff.length===5)||!v.sides.some(s=>s.funded)){el.replaceChildren();return;}
    const W=550,H=177,x0=68,y0=15,dx=111,dy=119,max=Math.max(1,...v.sides.flatMap(s=>s.runoff));
    function compact(cents){const d=cents/100;return d>=1e6?"$"+(d/1e6).toFixed(1)+"M":d>=1e3?"$"+(d/1e3).toFixed(1)+"k":whole(Math.round(d));}
    const pos=(a,i)=>[x0+i*dx,y0+dy*(1-a/max)];
    const lines=v.sides.map((s,i)=>{
      const points=s.runoff.map((a,j)=>pos(a,j).join(",")).join(" ");
      return '<polyline points="'+points+'" fill="none" stroke="'+(i?"#99510c":"#086756")+'" stroke-width="2.8"'+(i?' stroke-dasharray="6 3"':"")+' />'+s.runoff.map((a,j)=>{const [x,y]=pos(a,j);return '<circle cx="'+x+'" cy="'+y+'" r="3" fill="'+(i?"#99510c":"#086756")+'"/>';}).join("");
    }).join("");
    const grid=[0,.5,1].map(p=>{const y=y0+dy*(1-p);return '<line x1="'+x0+'" y1="'+y+'" x2="'+(x0+dx*4)+'" y2="'+y+'" stroke="#c9d4c8"/><text x="'+(x0-7)+'" y="'+(y+4)+'" text-anchor="end">'+compact(max*p)+'</text>';}).join("");
    const labels=[0,30,60,90,120].map((d,i)=>'<text x="'+(x0+i*dx)+'" y="157" text-anchor="middle">'+(d===0?"Booking":"Day "+d)+'</text>').join("");
    const exact=[0,30,60,90,120].map((n,i)=>row(i?"Day "+n:"At booking",v.sides.map(s=>money(s.runoff[i])))).join("");
    const sourceNote=v.study==="local750"&&!v.filtered?'<p class="definition">The four Baseline balances sum to $7,823.28 at the day-120 monitoring close. <a data-study-route href="review.html#monitoring">Compare the servicing certification</a>.</p>':"";
    el.innerHTML='<div class="runoff"><h3>Remaining contractual receivables</h3><div class="legend"><b>Baseline</b><b>Recession Energy</b></div><figure><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Remaining contractual balances at booking and days 30, 60, 90 and 120. Exact amounts in the accompanying table." font-family="system-ui,sans-serif" font-size="12" fill="#36524b">'+grid+lines+labels+'</svg></figure><details><summary>Read the five balances in dollars</summary><table class="numtable">'+tableHead+'<tbody>'+exact+'</tbody></table>'+sourceNote+'</details></div>';
  }
  function appropriateImage(i,v) {
    if(i.scope==="merchant") return v.story && Number(i.merchant)===v.story.id;
    if(!v.filtered) return i.scope==="population";
    if(v.industry && !v.source) return i.scope==="industry" && i.value===v.industry;
    if(v.source && !v.industry) return i.scope==="source" && i.value===v.source;
    return false;
  }
  function proof(id,pages,v,label) {
    const el=$(id);
    const images=(window.MSBF_ORIGINALS?.[v.study] || []).filter(i=>pages.includes(i.report) && appropriateImage(i,v));
    if(!images.length){
      el.innerHTML=v.filtered&&pages.includes("P01")?'<p class="proof-note">The decision counts use the selected records. There is no retained original report image for this exact filter combination.</p>':"";
      return;
    }
    const figs=images.map(i=>{
      const caption=i.report+" · "+i.caption+" · "+(["Both","Paired"].includes(i.scenario)?"Both economies":i.scenario);
      return '<figure><button type="button" class="capture-open" data-file="'+esc(i.file)+'" data-caption="'+esc(caption)+'" aria-label="Enlarge '+esc(caption)+'"><img loading="lazy" src="'+esc(i.file)+'" alt="'+esc(caption)+'"></button><figcaption>'+esc(caption)+'</figcaption></figure>';
    }).join("");
    const notes=[];
    if(v.study.startsWith("aws")&&images.some(i=>i.report.startsWith("P"))){
      notes.push("These original Power BI captures compare economies under the recorded policy. The analytical challenger named in the source footer identifies the report configuration.");
    }
    if(pages.includes("P03")&&v.story){
      const account=window.MSBFMerchantProof.get(v.study,v.story.id);
      if(account?.source&&account.channel){
        notes.push("The acquisition source used by the slicer is "+account.source+". The P03 Channel field records the application’s origination channel, "+account.channel+".");
      }
    }
    el.innerHTML='<details class="proof"><summary>'+esc(label)+'</summary>'+notes.map(note=>'<p class="proof-context">'+esc(note)+'</p>').join("")+'<div class="thumbs">'+figs+'</div></details>';
  }
  function render() {
    const v=current=summarise(),[b,r]=v.sides;const scope=[studyTitles[v.study],v.industry||"All industries",v.source||"All acquisition sources"].join(" · ");
    v.acquisition=acquisitionSelection(v);
    text("selected-scope",scope);text("overview-title","Campaign results for "+fmt.format(v.n)+" matched "+(v.n===1?"application":"applications"));
    const q=window.MSBFReviewEconomics.render(v);
    const brief=$("one-page-brief");
    const studySize=ledger.studies[v.study].cells.reduce((total,cell)=>total+cell.n,0);
    brief.href="briefs/"+v.study+".pdf";
    brief.textContent="Download whole-study PDF · "+fmt.format(studySize)+" applications · both queues";
    text("route-narrative",v.n?fmt.format(v.changed)+" of "+fmt.format(v.n)+(v.n===1?" application":" applications")+" changed decision route across economies.":"Neither economy has an application in this selection.");
    $("campaign-chapters").hidden=!v.n;
    $("jump-merchant").hidden=!v.story;
    renderPaths(v);
    $("decision-routes").tBodies[0].innerHTML=decisionRows(v);
    text("return-method","Annualized return weights booked principal by each advance’s agreed term.");
    $("economics-body").innerHTML=econRows(v.sides);
    renderAcquisition(v);
    const latePaid=(side,label)=>{
      const count=side.late-side.open120;
      return fmt.format(count)+" "+label+(count===1?" advance":" advances");
    };
    const paySummary=(b.funded||r.funded)?"After their contractual targets and by day 120, "+latePaid(b,"Baseline")+" and "+latePaid(r,"stress")+" paid off.":"Neither scenario booked an advance in this selection.";
    text("repayment-narrative",paySummary);$("repayment-body").innerHTML=payRows(v.sides);
    const [title,narrative,meaning]=caseReading(v);
    const hasOriginal=(window.MSBF_ORIGINALS?.[v.study]||[]).some(i=>i.report==="P03"&&i.merchant===v.story?.id);
    text("case-stage",hasOriginal?"P03 · One merchant’s experience":"One merchant’s experience");
    text("merchant-story",title);text("case-narrative",narrative);text("case-meaning",meaning);
    $("case-record").hidden=!v.story;
    $("case-receipt-link").hidden=!v.story;
    if(v.story) {
      text("case-id","Merchant "+tag(v.story.id)+" · "+studyTitles[v.study]);const source=ledger.studies[v.study].caseSources[v.story.id] || v.story.source;
      text("case-industry",v.story.industry+" · "+source);
      $("case-body").innerHTML=caseTable(v.story,v.study);
      text("case-receipt-link","Inspect "+tag(v.story.id)+"’s decision and earnings");
    } else {text("case-id","");text("case-industry","");$("case-body").replaceChildren();}
    chart(v);proof("underwriting-proof",["P01","Tableau"],v,"Inspect the original underwriting evidence");proof("servicing-proof",["P02"],v,"Inspect the original servicing evidence");proof("merchant-proof",["P03"],v,"Inspect the original merchant journey");
    syncReview(v,q);
  }
  function syncReview(v,q){
    const read=showOpening(v,q);
    const queueName=q?.key==="all"?"Both queues":q?.label||"Queue unavailable";
    text("print-slice","Print "+fmt.format(v.n)+(v.n===1?" application":" applications")+" · "+queueName);
    const routeScope=new URLSearchParams({study:v.study});
    if(v.industry) routeScope.set("industry",v.industry);
    if(v.source) routeScope.set("source",v.source);
    if(q&&q.key!=="all") routeScope.set("reviewRoute",q.key);
    $("overview-explorer").href="portfolio.html?"+routeScope;
    if(v.story) {
      const route=new URLSearchParams(routeScope);
      route.set("app",tag(v.story.id));
      $("case-receipt-link").href="portfolio.html?"+route+"#detail";
    }
    window.MSBFStudyNav?.set(routeScope);
    renderPrint(v,q,read);
  }
  function renderPrint(v,q,read){
    const name=q?.label||"Queue unavailable";
    const pair=(key,title,values)=>'<tr data-field="'+key+'"><th scope="row">'+esc(title)+'</th>'+values.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
    const table=(lines,id='')=>'<table'+(id?' id="'+id+'"':'')+'>'+tableHead+'<tbody>'+lines+'</tbody></table>';
    const header='<header class="mast">ANDREW R. GOAD &nbsp; / &nbsp; MERCHANT SALES-BASED FINANCING</header><h1>'+esc(studyTitles[v.study])+'</h1><p>'+esc(v.industry||"All industries")+' · '+esc(v.source||"All acquisition sources")+' · '+fmt.format(v.n)+(v.n===1?' matched application':' matched applications')+'</p>';
    const scope='<h2 id="print-review-scope">Active queue · '+esc(name)+'</h2>';
    if(!v.n||!q){$("print-sheet").innerHTML=header+scope+'<p>'+esc(read.driver)+'</p>';return;}
    const ss=v.sides,aa=v.acquisition.sides;
    const pathLines=decisionRows(v,true);
    const pathTotals=pathCounts(v);
    const support=pair('authorized','Authorized and booked',pathTotals.map(s=>pathShare(s.authorized,v.n)))+
      pair('review','Additional review only',pathTotals.map(s=>pathShare(s.review,v.n)))+
      pair('supportable','Total supportable',pathTotals.map(s=>pathShare(s.total,v.n)));
    const price=[['principal','Booked principal'],['repayment','Contractual repayment'],['revenue','Financing revenue'],
      ['costs','Operating and financing costs'],['loss','Modeled loss'],['capital','Capital charge'],['contribution','Contract contribution'],
      ['required','Required contribution']].map(([k,t])=>pair(k,t,ss.map(s=>money(s[k])))).join('')+
      [['incurredUnfunded','Unfunded acquisition'],['fundedIncrementHigh','Additional funded acquisition'],['netLow','After-acquisition contribution'],['surplusLow','Surplus / shortfall']].map(([k,t])=>pair(k,t,aa.map(a=>money(a[k])))).join('');
    const pay=pair('late','Open at target / funded',ss.map(s=>fmt.format(s.late)+' / '+fmt.format(s.funded)))+
      pair('atTarget','Balance at target',ss.map(s=>money(s.lateBalance)))+
      pair('paid120','Paid by day 120 / funded',ss.map(s=>fmt.format(s.paid120)+' / '+fmt.format(s.funded)))+
      pair('alert120','Past-horizon alert / funded',ss.map(s=>fmt.format(s.alert120)+' / '+fmt.format(s.funded)))+
      pair('balance120','Balance at day 120',ss.map(s=>money(s.balance120)));
    const emptyEconomies=["Baseline","Recession Energy"].filter((_,i)=>!ss[i].funded);
    const zeroNote=emptyEconomies.length?'<p class="print-note">No funded advances in '+emptyEconomies.join(" or ")+'. A payoff rate requires at least one funded advance.</p>':"";
    const selected=q.sides;
    const queue=pair('selectedN','Selected proposals / queue cases',selected.map(s=>fmt.format(s.selectedN)+' / '+fmt.format(s.n)))+
      [['principal','Selected proposals · principal'],['incurred','Acquisition already incurred'],['queueNetLow','Selected proposals · contribution after all acquisition'],['proFormaFunded','Whole campaign · advances if proposals book'],['proFormaPrincipal','Whole campaign · principal if proposals book'],['currentNet','Current campaign contribution'],['upliftLow','Conditional increment to the campaign'],['proFormaNet','Whole campaign · conditional contribution'],['proFormaSurplus','Whole campaign · conditional surplus / shortfall']].map(([k,t])=>pair(k==='queueNetLow'?'queueNet':k,t,selected.map(s=>k==='proFormaFunded'?fmt.format(s[k]):money(s[k])))).join('');
    const detail='Incremental review labor is unmeasured and excluded from projected contribution. Human authorization and merchant acceptance at all selected terms are assumed. Each review application’s incurred acquisition expense is counted once. Withheld overlap receives zero credit.';
    $("print-sheet").innerHTML=header+'<p class="print-driver">'+esc(read.driver)+'</p><div class="print-columns"><section><h2>Decision outcomes</h2>'+table(pathLines+support)+'</section><section><h2>Current campaign economics</h2>'+table(price)+'</section></div>'+
      scope+table(queue,'print-review-table')+'<p class="print-note">'+esc(detail)+'</p><h2>Collections on recorded bookings</h2>'+table(pay)+zeroNote;
  }
  function persist() {
    const scope=new URLSearchParams({study:selection.study});
    const queue=$("review-route").value;
    if(queue!=="all")scope.set("reviewRoute",queue);
    for(const key of ["industry","source"])if(selection[key])scope.set(key,selection[key]);
    navigation.write(scope,navigation.read().anchor);
  }
  for(const key of ["study","industry","source"]) {
    $("overview-"+key).addEventListener("change",event=>{
      selection[key]=event.target.value;setScopeOptions();persist();render();
    });
  }
  document.addEventListener("msbf-review-queue",event=>{if(current){persist();syncReview(current,event.detail.summary);}});
  window.addEventListener("beforeprint",()=>{if(current){const q=window.MSBFReviewEconomics.summary(current,$("review-route").value);renderPrint(current,q,meetingReadout(current,q));}});
  $("print-slice").addEventListener("click",()=>window.print());
  const dialog=$("capture-dialog");
  document.addEventListener("click",event=>{
    const b=event.target.closest("button.capture-open");if(!b)return;
    const image=$("capture-full");image.src=b.dataset.file;image.alt=b.dataset.caption;text("capture-title",b.dataset.caption);
    dialog.classList.remove("actual-size");$("capture-size").setAttribute("aria-pressed","false");text("capture-size","View at original size");dialog.showModal();
  });
  $("capture-size").addEventListener("click",()=>{
    const enlarged=dialog.classList.toggle("actual-size");
    $("capture-size").setAttribute("aria-pressed",String(enlarged));
    text("capture-size",enlarged?"Fit image to screen":"View at original size");
  });
  $("close-capture").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
  const initialQueue=params.get("reviewRoute")||"all";
  if(Object.hasOwn(window.MSBFReviewEconomics.titles,initialQueue))$("review-route").value=initialQueue;
  window.msbfOverview={current:()=>current};setScopeOptions();render();
  const anchor=navigation.read().anchor;
  if(anchor==="review-economics"){
    const drawer=$("review-economics");drawer.open=true;drawer.scrollIntoView();
  }
})();
