"use strict";
const $ = id => document.getElementById(id);
const fmt = new Intl.NumberFormat("en-US");
const money = cents => cents == null ? "Unavailable" : (cents / 100).toLocaleString("en-US", {style:"currency", currency:"USD", maximumFractionDigits:2});
const num = n => n == null ? "Unavailable" : fmt.format(n);
const pct = (a,b) => b ? (100*a/b).toFixed(1)+"%" : "Unavailable";
const esc = v => String(v ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const id6 = id => String(id).padStart(6,"0");
const short = ["Full approval","Counteroffer authorized","Counteroffer review","Underwriting review","Evidence decline","No feasible terms","Policy stop"];
const reasons = {
NO_FEASIBLE_CANDIDATE_AFTER_COMPLETE_SEARCH:"the completed search found no eligible option",
CAPACITY_REVIEW_FRONTIER:"payment capacity required review", HARD_POLICY_STOP:"a policy hard stop prevented an offer",
INSUFFICIENT_DECISION_EVIDENCE:"required evidence was insufficient", SUPPORTED_STRUCTURE:"the selected terms met the mandatory gates",
MATCHED_BASELINE_ROUTE_NONIMPROVEMENT:"the matched Baseline decision constrained the stress outcome",
TOTAL_REPAYMENT_REVIEW_ONLY:"the change in total repayment required review", SPECIFIC_VERIFICATION_OR_CONFLICT:"the verification record required judgment",
NO_EXACT_STRESS_CANDIDATE_SATISFIED_BASELINE_TERM_FLOOR:"no evaluated stress offer met the matched Baseline term limits",
MEDIUM_DATA_CONFIDENCE:"the evidence had medium confidence", EXACT_STRESS_CANDIDATE_RESELECTED_UNDER_BASELINE_TERM_FLOOR:"the matched Baseline terms required a different stress candidate",
RESILIENCE_REVIEW_FRONTIER:"operating resilience required review", PROCESSOR_CONTINUITY_DISRUPTED_OR_UNAVAILABLE:"processor continuity required review",
FRAUD_TIER_3:"the recorded fraud tier required review"
};
const rules={
 pos:{bands:[1,2,3],unit:"days",text:"Compare usable point-of-sale days with the required days in each source row. A 30-day lookback can have at most 30 usable days. A complete count can coexist with a separate policy stop."},
 offer:{bands:[1,2,5],unit:"percentage points",text:"Compare the governed selected counteroffer with 40% of the request. Only authorized or review-required counteroffers have an eligible observation. Rejected candidates are outside this measure."},
 whatif:{bands:[1,2,5],unit:"percentage points",text:"Compare the governed selected counteroffer with a proposed 60% minimum. The archived policy used 40%. A new policy run would be needed to learn what changed."},
 coverage:{bands:[0.01,0.05,0.10],unit:"×",text:"Compare selected-term payment coverage with 1.00×, the review coverage threshold. The full capacity test includes other conditions. A review can survive at this threshold."},
 strict:{bands:[0.01,0.05,0.10],unit:"×",text:"Compare selected-term payment coverage with 1.25×, the strict coverage threshold. The final outcome also depends on the other recorded gates."}
};
const cache = new Map();
let code="", data=null, journey=null, pair=null, selected=null, pageNo=0, subset=[], paired=[], visible=[], rowsPerPage=8;
let studyRequest=0, wantedId=null, pending=false;
const studyMeta = c => MSBF_META.find(s=>s.code===c);
const term = n => data.terms[n]??"";
const decision = (a,i) => short[a[i][0]];
const reasonText = value => value.split("|").map(v=>reasons[v]||v.toLowerCase().replaceAll("_"," ")).join("; ");
const option = (value,text) => '<option value="'+esc(value)+'">'+esc(text)+'</option>';
const readNum = v=>/^\d{1,6}$/.test(v)?Number(v):null;
function getScript(path){
 if(cache.has(path))return cache.get(path);
 const p=new Promise((resolve,reject)=>{const el=document.createElement("script");el.src=path;el.onload=resolve;el.onerror=()=>{cache.delete(path);reject(new Error(path));};document.head.appendChild(el);});cache.set(path,p);return p;
}
function configureFilters(){
 [["industry",1],["size",2],["relation",3]].forEach(([id,n])=>{
  const vs=Array.from(new Set(data.rows.map(r=>term(r[n])))).sort();
  $(id).innerHTML=option("","All "+({industry:"industries",size:"sizes",relation:"relationship stages"})[id])+vs.map(v=>option(v,v)).join("");
 });
 $("lookup").value="";$("metric").value="";$("side").value="either";$("direction").value="both";configureBand();
}
function configureBand(){
 const rule=rules[$("metric").value], on=!!rule;
 for(const id of ["side","direction","band"])$(id).disabled=!on;
 $("band").innerHTML=on?rule.bands.map(v=>option(v,v+" "+rule.unit)).join(""):option("","Choose a measure");
 $("metricNote").textContent=on?rule.text:"All applications are included until you select a measure.";
}
function measure(a,ix,mode){
 const s=a[ix];switch(mode){
 case "pos":return s[1]==null||s[2]==null?null:{v:s[1],target:s[2],unit:"days"};
 case "offer":case "whatif":return ![1,2].includes(s[0])||s[6]==null||!(a[5]>0)?null:{v:100*s[6]/a[5],target:mode==="offer"?40:60,unit:"%"};
 case "coverage":case "strict":return s[10]==null?null:{v:s[10],target:mode==="coverage"?1:1.25,unit:"×"};
 }return null;
}
function matchRule(a,ix){const m=measure(a,ix,$("metric").value);if(!m)return false;const d=m.v-m.target,eps=1e-8,dir=$("direction").value;
 return Math.abs(d)<=Number($("band").value)+eps && (dir==="both"||(dir==="below"&&d< -eps)||(dir==="above"&&d>eps)||(dir==="exact"&&Math.abs(d)<eps));
}
function fetchScope(){
 const mode=$("metric").value,side=$("side").value;
 return data.rows.filter(a=>(!$("industry").value||term(a[1])===$("industry").value)&&(!$("size").value||term(a[2])===$("size").value)&&(!$("relation").value||term(a[3])===$("relation").value)&&(!mode||(side==="either"?(matchRule(a,6)||matchRule(a,7)):matchRule(a,Number(side)))));
}
function resetChoice(){pair=null;pageNo=0;selected=null;$("lookup").value="";}
function fmtMeasure(v,u){return u==="days"?num(v)+" days":u==="×"?v.toFixed(6).replace(/0+$/,"").replace(/\.$/,"")+"×":v.toFixed(2)+"%";}
function grantRow(a,i){return a[i][0]<2;}
function shape(rows){
 const base=rows.filter(a=>grantRow(a,6)).length,stress=rows.filter(a=>grantRow(a,7)).length;
 return {n:rows.length,base,stress,changed:rows.filter(a=>a[6][0]!==a[7][0]).length};
}
function financial(rows,ix){
 let principal=0,contribution=0,n=0,k=0,paid=0,seen=0,everFlagged=0,everSevere=0,endSevere=0;
 for(const a of rows){const s=a[ix];if(grantRow(a,ix)){if(s[6]!=null){principal+=s[6];k++;}if(s[11]!=null){contribution+=s[11];n++;}}
  const path=journey?.paths["M"+id6(a[0])+(ix===6?":B":":S")];if(path){seen++;const rr=path.runs;if(rr?.length){
    if(rr[rr.length-1][5]===0)paid++;
    const states=rr.map(slice=>journey.states[slice[2]]);
    if(states.some(state=>["WATCH","UNDERPERFORMING","SEVERE_SHORTFALL","DORMANT_NO_REMITTANCE"].includes(state)))everFlagged++;
    if(states.includes("SEVERE_SHORTFALL"))everSevere++;
    if(states[states.length-1]==="SEVERE_SHORTFALL")endSevere++;
   }}
 }
 return {principal,contribution,n,k,paid,seen,everFlagged,everSevere,endSevere};
}
function gateSummary(rows){
 const flags=MSBF_GATE_SCOPE[code];
 if(!flags)return "";
 return [6,7].map(i=>{
  let n=0,group=0,authorized=0,review=0,decline=0;
  for(const a of rows){const f=flags[(a[0]-1)*2+i-6];if((f&3)===3)n++;if(f&4){group++;const d=a[i][0];if(d<2)authorized++;else if(d<4)review++;else decline++;}}
  return (i===6?"Baseline: ":"Recession Energy: ")+num(group)+" of "+num(n)+" requests with both gate results met the lender economics target while requested capacity was review or fail. Their final outcomes were "+num(authorized)+" authorizations, "+num(review)+" referrals, and "+num(decline)+" declines. "+num(rows.length-n)+" of "+num(rows.length)+" rows lacked two scored gates.";
 }).join(" ");
}
function aggregateNarrative(rows){
 if(!rows.length)return "No matching applications.";
 const b=financial(rows,6),s=financial(rows,7);
 const sum=(x,n)=>n?money(x):"unavailable (0 records)";
 let v="Authorized principal was "+sum(b.principal,b.k)+" across "+num(b.k)+" Baseline records and "+sum(s.principal,s.k)+" across "+num(s.k)+" stress records. Modeled contributions on authorized terms totaled "+sum(b.contribution,b.n)+" ("+num(b.n)+" with values) and "+sum(s.contribution,s.n)+" ("+num(s.n)+" with values), respectively.";
 if(journey)v+=" At day 120, "+num(b.paid)+" of "+num(b.seen)+" tracked Baseline accounts and "+num(s.paid)+" of "+num(s.seen)+" tracked stress accounts had a zero balance.";
 if(journey && (b.seen||s.seen))v+=" Over 120 days, "+num(b.everFlagged)+" of "+num(b.seen)+" Baseline and "+num(s.everFlagged)+" of "+num(s.seen)+" stress accounts reached Watch or worse. Severe shortfall affected "+num(b.everSevere)+" and "+num(s.everSevere)+" respectively at some point; "+num(b.endSevere)+" and "+num(s.endSevere)+" ended there.";
 return v;
}
function drawOverview(){
 const m=shape(subset),tiles=[["Matched applications",m.n],["Baseline authorized",m.base],["Stress authorized",m.stress],["Different final decisions",m.changed]];
 $("stats").innerHTML=tiles.map(([k,v])=>"<div><b>"+num(v)+"</b><small>"+k+"</small></div>").join("");
 $("scopeStory").textContent=aggregateNarrative(subset);$("gateScope").textContent=gateSummary(subset);
 const mat=Array.from({length:7},()=>Array(7).fill(0));for(const a of subset)mat[a[6][0]][a[7][0]]++;
 $("matrix").innerHTML="<thead><tr><th scope=col>Baseline ↓<br>Stress →</th>"+short.map(n=>"<th scope=col>"+esc(n)+"</th>").join("")+"</tr></thead><tbody>"+mat.map((rr,i)=>"<tr><th scope=row>"+esc(short[i])+"</th>"+rr.map((n,j)=>n?'<td><button data-pair="'+i+","+j+'" aria-pressed="'+(pair?.[0]===i&&pair?.[1]===j)+'" aria-label="'+esc(short[i]+" to "+short[j]+": "+num(n))+'">'+num(n)+'</button></td>':'<td class="empty">0</td>').join("")+"</tr>").join("")+"</tbody>";
}
function pairReason(rows,ix){
 const cnt=new Map();for(const a of rows){const text=term(a[ix][5]);cnt.set(text,1+(cnt.get(text)||0));}
 if(!cnt.size)return "";
 const [reason,n]=[...cnt.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 return (ix===6?"Baseline":"Stress")+"’s most frequent recorded reason pattern applied to "+num(n)+" of "+num(rows.length)+" ("+pct(n,rows.length)+"): "+reasonText(reason)+".";
}
function drawPair(){
 paired=pair?subset.filter(a=>a[6][0]===pair[0]&&a[7][0]===pair[1]):subset;
 $("clearPair").disabled=!pair;
 if(!pair){$("pairStory").innerHTML="<strong>All decision pairs</strong><p>Select a count for a group’s reasons, financial totals and individual applications.</p>";return;}
 $("pairStory").innerHTML="<strong>"+esc(short[pair[0]]+" → "+short[pair[1]])+"</strong><p>"+num(paired.length)+" applications ("+pct(paired.length,subset.length)+" of the current selection).</p><p>"+esc(pairReason(paired,6))+" "+esc(pairReason(paired,7))+"</p><p>"+esc(aggregateNarrative(paired))+'</p><details class="receipt-detail"><summary>Requested capacity, lender return and today’s monitoring in this decision group</summary><p>'+esc(gateSummary(paired))+'</p><p>'+esc(scopeDaily(paired))+'</p></details>';
}
function drawList(){
 if(!data)return;
 const q=$("lookup").value.trim(),tok=q.replace(/^M/i,""),searchId=readNum(tok);
 visible=q?paired.filter(r=>searchId!==null&&r[0]===searchId):paired;
 pageNo=Math.max(0,Math.min(pageNo,Math.ceil(visible.length/rowsPerPage)-1));
 const start=pageNo*rowsPerPage,batch=visible.slice(start,start+rowsPerPage);
 $("listingCount").textContent=num(visible.length)+(q?" exact matches":" applications");
 $("list").innerHTML="<thead><tr><th>Merchant</th><th>Industry</th><th>Baseline</th><th>Stress</th></tr></thead><tbody>"+batch.map(a=>'<tr><td><button data-id="'+a[0]+'" aria-pressed="'+(a[0]===selected)+'">'+id6(a[0])+'</button></td><td>'+esc(term(a[1]))+'</td><td>'+esc(decision(a,6))+'</td><td>'+esc(decision(a,7))+'</td></tr>').join("")+"</tbody>";
 $("page").textContent=visible.length?num(start+1)+"–"+num(start+batch.length)+" of "+num(visible.length):"No matching merchants";$("prev").disabled=pageNo===0;$("next").disabled=start+batch.length>=visible.length;
}
function ruleResult(a,i){
 const field=$("metric").value;if(!field)return "";
 const m=measure(a,i,field);if(!m)return '<p class="note">No qualifying measurement for this borderline filter in this scenario.</p>';
 const x=m.v-m.target; const rel=Math.abs(x)<1e-8?"exactly at":x<0?"below":"above";
 let explanation="";
 if(field==="whatif")explanation=" The 60% comparison is a hypothetical policy screen.";
 if(field==="pos"&&a[i][0]===4)explanation=" The governed outcome was an evidence decline.";
 if(field==="pos"&&a[i][0]!==4)explanation=" The governed outcome was "+decision(a,i).toLowerCase()+".";
 return '<p class="note"><strong>Threshold check.</strong> '+esc(fmtMeasure(m.v,m.unit)+" is "+rel+" "+fmtMeasure(m.target,m.unit)+"."+explanation)+'</p>';
}
function tdList(pairs){return "<dl>"+pairs.map(([k,v])=>"<dt>"+esc(k)+"</dt><dd>"+esc(v)+"</dd>").join("")+"</dl>";}
function casePanel(a,i){
 const s=a[i],side=i===6?"Baseline":"Recession Energy",selectedTerms=s[6]!=null;
 const cells=[["Requested amount",money(a[5])],["Selected amount",money(s[6])],["Sales share",s[7]==null?"Unavailable":(s[7]*100).toFixed(4)+"%"],["Horizon",s[8]==null?"Unavailable":s[8]+" days"],["Total repayment",money(s[9])],["Payment coverage",s[10]==null?"Unavailable":fmtMeasure(s[10],"×")]];
 const why=term(s[5]),loss=s[19],economic=selectedTerms?"The selected terms would collect "+money(s[9])+" on "+money(s[6])+" of principal.":"The decision has no governed selected terms. No selected-offer economics were recorded.";
 return '<article class="decision-card"><p class="eyebrow">'+esc(side)+'</p><h3>'+esc(decision(a,i))+'</h3><p>'+esc(term(s[18]))+'</p>'+ruleResult(a,i)+'<h4 class="sub">What determined the decision?</h4><p>'+esc(reasonText(why)) + '.</p><p>'+esc(term(s[14]))+'</p><p class="footnote">'+esc(s[1]==null?"Usable sales days unavailable.":s[1]+" of "+s[2]+" required sales days available. ")+(s[3]==null?"":esc(s[3]+" outage days."))+' '+esc("Recorded "+term(s[17])+".")+'</p><h4 class="sub">Financing terms</h4>'+tdList(cells)+'<h4 class="sub">Lender economics</h4><p>'+esc(economic)+'</p>'+tdList([["Modeled contribution",money(s[11])],["Modeled comparative loss rate",loss==null?"Unavailable":(loss*100).toFixed(2)+"%"]])+'<p class="footnote">Contribution incorporates modeled costs, loss and the cost of capital. A review proposal can have a positive contribution and still require review.</p><details><summary>Inspect the decision record</summary><p>'+esc(term(s[15]))+'</p><p>'+esc(term(s[16]))+'</p><p class="footnote lines">'+esc(num(s[12])+" candidates evaluated in this scenario. Recorded governing reason: "+why)+'.</p></details></article>';
}
window.MSBF_DAILY={};window.MSBF_GATE_SCOPE={};
let daily=null, bank=null, day=1, caseView="";
const decodePromises=new Map();let readReceipt=null;
async function getDaily(k){
 if(decodePromises.has(k))return decodePromises.get(k);
 const p=(async()=>{
  await getScript("data/"+k+"-daily.js");const bundle=MSBF_DAILY[k];
  const bin=Uint8Array.from(atob(bundle.base64),c=>c.charCodeAt(0));const stream=new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"));
  const buffer=await new Response(stream).arrayBuffer();if(buffer.byteLength!==Object.keys(bundle.index.accounts).length*120*24)throw Error("Daily source size mismatch");
  return {idx:bundle.index,view:new DataView(buffer)};
 })().catch(error => {decodePromises.delete(k); throw error;});
 decodePromises.set(k,p);return p;
}
const bankPromises=new Map();
async function getBank(k){
 if(!MSBF_BANK_STUDIES.includes(k))return null;
 if(!bankPromises.has(k)){
  const task=(async()=>{
   await getScript("data/bank/"+k+".js");
   const encoded=MSBF_BANK[k], idx=encoded.index;
   const bytes=Uint8Array.from(atob(encoded.base64),c=>c.charCodeAt(0));
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
   const raw=await new Response(stream).arrayBuffer();
   if(raw.byteLength!==Object.keys(idx.accounts).length*120*12)throw Error("Incomplete daily bank evidence");
   return {idx,view:new DataView(raw)};
  })();
  bankPromises.set(k,task.catch(error => {bankPromises.delete(k); throw error;}));
 }
 return bankPromises.get(k);
}
function bankRecord(a,ix,n){
 if(!bank)return null;
 const path=pathKey(a,ix),k=bank.idx.accounts[path];if(k==null)return null;
 const start=(k*120+n-1)*12,d=bank.view,bal=d.getInt32(start,true),date=d.getInt32(start+4,true),nsf=d.getInt16(start+8,true),neg=d.getInt8(start+10),state=d.getInt8(start+11);
 return {
  available:bal===-2147483648?null:bal,date:date===-2147483648?null:new Date(date*86400000).toISOString().slice(0,10),
  nsf:nsf===-32768?null:nsf,negative:neg===-1?null:neg===1,raw:state<0?null:bank.idx.states[state]
 };
}
function record(a,ix,n){
 if(!daily)return null;const arm="M"+id6(a[0])+(ix===6?":B":":S"),idx=daily.idx,index=idx.accounts[arm];
 if(index==null)return null;const offset=(index*idx.days+n-1)*idx.stride,d=daily.view;
 const u=at=>{const v=d.getUint32(offset+at,true);return v===idx.nulls.uint32?null:v;};
 const pace=d.getInt32(offset+12,true);
 return {sales:u(0),rem:u(4),closing:u(8),pace:pace===idx.nulls.int32?null:pace/1e6,alert:idx.alerts[d.getUint8(offset+16)],state:idx.states[d.getUint8(offset+17)],flags:d.getUint8(offset+18),count:d.getUint8(offset+19),shortfall:u(20)};
}
const human = x => (x||"").toLowerCase().replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
function pathKey(a,i){return "M"+id6(a[0])+(i===6?":B":":S");}
function onDay(a,i,n){return record(a,i,n)?.state ?? (journey?.paths[pathKey(a,i)]?.runs||[]).find(r=>r[0]<=n&&n<=r[1])?.[2];}
function filterPosture(rows){
 if(!$("posture").value||!journey)return rows;
 const target=$("posture").value, side=$("postureSide").value;
 return rows.filter(a=>(side==="either"?[6,7]:[Number(side)]).some(i=>{const v=onDay(a,i,day);return (typeof v==="number"?journey.states[v]:v)===target;}));
}
function scopeDaily(rows){
 if(!daily)return "Loading this study’s daily cash and monitoring records…";
 return [6,7].map(i=>{
  const families=new Map();let total=0,open=0,watch=0,under=0,severe=0,dormant=0,cash=0,bal=0,floor=0;
  for(const a of rows){const v=record(a,i,day);if(!v)continue;total++;cash+=v.rem||0;bal+=v.closing||0;
   if(v.alert&&v.alert!=="NONE")families.set(v.alert,1+(families.get(v.alert)||0));
   if(v.closing>0)open++; if(v.state==="WATCH")watch++;if(v.state==="UNDERPERFORMING")under++;if(v.state==="SEVERE_SHORTFALL")severe++;if(v.state==="DORMANT_NO_REMITTANCE")dormant++;if(v.flags&1)floor++;
  }
  const active=[...families.entries()],denom=active.reduce((n,a)=>n+a[1],0);
  let top=total?" No funded path had a primary operational alert.":" No funded path to monitor.";
  if(denom){
   const highest=Math.max(...active.map(e=>e[1]));
   const leaders=active.filter(e=>e[1]===highest).map(e=>human(e[0])).sort();
   top=leaders.length===1?" The most frequent primary operational alert was "+leaders[0].toLowerCase()+" ("+num(highest)+" of "+num(denom)+" paths with a primary alert).":
    " The leading primary operational alerts were tied: "+leaders.join(" and ").toLowerCase()+", each on "+num(highest)+" of "+num(denom)+" paths with a primary alert.";
  }
  return (i===6?"Baseline":"Recession Energy")+" on day "+day+": "+num(total)+" funded, "+num(open)+" still owing. "+num(watch)+" on watch, "+num(under)+" underperforming, "+num(severe)+" severe, "+num(dormant)+" dormant. Collected "+money(cash)+" that day, "+money(bal)+" remained."+top+(i===7&&floor?" The matched Baseline rule raised "+num(floor)+" daily statuses.":"");
 }).join(" ");
}
function monitoringInputs(a,ix,n,r,firstPaid){
 const s=a[ix],ratio=r.pace,horizon=s[8],total=s[9],rate=s[7],sourceBank=bankRecord(a,ix,n);const prev=n>1?record(a,ix,n-1):null;
 const opening=prev?.closing??(n===1?total:null),perSale=(r.sales==null||rate==null)?null:Math.round(r.sales*rate);
 const expected=total!=null&&horizon>0?Math.min(total,Math.round(total*n/horizon)):null;
 const paid=total!=null&&r.closing!=null?total-r.closing:null, idx=ix===6?7:6;
 const matched=record(a,idx,n),past=[n-2,n-1,n].map(t=>t>=1?record(a,ix,t)?.pace:null);
 let priorPositive=null,zeroDays=0;
 for(let t=n;t>=1;t--){const q=record(a,ix,t);if(!q||q.sales==null)break;if(q.sales>0){priorPositive=t;break;}zeroDays++;}
 let cash="";
 if(r.state==="PAID_OFF"&&firstPaid!=null&&firstPaid<n)cash="The balance was already zero when this day began. No additional remittance was due.";
 else if(perSale!=null&&opening!=null){cash=money(r.sales)+" in eligible sales × "+(rate*100).toFixed(4)+"% gives "+money(perSale)+" before the balance cap. The opening receivable was "+money(opening)+". "+(r.rem===Math.min(perSale,opening)?"The payment was "+money(r.rem)+(perSale>opening?" after capping it at the amount due.":"."):"The recorded payment was "+money(r.rem)+".");}
 let signal="";
 if(r.state==="PAID_OFF")signal="A zero closing balance takes precedence over monitoring alerts.";
 else if(r.flags&1)signal="Both matched accounts were open. Baseline’s "+human(matched?.state).toLowerCase()+" status set the minimum stress status for the day. The local alert evidence is reported separately.";
 else if(r.alert==="HORIZON"&&finiteAmount(horizon)&&n>horizon)signal="Day "+n+" was "+(n-horizon)+" "+(n-horizon===1?"day":"days")+" beyond the "+horizon+"-day horizon and "+money(r.closing)+" remained. Horizon overrun was the primary operational alert.";
 else if(r.alert==="PACE"){const threshold=[["SEVERE_SHORTFALL",0.5,32],["UNDERPERFORMING",0.75,32],["WATCH",0.90,23]].find(v=>r.state===v[0]&&n>=v[2]&&past.every(x=>x!=null&&x<v[1]));
  signal=threshold?"Pace was below "+(threshold[1]*100)+"% on each of the last three eligible days ("+past.map(x=>(x*100).toFixed(1)+"%").join(", ")+"). The recorded status was "+human(r.state).toLowerCase()+".":"Cumulative payments were "+(ratio==null?"unavailable":(ratio*100).toFixed(2)+"% of the paced target")+". The source identified pace as the primary operational alert.";}
 else if(r.alert==="LIQUIDITY"){
  const observed=[];if(sourceBank?.available!=null&&sourceBank.available<0)observed.push("available bank balance "+money(sourceBank.available));
  if(sourceBank?.negative)observed.push("a recorded negative-balance day");if(sourceBank?.nsf>0)observed.push(num(sourceBank.nsf)+" insufficient-funds "+(sourceBank.nsf===1?"event":"events"));
  signal="Liquidity was the primary operational alert. "+(observed.length?"The source shows "+observed.join(", ")+".":"Negative available cash, a negative-balance flag or an insufficient-funds event can activate this family.");
 }
 else if(r.alert==="SALES_DORMANCY")signal="The engine flagged sales dormancy. The recorded eligible-sales series shows "+zeroDays+" consecutive zero-sales days through this observation.";
 else if(r.alert==="NO_REMITTANCE")signal="The engine recorded a no-remittance alert. A payment gap can lead to underperformance or dormancy once the timing condition is met.";
 else if(n<23)signal="A pace-only Watch first becomes eligible on day 23. Earlier hard signals, including liquidity from day 7, have separate timing conditions.";
 const actualPace=paid!=null&&expected>0?paid/expected:null;
 const amountDetail=paid!=null&&expected!=null&&ratio!=null&&actualPace!=null&&Math.abs(actualPace-ratio)<0.000011?"Cumulative payments of "+money(paid)+" against a "+money(expected)+" scheduled target produced the recorded pace.":"";
 const boundary=(r.flags&16)&&zeroDays===9&&priorPositive!=null?' <a href="monitoring/index.html">The code recorded its zero-sales flag after nine zero-sales days on this path. Read the independent streak check.</a>':"";
 let cashSource="";
 if(sourceBank){
  const start=journey?.dateStart,modelDate=start?new Date(Date.parse(start+"T00:00:00Z")+(n-1)*86400000).toISOString().slice(0,10):"Unavailable";
  cashSource=tdList([["Modeled monitoring date",modelDate],["Replayed source observation date",sourceBank.date||"Unavailable"],["Available bank balance in the source",money(sourceBank.available)],["Insufficient-funds events in the source",num(sourceBank.nsf)],["Negative balance flag",sourceBank.negative==null?"Unavailable":sourceBank.negative?"Yes":"No"],["Local status before matched policy",sourceBank.raw?human(sourceBank.raw):"Unavailable"]]);
 }
 return '<div class="monitor-explanation"><h4>What drove this day?</h4>'+(cash?'<p>'+esc(cash)+'</p>':'')+(signal?'<p>'+esc(signal)+'</p>':'')+(amountDetail?'<p>'+esc(amountDetail)+'</p>':'')+cashSource+boundary+
 '<details><summary>Monitoring rules and timing</summary><p>The daily collection is capped at the opening receivable. The cumulative target is total contractual repayment multiplied by day / horizon and capped at total repayment. Persistent pace below 90%, 75% or 50% can move the account to Watch, Underperforming or Severe. Pace-only Watch first qualifies on day 23; pace-only Underperforming and Severe first qualify on day 32.</p><p>Separate triggers inspect outstanding balances beyond the horizon, time since a positive remittance, sales dormancy and available cash. A matched stress floor can raise the status while both balances remain open. <a href="monitoring/index.html">Zero-sales streak validation</a>.</p></details></div>';
}
function finiteAmount(v){return v!=null&&Number.isFinite(v);}
function journeyPanel(a,ix){
 const title=ix===6?"Baseline":"Recession Energy",path=journey?.paths[pathKey(a,ix)];
 if(!journey)return '<article class="decision-card"><h3>'+title+'</h3><p>Loading the monitoring evidence…</p></article>';
 if(!path)return '<article class="decision-card"><h3>'+title+'</h3><p>This scenario has no booked account in the monitoring records. There is no daily collection or balance to report.</p></article>';
 const r=record(a,ix,day),ep=path.endpoint,rr=path.runs;
 const firstZero=rr.find(x=>journey.states[x[2]]==="PAID_OFF")?.[0];
 const labels=["Daily collection shortfall","Cumulative pace watch","Cumulative pace high alert","Zero-sales streak","Liquidity stress","Horizon overrun"];
 let reason="",stats="";
 if(r){
  const flags=labels.filter((_,n)=>r.flags&(2**(n+1)));
  const isPaid=r.state==="PAID_OFF",isFloor=Boolean(r.flags&1);
  reason=isPaid?(firstZero===day?"The account first reached a zero balance on this day.":"The account was already paid off on day "+firstZero+"."):(isFloor?"The matched Baseline rule raised the displayed stress status. ": "The displayed status came from this scenario’s own monitoring rules. ")+(r.count?"The primary operational alert was "+human(r.alert).toLowerCase()+", across "+r.count+" active "+(r.count===1?"family":"families")+". ":"No operational alert family was active. ");
  stats=tdList([["Eligible sales",money(r.sales)],["Actual remittance",money(r.rem)],["Closing receivable",money(r.closing)],["Cumulative remittance pace",r.pace==null?"Unavailable":(100*r.pace).toFixed(2)+"% of expected"],["Cumulative shortfall",money(r.shortfall)]])+'<p class="footnote">'+esc("Raw indicators: "+(flags.join(", ")||"none flagged")+".")+'</p>';
 }
 const finalState=human(journey.states[rr[rr.length-1][2]]),out=ep&&ep[0]>=0?human(journey.endpoints[ep[0]]):"Record unavailable",queue=ep&&ep[2]>=0?human(journey.queues[ep[2]]):"Record unavailable";
 const ribbon=rr.map(v=>{
  const name=journey.states[v[2]],label="Days "+v[0]+"–"+v[1]+": "+human(name)+". Inspect day "+v[0]+".";
  return '<button class="episode '+esc(name.toLowerCase())+'" style="flex-grow:'+(v[1]-v[0]+1)+'" data-day="'+v[0]+'" aria-label="'+esc(label)+'" title="'+esc(label)+'"></button>';
 }).join("");
 const usedStates=[...new Set(rr.map(v=>journey.states[v[2]]))].map(name=>'<span class="episode-key"><i class="'+esc(name.toLowerCase())+'"></i>'+esc(human(name))+'</span>').join(" ");
 const timeline=rr.map(v=>'<tr><td>'+v[0]+(v[0]===v[1]?"":"–"+v[1])+'</td><td>'+esc(human(journey.states[v[2]]))+'</td><td>'+esc(human(journey.alerts[v[3]])||"Unavailable")+'</td><td>'+v[6]+'</td></tr>').join("");
 return '<article class="decision-card journey"><p class="eyebrow">'+title+' · Day '+day+'</p><h3>'+esc(r?human(r.state):"Daily record loading")+'</h3><p>'+esc(reason)+'</p>'+stats+(r?monitoringInputs(a,ix,day,r,firstZero):"")+'<p><strong>Day 120.</strong> '+esc(finalState)+'. '+esc(out)+'. Queue: '+esc(queue)+'.</p><div class="episode-label"><strong>Status across 120 days</strong><small>Choose a segment to inspect its first day.</small></div><div class="ribbon" role="group" aria-label="Daily monitoring status episodes">'+ribbon+'</div><div class="episode-legend">'+usedStates+'</div><details><summary>See status changes across 120 days</summary><table><thead><tr><th>Days</th><th>Governed status</th><th>Primary alert at start</th><th>Days raised by matched rule</th></tr></thead><tbody>'+timeline+'</tbody></table></details></article>';
}
function drawCase(){
 if(!data)return;
 const a=visible.find(x=>x[0]===selected);
 if(!a){$("case").innerHTML='<p class="eyebrow">Merchant decision</p><h2>No application selected</h2><p>Choose a merchant from the current results, or reset the filters.</p>';return;}
 const b=a[6],s=a[7],book=journey?([6,7].map(i=>journey.paths[pathKey(a,i)]?"booked":"no booking").join(" / ")):"loading";
 const shown=Receipts.ready(code,a[0]);
 const current=code+":"+a[0],generation=studyRequest;
 if(!shown && readReceipt!==current&&!Receipts.failed(code,a[0])){
  readReceipt=current;
  Receipts.ensure(code,a[0]).then(()=>{
   if(!data||generation!==studyRequest||current!==code+":"+selected)return;
   drawCase();
   if(caseView==="monitoring"||isReceiptView(caseView))toView(caseView);
  });
 }
 const navigation='<nav class="story-nav" aria-label="Explore this application">'+
  storyLink("baseline","Baseline")+storyLink("stress","Recession Energy")+storyLink("comparison","What changed")+storyLink("monitoring","Daily monitoring")+'</nav>';
 let receiptHtml="";
 if(shown){
  receiptHtml='<div class="story-decisions">'+Receipts.card(code,a,6)+Receipts.card(code,a,7)+'</div>'+
   '<section id="receipt-comparison" tabindex="-1" aria-label="Compare the two decisions">'+Receipts.comparison(code,a)+
   '<div class="story-next">'+storyLink("monitoring","Continue to daily monitoring")+'</div></section>';
 }
 else if(Receipts.failed(code,a[0])){receiptHtml='<p class="emptybox">The detailed receipt could not be loaded. Check that the data/receipts folder was extracted with the page.</p>';}
 else{receiptHtml='<p class="note" role="status">Opening the merchant’s underwriting receipts…</p>';}
 const deep=code==="local750"?'<a id="original-records" href="'+esc(historicalURL())+'">Inspect the original candidates, gates and daily records</a>':"";
 $("case").innerHTML='<div class="applicant-context"><p class="eyebrow">Selected application · '+esc(studyMeta(code).name)+'</p><h2>Merchant '+id6(a[0])+'</h2><p>'+esc([term(a[1]),term(a[2]),term(a[3]),term(a[4])].join(" · "))+'</p>'+
  '<p class="tagline">'+esc("Requested "+money(a[5])+". Baseline: "+short[b[0]]+". Recession Energy: "+short[s[0]]+".")+'</p>'+
  '<p class="footnote">Booking evidence (Baseline / stress): '+esc(book)+'.</p></div>'+navigation+receiptHtml+
  '<div class="heading" id="monitorPanel" tabindex="-1"><div><p class="eyebrow">After funding</p><h2>Daily monitoring</h2></div><label>Inspect monitoring day<input id="caseDay" type=number min=1 max=120 value="'+day+'"></label></div><p>Follow balances and the signals the lender could use that day. The day-120 servicing disposition is shown separately.</p><div class="panels">'+journeyPanel(a,6)+journeyPanel(a,7)+'</div>'+
  '<div class="story-next">'+storyLink("case","Return to this application")+storyLink("applications","Find another merchant")+(deep?deep:"")+'</div>';
 updateStoryNavigation();
 $("caseDay").addEventListener("change",e=>setDay(e.target.value));
 for(const segment of $("case").querySelectorAll("[data-day]"))segment.onclick=()=>setDay(segment.dataset.day);
}
function render(){
 if(!data)return;subset=filterPosture(fetchScope());drawOverview();$("scopeDaily").textContent=scopeDaily(subset);drawPair();drawList();
 if(!visible.some(r=>r[0]===selected))selected=visible[0]?.[0]??null;
 drawList();drawCase();
}
function setDay(x,view="monitoring"){caseView=view;day=Math.max(1,Math.min(120,parseInt(x,10)||1));$("asof").value=day;render();writeURL(false);}
function positionSelected(){const index=visible.findIndex(a=>a[0]===selected);if(index>=0){pageNo=Math.floor(index/rowsPerPage);drawList();}}
function stateHash(view){
 const hash=new URLSearchParams({study:code});
 if(selected!==null)hash.set("merchant",id6(selected));
 for(const id of ["industry","size","relation","metric","posture","lookup"]){if($(id).value)hash.set(id,$(id).value);}
 if($("metric").value){hash.set("side",$("side").value);hash.set("direction",$("direction").value);hash.set("band",$("band").value);}
 if($("posture").value)hash.set("postureSide",$("postureSide").value);
 if(pair)hash.set("pair",pair.join("-"));if(day!==1)hash.set("day",day);if(view)hash.set("view",view);
 return "#"+hash.toString();
}
function writeURL(push){
 if(!data||pending)return;
 const url=stateHash(caseView);
 if(location.hash!==url)history[push?"pushState":"replaceState"](null,"",url);
}
const routeIds={"sales-diagnostic":"sales-diagnostic","policy-experiment":"policy-experiment","portfolio-day":"portfolio-day",top:"top","study-finder":"study-finder","research-media":"research-media","featured-films":"featured-films","research-context":"research-context","decision-guide":"decision-guide",filters:"filters",borderline:"borderline",movement:"movement","portfolio-matrix":"portfolio-matrix",applications:"applications",case:"case",baseline:"receipt-baseline",stress:"receipt-stress",comparison:"receipt-comparison",monitoring:"monitorPanel",studies:"studies",sources:"sources"};
const questionRoute=/^(baseline|stress)-(evidence|cost|rule|risk|return)$/;
function isReceiptView(view){
 return view==="baseline"||view==="stress"||view==="comparison"||questionRoute.test(view);
}
function routeId(view){
 return questionRoute.test(view)?view:Object.hasOwn(routeIds,view)?routeIds[view]:null;
}
function storyLink(view,label){
 return '<a data-route="'+view+'" href="'+esc(stateHash(view))+'">'+esc(label)+'</a>';
}
function historicalURL(){
 const pane=caseView.split("-")[0];
 const params=new URLSearchParams({account:id6(selected),day:String(day),view:caseView==="monitoring"?"monitoring":"case"});
 if(["baseline","stress","comparison"].includes(pane))params.set("section","story-"+caseView);
 const origin=new URLSearchParams(stateHash(caseView).slice(1));
 if(questionRoute.test(caseView)||["industry","size","relation","metric","lookup","posture","pair"].some(k=>origin.has(k)))params.set("origin",origin.toString());
 return "historical.html#"+params.toString();
}
function updateStoryNavigation(){
 const active=caseView==="case"||!caseView?"baseline":caseView.split("-")[0];
 const original=$("original-records");
 if(original&&code==="local750"&&selected!==null)original.href=historicalURL();
 for(const link of $("case").querySelectorAll(".story-nav a[data-route]")){
  if(link.dataset.route===active)link.setAttribute("aria-current","location");
  else link.removeAttribute("aria-current");
 }
}
function toView(view){
 const id=routeId(view),target=id&&$(id);
 if(!target)return;
 if(!target.hasAttribute("tabindex"))target.setAttribute("tabindex","-1");
 target.focus({preventScroll:true});
 target.scrollIntoView({block:"start"});
}
function selectApp(id){if(!data)return;selected=id;caseView="case";drawList();drawCase();writeURL(true);toView("case");}
function studyControls(ready) {
 for (const id of ["movement","applications"]) $(id).hidden=!ready;
 for (const id of ["reset","industry","size","relation","metric","side","direction","band"]) $(id).disabled=!ready;
}
function showStudyStatus(k,params,failed) {
 const name=studyMeta(k).name, id=readNum(params.get("merchant")||"");
 const subject=id===null?name:"merchant "+id6(id)+" in "+name;
 const message=failed?"Could not open "+subject+".":"Opening "+subject+"…";
 $("load").textContent=message;
 $("case").setAttribute("aria-busy",String(!failed));
 $("case").innerHTML='<p class="eyebrow">Merchant decision</p><h2>'+esc(message)+'</h2>';
 if(failed){
  $("case").insertAdjacentHTML("beforeend",'<p>Check the connection or, for offline use, extract the full workbench with its data folder.</p><button type="button" id="retryStudy">Retry this study</button>');
  $("retryStudy").onclick=()=>openStudy(k,params,true);
 }
}
function navigateStudy(params){
 const hash="#"+params.toString();
 if(location.hash!==hash)history.pushState(null,"",hash);
 openStudy(params.get("study"),params,true);
}
async function openStudy(k,params=new URLSearchParams(),fromLink=false){
 // A browser fragment changes immediately, before its hashchange handler runs.
 const openingHash=location.hash;
 if(!studyMeta(k))k="local750";const token=++studyRequest;pending=true;data=null;journey=null;daily=null;bank=null;readReceipt=null;
 $("study").value=k;$("finderStudy").value=k;
 selected=null;pair=null;subset=[];paired=[];visible=[];
 $("source").textContent="";
 studyControls(false);
 showStudyStatus(k,params,false);
 if(fromLink && ["case","baseline","stress","comparison","monitoring"].includes(params.get("view")))toView("case");
 try{
  const [, , , loadedDaily, loadedBank]=await Promise.all([
   getScript("data/"+k+".js"),getScript("data/"+k+"-journeys.js"),getScript("data/receipts/"+k+"-scope.js"),
   getDaily(k).catch(()=>null),getBank(k)
  ]);
  if(token!==studyRequest||location.hash!==openingHash)return;
  code=k;data=MSBF_STUDIES[k];journey=MSBF_JOURNEYS[k];daily=loadedDaily;bank=loadedBank;
  studyControls(true);configureFilters();resetChoice();day=Math.max(1,Math.min(120,Number(params.get("day"))||1));$("asof").value=day;
  $("posture").innerHTML=option("","All applications")+journey.states.map(v=>option(v,human(v))).join("");$("postureSide").value="either";
  for(const id of ["industry","size","relation","metric","posture","postureSide"]){const v=params.get(id);if(v&&[...$(id).options].some(o=>o.value===v))$(id).value=v;}
  configureBand();for(const id of ["side","direction","band"]){const v=params.get(id);if(v&&[...$(id).options].some(o=>o.value===v))$(id).value=v;}
  const group=params.get("pair");if(group&&/^[0-6]-[0-6]$/.test(group))pair=group.split("-").map(Number);
  $("lookup").value=params.get("lookup")||"";const requested=readNum(params.get("merchant")||"");
  selected=requested??(k==="local750"?749:null);
  const requestedView=params.get("view")||"";caseView=routeId(requestedView)?requestedView:"";
  const unknown=requested!==null&&!data.rows.some(a=>a[0]===requested);
  if(unknown){
   $("lookup").value=id6(requested);selected=null;
   $("finderStatus").textContent="Merchant "+id6(requested)+" was not found in "+studyMeta(k).name+". Choose another study or leave the number empty to browse.";
  }
  $("load").textContent=unknown?"Merchant "+id6(requested)+" is absent from this study.":(daily?"":"Your browser could not decode the daily file. The saved status history remains available.");
  if($("lookupStudyName"))$("lookupStudyName").textContent=studyMeta(k).name;
  $("source").innerHTML="Selected study: <strong>"+esc(studyMeta(k).name)+'</strong>. <a href="https://github.com/andrew-goad/andrew-goad.github.io/releases/download/source-protection-showcase-2026-12-05-S2/'+esc(studyMeta(k).asset)+'">Download the recorded Tableau workbook</a>. Source identity: '+esc(data.scopedSource)+'.';
  render();$("case").setAttribute("aria-busy","false");positionSelected();pending=false;writeURL(false);if(fromLink&&caseView)toView(caseView);
 }catch(e){if(token!==studyRequest||location.hash!==openingHash)return;pending=false;data=null;studyControls(false);showStudyStatus(k,params,true);console.error(e);}
}
function setupStudyFinder() {
 const study=$("finderStudy"), input=$("finderMerchant"), status=$("finderStatus"), submit=$("finderSubmit");
 study.innerHTML=MSBF_META.map(s=>option(s.code,s.name)).join("");
 function edited() {
  input.removeAttribute("aria-invalid");
  status.textContent="";
  submit.textContent=input.value.trim()?"Open merchant":"Browse applications";
 }
 input.addEventListener("input",edited);
 study.addEventListener("change",edited);
 window.addEventListener("hashchange",edited);
 document.addEventListener("click",event=>{
  if(event.target.closest('a[href^="#"]'))edited();
 });
 $("studyFinderForm").addEventListener("submit",event=>{
  event.preventDefault();
  edited();
  const k=study.value, meta=studyMeta(k), raw=input.value.trim();
  const params=new URLSearchParams({study:k});
  let view="applications";
  if(raw){
   const id=readNum(raw.replace(/^M/i,""));
   function invalid(message){
    status.textContent=message;
    input.setAttribute("aria-invalid","true");
    input.focus();
   }
   if(id===null||id<1){invalid("Enter a merchant number such as 749 or 000749.");return;}
   if(data && k===code && !data.rows.some(row=>row[0]===id)){
    invalid("Merchant "+id6(id)+" was not found in "+meta.name+". Choose another study or leave the number empty to browse.");
    return;
   }
   params.set("merchant",id6(id));view="case";
  }
  params.set("view",view);
  navigateStudy(params);
 });
}

function setup(){
 setupStudyFinder();
 $("study").innerHTML=MSBF_META.map(s=>option(s.code,s.name)).join("");
 $("allstudies").innerHTML='<thead><tr><th>Study</th><th>Matched merchants</th><th>Baseline authorized</th><th>Stress authorized</th><th>Changed decisions</th></tr></thead><tbody>'+MSBF_META.map(s=>'<tr><td><button data-study="'+s.code+'">'+esc(s.name)+'</button></td><td>'+num(s.records)+'</td><td>'+num(s.base)+'</td><td>'+num(s.stress)+'</td><td>'+num(s.changed)+'</td></tr>').join("")+'</tbody>';
 for(const id of ["industry","size","relation","posture","postureSide"]){
  $(id).addEventListener("change",()=>{resetChoice();caseView="";render();writeURL(false);});
 }
 // Borderline criteria narrow the selected decision group. Keep its identity even at zero matches.
 for(const id of ["metric","side","direction","band"]){
  $(id).addEventListener("change",()=>{
   if(id==="metric")configureBand();
   pageNo=0;caseView="";render();positionSelected();writeURL(false);
  });
 }
 $("reset").onclick=()=>{configureFilters();$("posture").value="";$("postureSide").value="either";resetChoice();caseView="";day=1;$("asof").value=1;render();writeURL(false);};
 $("lookup").addEventListener("input",()=>{pageNo=0;render();caseView="";writeURL(false);});
 $("asof").addEventListener("change",e=>setDay(e.target.value,"movement"));
 $("matrix").onclick=e=>{const el=e.target.closest("[data-pair]");if(!el)return;const x=el.dataset.pair.split(",").map(Number);pair=pair&&x[0]===pair[0]&&x[1]===pair[1]?null:x;pageNo=0;selected=null;$("lookup").value="";caseView="";render();writeURL(false);};
 $("clearPair").onclick=()=>{pair=null;pageNo=0;render();writeURL(false);};$("list").onclick=e=>{const b=e.target.closest("[data-id]");if(b)selectApp(Number(b.dataset.id));};
 $("prev").onclick=()=>{if(pageNo>0){pageNo--;drawList();}};$("next").onclick=()=>{pageNo++;drawList();};
 function choose(k,view){const p=new URLSearchParams({study:k});if(view)p.set("view",view);navigateStudy(p);}
 $("study").onchange=e=>choose(e.target.value,"filters");$("allstudies").onclick=e=>{const b=e.target.closest("[data-study]");if(b)choose(b.dataset.study,"filters");};
 document.addEventListener("click",e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const link=e.target.closest('a[href^="#"]');if(!link)return;
  const fragment=link.hash.slice(1);
  const view=link.dataset.route||(!fragment.includes("=")&&routeId(fragment)?fragment:"");
  if(!view){
   if(link.hash===location.hash){
    const wanted=new URLSearchParams(fragment).get("view");
    if(routeId(wanted)){e.preventDefault();toView(wanted);}
   }
   return;
  }
  e.preventDefault();
  link.closest(".menu")?.removeAttribute("open");
  if(!data||pending){
   const incoming=location.hash.slice(1);
   const params=incoming.includes("=")?new URLSearchParams(incoming):new URLSearchParams();
   if(!studyMeta(params.get("study")))params.set("study","local750");
   params.set("view",view);
   const next="#"+params.toString();
   if(location.hash!==next)location.hash=next;
   return;
  }
  caseView=view;writeURL(true);updateStoryNavigation();toView(view);
 });
 function urlState(){
  if(window.msbfArchiveFragment===location.hash)return;
  const fragment=location.hash.slice(1);
  const p=new URLSearchParams(fragment);
  if(routeId(fragment))p.set("view",fragment);
  openStudy(p.get("study")||"local750",p,true);
 }
 window.addEventListener("hashchange",urlState);urlState();
}setup();
