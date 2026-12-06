#!/usr/bin/env python3
"""Reject registered native implementations in reviewed text/archive carriers.

This bounded control supplements exact artifact approval and content/media review.
It does not establish secrecy, detect arbitrary translations, or inspect raster,
video, PDF text or proprietary binary internals. Signatures contain hashes only.
"""
import argparse, collections, gzip, hashlib, html, io, json, re, stat, subprocess, sys, zipfile, zlib
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath

SIGNATURE_SHA256 = "43bce63dfd96d9acb9804e3345cd1e84e9af68d747a63c18aeb177578399783a"
SIGNATURE_FILE = Path(__file__).with_name("native-boundary-signatures.json")
REQUIRED_CORE_IDS = {"cds_engine", "msbf_generator", "metro_engine", "metro_generator"}
WINDOW = 16
ROLL_BASE = 1000003
MASK = (1 << 64) - 1
TEXT_SUFFIXES = {".html", ".htm", ".xml", ".json", ".js", ".mjs", ".css", ".csv", ".tsv", ".md", ".txt", ".sql", ".py", ".ps1", ".sas", ".yml", ".yaml", ".vtt", ".twb", ".tds", ".svg", ".rels"}
ZIP_SUFFIXES = {".zip", ".docx", ".xlsx", ".pptx", ".twbx", ".pbix"}
UNSUPPORTED_ARCHIVES = {".7z", ".rar", ".tar", ".bz2", ".xz", ".tgz"}
FORBIDDEN_FILENAMES = {"replay_policy_routes.py", "recover_gate_fields.py", "check_cg06_rule.py"}
NATIVE_DEFINITIONS = re.compile(r"\bdef\s+(?:candidate_eval|stress_draw|recover_gate_fields)\s*\(", re.I)
SQL_DEFINITIONS = re.compile(r"\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:msbf_|module[12]|m[12]\.)", re.I)
TOKEN = re.compile(r"[a-z_][a-z0-9_$]*|\d+(?:\.\d+)?|[^\w\s]", re.I)
COMMENTS = re.compile(r"/\*.*?\*/|--[^\r\n]*", re.S)

def sha256(data):
    return hashlib.sha256(data).hexdigest()

def tokens(text):
    """Bounded lexical normalization, not SQL/Python semantic equivalence."""
    return TOKEN.findall(COMMENTS.sub(" ", text).casefold())

def token_digest(parts):
    return sha256("\x1f".join(parts).encode("utf-8"))

def token_value(value):
    return zlib.crc32(value.encode("utf-8")) + 1

def window_hash(parts):
    value = 0
    for token in parts:
        value = (value * ROLL_BASE + token_value(token)) & MASK
    return f"{value:016x}"

