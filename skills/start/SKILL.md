---
name: start
description: Use when someone describes a change, a release, a review, or an install. Run Factory Core, stop at the human production gate, and name the next build.
---

# Start

## When

Use this for an unstructured request about shipping, checking, reviewing, or installing Factory Core.

## Run

1. Restate the request in one sentence.
2. From the repository being checked, run `npx --yes github:codebyben001/factory init`.
3. Day 1 always runs review, retained eval, TypeScript/correctness, and PR proof.
4. Detect staging. If it is missing, help set staging up. The user authorizes secrets. Do not invent credentials.
5. If staging exists or was created, deploy staging only, retest, and write staging proof. Stop.
6. If staging is still unavailable, keep the proof path mandatory. Do not use production as staging.
7. Stop. A person approves production. Do not merge or deploy production.

## Expect

- One restated request
- Proof path results
- Staging recorded as found, created, or unavailable
- No live model was scored
- Production waiting on a person

## Stop

- Do not merge or deploy production.
- Do not treat invented catalog samples as a live-model score.
- On the invented migration sample, the decision stays BLOCK.
