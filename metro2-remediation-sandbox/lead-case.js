(() => {
  'use strict';
  const caseTrace=document.querySelector('.lead-trace');
  if(!caseTrace)return;
  const detail=caseTrace.querySelector('.trace-detail');
  const months=Array.from(caseTrace.querySelectorAll('.trace-buttons button'));
  function select(index,write=false){
    const button=months[index];if(!button)return;
    months.forEach(month=>month.setAttribute('aria-pressed',String(month===button)));
    detail.querySelector('h3').textContent=button.dataset.date;
    detail.querySelector('p').textContent=button.dataset.why;
    if(write){
      const url=new URL(location.href);url.searchParams.set('lead-month',String(index));
      if(url.href!==location.href)try{history.pushState(history.state,'',url);}catch{}
    }
  }
  function restore(){
    const value=new URLSearchParams(location.search).get('lead-month');
    select(value!==null && /^[0-5]$/.test(value)?Number(value):3);
  }
  months.forEach((button,index)=>{
    button.addEventListener('click',()=>select(index,true));
    button.addEventListener('keydown',event=>{
      const next=event.key==='ArrowRight'?Math.min(index+1,months.length-1):event.key==='ArrowLeft'?Math.max(index-1,0):event.key==='Home'?0:event.key==='End'?months.length-1:null;
      if(next===null)return;event.preventDefault();months[next].focus();select(next,true);
    });
  });
  window.addEventListener('popstate',restore);restore();
})();
