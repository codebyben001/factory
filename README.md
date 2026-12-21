# Factory Core

Install the Factory Core skills:

```sh
npx skills@latest add codebyben001/factory
```

Skills copy the start and setup instructions. They do not install the Factory Core CLI.

To run the CLI from the repository you want to check:

```sh
git clone --depth 1 https://github.com/codebyben001/factory.git "$HOME/.cache/codebyben-factory" && node "$HOME/.cache/codebyben-factory/bin/factory.mjs" init
```

`@codebyben/factory` is not published on npm. The CLI runs from this GitHub repository.

Day 1 always runs review, retained eval, TypeScript/correctness, and PR proof. If staging exists or is created, Factory deploys staging only and retests. A person approves production.

## Local proof outcomes

Review records tracked diffs and untracked file contents. Unchecked untracked files are listed and flagged as missing coverage.

Retained eval uses the configured project fixture. Empty, malformed, or explicitly missing fixtures fail. Factory also runs the bundled scripted self-check, including `retain-pass`, `hold-regression`, and `control-fail`. The bundled self-check is not project evidence. An unexpected regression holds the candidate, even under a different ID.

TypeScript/correctness prefers the project's declared typecheck, then the checkout's installed TypeScript compiler with `--noEmit`, then an applicable test script. Factory never fetches a missing executable such as npm `tsc`. If the required check cannot run, the result is incomplete, the missing tool is named, and the command exits nonzero.

A failed or incomplete proof is still written to `.factory/pr-proof.md` and `.factory/eval.json`. Standard output, those files, and the exit code use the same passed, failed, or incomplete result. A valid local proof can succeed when staging is unavailable. `factory.yaml` keeps `policy: human-after-staging` and `autoDeploy: false`.

The published catalog samples stay invented and scripted. No live model was scored.
