# Recorded policy-input verification

The original lookup retained 11 application fields per source scenario. Four additional native inputs—utilization, 12-month delinquency count, major derogatory and bankruptcy indicators—were checked in the retained private reconstruction.

Original checks covered 108,500 distinct application/scenario keys. Native verification tested 106,129 distinct application/score-band combinations covering 950,000 scenario observations. The 19 regenerated tables each contained 50,000 ordered distinct application IDs and 59 columns. These are retained historical results, not a new execution.

[Original controls](gate_recovery_original_controls.json) · [Native verification result](gate_recovery_native.json) · [Full-source reconciliation](gate_recovery_full_native.json)

The native generator and input reconstruction programs are withheld. The exact original source revision is ebd2b8e57f26d5ecc879690c1f513e347ce013dc. The selected numeric scenario fixture and its documented bounds remain public as part of the recorded evidence; it is not an executable native implementation. Source hashes preserve provenance without promising a public source download.
