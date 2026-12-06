# Independent PostgreSQL evidence for the cutoff explorer

Across the 20 strategy comparisons, 480 displayed slots cover 63 distinct application IDs. A case can legitimately recur under several comparisons, thresholds or strategy sides. Independent checks matched all 321 populated nearest-below, equality and nearest-above slots, including their ties. The original policy SQL matched all 1,800 reported outcomes and original routes. The checker separately rejected 120 displayed probe positions under the policy parameter-ordering rules. These positions have no decision.

A second pass reran the full narrow search of ±0.5 percentage points. It checked 99,508 original account/gate observations across the 31 distinct runs used by the campaign, applied 281,057 lawful perturbations in PostgreSQL and matched all 93 sets of classifications, outcome-specific selection counts, distances and lowest-ID tie breaks. These tests hold the synthetic application fixed and vary one policy setting. They provide evidence about this model's decision process.

Two CG02 cases show why the distinction matters:

- APP-00010660 was declined by the growth strategy exactly at its 63.00% debt-to-income cutoff. Raising that cutoff to 63.01%, while holding the rest of the model fixed, yielded a $13,500 counteroffer. Lowering it to 62.99% alone would put the decline cutoff below the registered review ceiling.
- APP-00029058 was the unique closest original approval below the lower edge of the baseline risk review band. Of the 10,695 baseline approvals, its 7.5995% risk was only 0.0005 percentage points below that 7.6000% edge. Tightening the 8.0000% nominal cap to 7.9995% preserved approval. At 7.9994% the same account moved to review. The test examined all seven settings, including the original. The separate tests that move a nominal cap to immediately around a borrower's risk can produce two other outcomes, even for an application originally approved.

## Recorded execution and private reproduction

The retained native checks used Linux, Python 3.12 and PostgreSQL 16.2 against CDS revision ebd2b8e57f26d5ecc879690c1f513e347ce013dc. The native SQL-stage extraction and replay programs remain private. The historical receipts retain source, input and case identities. No new execution of these checks or an online service is claimed by this public evidence edition. SQL_RULES.md describes the approved public cutoff interpretation.
