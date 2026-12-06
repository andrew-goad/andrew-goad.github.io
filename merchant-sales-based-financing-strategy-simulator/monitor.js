'use strict';
const chartSeries={
 remittance:{label:'Daily remittance',index:1,format:usd},
 sales:{label:'Eligible daily sales',index:0,format:usd},
 balance:{label:'Remaining receivable',index:2,format:usd},
 pace:{label:'Cumulative repayment pace',index:5,format:pct}
};
const teal='#00675d',amber='#aa590a';
function originalJourneyLinks(study,id){
 const captures=(window.MSBF_ORIGINALS?.[study]||[]).filter(image=>image.report==='P03' && image.merchant===id);
 return captures.map(image=>{
  const label='Original Power BI P03 · '+studies[study]+' · '+applicant(id)+' · '+image.scenario;
  return '<a class="journey-capture" href="'+esc(image.file)+'"><img loading="lazy" src="'+esc(image.file)+'" alt="'+esc(label)+'"><span>Original Power BI P03 · '+esc(image.scenario)+'</span></a>';
 }).join(' ');
}
function sourceCaptureContext(r) {
 const source=sourceFor(r);
 if(!source||!r.channel)return note('The portfolio groups records by acquisition source. “Channel” in a Power BI capture identifies the application’s origination channel.');
 return note('Acquisition source groups the portfolio by how the merchant was acquired ('+esc(source)+'). Channel on the original Power BI capture identifies the application’s origination channel ('+esc(String(r.channel))+').');
}
function monitorAccount(r){
 const target=$('monitor');if(!target)return;
 const paths=pathsFor(r);
 if(!paths.some(Boolean)){
  target.innerHTML='<h3>Daily remittance &amp; active monitoring</h3>'+para('Neither scenario booked an advance for this merchant. Daily collections start with a booked receivable.')+'<a href="portfolio.html?study=take4&amp;app=462#monitor">Compare two funded paths</a>'
   +(originalJourneyLinks(r.study,r.id)?sourceCaptureContext(r)+'<div class="report-links">'+originalJourneyLinks(r.study,r.id)+'</div>':'');return;
 }
 const firstPath=paths.find(Boolean);
 const states=['PAID_OFF','CURRENT','WATCH','UNDERPERFORMING','SEVERE_SHORTFALL','DORMANT_NO_REMITTANCE'];
 const labels=['Paid off','Current','Watch','Underperforming','Severe shortfall','Dormant / no remittance'];
 let day=paths.every(Boolean)?1:(firstPath.findIndex(d=>d[4]!=='NONE')+1||1);
 if((r.study==='local750'&&r.id===749)||(r.study==='take4'&&r.id===462))day=91;
 const linkedDay=Number.isInteger(state.linkDay);
 if(linkedDay) day=state.linkDay;
 let dayTimer;
 function recordDay(defer=false){
  clearTimeout(dayTimer);
  if(defer) dayTimer=setTimeout(()=>{if(svg.isConnected)writeView('monitor');},180);
  else writeView('monitor');
 }
 const payoffs=paths.map(p=>p?p.findIndex(z=>z[2]===0)+1:0);
 const alertStarts=Array.from({length:120},(_,i)=>i+1).filter(d=>paths.some(p=>p&&p[d-1][4]!=='NONE'&&(d===1||p[d-1][4]!==p[d-2][4])));
 target.innerHTML='<div class="eyebrow">Power BI P03 · Merchant application &amp; account journey</div><h3>Account performance and monitoring journey</h3><div class="plotlegend"><span><i class="keysym"></i>Baseline'+(!paths[0]?' · no booking':'')+'</span><span><i class="keysym stress"></i>Recession Energy'+(!paths[1]?' · no booking':'')+'</span></div><p class="note">Compare the remaining receivable, remittance pace and monitoring status on the same servicing day. A pace of 100% means collections are on plan.</p><div class="dayvis"><svg id="plot" style="width:100%;display:block" role="img" aria-label="Account performance and monitoring status over 120 servicing days"></svg><div id="plotTip" class="plot-tip" role="tooltip" hidden></div></div><div class="daycontrols"><label for="scrub">Servicing day <strong id="dnum"></strong></label><input id="scrub" type="range" min="1" max="120" step="1"><button id="nalert" type="button">Next alert onset</button></div><span id="dayStatus" class="sr-only" aria-live="polite"></span>';
 const svg=$('plot');let dims={};const metric='balance';
 function makeChart(){
  const w=Math.max(260,Math.floor(svg.getBoundingClientRect().width)),left=w<550?108:164,pw=w-left-12,x=d=>left+(d-1)*pw/119;
  let chart=''; const txt=(a,b,v,anchor='start')=>'<text x="'+a+'" y="'+b+'" text-anchor="'+anchor+'">'+v+'</text>';
  const grid=(y)=>'<line x1="'+left+'" x2="'+(w-12)+'" y1="'+y+'" y2="'+y+'" stroke="#dbe2db"/>';
  for(const [index,title,top,height] of [[2,'Remaining receivable ($)',34,76],[5,'Remittance pace (%)',162,76],[3,'Monitoring journey',292,118]]){
   const state=index===3,vals=paths.filter(Boolean).flatMap(p=>p.map(row=>row[index]).filter(finite));
   const max=state?5:Math.max(index===5?1:1,...vals), y=v=>top+height-(state?states.indexOf(v)/5:v/max)*height;
   chart+=txt(5,top-13,title);
   for(const v of state?states:[0,max/2,max]){
    const label=state?labels[states.indexOf(v)]:index===5?Math.round(v*100)+'%':usd(v).split('.')[0];
    chart+=grid(y(v));
    if(state && w<550 && v==='DORMANT_NO_REMITTANCE'){
     chart+='<text x="'+(left-6)+'" y="'+(y(v)+1)+'" text-anchor="end"><tspan>Dormant / </tspan><tspan x="'+(left-6)+'" dy="11">no remittance</tspan></text>';
    }else{
     chart+=txt(left-6,y(v)+3,label,'end');
    }
   }
   if(index===5)chart+='<line x1="'+left+'" x2="'+(w-12)+'" y1="'+y(1)+'" y2="'+y(1)+'" stroke="#677975" stroke-dasharray="2 4"><title>100% of plan</title></line>';
   paths.forEach((p,j)=>{if(!p)return;let line='',fresh=true;for(let k=0;k<p.length;k++){
    const v=p[k][index];if(state?!states.includes(v):!finite(v)){fresh=true;continue}
    line+=fresh?'M'+x(k+1)+' '+y(v):state?'H'+x(k+1)+'V'+y(v):'L'+x(k+1)+' '+y(v);fresh=false;
   }chart+='<path fill="none" stroke="'+[teal,amber][j]+'" stroke-width="'+(j?2:3.5)+'" '+(j?'stroke-dasharray="5 3"':'')+' d="'+line+'"/>';});
  }
  for(const d of [1,30,60,90,120])chart+=txt(x(d),433,d,d===120?'end':'middle');
  chart+=txt(left+pw/2,453,'Servicing day','middle')+'<g id="cursor"></g>';svg.setAttribute('viewBox','0 0 '+w+' 465');svg.setAttribute('height','465');svg.style.font='11px system-ui';svg.innerHTML=chart;dims={left,pw,width:w,x,top:24,bottom:410};selectDay(day);
 }
 function selectDay(v){
  day=Math.max(1,Math.min(120,Math.round(v)));$('dnum').textContent=day;$('scrub').value=day;refreshChartDestination();const def=chartSeries[metric],xp=dims.x(day);
  svg.querySelector('#cursor').innerHTML='<line x1="'+xp+'" x2="'+xp+'" y1="24" y2="410" stroke="#637a74" stroke-dasharray="3 3"/>';
  $('dayStatus').textContent='Day '+day+'. '+paths.map((p,j)=>p?arms[j]+' '+def.format(p[day-1][def.index])+', '+(p[day-1][4]==='NONE'?'no primary alert':alertTitle[p[day-1][4]])+'. '+servicingTip(r.sides[j],p[day-1],day).replace(/<[^>]+>/g,''):arms[j]+' did not book.').join('. ');
 }
 function tip(e){
  const info=$('plotTip'),def=chartSeries[metric],rc=svg.getBoundingClientRect();info.hidden=false;
  info.innerHTML='<b class="tipdate">Day '+day+' · Account performance'+'</b>'+paths.map((p,i)=>{
   const head='<strong class="tiparm"><i class="keysym '+(i?'stress':'')+'"></i>'+arms[i]+'</strong>';
   if(!p)return '<div class="tip-side">'+head+' · No booking</div>';
   const row=p[day-1];const flag=row[4]==='NONE'?'No primary alert':(alertTitle[row[4]]??human(row[4]));
   return '<div class="tip-side">'+head+ ' · '+usd(row[2])+' remaining'+
    '<span>Sales '+usd(row[0])+' · Paid '+usd(row[1])+' · Pace '+(finite(row[5])?pct(row[5]):'Unavailable')+'</span>'+
    '<span>'+human(row[3])+' · '+flag+(row[6]>1?' · '+row[6]+' alert families':'')+'</span>'+servicingTip(r.sides[i],row,day)+'</div>';
  }).join('');
  if(rc.width<550){info.style.left='0';info.style.top='0';return}
  const anchorX=e?e.clientX-rc.left:dims.x(day),anchorY=e?e.clientY-rc.top:dims.top+36;
  info.style.left=Math.max(0,Math.min(rc.width-info.offsetWidth,anchorX+12))+'px';
  info.style.top=Math.max(0,Math.min(rc.height-info.offsetHeight,anchorY-info.offsetHeight-7))+'px';
 }
 const position=e=>{const rc=svg.getBoundingClientRect();return 1+119*((e.clientX-rc.left)*dims.width/rc.width-dims.left)/dims.pw};
 svg.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons){selectDay(position(e));tip(e);recordDay(true)}};svg.onpointerdown=e=>{selectDay(position(e));tip(e);recordDay()};svg.onpointerleave=e=>{if(e.pointerType==='mouse')$('plotTip').hidden=true};
 $('scrub').oninput=e=>{selectDay(Number(e.target.value));tip(null);recordDay()};$('scrub').onfocus=()=>tip(null);$('scrub').onkeydown=e=>{if(e.key==='Escape')$('plotTip').hidden=true};
 $('nalert').disabled=!alertStarts.length;$('nalert').onclick=()=>{selectDay(alertStarts.find(x=>x>day)??alertStarts[0]);tip(null);recordDay()};
 target.insertAdjacentHTML('beforeend',note('Red text identifies a servicing check or a recorded review. The intervention register assigns reviews at day 120. Earlier checks follow the selected day’s alert.'));
  const sourceLinks=originalJourneyLinks(r.study,r.id);
  if(sourceLinks)target.insertAdjacentHTML('beforeend',sourceCaptureContext(r)+'<div class="report-links">'+sourceLinks+'</div>');
  makeChart();if(linkedDay)tip(null);const ro=new ResizeObserver(()=>{if(!svg.isConnected){ro.disconnect();return}if(Math.abs(svg.getBoundingClientRect().width-dims.width)>1.2)makeChart()});ro.observe(svg);
}