# CodeByBen Factory

Give your coding agent a goal in your own words. Factory guides it through the change, checks and an independent review when useful and permitted. The handoff tells you what passed, what’s still open and who takes the next step. **You decide whether to release.**

[Install guide](https://factory.codebyben.dev/#install) · [Skill source](https://github.com/codebyben001/codebyben.dev/tree/main/product/factory/skills) · [Replay the example](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders)

## Try it in one project

Open your project first, or copy the [four checkout starter files](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders/fixtures/starter) into a fresh project. Run this from that project directory with Node.js 22.20.0 or newer.

```bash
npx skills add codebyben.dev
```

This uses [Vercel’s skills CLI](https://github.com/vercel-labs/skills). Review the three skills, select your coding agent and choose project scope. Install all three together. Compare any existing copies before replacing them.

Confirm the local paths shown by the installer, then reopen the project. If you want Factory to guide ordinary requests, add this line once to your existing project instructions (`AGENTS.md` in Codex or OpenCode, `CLAUDE.md` in Claude Code):

> For bug fixes, features and multi-step code changes, use codebyben-factory unless I request a different workflow.

If your agent doesn't pick it up, select `$codebyben-factory` in **Codex CLI**, `/codebyben-factory` in **Claude Code** or `@codebyben-factory` in **OpenCode**. In T3 Code, skill access depends on the connected agent. Choose the copy from your project.

These are Markdown instructions for your existing agent. There’s no Factory CLI to install or installer dependency to keep. Your host supplies the tools, permissions and model, which may run remotely.

## Start with a goal

A small checkout service. A real bug. With Factory installed in the checkout project, ask:

> Make checkout reliable.

Let the agent work it out from the project.

| Skill | When to use it |
| --- | --- |
| `codebyben-factory` | Start a change. Ask for “plan only” or “work solo” to narrow the task. |
| `codebyben-threads` | Check whether the host can start a separate reviewer. Leave the review pending if it can’t. |
| `codebyben-checkpoint` | Get a handoff in chat or compare a prior handoff with the current files. |

## What happened with the short request

In one paired DeepSeek V4.1 Flash trial, both the plain run and Factory run passed all ten independent checks. Factory used one native, read-only reviewer who identified missing invalid-request and extra-field test cases, not a code defect. The lead added coverage and reran its tests before handing off.

Factory used more tokens and took longer. One comparison is not proof of better fixes or lower cost.

[Read the paired trial and limitations](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders/natural-prompt-pair)

## Earlier guided trials

Three coding agents received a more detailed request on this project. An outside evaluator tested the resulting implementations. These are historical results, not runs of the short prompt above.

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
