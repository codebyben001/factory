# Factory Core

Install the skills from the site stack:

```sh
npx skills@latest add codebyben001/codebyben.dev
```

Skills copy instructions. They do not install the Factory Core CLI. The standalone `skills/start` and `skills/setup` paths in this repository stay available. Review local skill customizations before switching a Factory skill origin to the site stack.

To run the CLI from the repository you want to check:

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

`@codebyben/factory` is not published on npm. The CLI runs from this GitHub repository. The helper at `install.sh` stays available for inspection. Do not pipe a downloaded script into a shell.

Day 1 always runs review, retained eval, TypeScript/correctness, and PR proof. `init` and `prove` collect local evidence only. They can detect staging configuration, and they skip deploy and retest. `detect` is read-only. Staging runs only through `factory stage` after a successful proof, explicit `--authorize`, and an approved non-production target and deploy command. Ambient secrets, preview settings, and script names are not consent. A person approves production.

## Local proof outcomes

Review records tracked diffs and untracked file contents. Unchecked untracked files are listed and flagged as missing coverage.

Retained eval uses the configured project fixture. Empty, malformed, or explicitly missing fixtures fail. Factory also runs the bundled scripted self-check, including `retain-pass`, `hold-regression`, and `control-fail`. The bundled self-check is not project evidence. An unexpected regression holds the candidate, even under a different ID.

TypeScript/correctness prefers the project's declared typecheck, then the checkout's installed TypeScript compiler with `--noEmit`, then an applicable test script. Factory never fetches a missing executable such as npm `tsc`. If the required check cannot run, the result is incomplete, the missing tool is named, and the command exits nonzero.

A failed or incomplete proof is still written to `.factory/pr-proof.md` and `.factory/eval.json`. Standard output, those files, and the exit code use the same passed, failed, or incomplete result. A valid local proof can succeed when staging is unavailable. `factory.yaml` keeps `policy: human-after-staging` and `autoDeploy: false`.

## Staging outcomes

`init`, `prove`, and `detect` report staging as detected or unavailable. Deploy and retest are recorded as skipped. Those commands never run a staging deploy or fetch a staging URL.

`stage` validates the target and command before writing them to `factory.yaml`. It refuses a missing authorization, an ambiguous target, a production target, and a production-looking command. Deploy and retest each record whether they ran and whether they passed. No URL means no verified fetch. A failed deploy, or a missing or failed required retest, cannot produce a successful `stage` exit. Factory never claims that production was approved.

The published catalog samples stay invented and scripted. No live model was scored.
