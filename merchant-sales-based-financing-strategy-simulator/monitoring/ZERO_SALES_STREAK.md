# When did the zero-sales alert fire?

The policy calls for ten consecutive days without eligible sales. In the five saved simulations, 25 daily records raised the underlying alert on the **ninth** zero-sales day following a positive-sales day. Eleven occurred while the advance was still open and eligible for operational monitoring. For ten, using a literal ten-day counter changes the daily label from **Severe shortfall** to **Underperforming**. All five day-120 portfolio results retain their archived labels.

For example, Baseline merchant **007155** in the 25,000-merchant AWS study owed **$4,658.09** on day 59. After nine consecutive days with no eligible sales, the recorded engine classified the advance as Severe shortfall and named sales dormancy as its primary alert family. With the literal counter, the prolonged absence of payments still qualified the advance as Underperforming. The distinction matters to an analyst comparing daily workloads.

## Why the two counts differ

The SQL starts a new group on each positive-sales day. It numbers all rows in that group, including the positive day. The first zero-sales day after a positive day receives number 2, and the ninth receives number 10. Leading zero-sales days before any positive day are counted literally. The R26 classifier consumes that existing counter when it evaluates severe shortfall, while its operational alert table tests the same counter for sales dormancy. The retained receipt binds these findings to the five exact ledgers. The native grouping and classification implementation is retained privately; the public downloads provide recorded results and evidence checks. [Reviewed receipt](monitoring-validation.json) · [Execution scope](../execution.html)

## How much did it change?

A path is one funded advance in one scenario. Every path contributes 120 monitoring days, including any days after payoff. The eligible-days column counts open advances on or after day 14. A raw signal can appear before it is eligible to produce an operational alert. Another rule, such as reaching the end of the term while money is still owed, can independently preserve the daily status.

| Study | Funded paths | All days | Eligible open days | Early raw signals | Early operational signals | Changed daily labels | Changed day-120 labels |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Local DBeaver 750 | 130 | 15,600 | 5,362 | 0 | 0 | 0 | 0 |
| Local GUI 750 | 150 | 18,000 | 5,657 | 1 | 1 | 1 | 0 |
| AWS GUI 750 | 136 | 16,320 | 5,220 | 1 | 0 | 0 | 0 |
| AWS PowerShell 2,500 | 429 | 51,480 | 18,146 | 3 | 2 | 1 | 0 |
| AWS GUI 25,000 | 4,342 | 521,040 | 175,102 | 20 | 8 | 8 | 0 |
| **All five** | **5,187** | **622,440** | **209,487** | **25** | **11** | **10** | **0** |

The ten changed labels belong to ten different account-scenario paths. The replay varies only the zero-sales count. It reproduces every archived final monitoring label, raw zero-sales flag and matched-scenario floor before testing that variation. Loan admission, offer terms and actual simulated payments are inputs to this comparison.

## Verify the retained evidence offline

From the extracted kit root, run the following command with Python 3.10 or newer. Use the folder containing the five filenames ending in `-daily.js` as the data directory.

```powershell
python monitoring/verify_zero_sales.py data
```

The script uses Python's standard library. It checks the exact saved receipt, all five complete data-file hashes, decompressed ledger hashes and dimensions, and the ten selected rows' balances, original labels, alert families and literal zero-day counts. It also checks that the receipt's totals reconcile across studies.

The checker does **not** regenerate the native monitoring status, matched-scenario floor or alternative classification. The ten alternative labels remain results of the earlier reviewed replay. Its output says `native_rule_replay: NOT_RUN` and `alternate_statuses_recalculated: false`; a successful integrity check is not a new engine qualification.

To save the evidence-check receipt, append `--output my-recorded-evidence-check.json`. The original [reviewed calculation receipt](monitoring-validation.json) remains unchanged. [Recorded-evidence script](verify_zero_sales.py)


For a future engine revision, test a run of nine zero-sales days after a positive day, then add the tenth zero-sales day. Include a run of leading zero-sales days, a payoff before the tenth day, an independent horizon overrun and the matched stress rule. These checks establish which condition actually determines each daily label.
