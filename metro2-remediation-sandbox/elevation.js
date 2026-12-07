/* Navigation presentation only. Does not compute or alter remediation outcomes. */
(() => {
  'use strict';
  function openParents(target) {
    for (let node=target; node; node=node.parentElement) {
      if (node.tagName==='DETAILS') node.open=true;
    }
  }
  function arrival() {
    let id;
    try { id=decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if (!id) return;
    const target=document.getElementById(id) || (/^(account|q|treatment|review)=/.test(id) ? document.getElementById('explorer') : null);
    if (!target) return;
    openParents(target);
    if (!id.startsWith('account=')) target.scrollIntoView({block:'start'});
  }
  function tables(root=document) {
    for (const table of root.querySelectorAll('table')) {
      if (table.parentElement.classList.contains('table-scroll')) continue;
      const wrapper=document.createElement('div');
      wrapper.className='table-scroll';wrapper.tabIndex=0;
      wrapper.setAttribute('role','region');
      wrapper.setAttribute('aria-label',table.caption?.textContent?.trim() || 'Evidence table, scroll horizontally if needed');
      table.before(wrapper);wrapper.append(table);
    }
  }
  function start() {
    tables();arrival();
    document.addEventListener('click',event=>{
      const link=event.target.closest('a[href]');if(!link)return;
      const url=new URL(link.href,location.href);
      if (url.origin!==location.origin || url.pathname!==location.pathname || !url.hash) return;
      let id;try{id=decodeURIComponent(url.hash.slice(1));}catch{return;}
      const target=document.getElementById(id) || (id.startsWith('account=')?document.getElementById('explorer'):null);
      if(target)openParents(target);
      if(url.hash===location.hash)arrival();
    });
    window.addEventListener('hashchange',arrival);
    window.addEventListener('popstate',arrival);
    window.addEventListener('pageshow',arrival);
    // Explorer tables are replaced as the selected account changes.
    const explorer=document.getElementById('explorer');
    if(explorer)new MutationObserver(()=>tables(explorer)).observe(explorer,{childList:true,subtree:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
