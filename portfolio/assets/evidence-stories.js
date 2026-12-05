(function (global) {
  'use strict';

  const choiceLabels = Object.freeze({
    restaurant: 'The restaurant pays off first',
    construction: 'The construction business pays off first',
    insufficient: 'Balance alone cannot tell'
  });

  function denominatorView(mode) {
    if (mode !== 'matched' && mode !== 'broad') {
      throw new RangeError('Choose matched or broad.');
    }
    const baseline = mode === 'matched'
      ? { payoffs: 969, funded: 1005 }
      : { payoffs: 3161, funded: 3337 };
    const stress = { payoffs: 962, funded: 1005 };
    baseline.rate = baseline.payoffs / baseline.funded * 100;
    stress.rate = stress.payoffs / stress.funded * 100;
    const difference = stress.rate - baseline.rate;
    return {
      mode: mode,
      label: mode === 'matched'
        ? 'Same 1,005 merchants in both economies'
        : 'Each economy’s full funded population',
      baseline: baseline,
      stress: stress,
      differencePercentagePoints: difference,
      baselineDisplay: baseline.rate.toFixed(2) + '%',
      stressDisplay: stress.rate.toFixed(2) + '%',
      differenceDisplay: (difference < 0 ? '−' : '+') + Math.abs(difference).toFixed(2),
      explanation: mode === 'matched'
        ? 'On the same 1,005 merchants, Baseline recorded 969 payoffs and stress recorded 962: seven fewer payoffs under stress.'
        : 'Across their separate funded populations, stress has the higher payoff rate. Baseline includes 3,337 funded merchants; stress includes 1,005. Those rates describe different populations.'
    };
  }

  function survivalResult(choice) {
    if (!Object.prototype.hasOwnProperty.call(choiceLabels, choice)) {
      throw new RangeError('A forecast choice is required before revealing the outcomes.');
    }
    const feedback = choice === 'insufficient'
      ? 'You selected “Balance alone cannot tell.” The outcomes show why a remaining balance needs repayment-path context; they do not turn two examples into a validated model.'
      : 'You selected “' + choiceLabels[choice] + '.” The recorded order is restaurant first, then construction. This choice is an illustration, not a scored model forecast.';
    return {
      choice: choice,
      choiceLabel: choiceLabels[choice],
      restaurant: { id: 'M006449', balanceDay30Cents: 443861, payoffDay: 47, daysAfterLandmark: 17 },
      construction: { id: 'M011187', balanceDay30Cents: 443819, payoffDay: 87, daysAfterLandmark: 57, balanceDay60Cents: 207778 },
      balanceDifferenceCents: 42,
      payoffDifferenceDays: 40,
      feedback: feedback
    };
  }

  function reconciliationSummary() {
    const gained = 1337;
    const lost = 748;
    const priorRequestCents = 67264719;
    const revisedRequestCents = 67263912;
    return {
      comparison: 'CG18', applications: 50000,
      gained: gained, lost: lost, net: gained - lost, changed: gained + lost,
      sourceComparison: 'CG02', applicant: 'APP-00037759',
      priorRequestCents: priorRequestCents, revisedRequestCents: revisedRequestCents,
      requestChangeCents: revisedRequestCents - priorRequestCents,
      growthCounterofferCents: 37000000
    };
  }

  function initialize(doc) {
    const reveal = doc.getElementById('reveal-survival');
    const result = doc.getElementById('survival-result');
    const status = doc.getElementById('survival-choice-status');
    const printStatus = doc.getElementById('survival-print-status');
    const choiceInputs = doc.querySelectorAll('input[name="survival-choice"]');
    const denominatorInputs = doc.querySelectorAll('input[name="denominator"]');
    const historyKey = 'andrewPortfolioStories';
    let choice = null;
    let revealed = false;

    function selectedChoice() {
      const selected = doc.querySelector('input[name="survival-choice"]:checked');
      return selected && Object.prototype.hasOwnProperty.call(choiceLabels, selected.value)
        ? selected.value : null;
    }

    function selectedDenominator() {
      const selected = doc.querySelector('input[name="denominator"]:checked');
      return selected && selected.value === 'broad' ? 'broad' : 'matched';
    }

    function savedSelection() {
      try {
        const saved = global.history && global.history.state && global.history.state[historyKey];
        if (saved && saved.version === 1 &&
            (saved.choice === null || Object.prototype.hasOwnProperty.call(choiceLabels, saved.choice)) &&
            typeof saved.revealed === 'boolean' && (!saved.revealed || saved.choice !== null) &&
            (saved.denominator === 'matched' || saved.denominator === 'broad')) return saved;
      } catch (error) { /* A restricted history API must not disable the controls. */ }
      return null;
    }

    function saveSelection() {
      try {
        if (!global.history || typeof global.history.replaceState !== 'function') return;
        const state = Object.assign({}, global.history.state);
        state[historyKey] = {
          version: 1, choice: choice, revealed: revealed, denominator: selectedDenominator()
        };
        // State belongs to this history entry: no URL rewrite or cross-tab storage.
        global.history.replaceState(state, '');
      } catch (error) { /* Rendering still follows the selected controls. */ }
    }

    function renderSurvival() {
      if (!reveal || !result || !status || !printStatus) return;
      revealed = Boolean(choice && revealed);
      reveal.disabled = !choice;
      result.hidden = !revealed;
      doc.getElementById('survival-choice-feedback').textContent = revealed
        ? survivalResult(choice).feedback : '';
      status.textContent = !choice
        ? 'Select a view to reveal the outcomes.'
        : (revealed
          ? 'Recorded outcomes revealed below: restaurant day 47; construction day 87.'
          : 'View selected. Reveal the recorded outcomes when ready.');
      printStatus.textContent = choice
        ? 'Selected view: ' + choiceLabels[choice] + '. Recorded outcomes ' + (revealed ? 'revealed.' : 'have not been revealed.')
        : 'No forecast choice made. Recorded outcomes have not been revealed.';
    }

    function renderSelection() {
      renderSurvival();
      if (doc.getElementById('denominator-scope')) renderDenominator(selectedDenominator());
    }

    function readControls() {
      const selected = selectedChoice();
      if (selected !== choice) revealed = false;
      choice = selected;
      renderSelection();
    }

    function restoreSelection() {
      const saved = savedSelection();
      if (saved) {
        choice = saved.choice;
        revealed = saved.revealed;
        choiceInputs.forEach(function (input) { input.checked = input.value === choice; });
        denominatorInputs.forEach(function (input) { input.checked = input.value === saved.denominator; });
        renderSelection();
      } else {
        // This also handles restored native controls without a saved reveal flag.
        readControls();
      }
    }

    function restoreAfterNavigation() {
      restoreSelection();
      // Browsers may restore form values after load or the history event itself.
      // Reconcile again after that traversal finishes, including non-BFCache Back.
      global.setTimeout(restoreSelection, 0);
    }

    if (reveal && result && status && printStatus) {
      choiceInputs.forEach(function (input) {
        input.addEventListener('change', function () {
          choice = selectedChoice();
          revealed = false;
          renderSelection();
          saveSelection();
        });
      });
      reveal.addEventListener('click', function () {
        readControls();
        if (!choice) return;
        revealed = true;
        renderSelection();
        saveSelection();
      });
    }

    function renderDenominator(mode) {
      const view = denominatorView(mode);
      const formatCount = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
      doc.getElementById('denominator-scope').textContent = view.label;
      doc.getElementById('baseline-rate').textContent = view.baselineDisplay;
      doc.getElementById('stress-rate').textContent = view.stressDisplay;
      doc.getElementById('baseline-fraction').textContent = formatCount(view.baseline.payoffs) + ' / ' + formatCount(view.baseline.funded) + ' payoffs';
      doc.getElementById('stress-fraction').textContent = formatCount(view.stress.payoffs) + ' / ' + formatCount(view.stress.funded) + ' payoffs';
      doc.getElementById('rate-difference').textContent = view.differenceDisplay;
      doc.getElementById('denominator-explanation').textContent = view.explanation;
    }
    if (doc.getElementById('denominator-scope')) {
      denominatorInputs.forEach(function (input) {
        input.addEventListener('change', function () {
          readControls();
          saveSelection();
        });
      });
    }
    restoreSelection();
    if (typeof global.addEventListener === 'function') {
      global.addEventListener('pageshow', restoreAfterNavigation);
      global.addEventListener('popstate', restoreAfterNavigation);
      global.addEventListener('pagehide', function () {
        readControls();
        saveSelection();
      });
      global.addEventListener('beforeprint', restoreSelection);
    }
    const printButton = doc.getElementById('print-stories');
    if (printButton && typeof global.print === 'function') {
      printButton.hidden = false;
      printButton.addEventListener('click', function () {
        readControls();
        saveSelection();
        global.print();
      });
    }
  }

  const api = Object.freeze({
    denominatorView: denominatorView,
    survivalResult: survivalResult,
    reconciliationSummary: reconciliationSummary,
    initialize: initialize
  });
  global.PortfolioStories = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { initialize(document); }, { once: true });
    } else {
      initialize(document);
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
