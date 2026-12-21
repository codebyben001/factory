---
name: setup
description: Use once after Factory Core is installed. Confirm the CLI runs, then point at start.
---

# Setup

Install the Factory Core skills with this command if they are not already installed:

```
npx skills@latest add codebyben001/factory
```

Skills copy instructions. They do not install the CLI. From the repository being checked, run:

```
git clone --depth 1 https://github.com/codebyben001/factory.git "$HOME/.cache/codebyben-factory" && node "$HOME/.cache/codebyben-factory/bin/factory.mjs" init
```

## When

Factory Core was just installed, or the start skill did not load.

## Run

1. Confirm the factory CLI ran. `init` collects local proof only.
2. Tell the user to describe the change in ordinary language.
3. Open the start skill.

## Stop

- Do not invent credentials.
- Do not treat detection, preview settings, or ambient secrets as staging consent.
- Do not merge or deploy production.
