---
name: start
description: Use when someone describes a change, a release, a review, or an install. Run Factory Core, stop at the human production gate, and name the next build.
---

# Start

## When

Use this for an unstructured request about shipping, checking, reviewing, or installing Factory Core.

## Run

1. Restate the request in one sentence.
2. Install the site stack with `npx skills@latest add codebyben001/codebyben.dev` if the factory skill is not loaded. Skills copy instructions only. They do not install the Factory Core CLI. This standalone path stays available. Review local skill customizations before switching origins.
3. Use only an approved project. Run the clone portion before `&&` on its own. Verify the origin and revision, inspect the checkout and review the project's scripts. Then run the Node command from that project.

```
git clone --depth 1 https://github.com/codebyben001/factory.git "$HOME/.cache/codebyben-factory" && node "$HOME/.cache/codebyben-factory/bin/factory.mjs" init
```

`@codebyben/factory` is not published on npm. The CLI runs from https://github.com/codebyben001/factory.

4. Day 1 always runs review, retained eval, TypeScript/correctness, and PR proof. `init` and `prove` collect that local evidence only.
5. Detect staging. If it is missing, help set staging up. The user authorizes secrets. Do not invent credentials. Detection is not consent to deploy.
6. Deploy staging only through `factory stage --authorize` after successful proof, with an approved non-production target and command. Then retest and write staging proof. Stop.
7. If staging is still unavailable, keep the proof path mandatory. Do not use production as staging.
8. Stop. A person approves production. Do not merge or deploy production.

## Expect

- One restated request
- Proof path results
- Staging recorded as detected, unavailable, or skipped
- No live model was scored
- Production waiting on a person

## Stop

- Do not merge or deploy production.
- Do not treat invented catalog samples as a live-model score.
- On the invented migration sample, the decision stays BLOCK.
