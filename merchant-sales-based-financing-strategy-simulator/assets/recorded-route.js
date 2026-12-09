/* Recorded links retain study, account, date and all meaningful filters.
 * Explicit query values take precedence over legacy #study= fallbacks.
 * A complete #view? selection keeps the pre-existing saved-selection rule.
 * Static cross-study receipts have a limited field contract; other dimensions
 * stay in the Explorer and are validated there rather than being discarded.
 */
'use strict';
(() => {
  const script = document.currentScript;
  const legacyTarget = script.dataset.destination;
  const page = location.pathname.split('/').pop();
  const overview = ['index.html',''].includes(page);
  const isTracker = key => /^utm_[a-z0-9_]+$|^(gclid|fbclid|msclkid|mc_cid|mc_eid)$/i.test(key);
  const isAccountView = view => ['case','monitoring','baseline-cost'].includes(view);
  function canonical(input) {
    const output = new URLSearchParams();
    for (const [key,value] of input) output.append(key === 'merchant' ? 'app' : key,value);
    if (output.get('mode') === 'study' && (!output.has('study') || ['all','local750','take4','aws750','aws2500','aws25000'].includes(output.get('study')))) output.delete('mode');
    return output;
  }
  function followRecordedRoute() {
    if (window.MSBFRC21Route?.active) return;
    const query = canonical(new URLSearchParams(location.search));
    const hash = location.hash.slice(1);
    const saved = hash.startsWith('view?');
    const legacyFragment = !saved && hash.includes('=');
    const oldPopulation = !saved && hash === '25000/outcomes';
    const legacyQuery = new URLSearchParams(location.search).has('merchant') || query.has('view');
    let input = new URLSearchParams(query);
    let anchor = '';
    if (saved) {
      const fragment = canonical(new URLSearchParams(hash.slice(5)));
      if (fragment.has('study')) input = fragment;
      else {
        for (const key of new Set(fragment.keys())) input.delete(key);
        for (const [key,value] of fragment) input.append(key,value);
      }
      anchor = input.get('anchor') || '';
      input.delete('anchor');
    } else if (legacyFragment) {
      input = canonical(new URLSearchParams(hash));
      for (const key of new Set(query.keys())) input.delete(key);
      for (const [key,value] of query) input.append(key,value);
    } else if (oldPopulation) {
      if (!input.has('study')) input.set('study','aws25000');
    } else anchor = hash;

    const semanticKeys = [...new Set([...input.keys()].filter(key=>!isTracker(key)))];
    const unambiguous = semanticKeys.every(key=>new Set(input.getAll(key)).size === 1);
    const id = (input.get('app') || '').replace(/^M/,'');
    const numericId = /^\d+$/.test(id) ? Number(id) : null;
    const day = input.get('day');
    const view = input.get('view');
    const receiptDay = [6449,11187].includes(numericId) ? '30' : numericId === 5143 ? '120' : null;
    const exactReceipt = !legacyTarget && unambiguous && input.get('study') === 'aws25000' &&
      semanticKeys.every(key=>['study','app','day','view'].includes(key)) &&
      receiptDay !== null && day === receiptDay && (view === null || view === 'monitoring') &&
      ['', 'monitor', 'detail'].includes(anchor);
    if (exactReceipt) {
      location.replace(new URL('cross-study/M'+String(numericId).padStart(6,'0')+'.html',location.href).href);
      return;
    }
    const stressExample = unambiguous && input.get('study') === 'aws25000' && numericId === 6 && day === null && view === 'stress-rule';
    if (stressExample) { input.delete('view'); input.set('app','M000006'); anchor = 'detail'; }
    const overviewAccount = overview && input.has('app');
    if (!legacyTarget && !legacyFragment && !legacyQuery && !oldPopulation && !overviewAccount) return;

    const destination = new URL(legacyTarget || (oldPopulation && !overviewAccount ? 'index.html' : 'portfolio.html'),location.href);
    const hasState = [...input.keys()].some(key=>!isTracker(key));
    if (legacyTarget && !hasState) {
      for (const [key,value] of input) destination.searchParams.append(key,value);
      if (anchor) destination.hash = anchor;
    } else {
      const translated = new URLSearchParams();
      const views = input.getAll('view');
      const selectedView = views[0];
      const validView = views.length && new Set(views).size === 1 && isAccountView(selectedView);
      for (const [key,value] of input) if (key !== 'view' || !validView) translated.append(key,value);
      if (validView && !translated.has('app')) translated.append('app','');
      if (!anchor && validView) anchor = selectedView === 'monitoring' ? 'monitor' : 'detail';
      if (legacyFragment || legacyQuery || overviewAccount || !['index.html','portfolio.html'].includes(destination.pathname.split('/').pop())) destination.pathname = new URL('portfolio.html',location.href).pathname;
      if (!anchor && legacyTarget && destination.pathname.endsWith('/index.html')) anchor = destination.hash.slice(1);
      destination.search = translated.toString();
      destination.hash = anchor;
    }
    if (destination.href !== location.href) location.replace(destination.href);
  }
  window.addEventListener('hashchange',followRecordedRoute);
  followRecordedRoute();
})();
