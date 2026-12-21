---
name: setup
description: Use once after Factory Core is installed. Confirm the CLI runs, then point at start.
---

# Setup

Install the site stack with this command if the factory skill is not already installed:

```
npx skills@latest add codebyben001/codebyben.dev
```

Skills copy instructions. They do not install the CLI. This standalone path stays available. Review local skill customizations before switching origins. From the repository being checked, run:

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
