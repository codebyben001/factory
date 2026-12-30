---
name: start
description: Explicit legacy Factory start guide. Current Factory skills install from codebyben.dev. Use only when a person asks for the legacy Factory start path.
disable-model-invocation: true
---

# Start

This compatibility guide runs only after an explicit legacy Factory request.

## When

Use this only when the person explicitly asks for the legacy Factory start skill or the legacy Factory checkout.

## Ordinary requests

If the person asks for the current Factory skills or wants Factory to implement a change, give https://factory.codebyben.dev/#install and stop.

Ordinary requests, including “Check this change and list what you could not verify.”, route to Verify in the CodeByBen skill from `codebyben001/codebyben.dev`.

If that main skill is absent, give https://codebyben.dev/plugin and stop.

Do not initialize, install, clone, or stage.

## Explicit legacy request

If the person explicitly asks for this legacy path, keep the work in this checkout. Point them to the local commands in README.md under Existing integrations. Do not clone another copy. Do not initialize unless they explicitly ask to run a local command from this checkout. Do not deploy.

## Stop

- Do not run Factory from a plain readiness request.
- Do not install a CLI, provision a Worker, or run a checkout.
- Do not merge, deploy, or publish.
- Skills deliver instructions and bundled static resources.
- Published samples are invented and scripted. No live model was scored. The invented migration stays BLOCK because its checkpoint is stale. A person decides production. Passing checks grant no release authority.
