/* Keep previously distributed study links usable in an extracted edition.
 * Legacy #CG links supply a fallback only; explicit query scope wins.
 * Complete #view? links retain the existing saved-selection convention.
 * Limited cross-study receipts accept only their recorded fields. Additional
 * filters and edited budgets remain in the Explorer for validation.
 */
(() => {
  const page = location.pathname.split('/').pop();
  const overview = ['index.html',''].includes(page);
  const isTracker = key => /^(utm_.+|gclid|dclid|msclkid|fbclid|mc_cid|mc_eid|ref|referrer)$/i.test(key);
  const fields = ['comparison','product','cell','app','q','near','nearStage','nearArm','day','budget'];
  function canonical(input) {
    const output = new URLSearchParams(input);
    if (!overview && page !== 'explore.html') return output;
    for (const key of fields) {
      const alias = key === 'comparison' ? 'overviewPair' : key === 'budget' ? 'budget' : 'overview'+key[0].toUpperCase()+key.slice(1);
      if (alias === key || !output.has(alias)) continue;
      for (const value of output.getAll(alias)) output.append(key,value);
      output.delete(alias);
    }
    return output;
  }
  function followRecordedRoute() {
    const query = new URLSearchParams(location.search);
    const hash = location.hash.slice(1);
    const saved = hash.startsWith('view?');
    const requested = new URLSearchParams(saved ? hash.slice(5) : query);
    let anchor = saved ? (requested.get('anchor') || '') : hash;
    const bookmark = !saved && /^CG\d+$/.test(hash);
    // Overview's own bookmarks and history use overviewPair/overviewProduct
    // (including the file-mode #view? form). Its native route parser owns those
    // values and validation. Normalize aliases only for an explicit legacy
    // Explorer request, so revisiting an edited Overview stays on the Overview.
    const legacyIntent = bookmark || requested.has('comparison') || requested.has('app') ||
      ['portfolio','paired-case','decision-studio','monitor','find-parameter'].includes(anchor);
    if (overview && !legacyIntent) return false;
    let input = canonical(requested);
    input.delete('anchor');
    if (overview && anchor === 'find-parameter') {
      let issue='';
      for(const key of input.keys()) {
        if(isTracker(key))continue;
        if(!fields.includes(key)){issue='Unrecognized selection field “'+key+'”.';break;}
        if(new Set(input.getAll(key)).size>1){issue='Conflicting values for selection field “'+key+'”.';break;}
      }
      if(!issue && input.has('comparison') && !/^CG(?:0[1-9]|1[0-9]|20)$/.test(input.get('comparison')))issue='The comparison “'+input.get('comparison')+'” is unavailable in this Explorer.';
      if(!issue && input.has('app') && !input.get('comparison'))issue='This case link needs an explicit comparison.';
      if(!issue && input.has('app') && (!/^(?:APP-)?\d+$/.test(input.get('app')) || +input.get('app').replace(/^APP-/,'')<1 || +input.get('app').replace(/^APP-/,'')>50000))issue='This application ID is unavailable in the recorded population.';
      if(issue){
        const show=()=>{let out=document.getElementById('selection-error');if(!out){out=document.createElement('p');out.id='selection-error';out.setAttribute('role','alert');document.querySelector('main')?.prepend(out);}out.textContent=issue+' Choose a valid selection or open the unscoped field guide.';};
        if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show);else show();
        return false;
      }
      const view=new URLSearchParams();for(const key of fields)if(input.has(key))view.set(key,input.get(key));
      const destination=new URL('architecture.html',location.href);
      if(view.size)destination.search=new URLSearchParams({policyView:view.toString()}).toString();
      destination.hash='capability-map';location.replace(destination.href);return true;
    }
    if (bookmark && !input.has('comparison')) input.set('comparison',hash);
    if (bookmark) anchor = 'comparison-results';
    const semanticKeys = [...new Set([...input.keys()].filter(key=>!isTracker(key)))];
    const exactReceipt = semanticKeys.length === 2 && semanticKeys.every(key=>['comparison','app'].includes(key)) &&
      new Set(input.getAll('comparison')).size === 1 && input.get('comparison') === 'CG02' &&
      new Set(input.getAll('app')).size === 1 && /^(?:APP-)?0*37759$/.test(input.get('app') || '') &&
      ['', 'detail', 'paired-case'].includes(anchor);
    if (['index.html','portfolio.html','explore.html',''].includes(page) && exactReceipt) {
      location.replace(new URL('cross-study/APP-00037759.html',location.href).href);
      return true;
    }
    const account = input.has('app') || ['paired-case','decision-studio','monitor'].includes(anchor);
    const comparison = input.has('comparison') || anchor === 'portfolio';
    let destination;
    if (page === 'explore.html' || (overview && (comparison || account)) || (page === 'portfolio.html' && bookmark)) {
      destination = new URL('portfolio.html',location.href);
      destination.search = input.toString();
      destination.hash = bookmark ? '' : account ? (['monitor','decision-studio'].includes(anchor) ? anchor : 'detail') : (saved && anchor ? anchor : 'comparison-results');
    } else if (!['index.html','portfolio.html',''].includes(page)) {
      const link = document.querySelector('[data-destination]');
      if (link) destination = new URL(link.href);
    }
    if (destination && destination.href !== location.href) {
      location.replace(destination.href);
      return true;
    }
    return false;
  }
  window.addEventListener('hashchange',followRecordedRoute);
  followRecordedRoute();
})();
