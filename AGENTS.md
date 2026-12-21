# Factory Core

Install the skills with `npx skills@latest add codebyben001/factory`. Skills do not install the CLI. From the repository being checked, run `git clone --depth 1 https://github.com/codebyben001/factory.git "$HOME/.cache/codebyben-factory" && node "$HOME/.cache/codebyben-factory/bin/factory.mjs" init`.

Day 1 always runs review, retained eval, TypeScript/correctness, and PR proof. `init` and `prove` collect local evidence only. Staging deploy and retest run only through an explicit `stage` after successful proof, authorization, and a non-production target. A person approves production.

Do not merge or deploy unless the user explicitly allows it for that request and the change is shown with proof.
The published samples are invented and scripted. No live model was scored.
