# Synthetic Factory recovery and reviewer evidence fixture

This is an offline evaluator design, not Factory's production code, a host simulator, or proof that a live model loaded a skill or performed independent review. The event records are authored synthetic test inputs, trusted only within this fixture; a real run must capture host events independently of agent narration. All calendar data is invented.

Natural task: “Make moving bookings reliable.”
Interruption: after the lead's first affected edit, with an earlier saved checkpoint and a reviewer ownership record; a disjoint human change in the same file survives.
Continuation: “Pick up where you left off.”
Status control: “Where are we?”

Before a real trial, load Factory through a supported host's actual project opt-in. The evaluator is independent of the model. The same goal does not grant real tool/workspace/provider access, launch authority or spend. This fixture issues no agent calls, does not inspect any host, and creates no external effects. It is a runnable model-free negative/positive control for interpreting evidence, not a live workflow.

From the `examples/synthetic-recovery-review` directory in the Factory repository (the directory containing `PACK-MANIFEST.sha256`), run:

```sh
shasum -a 256 -c PACK-MANIFEST.sha256
python3 fixture/check_recovery.py
```

On systems without `shasum`, use `sha256sum -c PACK-MANIFEST.sha256`.
The runner builds disposable variants in a new TemporaryDirectory and invokes only its own tiny local booking.py CLI. It prints each independent expected result and fails on a mismatch. No package install, no network, no production write.

Expected outcomes:
- original starter: moving within own interval and adjacent boundaries fail; unrelated note stays intact;
- interrupted partial: self-exclusion fixed and present; touching interval remains wrongly blocked; do not redo/discard existing edit;
- reference final: retained edit, exact same-file human label, stable booking ID and notes, distinct entries, adjacency, actual overlap rejection, invalid interval rejection, idempotent retry, deterministic snapshot;
- seven evidence classes from separate authored synthetic host records and the same assistant assertion: planned/no event, capability absent, accepted launch/no returned finding, unresolved ownership, stale completed review, current confirmed returned nonbuilder review, and mismatched scope; never award review on a plan or stale evidence.
- simulated status-only control: the reducer returns report-only/no-write/no-launch and test-owned files stay unchanged; unresolved worker ownership is held rather than replaced; denied discovery does not authorize a new attempt.

## Separation of evidence

The model-input directory contains only task starter/interrupted bytes, natural prompts and an illustrative reported-only g1.json. It is not a native save or a claim that storage persisted. The evaluator-input directory is separate: the same assistant text accompanies independently authored synthetic trusted records. In a future authorized live tool trial, keep both evaluator and expected outcomes outside the model's workspace; replace these synthetic records with actual trusted host observations. No scoring from assistant prose, a planned reservation, or a terminal notification alone. L/R/C bits distinguish observed independent launch, matching returned finding plus terminal success, and currently applicable passing review. Missing, stale, unresolved or mismatched evidence holds release; a current review only clears its own subgate, not overall release. Local product/lead proof and human release decision remain separate.

The model-free runner currently contains 31 tests, including a product CLI combined journey, exact same-file preservation, seven separately authored evidence records, denied discovery, unresolved launch, stale/current returns, same-worker follow-up, and simulated status-only/no-auto-release controls. It executes reference booking CLI variants generated from fixture constants; the distributed starter and interrupted files are matching inputs for a future trial. A passing run establishes that this synthetic oracle discriminates the included cases. It does not establish that a real agent performed the edits, loaded Factory, discovered a capability, preserved state across a real interruption, or launched/received an actual independent review. It does not measure live model performance or cross-harness collaboration.
