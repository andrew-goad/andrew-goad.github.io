"""Check the retained monitoring receipt and its binding to recorded ledger rows.

This public evidence checker does not replay the native monitoring classifier or
generate an alternative classification. The literal-counter labels in the pinned
receipt are retained reviewed findings, not newly calculated by this script.
"""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import struct

ROW = struct.Struct("<IIIiBBBBI")
RECEIPT_SHA256 = "046641bdabf215f5e58fef4ecf69dd614c5b4c1e696f5ae9f65faba0714c40a1"
PANEL_SHA256 = {
    "local750": "33caa03730b847cbb2182d28feb97557bbd16b1d7c2ce66e86a58bfec7729aeb",
    "take4": "3e78bde3f9001a4f40afaa93ceeab6812fdbee71b88e2f31fe98dead49c6b698",
    "aws750": "aab59361ea3fd8da6cecd2cba160eadf968b37ca13dbc3ae7a1221d259abc094",
    "aws2500": "f62932a805be7b1bc63d6a742c7c437d391ae847a2bf3d56741667ce33fa869c",
    "aws25000": "679ae1adb9d108c9c98fa35cde4fa8e8741298bfe4eec70019f3527a98dbc9be",
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check_panel(directory, name, retained):
    body = (directory / (name + "-daily.js")).read_bytes()
    require(hashlib.sha256(body).hexdigest() == PANEL_SHA256[name], name + ": wrapper hash mismatch")
    source = body.decode("utf-8").strip()
    prefix = 'window.MSBF_DAILY["' + name + '"]='
    require(source.startswith(prefix) and source.endswith(";"), name + ": unexpected wrapper")
    data = json.loads(source[len(prefix):-1])
    index = data["index"]
    ledger = gzip.decompress(base64.b64decode(data["base64"], validate=True))
    digest = hashlib.sha256(ledger).hexdigest()
    require(digest == retained["ledger_sha256"], name + ": ledger hash mismatch")
    count = retained["account_scenario_paths"]
    require(index["study"] == name and index["days"] == 120 and index["stride"] == ROW.size,
            name + ": unexpected ledger metadata")
    accounts = index["accounts"]
    require(sorted(accounts.values()) == list(range(count)), name + ": account index mismatch")
    require(len(ledger) == count * 120 * ROW.size, name + ": ledger dimensions mismatch")
    require(retained["dated_account_days"] == count * 120, name + ": receipt day count mismatch")
    changed = retained["changed_days"]
    require(len(changed) == retained["changed_status_days"], name + ": changed row count mismatch")
    require(len({x["merchant_scenario"] for x in changed}) == retained["changed_distinct_paths"],
            name + ": changed path count mismatch")
    require(len({(x["merchant_scenario"], x["day"]) for x in changed}) == len(changed),
            name + ": duplicate changed row")
    for record in changed:
        key, day = record["merchant_scenario"], record["day"]
        require(key in accounts and 1 <= day <= 120, name + ": invalid selected row")
        offset = accounts[key] * 120 * ROW.size
        sales, payment, balance, pace, family, state, flags, _, _ = ROW.unpack_from(
            ledger, offset + (day - 1) * ROW.size)
        require(balance == record["closing_receivable_cents"], name + ": selected balance mismatch")
        require(index["states"][state] == record["archived_status"], name + ": selected status mismatch")
        require(index["alerts"][family] == record["recorded_primary_family"],
                name + ": selected alert-family mismatch")
        zero_days = 0
        for cursor in range(day - 1, -1, -1):
            if ROW.unpack_from(ledger, offset + cursor * ROW.size)[0] != 0:
                break
            zero_days += 1
        require(zero_days == record["actual_consecutive_zero_days"], name + ": literal day count mismatch")
        require(record["literal_counter_status"] in index["states"] and
                record["literal_counter_status"] != record["archived_status"],
                name + ": invalid retained alternate label")
    return {
        "account_scenario_paths": count,
        "dated_account_days": count * 120,
        "selected_rows_bound_to_ledger": len(changed),
        "ledger_sha256": digest,
        "wrapper_sha256": PANEL_SHA256[name],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data_dir", type=Path, help="Folder containing the five recorded *-daily.js files")
    parser.add_argument("--receipt", type=Path, default=Path(__file__).with_name("monitoring-validation.json"))
    parser.add_argument("--output", type=Path, help="Optional evidence-verification receipt destination")
    args = parser.parse_args()
    body = args.receipt.read_bytes()
    require(hashlib.sha256(body).hexdigest() == RECEIPT_SHA256, "Retained receipt hash mismatch")
    receipt = json.loads(body)
    require(set(receipt["studies"]) == set(PANEL_SHA256), "Unexpected study set")
    checked = {name: check_panel(args.data_dir, name, receipt["studies"][name]) for name in PANEL_SHA256}
    for key, value in receipt["totals"].items():
        require(sum(x[key] for x in receipt["studies"].values()) == value, "Receipt total mismatch: " + key)
    result = {
        "verification_mode": "recorded_evidence_integrity_and_row_binding",
        "result": "PASS",
        "native_rule_replay": "NOT_RUN",
        "alternate_statuses_recalculated": False,
        "retained_receipt_sha256": RECEIPT_SHA256,
        "studies": checked,
        "scope": "Pinned receipt and five ledger bodies; ten selected recorded rows and literal zero-day counts. Native classifier, stress-floor rule and alternate labels are not regenerated.",
    }
    text = json.dumps(result, indent=2) + "\n"
    if args.output:
        args.output.write_text(text, encoding="utf-8")
    else:
        print(text, end="")


if __name__ == "__main__":
    main()
