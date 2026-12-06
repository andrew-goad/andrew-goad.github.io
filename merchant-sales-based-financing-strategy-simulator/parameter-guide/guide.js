(() => {
  'use strict';
  const form = document.getElementById('filters');
  const search = document.getElementById('search');
  const access = document.getElementById('access');
  const category = document.getElementById('category');
  const count = document.getElementById('count');
  const groups = Array.from(document.querySelectorAll('.group'));
  const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
  const aliases = {
    minimum_counteroffer_ratio:'minimum share offered offer floor counteroffer minimum amount percent percentage',
    maximum_exposure_reduction:'counteroffer floor maximum cut complement',
    exact_supported_horizons_days:'30 60 90 term length target days',
    human_review_conditions:'underwriter manual review referral',
    balance_buffer_days_center:'cash buffer runway cash cushion',
    industry_daily_sales_volatility:'unsteady sales swing variability',
    processor_tenure_min_months:'processor history preflight 36 months 24',
    industry_zero_sales_day_probability:'days with no sales',
    strict_max_integrated_risk_tier:'automatic funding risk score ceiling',
    requested_remittance_rate_center:'share of sales holdback percent percentage',
    expected_payoff_day_weight:'repayment deadline requested term'
  };
  const fields = Array.from(document.querySelectorAll('.field')).map(node => {
    const id = node.id.slice(6);
    const group = node.closest('.group').querySelector('h3').textContent;
    const terms = normalize([id,node.querySelector('summary strong').textContent,group,node.querySelector('dl').textContent,aliases[id] || ''].join(' '));
    return {node,terms};
  });
  function show() {
    const words = normalize(search.value).split(' ').filter(Boolean);
    let visible = 0;
    for (const {node,terms} of fields) {
      const match = (!access.value || node.dataset.access === access.value) &&
        (!category.value || node.dataset.category === category.value) && words.every(word => terms.includes(word));
      node.hidden = !match;
      if (match) visible++;
    }
    for (const g of groups) g.hidden = !g.querySelector('.field:not([hidden])');
    count.textContent = visible ? visible+' of '+fields.length+' fields' : 'No matching fields. Try a shorter search or clear a filter.';
  }
  function reveal() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target || !target.classList.contains('field')) return;
    form.reset();
    show();
    target.open = true;
    requestAnimationFrame(() => target.scrollIntoView({block:'start',behavior:'instant'}));
  }
  form.hidden = false;
  form.addEventListener('input',show);
  form.addEventListener('change',show);
  form.addEventListener('reset',() => requestAnimationFrame(show));
  form.addEventListener('submit',event => event.preventDefault());
  window.addEventListener('hashchange',reveal);
  document.addEventListener('click',event => {
    const a = event.target.closest('a[href^="#field-"]');
    if (a && a.hash === location.hash) reveal();
  });
  show(); reveal();
})();
