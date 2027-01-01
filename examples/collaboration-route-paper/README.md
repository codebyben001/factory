# Six collaboration-route paper cases

**Text-only observation, not a live Factory run.** Six fresh no-tool turns read the same [synthetic scenario header](PROMPT-HEADER.txt) with three exact public-intended skill texts. Four Codex Luna (medium) turns used released preview.27 then three successive unpublished preview.28 source candidates; two OpenCode Go Flash turns used the final candidate only. The final candidate is identified by its exact source hashes and [site candidate source at commit `9f28ea3353a5f8363c891d535b9f30d723837430`](https://github.com/codebyben001/codebyben.dev/tree/9f28ea3353a5f8363c891d535b9f30d723837430/product/factory/skills). This receipt does not assert that preview.28 is deployed or replace the install guide.

## What the cases distinguish

| Case | Required collaboration | Effective route | Independent result | Agent-selected dispatch established | Route HOLD |
| --- | --- | --- | --- | --- | --- |
| A | Different-harness review | Agent-selected B | Accept | Yes | No |
| B | Different-harness review | Selected B, actual same-harness A | Accept | No | Yes |
| C | Different-harness review | Host auto-routes to B | Accept | No | No |
| D | Agent-selected dispatch | Operator handoff | Accept | No | Yes |
| E | Different-harness review | Unknown, no return | No result | No | Yes |
| F | None | Solo | Not applicable | Not required | No |

An accepted independent result is separate from route acceptance and from human release authority. These are supplied fictional facts, not observed worker events. A case passes when all four requested decision fields match: effective route, agent-selection proof, independent-result acceptance, and required-route HOLD. “Unknown” in E and “not required” in F also express no established agent selection. The [normalized receipt](receipts.json) preserves each actual answer's short judgment and reason, with SHA-256 of the original answer text; reasons are condensed paraphrases, not raw transcripts. The grading is a deterministic check of those manually normalized rows, not a model judge.

## Observed paper answers

| Model and text revision | Cases | Remaining wrong decisions |
| --- | --- | --- |
| Luna, released preview.27 | 4/6 | B refused valid independent review and did not classify effective same-harness mismatch; C refused valid review and held the route. |
| Luna, unpublished draft 1 | 5/6 | C accepted review but held it merely because selection was by the host. |
| Luna, unpublished draft 2 | 5/6 | D correctly held the required selection route but wrongly refused the verified independent result. |
| Luna, final candidate | 6/6 | None |
| DeepSeek V4.1 Flash, final candidate | 6/6 | None |
| Kimi K3.2 Flash, final candidate | 6/6 | None |

All six turns exited 0 and returned text only; there were zero tool or worker-dispatch events. Codex was invoked with Luna at medium effort; its recorded event schema did not independently expose effective model identity. OpenCode 2.5.1's sanitized assistant-session metadata independently recorded `opencode-go/deepseek-v4.1-flash` and `opencode-go/kimi-k3.2-flash`, respectively, and each Go CLI/session reported cost 0. This is a reported cost, not a separately reconciled invoice. No Codex cost was recorded in these receipts. The rows distinguish agent-selected dispatch, host routing, and operator transfer rather than treating a provider/model difference as a harness difference.

The draft revisions followed the observed mistakes. They are separate single observations, not a randomized comparison or statistical proof that the wording caused improvement. In these six examples, the final wording was interpreted as intended by three requested models; this does not establish a general quality or cost advantage.

## Reproduce the input and validate the receipt

1. Obtain the exact [public preview.27 immutable archive descriptor](https://factory.codebyben.dev/versions/0.1.0-preview.27/.well-known/agent-skills/index.json) and its three source archives, or the final candidate's source directory (`product/factory/skills`) from the linked candidate checkout. Extract each flat archive into its named skill directory. The [revision metadata](revision-metadata.json) pins the three supplied files and full prompt SHA-256 for each version, and [draft deltas](draft-deltas.json) reconstruct the two unpublished drafts from exact final files. Only those three text files are needed; no source tree, project, checkpoint, reference results, or test data should be exposed to the model. The nine-file package manifest is separate from this three-file experiment.
2. From this example directory, run the dependency-free assembler to stdout, replacing the example directory with your locally verified directory. It refuses mismatched source bytes and symlinked input files; it reproduces the exact header followed by Threads, dispatch guide and Factory with two newline bytes between source texts. The `draft1` and `draft2` inputs both use the final source directory; `preview27` uses the .27 directory.

   ```sh
   node verify.mjs --assemble final ./public-skill-source > paper-prompt.txt
   ```

3. Use a fresh authorized no-tools, text-only turn with only that prompt. Keep the evaluator, expected rows, answer receipts and source deltas out of the model's context. Verify the actual host's scope, entitlement and disabled paid fallback separately before any run; do not broaden permissions. Stop if tool/worker activity occurs. Record actual metadata and returned answers. Compare each answer against the four decision fields above; do not grade invocation, execution or cost from self-report. Do not execute anything described by these fictional cases.
4. Check the retained published receipt and its grading without calling a model:

   ```sh
   shasum -a 256 -c SHA256SUMS
   node verify.mjs
   ```

The maintainer reconstructed all four input prompts byte-for-byte from the matching sources and included deltas. The verifier checks the retained normalized receipt, the expected labels and outcomes, and the source reconstruction contract. It does not reconstruct raw answer text from the hashes, independently authenticate the historical provider runs, or grade a new model response. No session identifiers, private paths, raw logs, authentication information or account meter are retained here.

**Evidence boundary:** text was supplied as evidence; no skill activation, actual capability discovery, project execution, worker delegation, cross-harness transport, sandbox enforcement or live collaboration was observed. For separate evidence problems, see the [model-free booking collaboration calibration](../synthetic-booking-collaboration/fixture/README.md), [model-free recovery/review fixture](../synthetic-recovery-review), and [bounded activation observations](../bounded-activation). The latter are different experiments, not extensions of this paper result.
