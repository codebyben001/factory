---
name: setup
description: Use once after Factory Core is installed. Confirm the CLI runs, then point at start.
---

# Setup

Install is not on npm yet. From the repository being checked, run:

```
npx --yes github:codebyben001/factory init
```

## When

Factory Core was just installed, or the start skill did not load.

## Run

1. Confirm the factory CLI ran.
2. Tell the user to describe the change in ordinary language.
3. Open the start skill.

## Stop

- Do not invent credentials.
- Do not merge or deploy production.
