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

The published catalog samples stay invented and scripted. No live model was scored.
