# Factory Core

Install the skills with `npx skills@latest add codebyben001/codebyben.dev`. Skills do not install the CLI. Use only an approved project. Run the clone portion before `&&` on its own. Verify the origin and revision, inspect the checkout and review the project's scripts. Then run the Node command from that project. `git clone --depth 1 https://github.com/codebyben001/factory.git "$HOME/.cache/codebyben-factory" && node "$HOME/.cache/codebyben-factory/bin/factory.mjs" init`.

The standalone `skills/start/SKILL.md` and `skills/setup/SKILL.md` paths stay available. Review local skill customizations before switching origins.

Day 1 always runs review, retained eval, TypeScript/correctness, and PR proof. `init` and `prove` collect local evidence only. Staging deploy and retest run only through an explicit `stage` after successful proof, authorization, and a non-production target. A person approves production.

Do not merge or deploy unless the user explicitly allows it for that request and the change is shown with proof.
The published samples are invented and scripted. No live model was scored.