class CodeText(HTMLParser):
    """Extract text while excluding explicitly marked line-number gutters."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self.stack, self.hidden = [], [], 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        labels = (a.get("class", "") + " " + a.get("role", "")).casefold()
        suppressed = bool(re.search(r"(?:^|\s)(?:lineno|linenumber|line-number|line-numbers|gutter)(?:\s|$)", labels))
        if tag not in {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}:
            self.stack.append((tag, suppressed)); self.hidden += int(suppressed)
        if tag in {"br", "tr", "li", "p", "div"} and not self.hidden:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                self.hidden -= sum(int(v) for _, v in self.stack[i:])
                del self.stack[i:]
                break
        if tag in {"tr", "li", "p", "div", "pre", "code"} and not self.hidden:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)

class JsonObjectPairs(tuple):
    """Keep every JSON member pair, including duplicate names, for inspection."""

class Guard:
    def __init__(self, signature_path=SIGNATURE_FILE, max_member=128 * 1024 * 1024,
                 max_total=2 * 1024 * 1024 * 1024, max_depth=6, max_records=50000):
        data = signature_path.read_bytes()
        if sha256(data) != SIGNATURE_SHA256:
            raise ValueError("Signature metadata identity mismatch")
        registry = json.loads(data)
        if registry.get("schema") != "andrew-goad-native-boundary-hashes-v1" or registry.get("window_tokens") != WINDOW:
            raise ValueError("Unsupported signature schema")
        sources = registry.get("sources", [])
        ids = [r["source_id"] for r in sources]
        if not sources or len(ids) != len(set(ids)) or not REQUIRED_CORE_IDS <= set(ids):
            raise ValueError("Empty, duplicate or incomplete native signature registry")
        self.exact, self.normalized = {}, {}
        self.prefilters = collections.defaultdict(list)
        self.source_count, self.fragment_count = len(sources), 0
        for source in sources:
            sid = source["source_id"]
            self.exact[source["sha256"]] = sid
            self.normalized[source["token_sha256"]] = sid
            if not source.get("fragments"):
                raise ValueError("No fragment checks for " + sid)
            for fragment in source["fragments"]:
                if fragment["token_count"] < WINDOW or not 0 <= fragment["window_offset"] <= fragment["token_count"] - WINDOW:
                    raise ValueError("Invalid fragment window")
                f = {**fragment, "source_id": sid}
                self.prefilters[int(f["window_rolling64"], 16)].append(f)
                self.fragment_count += 1
        self.limits = {"max_member_bytes": max_member, "max_total_decoded_bytes": max_total,
                       "max_depth": max_depth, "max_payload_records": max_records}
        self.issues, self.raw_only, self.total_bytes = [], [], 0
        self.counts, self._seen_issues = collections.Counter(), set()

    def issue(self, name, reason, **extra):
        rec = {"path": name, "reason": reason, **extra}
        key = json.dumps(rec, sort_keys=True)
        if key not in self._seen_issues:
            self._seen_issues.add(key); self.issues.append(rec)

    def inspect_text(self, name, text, representation):
        self.counts["text_representations"] += 1
        if NATIVE_DEFINITIONS.search(text) or SQL_DEFINITIONS.search(text):
            self.issue(name, "registered_native_definition_pattern", representation=representation)
        ts = tokens(text)
        if len(ts) < WINDOW:
            return
        normalized_id = self.normalized.get(token_digest(ts))
        if normalized_id:
            self.issue(name, "registered_complete_normalized_body", source_id=normalized_id, representation=representation)
        values = [token_value(t) for t in ts]
        factor = pow(ROLL_BASE, WINDOW - 1, 1 << 64)
        value = 0
        for n in values[:WINDOW]:
            value = (value * ROLL_BASE + n) & MASK
        tested = set()
        for start in range(len(ts) - WINDOW + 1):
            if start:
                value = (((value - values[start - 1] * factor) & MASK) * ROLL_BASE + values[start + WINDOW - 1]) & MASK
            for f in self.prefilters.get(value, ()):
                pos = start - f["window_offset"]
                identity = (f["source_id"], f["fragment_id"], pos)
                if pos < 0 or pos + f["token_count"] > len(ts) or identity in tested:
                    continue
                tested.add(identity)
                # Rolling CRC-derived values only prefilter. A full fragment's
                # SHA-256 must match before any implementation finding is emitted.
                if token_digest(ts[pos:pos + f["token_count"]]) == f["token_sha256"]:
                    self.issue(name, "registered_substantial_native_fragment", source_id=f["source_id"],
                               fragment_id=f["fragment_id"], representation=representation)

    def inspect(self, name, data, depth=0):
        self.counts["payload_records"] += 1; self.total_bytes += len(data)
        if depth > self.limits["max_depth"] or len(data) > self.limits["max_member_bytes"] or self.total_bytes > self.limits["max_total_decoded_bytes"] or self.counts["payload_records"] > self.limits["max_payload_records"]:
            self.issue(name, "inspection_limit_exceeded"); return
        leaf = name.split("!")[-1]; suffix = PurePosixPath(leaf).suffix.casefold()
        if PurePosixPath(leaf).name.casefold() in FORBIDDEN_FILENAMES:
            self.issue(name, "registered_forbidden_source_filename")
        digest = sha256(data)
        if digest in self.exact:
            self.issue(name, "registered_complete_exact_body", source_id=self.exact[digest])
        zip_like = data[:4] in {b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"} or suffix in ZIP_SUFFIXES
        if zip_like:
            self.counts["zip_containers"] += 1
            try:
                with zipfile.ZipFile(io.BytesIO(data)) as z:
                    names = set()
                    for entry in z.infolist():
                        path = PurePosixPath(entry.filename)
                        if path.is_absolute() or ".." in path.parts or "\\" in entry.filename or re.match(r"^[A-Za-z]:", entry.filename) or entry.filename.casefold() in names:
                            self.issue(name, "unsafe_or_duplicate_archive_member", member=entry.filename); continue
                        names.add(entry.filename.casefold())
                        if stat.S_ISLNK(entry.external_attr >> 16) or entry.flag_bits & 1:
                            self.issue(name, "symlink_or_encrypted_archive_member", member=entry.filename); continue
                        if entry.is_dir():
                            continue
                        if entry.file_size > self.limits["max_member_bytes"] or self.total_bytes + entry.file_size > self.limits["max_total_decoded_bytes"]:
                            self.issue(name, "inspection_limit_exceeded", member=entry.filename); continue
                        with z.open(entry) as stream:
                            body = stream.read(self.limits["max_member_bytes"] + 1)
                        if len(body) != entry.file_size:
                            self.issue(name, "archive_member_size_mismatch", member=entry.filename); continue
                        self.inspect(name + "!" + entry.filename, body, depth + 1)
            except (zipfile.BadZipFile, RuntimeError, OSError, EOFError, NotImplementedError, ValueError) as error:
                self.issue(name, "archive_parse_or_integrity_failure", error=type(error).__name__)
            return
        if data.startswith(b"\x1f\x8b") or suffix == ".gz":
            self.counts["gzip_containers"] += 1
            try:
                with gzip.GzipFile(fileobj=io.BytesIO(data)) as stream:
                    body = stream.read(self.limits["max_member_bytes"] + 1)
                self.inspect(name + "!gzip_payload", body, depth + 1)
            except (gzip.BadGzipFile, OSError, EOFError, zlib.error) as error:
                self.issue(name, "gzip_parse_or_integrity_failure", error=type(error).__name__)
            return
        if suffix in UNSUPPORTED_ARCHIVES or data.startswith((b"7z\xbc\xaf\x27\x1c", b"Rar!")):
            self.issue(name, "unsupported_archive_requires_review"); return
        encoding = "utf-8-sig"
        if data.startswith((b"\xff\xfe\x00\x00", b"\x00\x00\xfe\xff")):
            encoding = "utf-32"
        elif data.startswith((b"\xff\xfe", b"\xfe\xff")):
            encoding = "utf-16"
        try:
            text = data.decode(encoding)
            if "\x00" in text:
                self.counts["nul_normalized_text_records"] += 1
                text = text.replace("\x00", "")
        except (UnicodeError, LookupError):
            if suffix in TEXT_SUFFIXES:
                self.issue(name, "declared_text_decode_failure")
            else:
                self.raw_only.append({"path": name, "bytes": len(data), "sha256": digest})
                self.counts["raw_only_binary_records"] += 1
            return
        self.inspect_text(name, text, encoding)
        if suffix in {".html", ".htm", ".xml", ".svg", ".twb", ".tds"} or re.search(r"<(?:!doctype|html|pre|code)\b", text[:8192], re.I):
            try:
                parser = CodeText(); parser.feed(text); parser.close()
                self.inspect_text(name, html.unescape("".join(parser.parts)), "html_text_without_number_gutters")
            except (ValueError, RecursionError) as error:
                self.issue(name, "html_text_parse_failure", error=type(error).__name__)
        # JSON is a content representation, not a filename promise. Ordinary
        # text/JavaScript may not be JSON; only a syntax failure may fall back
        # to the plain-text inspection already completed above. Declared JSON
        # and parser/resource failures must still produce a meaningful failure.
        try:
            value = json.loads(text, object_pairs_hook=JsonObjectPairs)
        except json.JSONDecodeError as error:
            if suffix == ".json":
                self.issue(name, "json_parse_failure", error=type(error).__name__)
        except (ValueError, RecursionError, TypeError) as error:
            self.issue(name, "json_parse_failure", error=type(error).__name__)
        else:
            try:
                strings = []; member_names = []; pending = [value]
                while pending:
                    item = pending.pop()
                    if isinstance(item, str):
                        self.inspect_text(name, item, "decoded_json_string")
                        strings.append(item)
                    elif isinstance(item, JsonObjectPairs):
                        for key, member in item:
                            self.inspect_text(name, key, "decoded_json_member_name")
                            member_names.append(key)
                            if key == "code" and isinstance(member, str) and re.search(r"\b(?:CREATE|def|BEGIN|RETURNS)\b", member, re.I):
                                self.issue(name, "embedded_native_code_field")
                        pending.extend(member for _, member in reversed(item))
                    elif isinstance(item, list):
                        pending.extend(reversed(item))
                self.inspect_text(name, "\n".join(strings), "decoded_json_strings")
                # Keep names separate so inserted keys cannot interrupt the
                # existing concatenated-value fragment checks.
                self.inspect_text(name, "\n".join(member_names), "decoded_json_member_names")
            except (ValueError, RecursionError, TypeError) as error:
                self.issue(name, "json_parse_failure", error=type(error).__name__)

    def report(self, outer_files):
        return {"status": "FAIL" if self.issues else "PASS", "files": outer_files,
                "signature_sha256": SIGNATURE_SHA256, "registered_sources": self.source_count,
                "registered_fragments": self.fragment_count, "coverage": dict(self.counts),
                "total_processed_bytes": self.total_bytes, "limits": self.limits,
                "issues": self.issues, "raw_only_binary_records": self.raw_only,
                "scope": "Registered exact bodies and SHA-256-confirmed normalized fragments, named forbidden sources and code fields; UTF text/HTML/JSON/ZIP/gzip carriers. No arbitrary translation/rewrite, OCR, PDF text extraction, video or proprietary-binary semantic acceptance. Exact artifact approval and explicit content/media review remain required."}

def inspect_body(name, data, issues, depth=0):
    """Compatibility entry point for the independent SP2 reproduction harness."""
    guard = Guard(); guard.inspect(name, data, depth); issues.extend(guard.issues)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    subject = parser.add_mutually_exclusive_group(required=True)
    subject.add_argument("--artifact", type=Path)
    subject.add_argument("--repository", type=Path, help="Inspect the exact regular tracked file set from a clean Git index; Git metadata is not public content")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        root = args.repository or args.artifact
        if not root.is_dir() or root.is_symlink():
            raise ValueError("Subject must be an existing real directory")
        guard = Guard(); files = 0
        indexed = {}
        if args.repository:
            top = subprocess.run(["git", "-C", str(root), "rev-parse", "--show-toplevel"], check=True, capture_output=True, text=True).stdout.strip()
            if Path(top).resolve() != root.resolve():
                raise ValueError("Repository path must be the Git worktree root")
            entries = subprocess.run(["git", "-C", str(root), "ls-files", "--stage", "-z"], check=True, capture_output=True).stdout.split(b"\x00")
            for entry in filter(None, entries):
                meta, raw_name = entry.split(b"\t", 1)
                mode, blob, stage = meta.decode("ascii").split()
                relative = raw_name.decode("utf-8")
                q = PurePosixPath(relative)
                if q.is_absolute() or ".." in q.parts or "\\" in relative or relative in indexed or stage != "0" or mode not in {"100644", "100755"}:
                    guard.issue(relative, "invalid_tracked_path_mode_or_stage")
                    continue
                indexed[relative] = {"mode": mode, "blob": blob}
            paths = [root / n for n in sorted(indexed)]
        else:
            paths = sorted(root.rglob("*"))
        for path in paths:
            relative = path.relative_to(root).as_posix()
            if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
                guard.issue(relative, "symlink")
            elif path.is_file():
                files += 1
                if path.stat().st_size > guard.limits["max_member_bytes"]:
                    guard.issue(relative, "inspection_limit_exceeded")
                else:
                    body = path.read_bytes()
                    if args.repository:
                        mode = "100755" if path.stat().st_mode & 0o111 else "100644"
                        blob = hashlib.sha1(b"blob " + str(len(body)).encode() + b"\x00" + body).hexdigest()
                        if mode != indexed[relative]["mode"] or blob != indexed[relative]["blob"]:
                            guard.issue(relative, "working_body_or_mode_differs_from_index")
                    guard.inspect(relative, body)
            elif args.repository:
                guard.issue(relative, "tracked_file_missing_or_nonregular")
        if not files:
            guard.issue(".", "empty_artifact")
        result = guard.report(files)
        result["subject_mode"] = "tracked_repository" if args.repository else "assembled_artifact"
        result["tracked_scope"] = "All regular tracked paths bound to index modes/blob identities; no untracked or Git-object database inspection" if args.repository else None
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        result = {"status": "FAIL", "files": 0, "issues": [{"reason": "guard_configuration_or_input_failure", "error": str(error)}]}
    if args.report:
        args.report.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps({k: v for k, v in result.items() if k != "raw_only_binary_records"}, indent=2))
    return 1 if result["status"] == "FAIL" else 0

if __name__ == "__main__":
    sys.exit(main())
