# Legacy Factory CLI and CodeByBen 2.0.0

[Back to the Factory skills](README.md) · [Skip to CLI instructions](#existing-integrations)

This guide covers two earlier options. The CodeByBen 2.0.0 plugin provides the Verify job for questions such as “What would keep this from shipping?” The CLI below supports existing integrations. Both are separate from the three Factory skills.

## CodeByBen 2.0.0

The public site is [https://codebyben.dev/](https://codebyben.dev/). Skills deliver instructions and bundled static resources. They do not install a CLI, provision a Worker, or run a checkout. The CodeByBen 2.0.0 skill never starts this repository, uploads work here, or requires this checkout.

Install CodeByBen 2.0.0 from [https://codebyben.dev/plugin](https://codebyben.dev/plugin). Start a fresh session and check that one CodeByBen skill is enabled. If you see an older copy, save your edits before disabling it.

Claude Code:

```
claude plugin marketplace add codebyben001/codebyben.dev
claude plugin install codebyben-skills@codebyben
```

Codex:

```
codex plugin marketplace add codebyben001/codebyben.dev
codex plugin add codebyben-skills@codebyben
```

Other hosts can download the portable archive from [https://codebyben.dev/codebyben.zip](https://codebyben.dev/codebyben.zip). Live routes include [https://codebyben.dev/plugin](https://codebyben.dev/plugin), [https://codebyben.dev/skills](https://codebyben.dev/skills), and [https://codebyben.dev/guide](https://codebyben.dev/guide).

Source for this repository stays at [https://github.com/codebyben001/factory](https://github.com/codebyben001/factory).

The CodeByBen 2.0.0 samples are invented and scripted. No live model was scored. The invented migration stays BLOCK because its checkpoint is stale. A person decides production. Passing checks grant no release authority.

## Existing integrations

People who deliberately use this legacy checkout can still run the local commands below. Ordinary readiness requests do not start this CLI.

The first line runs `init` as soon as the clone succeeds. Use a fresh destination. Run only the part before `&&` first. Check the origin and revision, inspect the clone and review the project's scripts. Then run the Node command from the approved project. Before reuse, confirm the origin and revision still match. Never update the checkout without approval.

```sh
git clone --depth 1 https://github.com/codebyben001/factory.git "$HOME/.cache/codebyben-factory" && node "$HOME/.cache/codebyben-factory/bin/factory.mjs" init
git -C "$HOME/.cache/codebyben-factory" remote get-url origin
git -C "$HOME/.cache/codebyben-factory" rev-parse HEAD
```

```sh
git -C "$HOME/.cache/codebyben-factory" remote get-url origin
git -C "$HOME/.cache/codebyben-factory" rev-parse HEAD
node "$HOME/.cache/codebyben-factory/bin/factory.mjs" init
```

`@codebyben/factory` is not published on npm. The CLI runs from this GitHub repository. The helper at `install.sh` stays available for inspection. Do not pipe a downloaded script into a shell. The site helper remains at [https://codebyben.dev/install.sh](https://codebyben.dev/install.sh).

Day 1 of the legacy CLI always runs review, retained eval, TypeScript/correctness, and PR proof. `init` and `prove` collect local evidence only. They can detect staging configuration, and they skip deploy and retest. `detect` is read-only. Staging runs only through `factory stage` after a successful proof, explicit `--authorize`, and an approved non-production target and deploy command. Ambient secrets, preview settings, and script names are not consent. A person approves production.

### Local proof outcomes

Review records tracked diffs and untracked file contents. Unchecked untracked files are listed and flagged as missing coverage.

Retained eval uses the configured project fixture. Empty, malformed, or explicitly missing fixtures fail. Factory also runs the bundled scripted self-check, including `retain-pass`, `hold-regression`, and `control-fail`. The bundled self-check is not project evidence. An unexpected regression holds the candidate, even under a different ID.

TypeScript/correctness prefers the project's declared typecheck, then the checkout's installed TypeScript compiler with `--noEmit`, then an applicable test script. Factory never fetches a missing executable such as npm `tsc`. If the required check cannot run, the result is incomplete, the missing tool is named, and the command exits nonzero.

A failed or incomplete proof is still written to `.factory/pr-proof.md` and `.factory/eval.json`. Standard output, those files, and the exit code use the same passed, failed, or incomplete result. A valid local proof can succeed when staging is unavailable. `factory.yaml` keeps `policy: human-after-staging` and `autoDeploy: false`.

### Staging outcomes

`init`, `prove`, and `detect` report staging as detected or unavailable. Deploy and retest are recorded as skipped. Those commands never run a staging deploy or fetch a staging URL.

`stage` validates the target and command before writing them to `factory.yaml`. It refuses a missing authorization, an ambiguous target, a production target, and a production-looking command. Deploy and retest each record whether they ran and whether they passed. No URL means no verified fetch. A failed deploy, or a missing or failed required retest, cannot produce a successful `stage` exit. Factory never claims that production was approved.
