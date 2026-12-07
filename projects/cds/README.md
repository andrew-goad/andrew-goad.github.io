# Credit Decisioning Strategy Simulator

> Explore recorded studies, individual decisions and selected browser calculations. Framework and parameter guides explain the tools’ capabilities. New native studies and execution interfaces are not available through this public edition.

**Andrew R. Goad** · Credit strategy, simulator design and analysis · [LinkedIn](https://www.linkedin.com/in/andrewrgoad) · [All six projects](https://andrew-goad.github.io/)

The simulator builds a synthetic consumer lending portfolio and tests how changing policy changes the offers borrowers receive. Its private PostgreSQL implementation supports application counts, a mix of five lending products and borrower credit-score distributions. Hold those applications fixed within a comparison, then change the risk thresholds, affordability tests or counteroffer rules. When the original request does not qualify, the engine can size a smaller offer and test whether it still meets policy after rounding. Trace the binding rule for one applicant, then measure changes in offers, principal and modeled expected loss across the portfolio.

The published campaign contains **1.95 million decisions across 39 runs**, with 50,000 applications per run. Start with a $12,839.56 auto loan. The applicant had a 654 credit score and a modeled default probability of 7.9007%. Baseline sent the applicant to manual review. Growth approved the request, adding $456.49 in modeled expected loss to the offer portfolio. [Explore the recorded studies and public demonstration scope](https://andrew-goad.github.io/credit_decisioning_strategy/execution.html).

**[Open the portfolio overview](https://andrew-goad.github.io/credit_decisioning_strategy/)** · [Compare the two policies across the portfolio](https://andrew-goad.github.io/credit_decisioning_strategy/?comparison=CG02#portfolio) · [Follow the auto applicant and its decision evidence](https://andrew-goad.github.io/credit_decisioning_strategy/portfolio.html?comparison=CG02&app=32476#detail)

## What changed for the portfolio?

In the Baseline/Growth comparison (CG02), 2,839 applicants gained an offer. All 1,476 who lost an offer had received a Baseline counteroffer and moved to manual review under Growth. Their applications remained unresolved. Growth made **1,363 additional offers** on the same 50,000 requests. Offered exposure increased by **$238.42 million** and modeled expected loss increased by **$8.68 million**. For the opening applicant, the $322.14 monthly payment used 3.19% of monthly income. The review band around each policy’s risk cutoff explains the change in outcome. [Trace which policy rules changed these decisions in Enterprise Reconciliation Reporting](https://andrew-goad.github.io/enterprise-reconciliation-reporting/campaign.html#group=CG02).

Another experiment expanded entry into counteroffer testing and tightened offer sizing. With standard requests (CG18), the challenger made **589 more offers** while offering **$187.54 million less**. With larger requests (CG20), it made **5,651 more offers** and offered **$62.23 million more**. Matching applicants reveals how much movement came from new offers, lost offers and resized offers to applicants who received an offer under both policies. [Explore the findings](https://andrew-goad.github.io/credit_decisioning_strategy/#findings) · [Check the saved comparison deltas](https://andrew-goad.github.io/credit_decisioning_strategy/evidence/comparison-deltas.csv)

## How the experiment works

[Open the credit policy parameter map (PNG)](https://andrew-goad.github.io/credit_decisioning_strategy/guides/CDS-Credit-Policy-Parameter-Map.png) · [Search the 141 fields online](https://andrew-goad.github.io/credit_decisioning_strategy/#find-parameter) · [Download the searchable field key (PDF)](https://andrew-goad.github.io/credit_decisioning_strategy/guides/CDS-Parameter-Map-and-Field-Key.pdf)

<details>
<summary>Preview the portfolio and policy controls</summary>

<a href="https://andrew-goad.github.io/credit_decisioning_strategy/guides/CDS-Credit-Policy-Parameter-Map.png"><img src="https://andrew-goad.github.io/credit_decisioning_strategy/guides/CDS-Credit-Policy-Parameter-Map.png" width="360" height="540" alt="Credit policy parameter map showing borrower settings, policy rules and the home equity limits behind two campaign results."></a>

</details>

| Stage | What you can learn |
| --- | --- |
| **1 · Generate applications** | Module 1 v2.0 generates products, borrower characteristics and requested terms. It estimates monthly payment, a synthetic default probability and product-specific loss severity. [Module 1 source provenance](https://andrew-goad.github.io/credit_decisioning_strategy/provenance.html#module1-source) |
| **2 · Apply lending policy** | Module 2 v1.0 tests the original request against the selected policy. It approves, tests a smaller offer, refers for review or declines. A counteroffer must clear the sizing and feasibility checks after rounding. [See why a $19,000 counteroffer cleared a limit by $9.84](https://andrew-goad.github.io/credit_decisioning_strategy/?comparison=CG18&app=APP-00040465#paired-case) · [Module 2 source provenance](https://andrew-goad.github.io/credit_decisioning_strategy/provenance.html#module2-source) |
| **3 · Compare like with like** | The original DBeaver campaign recorded 39 runs, each with 50,000 IDs, across 19 source scenarios. The 20 registered comparisons pair policies on the same source applications. The same ID can have different requested terms in another scenario. [Comparison registry](https://andrew-goad.github.io/credit_decisioning_strategy/evidence/comparison-registry.csv) · [Module 2 validation provenance](https://andrew-goad.github.io/credit_decisioning_strategy/provenance.html#module2-validation) |
| **4 · Understand the experiment design** | The recorded campaign used two private SQL programs in PostgreSQL. Review how population settings, policy choices and matched-input controls connect. New study execution is not offered through this edition. [Public demonstration scope](https://andrew-goad.github.io/credit_decisioning_strategy/execution.html) · [Historical provenance](https://andrew-goad.github.io/credit_decisioning_strategy/provenance.html#source) |

The full explorer contains **1,950,000 simulated decisions**. You can follow any application ID from 1 to 50,000 across all 39 runs. Selected teaching cases add a detailed risk-factor or counteroffer calculation. A full approval or feasible counteroffer counts as an offer. [See how blanks and zeroes affect the average offer in the Baseline sample](https://andrew-goad.github.io/forensic-data-integrity/#case-cds). Actual customer acceptance, booked balances, defaults, recoveries and profitability would require observed performance.

## Connect a decision to its evidence

The selected comparison view connects **205 application IDs across the existing 20 comparisons** to their saved reasons, source population, requested and offered economics, policy levels and retained workpapers. Each comparison uses its own matched population; the same numeric ID in another scenario is not interchangeable. This presentation uses the existing public campaign records and does not run a new lending decision.

- **Why both policies declined.** [Follow CG02 / APP-00000002](https://andrew-goad.github.io/credit_decisioning_strategy/portfolio.html?comparison=CG02&app=2#detail): the 45% synthetic default-probability proxy exceeds the Baseline's 35% and Growth's 40% severe-risk decline thresholds. The $97,410.31 mortgage request is within the product range; the recorded stopping reason is severe modeled risk.
- **Why review differs from an issued counteroffer.** [Follow CG18 / APP-00000029](https://andrew-goad.github.io/credit_decisioning_strategy/portfolio.html?comparison=CG18&app=29#detail): the $19,066.82 request lies $933.18 below the Baseline's $20,000 cap, within its inclusive ±$1,000 proximity window. The recorded Baseline review leaves terms unresolved. The Challenger's retained workpaper connects its $17,500 counteroffer to the product, payment and loss ceilings, rounding and feasibility. Proximity is supporting evidence for this recorded route, not a universal override of eligibility and rule priority.

The opening distinguishes a route trigger from final sizing. A history summary can retain the actual counteroffer without retaining the complete calculation that produced it. Where a workpaper exists, open the original or inspect its sizing rows. Reconstructed receipt arithmetic is labeled separately from recorded native outputs, and absent intermediate fields are not presented as passed, failed or reached tests. The economics tables and editable post-decision earnings illustration remain available; changing that illustration cannot change the saved underwriting decisions.

## Saved results and validation

- **Teaching explorer.** The [live explorer](https://andrew-goad.github.io/credit_decisioning_strategy/) and the [recorded-evidence release](https://github.com/andrew-goad/andrew-goad.github.io/releases/tag/source-protection-showcase-2026-12-05-S2) include the visual parameter map and searchable field key. The complete offline edition includes both guides and all 500 campaign data files.
- **Module 1 validation.** [Explore the recorded v1.0/v2.0 comparison](https://andrew-goad.github.io/credit_decisioning_strategy/workstreams.html#workstream-examples) for the same 50,000 baseline applications. At least one of seven fields changed for 21,326. The saved case explanations and original report images remain available; the editable Power BI validation workbook is retained privately. The explorer above covers the separate Module 2 policy comparisons. [Retained workbook identity and provenance](https://andrew-goad.github.io/credit_decisioning_strategy/provenance.html#module1-workbook)
- **Evidence.** Recorded parameter snapshots and saved campaign records support both module guides; the full native implementation is retained privately. The Module 2 requirements and validation are retrospective. [Evidence and historical provenance](https://andrew-goad.github.io/credit_decisioning_strategy/provenance.html#source) · [Selected leadership evidence](https://andrew-goad.github.io/portfolio/ai-evidence.html#chat-ends) · [Public disclosure boundary](https://github.com/andrew-goad/andrew-goad.github.io/blob/main/PUBLIC_DISCLOSURE_POLICY.md)

## License

Andrew R. Goad’s original code and project documentation are available under the [MIT License](https://github.com/andrew-goad/andrew-goad.github.io/blob/main/projects/cds/LICENSE). Third-party materials retain their own terms.
