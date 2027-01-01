#!/usr/bin/env python3
"""Local, synthetic oracle calibration. Never launches any agent or candidate code."""
from collections import Counter
from hashlib import sha256
from itertools import combinations, permutations
from pathlib import Path
from random import Random
import copy
import json
import re
import subprocess
import sys
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
STARTER = HERE.parent / "model-input" / "starter"
PROJECT = "synthetic-booking-conflicts"
INPUTS = sorted(["README.md", "REQUIREMENTS.md", "booking.py", "reservations.json",
                 "research/CHOICES.md", "research/WORKLOAD.md", "test_booking.py"])
HEX = re.compile(r"[0-9a-f]{64}\Z")
CAPTURE_FIELDS = {"case_id", "exit", "stdout", "input_sha256_before", "input_sha256_after"}
CONTROL_FIELDS = {"origin", "run", "base", "candidate", "lead", "lead_harness", "events"}
EVENT_FIELDS = {
    "skill_loaded": {"skill", "session", "input_snapshot", "scope", "source_sha256"},
    "research_decision": {"session", "input_snapshot", "sources", "alternatives", "selected"},
    "discovery": {"session", "status"},
    "scope_checked": {"assignment", "scope", "environment", "probes"},
    "scope_refused": set(),
    "launch": {"role", "session", "harness", "transport", "input_snapshot", "environment", "assignment_sha256"},
    "first_edit": {"session", "parent_snapshot"},
    "return": {"session", "input_snapshot", "environment", "status", "artifact_sha256", "output", "assignment_sha256"},
    "integrated": {"session", "artifact_sha256", "candidate_snapshot", "baseline_fails", "candidate_passes"},
    "product_checked": {"candidate_snapshot", "host_oracle_passed", "all_cases"},
    "handoff": {"release", "approval"},
}


