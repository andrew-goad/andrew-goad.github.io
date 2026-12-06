/* Keep published MSBF study and chapter bookmarks at the original address usable. */
(() => {
  const oldSections = new Set(["architecture-film-caption","architecture-material","architecture-player","balance","calc-comment","calc-tip","cohort-download-transcript","cohort-film","cohort-film-duration","cohort-film-study","cohort-film-title","cohort-player","cohort-transcript","cohort-transcript-body","comparison-take4","conclusions","day-2500","day-25000","day-take4","design","evidence","evidence-2500","evidence-25000","evidence-750","evidence-aws750","evidence-take4","examples","experiment","experiment-2500","experiment-25000","experiment-750","experiment-aws750","experiment-heading-2500","experiment-heading-25000","experiment-heading-750","experiment-heading-aws750","experiment-heading-take4","experiment-take4","film","first-collection","funding","funding-2500","funding-25000","funding-750","funding-aws750","funding-take4","gui","gui-2500","gui-25000","gui-750","gui-aws750","gui-film-caption","gui-player","gui-take4","limits","mechanics","mechanics-calculator","mechanics-duration","mechanics-player","mechanics-take4","operator-2500-counteroffer","operator-2500-install","operator-2500-launch","operator-2500-parameters","operator-2500-power-bi","operator-2500-tableau","operator-25000-counteroffer","operator-25000-install","operator-25000-launch","operator-25000-parameters","operator-25000-power-bi","operator-25000-tableau","operator-750-counteroffer","operator-750-install","operator-750-launch","operator-750-parameters","operator-750-power-bi","operator-750-tableau","operator-aws750-install","operator-aws750-launch","operator-aws750-parameters","operator-aws750-power-bi","operator-aws750-tableau","operator-aws750-trend","operator-take4-counteroffer","operator-take4-install","operator-take4-launch","operator-take4-parameters","operator-take4-power-bi","operator-take4-tableau","outcomes","outcomes-2500","outcomes-25000","outcomes-750","outcomes-aws750","outcomes-take4","paper-contents","payment","payment-trace","project","project-title","rate","repayment","repayment-2500","repayment-25000","repayment-750","repayment-aws750","repayment-take4","reports","reports-2500","reports-25000","reports-750","reports-aws750","reports-take4","research-film-caption","research-player","rule","sales","scope-and-next","source-title","study-2500","study-25000","study-750","study-aws750","study-counts","study-details","study-mobile","study-runtime-desktop","study-runtime-mobile","study-selector","study-summary","study-take4","trace","us-rules-title"]);
  const study = /^(?:750a|750b|750c|750|take4|aws750|2500|25000)(?:\/|$)/i;
  function openArchive(event) {
    let fragment = location.hash.slice(1);
    try { fragment = decodeURIComponent(fragment); } catch { return; }
    if (!study.test(fragment) && !oldSections.has(fragment)) return;
    const destination = new URL("archive/index.html", location.href);
    destination.search = location.search;
    destination.hash = location.hash;
    // Defer workbench initialization while the browser is opening this historical URL.
    window.msbfArchiveFragment = location.hash;
    if (event) event.stopImmediatePropagation();
    location.replace(destination.href);
  }
  window.addEventListener("hashchange", openArchive, true);
  openArchive();
})();
