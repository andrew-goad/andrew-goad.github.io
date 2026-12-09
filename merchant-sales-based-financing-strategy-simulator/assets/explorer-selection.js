'use strict';
window.MSBFExplorerPrint = (() => {
  const number = new Intl.NumberFormat('en-US');
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  let selection;
  let unavailable = '';
  let exampleMessage = '';

  function add(parent, tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    parent.append(el);
    return el;
  }
  function applications(n) {
    return number.format(n) + (n === 1 ? ' application' : ' applications');
  }
  function dollars(cents) {
    return Number.isFinite(cents) ? money.format(cents / 100) : 'Unavailable';
  }
  function set(view, study, transition, route) {
    selection = { view, study, transition, route };
    unavailable = '';
    updateButton();
  }
  function setUnavailable(message) {
    selection = undefined;
    unavailable = message;
    document.getElementById('print-explorer-selection').hidden = true;
  }
  function updateButton() {
    if (!selection) return;
    const button = document.getElementById('print-explorer-selection');
    const queue = document.getElementById('review-route').value;
    button.hidden = false;
    button.textContent = 'Print ' + applications(selection.view.n) + ' · ' + window.MSBFReviewEconomics.titles[queue];
  }
  function ledger(sheet, heading, rows) {
    add(sheet, 'h2', heading);
    const table = add(sheet, 'table');
    const head = add(add(table, 'thead'), 'tr');
    for (const col of ['Measure', 'Baseline', 'Recession Energy']) add(head, 'th', col).scope = 'col';
    const body = add(table, 'tbody');
    for (const [key, label, values, total] of rows) {
      const row = add(body, 'tr', undefined, total ? 'print-total' : '');
      row.dataset.measure = key;
      add(row, 'th', label).scope = 'row';
      for (const value of values) add(row, 'td', value);
    }
  }
  function render() {
    const sheet = document.getElementById('explorer-print-sheet');
    sheet.replaceChildren();
    add(sheet, 'p', 'Andrew R. Goad  /  Merchant sales-based financing', 'print-byline');
    add(sheet, 'h1', 'Portfolio Explorer selection');
    if (!selection) {
      add(sheet, 'p', unavailable || 'Selection unavailable.');
      return;
    }
    const { view, study, transition, route } = selection;
    const queue = document.getElementById('review-route').value;
    const q = window.MSBFReviewEconomics.summary(view, queue, transition);
    add(sheet, 'p', study + ' · ' + (view.industry || 'All industries') + ' · ' + (view.source || 'All acquisition sources'), 'print-scope');
    add(sheet, 'p', applications(view.n) + ' · ' + (route || 'All decision transitions') + ' · ' + window.MSBFReviewEconomics.titles[queue], 'print-scope');
    if (document.getElementById('search').value || document.getElementById('near-gate').value !== 'all') {
      add(sheet, 'p', 'Portfolio totals cover all matching applications. Merchant search and boundary filters narrow the examples available to inspect.', 'print-note');
    }
    if (exampleMessage) add(sheet, 'p', 'Merchant example · ' + exampleMessage, 'print-note');
    if (!view.n) {
      add(sheet, 'p', 'No applications match this selection.');
      return;
    }
    const s = view.sides;
    const a = view.acquisition.sides;
    const count = (sides, key) => sides.map(v => number.format(v[key]));
    const cash = (sides, key) => sides.map(v => dollars(v[key]));
    ledger(sheet, 'Booked campaign economics', [
      ['funded','Funded advances', count(s, 'funded')],
      ['principal','Booked principal', cash(s, 'principal')],
      ['repayment','Contractual repayment', cash(s, 'repayment')],
      ['revenue','Financing revenue', cash(s, 'revenue')],
      ['costs','Operating and financing costs', cash(s, 'costs')],
      ['loss','Modeled loss', cash(s, 'loss')],
      ['capital','Capital charge', cash(s, 'capital')],
      ['contribution','Contract contribution', cash(s, 'contribution')],
      ['incurredUnfunded','Acquisition on unfunded applications', cash(a, 'incurredUnfunded')],
      ['fundedIncrementHigh','Additional acquisition on funded advances', cash(a, 'fundedIncrementHigh')],
      ['netLow','Projected contribution after campaign acquisition', cash(a, 'netLow'), true],
      ['required','Required return over the booked terms', cash(s, 'required')],
      ['surplusLow','Surplus / shortfall against the required return', cash(a, 'surplusLow'), true]
    ]);
    if (q) {
      ledger(sheet, window.MSBFReviewEconomics.titles[queue] + ' · if every priced proposal booked', [
        ['selectedN','Priced proposals / review cases', q.sides.map(v => number.format(v.selectedN) + ' / ' + number.format(v.n))],
        ['proposalPrincipal','Additional proposed principal', cash(q.sides, 'principal')],
        ['upliftLow','Incremental campaign contribution', cash(q.sides, 'upliftLow')],
        ['proFormaFunded','Whole campaign · funded advances', count(q.sides, 'proFormaFunded')],
        ['proFormaPrincipal','Whole campaign · principal', cash(q.sides, 'proFormaPrincipal')],
        ['proFormaNet','Whole campaign · projected contribution', cash(q.sides, 'proFormaNet'), true],
        ['proFormaSurplus','Whole campaign · surplus / shortfall', cash(q.sides, 'proFormaSurplus'), true]
      ]);
      add(sheet, 'p', 'Assumes human approval and merchant acceptance on the recorded terms. Acquisition costs are counted once. Incremental review labor is unmeasured and excluded from projected contribution.', 'print-note');
    } else {
      add(sheet, 'p', 'Review proposal economics are unavailable for this selection.');
    }
    const withFunded = key => s.map(v => v.funded ? number.format(v[key]) + ' / ' + number.format(v.funded) : 'No funded advances');
    ledger(sheet, 'Simulated collections on recorded bookings', [
      ['paid120','Paid by day 120 / funded', withFunded('paid120')],
      ['alert120','Past-horizon alert at day 120 / funded', withFunded('alert120')],
      ['balance120','Receivable remaining at day 120', cash(s, 'balance120')]
    ]);
  }
  if (!window.MSBFRC21Route?.active) {
    window.addEventListener('beforeprint', render);
    document.addEventListener('msbf-review-queue', updateButton);
    document.getElementById('print-explorer-selection').addEventListener('click', () => {
      render();
      window.print();
    });
  }
  return { set, setUnavailable, setExampleMessage(message) { exampleMessage = message; } };
})();
