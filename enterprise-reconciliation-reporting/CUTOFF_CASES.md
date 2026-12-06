# Find applications close to a decision rule

[Open CG02 with Borderline decisions selected](campaign.html#group=CG02&filter=borderline)

An application can miss an approval limit by a fraction of a percentage point and still receive an offer. An application just inside the same limit can still go to manual review. The filter in the campaign’s application explorer lets you find the cases and trace them to the rules that evaluated them. Everything in this example comes from simulated credit applications.

## Use the filter

Open `campaign.html` from the complete offline kit. Choose a comparison and select **Borderline decisions** in the application explorer. Each row identifies one matched application. Its unchanged original inputs let you compare what the two policies actually did. Narrow the list by policy, rule or recorded outcome. When you select an outcome, the outcome and the qualifying rule must belong to the same policy side. The baseline and challenger may have different cutoffs.

For CG02, **15,341 of 50,000** matched applications qualify under at least one policy. The baseline has 9,892 and the challenger has 8,960. Of these, 3,511 qualify on both sides. Across the campaign, the 20 comparison-level counts sum to 237,319 appearances.

The filter covers three recorded limits.

| Rule | Input | What happens at equality |
| --- | --- | --- |
| Modeled default risk ceiling for approval | The application’s modeled probability of default | The application meets this approval criterion at or below the ceiling. |
| Debt-to-income ceiling for approval | Debt payments relative to income | The application meets this approval criterion at or below the ceiling. |
| Severe debt-to-income floor for decline | The same debt-to-income ratio | The severe criterion applies at or above the floor. |

Meeting one criterion leaves every other rule in force. Read the recorded final decision and route before interpreting the distance. The results describe the simulated policy and the application as it appeared to that policy. They cannot establish repayment behavior.

## What counts as close?

For each selected rule and policy, multiply the configured cutoff by that policy’s review-buffer ratio. Use the larger of that product and 0.000001 on the raw ratio scale. Include a record when its distance from the cutoff is at most that amount. Both ends are inclusive. Rendered percentages are rounded for reading; comparisons use the underlying values.

For example, a modeled-risk limit of 8% and a relative buffer of 5% place the band from 7.6% through 8.4%. The width on each side is **0.4 percentage points**. The filter counts one application once in that comparison even when several rules or both policies match. A reused application ID in another strategy comparison has its own policy context. Nearness alone cannot identify the rule that controlled the final decision.

## How a one-setting test works

The accompanying source study checks the **50,000** applications in each comparison. It locates the closest distinct observation below a cutoff, exactly on it when one exists, and above it. Ties use the lowest numeric application ID and retain the tie count. The study also selects outcome-sensitive demonstrations within a fixed half percentage point. That fixed search radius serves the study’s example selection. The explorer uses the policy-specific band described above to list applications.

For a controlled demonstration, retain the application and every other policy setting. Place the named threshold one unit of source precision below the measured input, at it and one unit above it. Recalculate the full decision after each permitted change. A setting that violates the original bounds or ordering is marked unavailable. The outcomes used to choose illustrative sensitive cases require all three settings to be legal. The unit is 0.000001 for the default-risk ratio and 0.0001 for debt-to-income. Hypothetical settings illustrate the local behavior of the simulated rule. Each archived decision still uses its own complete original policy.

## A threshold change that explains the offer

CG02 application APP-00036598 originally received an $18,500 counteroffer. Its modeled risk was 8.0010%, just above the baseline approval ceiling of 8%. Raising only that ceiling to the growth policy’s 10% produced full approval for the requested $18,509.50. Applying the reverse change to the growth policy restored the $18,500 counteroffer. This two-way test identifies a sufficient rule change for this application. [Independent SQL result](reproduction/cutoff_validation/cg02_risk_limit_swap.json)

## Just cleared the review band

Choose **Just cleared the review band** to see a separate group of original approvals. Their modeled risk or debt-to-income lies strictly below the lower edge of an approval band and at most 0.01 percentage point from it. The original policy’s lower edge anchors that measurement. In CG02 14 applications qualify, nine on the baseline and five on the growth policy with no overlap. Across all comparisons the counts sum to 201 appearances. The same application may meet a different rule on the other side.

### One approval beside the review band

In CG02 the baseline approved APP-00029058 for $11,399.68. Its modeled risk was 7.5995%, just below the band that starts at 7.6000%. Lowering the configured approval ceiling from 8.0000% to 7.9995% still produced approval. Lowering it one more unit, to 7.9994%, moved this unchanged application into manual review. The moving review band accounts for that transition. This linked boundary example sits outside the original baseline risk band.

## Read the campaign evidence

In CG02, 3,589 of the 15,341 qualifying applications received different final decisions under the two complete policies. The other 11,752 retained the same final decision. Across all 20 pairs, 27,157 of the 237,319 in-band appearances changed final decision. A record may sit near one threshold while an identity, affordability or offer-sizing rule determines its final route. Check the individual policy test before assigning a cause.

The cutoff scorecard includes one row for each of 320 decision groups, 20 comparison totals and one campaign total. Choose one level before aggregating. In this file, `in_tracked_band` counts matches to a documented threshold band, `decision_changed` counts changes in final decision, and `in_band_decision_changed` counts their intersection. `just_cleared_approval` counts the separate approval group. `just_cleared_also_in_tracked_band` identifies members of both groups, including an application close to one rule but just outside another. [Download the cutoff scorecard](Borderline_Narrative_Scorecard.csv) · [Read the narrative audit](reproduction/cutoff_validation/NARRATIVE_REVIEW.md)

## Verify the extracted data offline

From the complete kit, run `py -3.12 reproduction/verify_borderline_package.py`. The standard-library check reconciles each packed membership list, the 20 pairs’ union and overlap counts, 120 named threshold searches and the distances of 321 available nearest neighbors. The checker matches the IDs from all 93 in-band and 62 just-cleared threshold lists to a separate count from the original CDS records. A count-preserving ID swap fails that check. It also checks the classification of the worked approval. To cross-check the original decision-cell counts and the number of records in each in-band decision group against the independent recount, run the scorecard check from the complete kit.

```powershell
py -3.12 reproduction/cutoff_validation/check_narrative_scorecard.py Borderline_Narrative_Scorecard.csv reproduction/cutoff_validation/original-source-membership.json campaign.json
```

The source and SQL checks below provide independent evidence of what the underlying policy did.

## Apply the question to your own strategy

Run the general reconciliation on your two snapshots using a stable business key. To investigate proximity for a different policy, retain its dated threshold settings, input value and units, the direction of the comparison, any review band and the final recorded decision for each side. Calculate the distance on the underlying value before rounding. Re-evaluate a single setting with that policy’s own decision code when you want to explain why an outcome moved. The three-rule filter and the worked sensitivity tests in this kit are specific to CDS. [General run procedures](RUN_PROCEDURES.md)

## Recorded native checks

The retained private reconstruction first matched original routes and offered amounts before testing alternative settings. It covered 20 comparisons, 31 distinct registered runs and three gates on each side, or 120 searches. Its one million comparison appearances reuse synthetic records. A separate PostgreSQL 16.2 check evaluated 99,508 distinct policy/rule/application observations and 281,057 lawful settings. These recorded results are preserved; their native programs are not distributed.

[Technical definitions](reproduction/CUTOFF_METHOD.md) · [Recorded PostgreSQL verification](reproduction/cutoff_validation/QA_README.md) · [Cutoff equality and interpretation](reproduction/cutoff_validation/SQL_RULES.md)
