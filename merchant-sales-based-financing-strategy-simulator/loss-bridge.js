"use strict";
window.msbfLossBridge = (() => {
  const numeric = (v) => v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null;
  const pct = (v) => v == null ? "Unavailable" : (100 * v).toFixed(2) + "%";
  const change = (v) => {
    const points = Math.abs(100 * v).toFixed(2);
    return (points === "0.00" ? "" : (v > 0 ? "+" : "−")) + points;
  };
  const amount = (v) => v == null ? "unavailable" : v.toLocaleString("en-US", {style:"currency",currency:"USD"});
  function read(a) {
    const risk = numeric(a.synthetic_merchant_risk_proxy);
    const severity = numeric(a.lgd_input_rate);
    const exposed = numeric(a.path_weighted_ead_amount);
    const repayment = numeric(a.requested_total_repayment_amount);
    const share = exposed != null && repayment > 0 ? exposed / repayment : null;
    return {
      risk, severity, share,
      rate: numeric(a.schedule_adjusted_comparative_loss_rate),
      dollars: numeric(a.schedule_adjusted_comparative_expected_loss_amount)
    };
  }
  return function explainLoss(baseline, stress) {
    const b = read(baseline), s = read(stress);
    const names = ["Merchant risk factor", "Share lost after assumed recoveries", "Share of contractual repayment exposed"];
    const keys = ["risk", "severity", "share"];
    const complete = [b,s].every(a => [a.rate, a.risk, a.severity, a.share].every(v => v != null));
    let headline, details = "";
    if (!complete) {
      headline = "On the original request, Baseline recorded " + amount(b.dollars) + " in modeled loss and stress recorded " + amount(s.dollars) + ".";
      const missing = [b,s].map((a,i) => {
        const absent = keys.map((k,j) => a[k] == null ? names[j].toLowerCase() : null).filter(Boolean);
        if (a.rate == null && !absent.length) absent.push("reported loss rate");
        return absent.length ? (i === 0 ? "Baseline" : "Stress") + " lacks a supported " + absent.join(" and ") + "." : "";
      }).filter(Boolean).join(" ");
      headline += " " + missing + " A paired rate comparison requires all three factors and both reported estimates.";
    } else {
      const start = b.risk*b.severity*b.share;
      const newRisk = s.risk*b.severity*b.share;
      const newSeverity = s.risk*s.severity*b.share;
      const end = s.risk*s.severity*s.share;
      const steps = [newRisk-start,newSeverity-newRisk,end-newSeverity];
      headline = "On the original request, modeled loss went from " + pct(b.rate) + " (" + amount(b.dollars) + ") to " + pct(s.rate) + " (" + amount(s.dollars) + "), a change of " + change(s.rate-b.rate) + " percentage points.";
      if (Math.abs(start-b.rate) <= 0.00005 && Math.abs(end-s.rate) <= 0.00005) {
        const terms = ["the merchant risk factor", "the assumed share lost after recovery", "the share of repayment exposed"];
        const active = steps.map((v,i) => Math.abs(v)*100 >= 0.005 ? terms[i]+" contributed "+change(v)+" points" : "").filter(Boolean);
        headline += active.length ? " In the order shown, "+active.join(", and ")+"." : " Each separate step moved the rate by less than 0.005 percentage points.";
        const rows = keys.map((k,i) => "<tr><th scope=row>"+names[i]+"</th><td>"+pct(b[k])+"</td><td>"+pct(s[k])+"</td><td>"+change(steps[i])+"</td></tr>").join("");
        details = '<details class="receipt-detail"><summary>See the three steps in the loss calculation</summary><div><p>The model multiplies these three factors. Starting from Baseline, replace one factor at a time with its stress value. The order allocates interactions between factors. The total change is the difference between the two reported rates.</p><table class="receipt-table loss-steps"><thead><tr><th scope="col">Factor</th><th scope="col">Baseline</th><th scope="col">Stress</th><th scope="col">Change in points</th></tr></thead><tbody>'+rows+'</tbody></table><p>The merchant risk factor comes from the simulator’s score. The exposure share divides the balance at risk, weighted across repayment stages, by contractual repayment. The result estimates loss at application time.</p></div></details>';
      } else {
        headline += " The archived rates do not fully reconcile to the three unadjusted factors. The comparison uses the reported endpoints.";
      }
    }
    return '<div class="receipt-section loss-bridge"><h4>Why did the modeled loss rate change?</h4><p>'+headline+'</p>'+details+'</div>';
  };
})();
