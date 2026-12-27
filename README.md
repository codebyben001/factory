# CodeByBen Factory

Give your coding agent a goal in your own words. Factory guides the work from research and decisions to verified changes, using the tools the host actually provides. **You decide whether to release.**

[Install guide](https://factory.codebyben.dev/#install) · [Skill source](https://github.com/codebyben001/codebyben.dev/tree/main/product/factory/skills) · [Team Desk example](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding)

Current hosted release: `0.1.0-preview.16` · [Exact nine-file source manifest](https://github.com/codebyben001/codebyben.dev/blob/dd6d84d3e6f5976ebd002d626631a54450f90e9e/examples/factory-onboarding/source-preview16-manifest.sha256)

## Try it in one project

Open your project first, or copy the [Team Desk starter](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/round2/synthetic-starter) into a fresh project. It is a synthetic local app with dated, offline source summaries; no real user data or external email. To match the corrected trial, copy the separate [read-only source index](https://github.com/codebyben001/codebyben.dev/blob/main/examples/factory-onboarding/round2/evaluation-research-index.md) into that project as `research/INDEX.md`. Run this from that project directory with Node.js 22.20.0 or newer.

```bash
npx skills add codebyben.dev
```

This uses [Vercel’s skills CLI](https://github.com/vercel-labs/skills). Review the three skills, select your coding agent and choose project scope. Install all three together. Compare any existing copies before replacing them.

Confirm the local paths shown by the installer, then reopen the project. If you want Factory to guide ordinary requests, add this line once to your existing project instructions (`AGENTS.md` in Codex or OpenCode, `CLAUDE.md` in Claude Code):

> For bug fixes, features and multi-step code changes, use codebyben-factory unless I request a different workflow.

If your agent doesn't pick it up, select `$codebyben-factory` in **Codex CLI**, `/codebyben-factory` in **Claude Code** or `@codebyben-factory` in **OpenCode**. In T3 Code, skill access depends on the connected agent. Choose the copy from your project.

These are Markdown instructions for your existing agent. There’s no Factory CLI to install or installer dependency to keep. Your host supplies the tools, permissions and model, which may run remotely.

## Start with a goal

A small team workspace app. A broad feature request. With Factory installed in the Team Desk project, ask:

> Make team onboarding self-serve.

Let the agent work it out from the project. For a smaller bug-fix example, start fresh with the [checkout starter files](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders/fixtures/starter) and ask “Make checkout reliable.”

For material open choices, investigate the project and relevant outside sources when permitted and available. Compare plausible approaches against actual source or project evidence before dependent implementation. Record a short decision note: why the chosen approach wins, what the rejected options cost, uncertainty and the first check. Reconcile those decisions in the final handoff, integrate usable slices and verify the whole goal. A clear small fix need not carry the same research overhead.

For rendered UI changes, list the affected viewport, theme and state combinations, inspect actual before-and-after images, preserve information and actions, and recheck behavior, accessibility and contrast. If required proof is missing, stale or failed, the affected release stays on HOLD. A verified generation needs an observed save.

| Skill | When to use it |
| --- | --- |
| `codebyben-factory` | Frame the result, investigate open choices and check the integrated change. Ask for “plan only” or “work solo” to narrow the task. |
| `codebyben-threads` | Default to one distinct worker over a group’s lifetime, reserved for warranted review. Leave required independence pending if the host can’t launch a worker. |
| `codebyben-checkpoint` | Get a handoff in chat or compare a prior handoff with the current files. |

## Team Desk trials

The [first trial (R1)](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/round1) was interrupted at an undisclosed host worker limit; independent core checks passed but a wrong-account invitation leaked private metadata.

In the [corrected trial (R2)](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/round2), DeepSeek V4.1 Flash read three dated offline source summaries, chose recipient-bound 24-hour invitations and fixed its reviewer's expiry rollback finding. Local tests passed 15/15, the same reviewer confirmed the fix, and independent HTTP/browser and privacy checks passed. The lead did not run browser tests itself or complete a comparative decision log; its chat handoff's snapshot was unknown.

### Decision-gate revision (R3)

**Initial run.** The [recorded trial](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/round3-initial) compared recipient-bound and multi-use links in [source-linked decisions](https://github.com/codebyben001/codebyben.dev/blob/main/examples/factory-onboarding/round3-initial/visible-pre-edit-decisions.md) before the first dependent edit. At its 600-second timeout, independent core checks passed but wrong-account metadata privacy and observed-expiry rollback failed; no final lead test or handoff.

**Same-session continuation.** The [separate correction](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/round3-recovery) took 112 seconds, returned a decision-linked handoff and passed 15/15 final local tests. Independent core, privacy and reviewer-issue checks passed, with no post-fix worker review or model-executed browser run; expiry rollback still failed.

**Separate host-assisted repair.** The [final synthetic fixture](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/round3-host-assisted) fixes that remaining defect with no additional measured DeepSeek trial calls. All independent checks passed, plus 16/16 local tests (15 model-authored and one host regression). This is not an autonomous model pass.

All Team Desk trials above used candidate source copies, not a released package. Expiry finality is observation-based: rollback before any observation remains a limitation. This is one synthetic task, not a production security certification, controlled comparison or proof of better fixes across hosts.

[Read the Team Desk evidence and limitations](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding)

### Later source observations

**[Preview.14 paired expiry repair](https://github.com/codebyben001/codebyben.dev/blob/main/examples/factory-onboarding/preview14-pair.md).** One OpenCode Go pair used DeepSeek V4.1 Flash. Both runs passed the predeclared checks. A native reviewer identified an expiry defect and coverage gaps; two additional expiry edge cases surfaced in the post-hoc cross-suite, and the baseline missed both. The treatment took longer and used more tokens; final re-review remained pending after a truncated worker handle.

**[Preview.15 visual polish](https://github.com/codebyben001/codebyben.dev/blob/main/examples/factory-onboarding/preview15-visual-trial.md).** One Kimi K3.2 Flash run inspected actual before-and-after images, improved a synthetic UI and passed 5/5 retained tests. **Process HOLD:** missing affected-state proof and no explicit hold, claims beyond the observed checks, and a verified generation claimed without saving.

The current preview.16 tightens these instructions with deterministic source contracts. No model trial has been run on this version. These earlier source-copy observations are not installer trials or proof of a general quality, cost or compliance advantage.

## Earlier checkout comparison (preview.12)

In one paired DeepSeek V4.1 Flash trial, both the plain run and Factory run passed all ten independent checks. Factory used one native, read-only reviewer who identified missing invalid-request and extra-field test cases, not a code defect. The lead added coverage and reran its tests before handing off.

Factory used more tokens and took longer. One comparison is not proof of better fixes or lower cost.

[Read the paired trial and limitations](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders/natural-prompt-pair)

## Earlier guided trials

Three coding agents received a more detailed request on the checkout project. An outside evaluator tested the resulting implementations. These are historical results, not runs of the short prompt above.

| Agent | Factory preview | HTTP | Forced overlap | Shop pair |
| --- | --- | ---: | ---: | ---: |
| Codex CLI · Luna | .10 | 7/7 | 2/2 | 1/1 |
| OpenCode · DeepSeek | .10 | 7/7 | 2/2 | 1/1 |
| OpenCode · Kimi | .11 | 7/7 | 2/2 | 1/1 |

All three had separate reviewers. Luna needed a follow-up to launch one. Reviewers caught a timing assumption and a test that relied on a space HTTP strips from a header. Some handoffs still needed correction.

[Read the evidence and limits](https://factory.codebyben.dev/#evidence) · [Run the checks locally without a model](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders)

<details>
<summary>Reproduce the pinned preview.11 installation</summary>

The [Factory 0.1.0-preview.11 ZIP](https://codebyben.dev/codebyben-factory-0.1.0-preview.11.zip) contains the three skill folders, the guide and the MIT license. Compare the SHA-256 of the 33,565-byte file with this value.

```text
39c427ed22b2c202b1daaa31df2344bba056c6eeab791520f1515f755a3cf12d
```

1. Unzip the download into an empty folder. Inspect the three folders inside `skills/`.
2. Copy all three into your project’s `.agents/skills/` folder. Create it if needed. Keep each `references/` folder beside its `SKILL.md`. Compare existing copies before replacing them.
3. Reopen the project and select the local skill as described above.

</details>

## Existing integrations

[Local commands for the legacy Factory CLI](LEGACY.md#existing-integrations)

---

[Legacy Factory CLI and existing integrations](LEGACY.md) · [CodeByBen 2.0.0 plugin](https://codebyben.dev/plugin) · [MIT license](LICENSE)
