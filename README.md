# CodeByBen Factory

Give your coding agent a bug and a way to prove the fix. Factory guides it through the change, a test run and an optional independent review. The handoff tells you what passed, what’s still open and who takes the next step. **You decide whether to release.**

[Download Factory 0.1.0-preview.11 (ZIP)](https://codebyben.dev/codebyben-factory-0.1.0-preview.11.zip) · [Install guide](https://codebyben.dev/factory-kit#install) · [Skill source](https://github.com/codebyben001/codebyben.dev/tree/main/product/factory) · [Replay the example](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders)

## Try it in one project

From your project directory, with Node.js 22.20 or newer:

```bash
npx skills add codebyben.dev
```

This uses [Vercel's optional skills installer](https://github.com/vercel-labs/skills). Review the three skills, select your coding agent and choose project scope. Install all three together. Compare any existing copies before replacing them.

**Prefer to install manually?** Download the versioned ZIP above.

1. Unzip the download into an empty folder. Inspect the three folders inside `skills/`.
2. Copy all three into your project’s `.agents/skills/` folder. Create it if needed. Keep each `references/` folder beside its `SKILL.md`. Compare existing copies before replacing them.

With either method, reopen the project. Choose `$codebyben-factory` in **Codex CLI** or `@codebyben-factory` in **OpenCode**. Check that the selected copy belongs to this project.

These are Markdown instructions for your existing agent. There’s no Factory CLI to install or installer dependency to keep. Your host supplies the tools, permissions and model, which may run remotely.

<details>
<summary>Check the ZIP before copying</summary>

Compare the SHA-256 of the 33,565-byte file with this value.

```text
39c427ed22b2c202b1daaa31df2344bba056c6eeab791520f1515f755a3cf12d
```

The [website repository](https://github.com/codebyben001/codebyben.dev/tree/main/product/factory) maintains the three skills. The ZIP contains those folders, the guide and the MIT license.

</details>

## One double click, two orders

In the [sample project](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders/fixtures/starter), a customer retries an order while the first receipt is still on its way. The counter prints a second pickup slip. Open a copy of the starter as its own project, add the skills and ask your agent to fix it.

> Use codebyben-factory. In this local test app, a double click creates two orders. Find the cause, fix it locally and test both a repeat submission and a distinct order. If allowed, spawn one independent read-only subagent to review the change. Wait for its findings. Show me the evidence and stop before release.

Look for the same receipt on a retry and a new one for a different order. Check which tests ran after the final edit and whether a separate reviewer actually returned findings.

| Skill | When to use it |
| --- | --- |
| `codebyben-factory` | Start a change. Ask for “plan only” or “work solo” to narrow the task. |
| `codebyben-threads` | Check whether the host can start a separate reviewer. Leave the review pending if it can’t. |
| `codebyben-checkpoint` | Get a handoff in chat or compare a prior handoff with the current files. |

## What the tests showed

An outside evaluator ran the three resulting implementations against the same synthetic orders service.

| Agent | Factory preview | HTTP | Forced overlap | Shop pair |
| --- | --- | ---: | ---: | ---: |
| Codex CLI · Luna | .10 | 7/7 | 2/2 | 1/1 |
| OpenCode · DeepSeek | .10 | 7/7 | 2/2 | 1/1 |
| OpenCode · Kimi | .11 | 7/7 | 2/2 | 1/1 |

All three had separate reviewers. Luna needed a follow-up to launch one. Reviewers caught a timing assumption and a test that relied on a space HTTP strips from a header. Some handoffs still needed correction.

[Read the evidence and limits](https://codebyben.dev/factory-kit#evidence) · [Run the checks locally without a model](https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders)

## Existing integrations

[Local commands for the legacy Factory CLI](LEGACY.md#existing-integrations)

---

[Legacy Factory CLI and existing integrations](LEGACY.md) · [CodeByBen 2.0.0 plugin](https://codebyben.dev/plugin) · [MIT license](LICENSE)
