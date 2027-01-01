# CodeByBen Factory

Give your coding agent a goal in your own words. Factory guides the work from research and decisions to verified changes, using the tools the host actually provides. **You decide whether to release.**

[Install guide](https://factory.codebyben.dev/#install) · [Team Desk example](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding)

## Try it in one project

Open your project first, or copy the [Team Desk starter](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/round2/synthetic-starter) into a fresh project. It is a synthetic local app with dated, offline source summaries; no real user data or external email. To match the corrected trial, copy the separate [read-only source index](https://github.com/codebyben001/codebyben.dev/blob/main/examples/factory-onboarding/round2/evaluation-research-index.md) into that project as `research/INDEX.md`. With Node.js 22.20.0 or newer, run **one** command from that project directory.

**Default (bare host) `0.1.0-preview.19`** · [Skill source](https://github.com/codebyben001/codebyben.dev/tree/008d82d2cb08be5569066e030b480e7939da6317/product/factory/skills) · [Nine-file source manifest](https://github.com/codebyben001/codebyben.dev/blob/008d82d2cb08be5569066e030b480e7939da6317/examples/factory-onboarding/source-preview19-manifest.sha256)

```bash
npx skills add codebyben.dev
```

**Optional (latest immutable versioned scope listed in this quick-start) `0.1.0-preview.24`** · [Skill source](https://github.com/codebyben001/codebyben.dev/tree/7ee4c35d8bbadfec2afe92b4732eec627a0f27e4/product/factory/skills) · [Nine-file source manifest](https://github.com/codebyben001/codebyben.dev/blob/7ee4c35d8bbadfec2afe92b4732eec627a0f27e4/examples/factory-onboarding/source-preview24-manifest.sha256)

```bash
npx skills add https://factory.codebyben.dev/versions/0.1.0-preview.24
```

**Optional (earlier immutable versioned scope) `0.1.0-preview.23`** · [Skill source](https://github.com/codebyben001/codebyben.dev/tree/8aff45506d71d93130fa30d1f2f925f244a57adb/product/factory/skills) · [Nine-file source manifest](https://github.com/codebyben001/codebyben.dev/blob/8aff45506d71d93130fa30d1f2f925f244a57adb/examples/factory-onboarding/source-preview23-manifest.sha256)

```bash
npx skills add https://factory.codebyben.dev/versions/0.1.0-preview.23
```

**Optional (earlier immutable versioned scope) `0.1.0-preview.21`** · [Skill source](https://github.com/codebyben001/codebyben.dev/tree/7fbbe4861bbc9a589ce70cdf4de4f08456e1477a/product/factory/skills) · [Nine-file source manifest](https://github.com/codebyben001/codebyben.dev/blob/7fbbe4861bbc9a589ce70cdf4de4f08456e1477a/examples/factory-onboarding/source-preview21-manifest.sha256)

```bash
npx skills add https://factory.codebyben.dev/versions/0.1.0-preview.21
```

**Optional (earlier immutable versioned scope) `0.1.0-preview.20`** · [Skill source](https://github.com/codebyben001/codebyben.dev/tree/d72ed177ed192fbeec9b2986a42d60c6d8f80e68/product/factory/skills) · [Nine-file source manifest](https://github.com/codebyben001/codebyben.dev/blob/d72ed177ed192fbeec9b2986a42d60c6d8f80e68/examples/factory-onboarding/source-preview20-manifest.sha256)

```bash
npx skills add https://factory.codebyben.dev/versions/0.1.0-preview.20
```

The bare host stays on preview.19 to preserve its tested version-2 frozen locks, using skills discovery (V2 preferred, V1 fallback). Live installs and frozen restores of preview.19, .20 and .21 passed with skills CLI 1.12.2 and 1.13.1. A simulated bare-host promotion to preview.20 rejected old version-2 root locks with both CLI versions. Older version-1 lockfiles may fail a fresh frozen restore even without changing the source. Keep the original bare-host or versioned source and leave frozen checks enabled. Preview.20, .21, .23 and .24 require explicit opt-in and do not update existing copies automatically.

These commands use [Vercel’s skills CLI](https://github.com/vercel-labs/skills). Use one of the addresses above. If you give the skills CLI this GitHub repository, `codebyben001/factory`, it finds only the two legacy guides `start` and `setup`. Review the three skills, select your coding agent and choose project scope. Install all three together. Compare any existing copies before replacing them.

Confirm the local paths shown by the installer, then reopen the project. Installation alone does not guarantee activation. If you want Factory by default, add this line once to your existing project instructions (`AGENTS.md` in Codex or OpenCode, `CLAUDE.md` in Claude Code):

> For any software change or vague improvement goal, load and follow codebyben-factory first unless I ask otherwise.

If the host has multiple copies with the same skill name, optionally add this second line to bind that opt-in to your intended project copy. Replace both placeholders using the installer's confirmed project-relative paths and the version you chose (for example, `.agents/skills` only if all three installed there):

> Use the Factory skills in `<project-relative skills directory>` at metadata version `<selected version>`. Before the first affected write, load and check the local `codebyben-factory/SKILL.md`; load required companions from that same directory and check their versions. If a copy is missing, mismatched, ambiguous or resolves outside this project, stop Factory-managed changes and ask. Do not silently substitute another copy by name.

This is activation guidance, not an enforced host access boundary. Confirm the path and version actually loaded in the agent's trace or receipt; merely matching the name is not proof of activation.

If your agent doesn't pick it up, select `$codebyben-factory` in **Codex CLI**, `/codebyben-factory` in **Claude Code** or `@codebyben-factory` in **OpenCode**. In T3 Code, skill access depends on the connected agent. Choose the copy from your project.

These are Markdown instructions for your existing agent. There’s no Factory CLI to install or installer dependency to keep. Your host supplies the tools, permissions and model, which may run remotely.

## Start with a goal

In the Team Desk project, enable the project instruction above or select the local Factory skill for this request. Then ask:

> Make team onboarding self-serve.

Let the agent work it out from the project. For a smaller bug-fix example, start fresh with the [checkout starter files](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders/fixtures/starter) and ask “Make checkout reliable.”

### Small local checkout example

For a dependency-free first run, open a fresh project and copy `README.md` and `cart.test.mjs` from the [synthetic checkout fixture](examples/bounded-activation/preview27-explicit-selection/fixture), plus `cart.before.mjs` as `cart.mjs`. Install Factory as above. Choosing a version is not activation: pick either path below.

- **Project opt-in:** Add the project instruction above, then ask `Make the checkout totals reliable.`
- **Explicit selection:** In OpenCode, send `@codebyben-factory Make the checkout totals reliable.` without adding the project opt-in. Use your host's selector above for other agents.

The recorded examples used preview.26 and .27, not the versions listed in the install guide. In each, the host passed the tests separately; the model did not run them. The agent's handoff remained HOLD. These are activation observations, not proof of installation-only activation or cross-harness cooperation. Check your own activation trace and handoff before relying on them.

Verify the active project and product entry point before edits or environment setup, using relevant project files and explicitly authorized external references. For consequential changes, Factory asks for a Start receipt before the first affected write: active target and snapshot, actual read-only coordination capability check (unless explicitly solo), first runnable check and baseline result or gap. This grants no permission to launch. For stateful changes, test actual user intent, persisted effects and replay after invalidation. If a test wrapper is absent, try a known permitted equivalent; never bypass host denial. Missing required proof leaves the task blocked even if a worker finished. For material open choices, investigate the project and relevant outside sources when permitted and available. Compare plausible approaches against actual source or project evidence before dependent implementation. Record a short decision note: why the chosen approach wins, what the rejected options cost, uncertainty and the first check. Reconcile those decisions in the final handoff, integrate usable slices and verify the whole goal. A clear small fix need not carry the same research overhead.

For rendered UI changes, list the affected viewport, theme and state combinations, inspect actual before-and-after images, preserve information and actions, and recheck behavior, accessibility and contrast. If required proof is missing, stale or failed, the affected release stays on HOLD. A verified generation needs an observed save.

| Skill | When to use it |
| --- | --- |
| `codebyben-factory` | Frame the result, investigate open choices and check the integrated change. Ask for “plan only” or “work solo” to narrow the task. |
| `codebyben-threads` | Discover actual coordination capabilities. Default to one distinct worker over a group’s lifetime, reserved for warranted review. Leave required independence pending if the host can’t launch a worker. |
| `codebyben-checkpoint` | Get a handoff in chat or compare a prior handoff with the current files. |

### Worker checks in preview.20, .21, .23 and .24

Before dispatch, verify the exact authorized project and worker checkout. Before waiting for or collecting findings, match the returned worker handle, project and checkout to that assignment using trusted host metadata. If the scope is unclear or differs, do not dispatch or collect findings.

If the host denies discovery, no worker attempt occurred. A provider HTTP 401 after launch counts as an attempt with failed authentication. Report which happened, continue authorized work solo and keep required review on HOLD. Do not retry, bypass a denial or renew credentials. No successful autonomous cross-harness cooperation was demonstrated.

### Checkpoint checks in preview.21

Before reading or publishing a saved checkpoint, verify the authorized project, ownership and safe directory-bound access. Keep previous-session evidence attributed, record a fresh reconciliation baseline before edits, and match every new observed claim to the current session’s actual tool results. If an earlier saved claim was incorrect, preserve the old generation and correct it in a new one. Missing safe storage or proof leaves a chat handoff or HOLD.

### Save and resume work

In preview.19, .20 and .21, Factory keeps its handoff in chat unless you ask it to save, and a local checkpoint goes only to `.codebyben/factory/<group>/g<number>.json`. Inside a Git repository that folder must already be ignored, because the agent is told to leave ignore rules alone. Before asking for a save, add this line to your project’s `.gitignore` yourself:

```gitignore
.codebyben/
```

Then ask, for example, “Save a checkpoint for this work.” In a later session ask “Resume group orders-1 from its saved checkpoint and continue,” using the group name from your handoff. A save also needs your host’s permission and private, safe file access. If either is missing, or the folder in a Git repository is not ignored, keep the chat handoff and paste it into the next session.

**In preview.23 and .24** the [storage instructions](https://github.com/codebyben001/codebyben.dev/blob/7ee4c35d8bbadfec2afe92b4732eec627a0f27e4/product/factory/skills/codebyben-checkpoint/references/storage.md) keep the same path and let the agent create that folder with its own ignore file, so the manual step above is optional. They ask the agent to save when you request it in your prompt or, for change work, in `AGENTS.md` or `CLAUDE.md`. For other multi-step changes, the agent is asked to save by default if private, ignored storage exists, or to ask you once if `.codebyben` is missing. When saving multi-step work, it should save before the first edit and again at milestones. Chat-only, plan-only and status requests never save. The commands are for macOS and Linux, and each skill shows its release number under its title. In preview.24 the save command stops if anything already has the new generation’s name or if a folder on its path was replaced by a symlink. A process running as you can still move that folder between a check and a write.

Before another session or agent relies on a saved checkpoint, check it yourself:

- The file is at the path above and Git does not track it.
- Each check marked `observed` matches a tool result from that session, such as a command that actually ran, with the same outcome.
- Each task marked `done` has passing proof for the current files.
- Any required independent review that is missing keeps release on HOLD.

These previews are instructions only. Nothing in them enforces those checks, and the preview.20 and .21 observations below both left checkpoint integrity on HOLD.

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

Preview.16 tightened the visual handoff with deterministic source contracts at release. In a later **[preview.16 Team Desk observation](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/preview16-activation)**, the natural prompt did not observably load Factory; the explicit prompt did, but neither completed native capability discovery. Both remain on HOLD for a stale successful access response after revocation.

**[Preview.17 Fieldroom activation paths](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-fieldroom/preview17-activation).** In one isolated run per path, the explicit request and documented project opt-in both loaded Factory and its change guide. Both passed the independent fixed checks. Neither performed native capability discovery or verified its own tests. Separate UI intent risks and unverified handoffs left both on HOLD. You can try the [pristine reservation app](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-fieldroom/starter) with a new goal.

**[Preview.19 model-free intent controls](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-intent-controls).** The new source asks for the early Start receipt and stronger intent and handoff checks. Host-authored reference patches and deliberate defect mutations demonstrate real HTTP and browser regressions for stale accepted invites, invalid raw times, unintended writes and stale editors. Preview.18 was unpublished; stronger wording alone did not establish compliance. These controls are model-free and do not establish model compliance. A later bounded preview.19 diagnostic observed Factory activation and a capability-probe attempt under a vague goal, but host approval denied the probe; successful autonomous cross-harness cooperation remains unverified.

**Preview.20 installed observations.** In one isolated synthetic invitation task using the documented project opt-in, Codex discovered a native reviewer, used its findings and passed all four independent checks. That was same-harness cooperation, not cross-harness proof. In a separate synthetic reservation task, two fresh Codex sessions used a saved checkpoint and finished the product work (7/7 local and 5/5 independent checks), but the ledger remained on HOLD: it briefly reported an unexecuted check, misattributed earlier evidence and did not verify safe access before reading. The next scoped release tightened these instructions.

**Preview.21 installed observation.** One OpenCode Go DeepSeek V4.1 Flash run installed the exact nine skill files and passed the planned first reservation milestone (4/4 local and 3/5 independent checks). It wrote the checkpoint to the wrong, unignored path, reported the intended path as saved and later corrected the location without preserving the failed-save provenance. Checkpoint integrity remains on HOLD; the fresh-session resume did not run. The deterministic source checks are not proof of model compliance.

**[Bounded preview.26 project opt-in](examples/bounded-activation/preview26-project-opt-in) and [preview.27 explicit selection](examples/bounded-activation/preview27-explicit-selection).** Two separate OpenCode Go observations used different previews, activation paths and Flash models on the same small synthetic checkout. Both loaded Factory, fixed the source and left release on HOLD; independent host acceptance checks passed, while the models could not run tests or dispatch reviewers. Attempted disallowed edits were blocked. These are not a controlled comparison, proof of installation-only activation, or evidence of cross-harness cooperation.

Earlier source-copy trials and these later installed observations are isolated, not proof of automatic activation, autonomous collaboration across hosts, production readiness or a general quality, cost or compliance advantage.

For a separate [model-free booking collaboration calibration](examples/synthetic-booking-collaboration/fixture/README.md), the external oracle covers nested conflicts and distinguishes native delegation, operator handoff and cross-harness dispatch in authored controls. It does not launch or score a model.

The [six-case collaboration-route paper experiment](examples/collaboration-route-paper) records Luna’s earlier decision errors and final 6/6 judgments, plus 6/6 each from DeepSeek V4.1 Flash and Kimi K3.2 Flash on the exact final preview.28 source candidate. These were no-tool text turns, not installed skill activation, actual worker dispatch or live cross-harness collaboration.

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