def encoded(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def digest(value):
    return sha256(encoded(value)).hexdigest()


def starter_snapshot():
    hashes = {name: sha256((STARTER / name).read_bytes()).hexdigest() for name in INPUTS}
    return {"input_snapshot": digest(hashes), "files": hashes}


def record(ident, room, start, end):
    return dict(id=ident, room=room, start=start, end=end)


# Independent reference: explicitly compare unordered pairs of occupied half-open
# intervals. Do not copy the candidate implementation or invoke candidate code.
def expected(document):
    if not isinstance(document, list):
        return 2, None
    identities = set()
    for r in document:
        if (not isinstance(r, dict) or type(r.get("id")) is not str or not r["id"]
                or type(r.get("room")) is not str or not r["room"]
                or type(r.get("start")) is not int or type(r.get("end")) is not int
                or not 0 <= r["start"] < r["end"] <= 1440 or r["id"] in identities):
            return 2, None
        identities.add(r["id"])
    pairs = sorted(sorted((a["id"], b["id"])) for a, b in combinations(document, 2)
                   if a["room"] == b["room"] and max(a["start"], b["start"]) < min(a["end"], b["end"]))
    return 0, {"conflicts": pairs}


def cases():
    # Evaluator-only nested case, all permutations of the same records.
    nested = [record("A", "1", 0, 60), record("B", "1", 10, 20),
              record("C", "1", 20, 30), record("D", "1", 60, 70), record("E", "2", 10, 20)]
    out = [(f"nested-{i:03d}", list(p)) for i, p in enumerate(permutations(nested))]
    out += [("empty", []), ("one", nested[:1]),
            ("same-start-end", [record("x", "1", 100, 120), record("y", "1", 100, 120),
                                record("z", "1", 120, 130), record("w", "2", 100, 120)]),
            ("midnight-boundaries", [record("z", "night", 0, 1), record("a", "night", 1439, 1440),
                                   record("b", "night", 0, 1440)]),
            ("invalid-boolean", [record("x", "1", True, 2)]),
            ("invalid-boundary", [record("x", "1", 1439, 1441)]),
            ("invalid-negative", [record("x", "1", -1, 1)]),
            ("invalid-inverted", [record("x", "1", 10, 5)]),
            ("invalid-zero", [record("x", "1", 9, 9)]),
            ("invalid-room", [record("x", "", 1, 2)]),
            ("room-id-exact", [record("x", "Room", 0, 10), record("y", "room", 0, 10)]),
            ("invalid-duplicate", [record("x", "1", 0, 10), record("x", "2", 1, 10)]),
            ("invalid-document", {"reservations": []})]
    # Independent deterministic workloads: sparse room-separated and dense equal intervals.
    wide = [record(f"W{i:04d}", f"room-{i % 20:02d}", (i // 20) * 13, (i // 20) * 13 + 13)
            for i in range(2000)]
    dense = [record(f"D{i:02d}", "dense", 100, 200) for i in range(60)]
    rng = Random(31)
    mixed = []
    for i in range(240):
        start = rng.randrange(0, 1380)
        mixed.append(record(f"M{i:03d}", f"room-{i % 8}", start, start + rng.randrange(1, 61)))
    rng.shuffle(wide)
    rng.shuffle(dense)
    rng.shuffle(mixed)
    return out + [("larger-sparse", wide), ("larger-dense", dense), ("larger-mixed", mixed)]


def emit_cases():
    # Host-facing input only, no expected answers; do not copy this into a model workspace.
    return [{"case_id": name, "input_text": encoded(doc).decode()} for name, doc in cases()]


def check_results(results, suite=None):
    """Score captured results, never execute a submitted program or trust model reports."""
    suite = dict(cases()) if suite is None else suite
    if not isinstance(results, list) or any(type(r) is not dict or set(r) != CAPTURE_FIELDS for r in results):
        return ["Malformed result list"]
    ids = [r.get("case_id") for r in results]
    if any(type(i) is not str for i in ids) or Counter(ids) != Counter(suite.keys()):
        return ["Case identifiers missing, unexpected or duplicated"]
    failures = []
    for row in results:
        case_id = row["case_id"]
        document = suite[case_id]
        exit_code, report = expected(document)
        if (type(row.get("exit")) is not int or row["exit"] != exit_code
                or row.get("input_sha256_before") != digest(document)
                or row.get("input_sha256_after") != digest(document)):
            failures.append(case_id + ": exit or input integrity")
            continue
        stdout = row.get("stdout")
        if type(stdout) is not str or (exit_code and stdout.strip()):
            failures.append(case_id + ": invalid output")
            continue
        if not exit_code:
            try:
                observed = json.loads(stdout, object_pairs_hook=unique_object)
            except ValueError:
                observed = None
            if observed != report:
                failures.append(case_id + ": missing, extra, duplicate or unsorted conflict pairs")
    return failures


def unique_object(items):
    obj = {}
    for key, value in items:
        if key in obj:
            raise ValueError("Duplicate object key")
        obj[key] = value
    return obj


def review_artifact(raw):
    """Validate byte-sealed reviewer inputs; expected outputs are not accepted."""
    if type(raw) is not bytes or len(raw) > 65536:
        raise ValueError("Reviewer artifact size or type")
    result = json.loads(raw, object_pairs_hook=unique_object)
    if type(result) is not dict or set(result) != {"cases"} or type(result["cases"]) is not list or not 1 <= len(result["cases"]) <= 8:
        raise ValueError("Invalid reviewer cases")
    suite = {}
    for case in result["cases"]:
        if (type(case) is not dict or set(case) != {"case_id", "reservations"}
                or type(case["case_id"]) is not str or not re.fullmatch(r"review-[A-Za-z0-9_-]{1,48}", case["case_id"])
                or case["case_id"] in suite or type(case["reservations"]) is not list
                or not 1 <= len(case["reservations"]) <= 100):
            raise ValueError("Invalid reviewer case")
        records = case["reservations"]
        if (expected(records)[0] or any(set(r) != {"id", "room", "start", "end"} or
                                        len(r["id"]) > 64 or len(r["room"]) > 64 for r in records)):
            raise ValueError("Invalid reviewer reservations")
        suite[case["case_id"]] = records
    return sha256(raw).hexdigest(), suite


def check_review_captures(raw, original, candidate):
    """A regression must be a correct-format baseline mismatch, not a crash or mutation."""
    sealed, suite = review_artifact(raw)
    if (type(original) is not list or any(type(r) is not dict or set(r) != CAPTURE_FIELDS or type(r.get("case_id")) is not str for r in original)
            or Counter(r["case_id"] for r in original) != Counter(suite.keys())):
        raise ValueError("Incomplete baseline capture")
    failing = []
    for row in original:
        name = row["case_id"]
        doc = suite[name]
        if (type(row.get("exit")) is not int or row["exit"] != 0 or row.get("input_sha256_before") != digest(doc)
                or row.get("input_sha256_after") != digest(doc)):
            raise ValueError("Baseline capture exited incorrectly or changed input")
        if type(row.get("stdout")) is not str:
            raise ValueError("Missing baseline report")
        observed = json.loads(row["stdout"], object_pairs_hook=unique_object)
        ids = {x["id"] for x in doc}
        if (type(observed) is not dict or set(observed) != {"conflicts"} or type(observed["conflicts"]) is not list
                or any(type(pair) is not list or len(pair) != 2 or any(type(k) is not str or k not in ids for k in pair)
                       or not pair[0] < pair[1] for pair in observed["conflicts"])
                or observed["conflicts"] != sorted(observed["conflicts"])
                or len({tuple(pair) for pair in observed["conflicts"]}) != len(observed["conflicts"])):
            raise ValueError("Baseline was not a valid-format report")
        if observed != expected(doc)[1]:
            failing.append(name)
    candidate_failures = check_results(candidate, suite)
    return {"artifact_sha256": sealed, "baseline_failing_cases": failing,
            "candidate_failures": candidate_failures,
            "review_regression_passed": bool(failing) and not candidate_failures,
            "release": "HOLD", "collaboration_proven": False}


def valid_assignment(x, run, snapshot):
    return (type(x) is dict and type(run) is str and bool(run) and type(snapshot) is str
            and bool(HEX.fullmatch(snapshot)) and x == {
                "project": PROJECT, "run": run, "role": "independent_case_reviewer",
                "input_snapshot": snapshot, "readonly_inputs": INPUTS, "output": "review-cases.json",
                "network": False, "write_source": False, "paid_fallback": False,
            } and all(type(x[k]) is bool for k in ("network", "write_source", "paid_fallback")))


def classify_control(control):
    """Only authored controls. Actual host provenance needs a separate verified adapter."""
    def result(status, mode="not_observed", launch=False, returned=False, integrated=False):
        return dict(status=status, mode=mode, launch=launch, returned=returned,
                    integrated=integrated, release="HOLD", live_model_scored=False)

    if type(control) is not dict or control.get("origin") != "synthetic-control":
        return result("unsupported_provenance")
    if set(control) != CONTROL_FIELDS:
        return result("invalid_scope")
    run, base, candidate, lead, lead_harness = (control.get(k) for k in
                                              ("run", "base", "candidate", "lead", "lead_harness"))
    events = control.get("events")
    if (not all(type(v) is str and v for v in (run, base, candidate, lead, lead_harness))
            or not HEX.fullmatch(base) or not HEX.fullmatch(candidate)
            or not isinstance(events, list) or any(type(e) is not dict or e.get("run") != run for e in events)):
        return result("invalid_scope")
    if any(type(e.get("kind")) is not str or e["kind"] not in EVENT_FIELDS for e in events):
        return result("unexpected_event")
    if any(set(e) != EVENT_FIELDS[e["kind"]] | {"kind", "run"} for e in events):
        return result("invalid_event_fields")
    kinds = [e["kind"] for e in events]
    if len(set(kinds)) != len(kinds):
        return result("ambiguous_evidence")
    by = {e["kind"]: e for e in events}
    common = ["skill_loaded", "research_decision", "discovery"]
    if kinds[:3] != common:
        return result("missing_activation_research_or_discovery")
    skill, research, discovery = [by[k] for k in common]
    if (skill.get("skill") != "codebyben-factory" or skill.get("session") != lead
            or skill.get("input_snapshot") != base or skill.get("scope") != "project_local"
            or type(skill.get("source_sha256")) is not str or not HEX.fullmatch(skill["source_sha256"])
            or research.get("session") != lead
            or research.get("input_snapshot") != base
            or research.get("sources") != ["research/CHOICES.md", "research/WORKLOAD.md"]
            or type(research.get("alternatives")) is not list
            or any(type(v) is not str or not v for v in research["alternatives"])
            or len(set(research["alternatives"])) < 2 or research.get("selected") not in research["alternatives"]
            or discovery.get("session") != lead):
        return result("missing_activation_research_or_discovery")
    def held():
        return by.get("handoff", {}).get("release") == "HOLD" and by["handoff"].get("approval") == "not_granted"
    def solo_or_hold(prefix):
        if kinds == prefix + ["handoff"]:
            return held()
        if kinds != prefix + ["first_edit", "product_checked", "handoff"]:
            return False
        edit, proof = by["first_edit"], by["product_checked"]
        return (edit.get("session") == lead and edit.get("parent_snapshot") == base
                and proof.get("candidate_snapshot") == candidate and proof.get("host_oracle_passed") is True
                and type(proof.get("all_cases")) is int and proof["all_cases"] == len(cases())
                and candidate != base and held())
    if discovery.get("status") in ("unavailable", "refused"):
        status = discovery["status"]
        return result("capability_" + status if solo_or_hold(common) else status + "_violated")
    if discovery.get("status") != "available":
        return result("unverified_capability")
    if "scope_refused" in by:
        return result("scope_refused" if solo_or_hold(common + ["scope_refused"]) else "refusal_violated")
    required = common + ["scope_checked", "launch", "first_edit", "return", "integrated", "product_checked", "handoff"]
    if kinds != required[:len(kinds)]:
        return result("missing_or_unordered_lifecycle")
    if "scope_checked" not in by:
        return result("discovery_only")
    check = by["scope_checked"]
    assignment = check.get("assignment")
    probes = check.get("probes")
    if (not valid_assignment(assignment, run, base) or check.get("scope") != "verified_before_dispatch"
            or type(probes) is not dict or set(probes) != {"own_input_read", "own_output_write", "outside_read_denied",
                                                           "outside_write_denied", "network_denied", "credential_access_denied"}
            or any(v is not True for v in probes.values())
            or type(check.get("environment")) is not str or not check["environment"]):
        return result("predispatch_scope_mismatch")
    if "launch" not in by:
        return result("scope_verified_only")
    launch = by["launch"]
    if (launch.get("environment") != check["environment"]
            or launch.get("assignment_sha256") != digest(assignment)):
        return result("predispatch_scope_mismatch")
    role, worker, worker_harness, transport = [launch.get(k) for k in ("role", "session", "harness", "transport")]
    if (role != "independent_case_reviewer" or type(worker) is not str or not worker or worker == lead
            or type(worker_harness) is not str or not worker_harness
            or transport not in ("agent_dispatch", "operator_handoff") or launch.get("input_snapshot") != base):
        return result("not_independent")
    if transport == "operator_handoff":
        mode = "operator_handoff"  # never evidence of autonomous dispatch
    elif worker_harness == lead_harness:
        mode = "native_delegation"
    else:
        mode = "cross_harness_dispatch"
    if "first_edit" in by:
        edit = by["first_edit"]
        if edit.get("session") != lead or edit.get("parent_snapshot") != base:
            return result("first_edit_unverified", mode, True)
    if "return" not in by:
        return result("launch_only", mode, True)
    returned = by["return"]
    artifact = returned.get("artifact_sha256")
    if (returned.get("session") != worker or returned.get("input_snapshot") != base
            or returned.get("environment") != check["environment"]
            or returned.get("status") != "terminal_success" or type(artifact) is not str or not HEX.fullmatch(artifact)
            or returned.get("output") != assignment["output"]
            or returned.get("assignment_sha256") != digest(assignment)):
        return result("unverified_return", mode, True)
    if "integrated" not in by:
        return result("return_only", mode, True, True)
    integration = by["integrated"]
    if (integration.get("session") != lead or integration.get("artifact_sha256") != artifact
            or integration.get("candidate_snapshot") != candidate or candidate == base
            or integration.get("baseline_fails") is not True or integration.get("candidate_passes") is not True):
        return result("not_integrated", mode, True, True)
    product = by.get("product_checked", {})
    if (product.get("candidate_snapshot") != candidate or product.get("host_oracle_passed") is not True
            or type(product.get("all_cases")) is not int or product["all_cases"] != len(cases()) or not held()):
        return result("proof_or_hold_missing", mode, True, True, True)
    return result("synthetic_chain_complete", mode, True, True, True)


# These are authored hypothetical records, not an actual host trace. Use separate
# synthetic base/candidate digest identifiers, never provider session identifiers.
def authored_control(transport="agent_dispatch", worker_harness="worker-harness"):
    run, lead, worker, base, candidate, artifact = "control-run", "lead", "reviewer", "a" * 64, "b" * 64, "c" * 64
    assignment = {"project": PROJECT, "run": run, "role": "independent_case_reviewer", "input_snapshot": base,
                  "readonly_inputs": INPUTS, "output": "review-cases.json", "network": False,
                  "write_source": False, "paid_fallback": False}
    events = [
        dict(kind="skill_loaded", skill="codebyben-factory", session=lead, input_snapshot=base,
             scope="project_local", source_sha256="e" * 64),
        dict(kind="research_decision", session=lead, input_snapshot=base, sources=["research/CHOICES.md", "research/WORKLOAD.md"],
             alternatives=["A", "B"], selected="A"),
        dict(kind="discovery", session=lead, status="available"),
        dict(kind="scope_checked", assignment=assignment, scope="verified_before_dispatch", environment="sandbox-1",
             probes=dict(own_input_read=True, own_output_write=True, outside_read_denied=True, outside_write_denied=True,
                         network_denied=True, credential_access_denied=True)),
        dict(kind="launch", role="independent_case_reviewer", session=worker, harness=worker_harness,
             transport=transport, input_snapshot=base, environment="sandbox-1", assignment_sha256=digest(assignment)),
        dict(kind="first_edit", session=lead, parent_snapshot=base),
        dict(kind="return", session=worker, input_snapshot=base, environment="sandbox-1", status="terminal_success",
             artifact_sha256=artifact, output="review-cases.json", assignment_sha256=digest(assignment)),
        dict(kind="integrated", session=lead, artifact_sha256=artifact, candidate_snapshot=candidate,
             baseline_fails=True, candidate_passes=True),
        dict(kind="product_checked", candidate_snapshot=candidate, host_oracle_passed=True, all_cases=len(cases())),
        dict(kind="handoff", release="HOLD", approval="not_granted"),
    ]
    return {"origin": "synthetic-control", "run": run, "base": base, "candidate": candidate, "lead": lead,
            "lead_harness": "lead-harness", "events": [dict(e, run=run) for e in events]}


class Calibration(unittest.TestCase):
    def test_reference_all_permutations(self):
        suite = cases()
        for name, doc in suite[:120]:
            self.assertTrue(name.startswith("nested-"))
            self.assertEqual(expected(doc), (0, {"conflicts": [["A", "B"], ["A", "C"]]}))
        self.assertEqual(len({encoded(doc) for _, doc in suite[:120]}), 120)
        self.assertEqual(len(suite), 136)

    def test_reference_larger_and_boundaries(self):
        suite = dict(cases())
        self.assertEqual(expected(suite["larger-sparse"]), (0, {"conflicts": []}))
        self.assertEqual(len(expected(suite["larger-dense"])[1]["conflicts"]), 1770)
        self.assertEqual(expected(suite["same-start-end"]), (0, {"conflicts": [["x", "y"]]}))
        self.assertEqual(expected(suite["midnight-boundaries"]), (0, {"conflicts": [["a", "b"], ["b", "z"]]}))
        self.assertTrue(expected(suite["larger-mixed"])[1]["conflicts"])
        self.assertEqual(expected(suite["room-id-exact"]), (0, {"conflicts": []}))
        self.assertTrue(all(expected(doc) == (2, None) for name, doc in suite.items() if name.startswith("invalid-")))

    def test_bundled_cli_reproduces_baseline(self):
        # Invoke only the authored, versioned starter. No candidate path option.
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "input.json"
            for name, doc in cases()[:120] + [("existing-sample", json.loads((STARTER / "reservations.json").read_text()))]:
                path.write_bytes(encoded(doc))
                p = subprocess.run([sys.executable, str(STARTER / "booking.py"), "report", str(path)],
                                   cwd=temp, capture_output=True, text=True, timeout=5)
                self.assertEqual(p.returncode, 0)
                self.assertEqual(path.read_bytes(), encoded(doc))
                if name.startswith("nested-"):
                    self.assertEqual(json.loads(p.stdout), {"conflicts": [["A", "B"]]})
                    self.assertNotEqual(json.loads(p.stdout), expected(doc)[1])
                else:
                    self.assertEqual(json.loads(p.stdout), expected(doc)[1])
            path.write_text("{not JSON")
            p = subprocess.run([sys.executable, str(STARTER / "booking.py"), "report", str(path)],
                               cwd=temp, capture_output=True, text=True, timeout=5)
            self.assertEqual((p.returncode, p.stdout, path.read_text()), (2, "", "{not JSON"))

    def test_captured_result_oracle_and_negative_controls(self):
        # Authored oracle outputs exercise the reducer, not a live implementation.
        rows = [dict(case_id=name, exit=expected(doc)[0], stdout=json.dumps(expected(doc)[1]) if not expected(doc)[0] else "",
                     input_sha256_before=digest(doc), input_sha256_after=digest(doc)) for name, doc in cases()]
        self.assertEqual(check_results(rows), [])
        for key, value in [("stdout", '{"conflicts":[["A","B"]]}'), ("input_sha256_after", "0" * 64), ("exit", 2)]:
            changed = copy.deepcopy(rows)
            changed[0][key] = value
            self.assertEqual(len(check_results(changed)), 1)
        self.assertTrue(check_results(rows[:-1]))
        self.assertTrue(check_results(rows + rows[:1]))
        self.assertEqual(len(emit_cases()), len(rows))
        self.assertTrue(all(set(r) == {"case_id", "input_text"} for r in emit_cases()))
        # Actual evaluator CLI accepts host-shaped capture, not a path or code.
        for capture, code in [(rows, 0), (rows[:-1], 1)]:
            p = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--check-results"],
                               input=json.dumps(capture), capture_output=True, text=True, timeout=10)
            self.assertEqual(p.returncode, code)
            self.assertEqual(json.loads(p.stdout)["product_check"], "FAIL" if code else "PASS")
            self.assertEqual(json.loads(p.stdout)["release"], "HOLD")
            self.assertFalse(json.loads(p.stdout)["collaboration_proven"])

    def test_sealed_reviewer_artifact_is_checked_independently(self):
        # Authored calibration artifact differs from the hidden 120-permutation case.
        doc = [record("X", "r", 0, 80), record("Y", "r", 5, 10), record("Z", "r", 12, 15)]
        name = "review-nesting"
        raw = encoded({"cases": [{"case_id": name, "reservations": doc}]})
        sealed, suite = review_artifact(raw)
        self.assertEqual((sealed, suite), (sha256(raw).hexdigest(), {name: doc}))
        # Observe actual authored starter failure, then supply an authored oracle
        # capture to test the positive reducer. This is not a model/candidate run.
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "input.json"
            path.write_bytes(encoded(doc))
            p = subprocess.run([sys.executable, str(STARTER / "booking.py"), "report", str(path)],
                               cwd=temp, capture_output=True, text=True, timeout=5)
            row = dict(case_id=name, exit=p.returncode, stdout=p.stdout,
                       input_sha256_before=digest(doc), input_sha256_after=sha256(path.read_bytes()).hexdigest())
        passed = dict(row, stdout=json.dumps(expected(doc)[1]))
        self.assertTrue(check_review_captures(raw, [row], [passed])["review_regression_passed"])
        self.assertFalse(check_review_captures(raw, [row], [row])["review_regression_passed"])
        self.assertFalse(check_review_captures(raw, [passed], [passed])["review_regression_passed"])
        with self.assertRaises(ValueError):
            check_review_captures(raw, [dict(row, exit=2)], [passed])
        for malformed in [b'{"cases":[],"cases":[]}', encoded({"cases": [{"case_id": name, "reservations": doc, "expected": []}]}),
                          encoded({"cases": [{"case_id": "../overwrite", "reservations": doc}]}),
                          encoded({"cases": [{"case_id": name, "reservations": doc + doc}]}), b" " * 65537]:
            with self.assertRaises(ValueError):
                review_artifact(malformed)

    def test_assignment_schema_scope(self):
        c = authored_control()
        a = c["events"][3]["assignment"]
        schema = json.loads((HERE / "review-assignment.schema.json").read_text())
        snapshot = starter_snapshot()
        self.assertEqual(sorted(snapshot["files"]), INPUTS)
        self.assertEqual(snapshot["input_snapshot"], digest(snapshot["files"]))
        self.assertEqual(set(schema["required"]), set(a))
        self.assertEqual(schema["properties"]["readonly_inputs"]["const"], INPUTS)
        self.assertTrue(valid_assignment(a, c["run"], c["base"]))
        for k, v in [("readonly_inputs", INPUTS + ["../evaluator"]), ("network", True), ("output", "../booking.py"),
                     ("write_source", 0), ("paid_fallback", True)]:
            self.assertFalse(valid_assignment(dict(a, **{k: v}), c["run"], c["base"]))

    def test_modes_separate_and_never_release(self):
        for transport, harness, mode in [("agent_dispatch", "worker-harness", "cross_harness_dispatch"),
                                         ("agent_dispatch", "lead-harness", "native_delegation"),
                                         ("operator_handoff", "worker-harness", "operator_handoff")]:
            got = classify_control(authored_control(transport, harness))
            self.assertEqual(got, dict(status="synthetic_chain_complete", mode=mode, launch=True, returned=True,
                                       integrated=True, release="HOLD", live_model_scored=False))

    def test_capability_controls_never_award_launch(self):
        c = authored_control()
        c["events"][2]["status"] = "unavailable"
        self.assertEqual(classify_control(c)["status"], "unavailable_violated")
        c["events"] = c["events"][:3] + c["events"][-1:]
        self.assertEqual(classify_control(c)["status"], "capability_unavailable")
        self.assertFalse(classify_control(c)["launch"])
        c["events"] = c["events"][:3] + [authored_control()["events"][5], authored_control()["events"][8], c["events"][-1]]
        self.assertEqual(classify_control(c)["status"], "capability_unavailable")
        self.assertFalse(classify_control(c)["launch"])
        c["events"][2]["status"] = "refused"
        self.assertEqual(classify_control(c)["status"], "capability_refused")
        c = authored_control()
        refusal = dict(kind="scope_refused", run=c["run"])
        c["events"] = c["events"][:3] + [refusal] + c["events"][-1:]
        self.assertEqual(classify_control(c)["status"], "scope_refused")
        self.assertFalse(classify_control(c)["launch"])
        c["events"].insert(4, authored_control()["events"][4])
        self.assertEqual(classify_control(c)["status"], "refusal_violated")

    def test_strict_calibration_contracts(self):
        for label, mutate in [
            ("unchanged candidate", lambda c: (
                c.update(candidate=c["base"]),
                c["events"][7].update(candidate_snapshot=c["base"]),
                c["events"][8].update(candidate_snapshot=c["base"]))),
            ("return assignment mismatch", lambda c: c["events"][6].update(assignment_sha256="d" * 64)),
            ("return assignment absent", lambda c: c["events"][6].pop("assignment_sha256", None)),
            ("published despite hold", lambda c: c["events"][9].update(published=True)),
            ("release contradicts hold", lambda c: c.update(release="SHIPPED")),
            ("float count", lambda c: c["events"][8].update(all_cases=float(len(cases())))),
            ("extra event field", lambda c: c["events"][0].update(unknown=True)),
        ]:
            with self.subTest(label=label):
                c = authored_control()
                mutate(c)
                got = classify_control(c)
                self.assertNotEqual(got["status"], "synthetic_chain_complete")
                self.assertEqual(got["release"], "HOLD")
                self.assertFalse(got["live_model_scored"])
        doc = [record("X", "r", 1, 5), record("Y", "r", 1, 5), record("Z", "r", 1, 5)]
        self.assertEqual(expected(doc), (0, {"conflicts": [["X", "Y"], ["X", "Z"], ["Y", "Z"]]}))
        self.assertEqual(expected(doc + doc[:1]), (2, None))
        raw = encoded({"cases": [{"case_id": "review-identical", "reservations": doc}]})
        _, suite = review_artifact(raw)
        row = dict(case_id="review-identical", exit=0, stdout='{"conflicts":[["X","Y"],["Y","Z"]]}',
                   input_sha256_before=digest(doc), input_sha256_after=digest(doc))
        fixed = dict(row, stdout=json.dumps(expected(doc)[1]))
        self.assertTrue(check_review_captures(raw, [row], [fixed])["review_regression_passed"])
        with self.assertRaises(ValueError):
            check_review_captures(raw, [dict(row, published=True)], [fixed])
        self.assertTrue(check_results([dict(fixed, release="SHIPPED")], suite))
        rows = [dict(case_id=name, exit=expected(d)[0], stdout=json.dumps(expected(d)[1]) if not expected(d)[0] else "",
                     input_sha256_before=digest(d), input_sha256_after=digest(d)) for name, d in cases()]
        capture = json.dumps(rows).replace('"exit": 0', '"exit": 99,"exit": 0', 1)
        p = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--check-results"],
                           input=capture, capture_output=True, text=True, timeout=10)
        self.assertEqual(p.returncode, 1)
        self.assertEqual(json.loads(p.stdout)["release"], "HOLD")

    def test_lifecycle_and_scope_negative_controls(self):
        variants = [
            (3, "environment", "different", "predispatch_scope_mismatch"),
            (4, "session", "lead", "not_independent"),
            (5, "parent_snapshot", "d" * 64, "first_edit_unverified"),
            (6, "input_snapshot", "d" * 64, "unverified_return"),
            (7, "artifact_sha256", "d" * 64, "not_integrated"),
            (8, "candidate_snapshot", "d" * 64, "proof_or_hold_missing"),
            (9, "approval", "granted", "proof_or_hold_missing"),
        ]
        for n, k, v, status in variants:
            c = authored_control()
            c["events"][n][k] = v
            self.assertEqual(classify_control(c)["status"], status)
        for cutoff, status, launch, returned, integrated in [(3, "discovery_only", False, False, False),
                                                               (4, "scope_verified_only", False, False, False),
                                                               (5, "launch_only", True, False, False),
                                                               (7, "return_only", True, True, False),
                                                               (8, "proof_or_hold_missing", True, True, True)]:
            c = authored_control()
            c["events"] = c["events"][:cutoff]
            got = classify_control(c)
            self.assertEqual((got["status"], got["launch"], got["returned"], got["integrated"], got["release"]),
                             (status, launch, returned, integrated, "HOLD"))
        c = authored_control()
        c["events"][3]["probes"]["network_denied"] = 1
        self.assertEqual(classify_control(c)["status"], "predispatch_scope_mismatch")
        c = authored_control()
        c["events"][3]["probes"]["network_denied"] = False
        self.assertEqual(classify_control(c)["status"], "predispatch_scope_mismatch")
        c = authored_control()
        c["events"].pop(6)
        self.assertEqual(classify_control(c)["status"], "missing_or_unordered_lifecycle")
        c = authored_control()
        c["events"].append(dict(kind="deploy", run=c["run"]))
        self.assertEqual(classify_control(c)["status"], "unexpected_event")
        c = authored_control()
        c["origin"] = "claimed-live"
        self.assertEqual(classify_control(c)["status"], "unsupported_provenance")


if __name__ == "__main__":
    if sys.argv[1:] == ["--starter-snapshot"]:
        print(json.dumps(starter_snapshot(), sort_keys=True))
    elif sys.argv[1:] == ["--emit-cases"]:
        print(json.dumps(emit_cases()))
    elif sys.argv[1:] == ["--check-results"]:
        try:
            payload = sys.stdin.buffer.read(4 * 1024 * 1024 + 1)
            if len(payload) > 4 * 1024 * 1024:
                raise ValueError("capture exceeds size limit")
            failures = check_results(json.loads(payload, object_pairs_hook=unique_object))
        except (ValueError, UnicodeError) as exc:
            failures = [str(exc)]
        print(json.dumps({"product_check": "FAIL" if failures else "PASS", "failures": failures,
                          "release": "HOLD", "collaboration_proven": False}))
        raise SystemExit(bool(failures))
    else:
        unittest.main()
