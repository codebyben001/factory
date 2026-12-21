import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runCommand } from "./run.mjs";

export function runCorrectness(cwd) {
  const pkgPath = join(cwd, "package.json");
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
    const scripts = pkg.scripts ?? {};
    if (scripts.typecheck) {
      return finish("typecheck", runCommand(pm(cwd, "typecheck"), cwd));
    }
    if (existsSync(join(cwd, "tsconfig.json"))) {
      return finish("tsc", runCommand("npx --yes tsc --noEmit", cwd));
    }
    if (scripts.test) {
      return finish("test", runCommand(pm(cwd, "test"), cwd));
    }
  }
  if (existsSync(join(cwd, "tsconfig.json"))) {
    return finish("tsc", runCommand("npx --yes tsc --noEmit", cwd));
  }
  return {
    ok: true,
    kind: "none",
    command: "",
    detail: "No TypeScript project or test script was found. Correctness recorded as skipped.",
    stdout: "",
    stderr: "",
  };
}

function pm(cwd, script) {
  if (existsSync(join(cwd, "pnpm-lock.yaml"))) return `pnpm ${script}`;
  if (existsSync(join(cwd, "yarn.lock"))) return `yarn ${script}`;
  return `npm run ${script}`;
}

function finish(kind, result) {
  return {
    ok: result.ok,
    kind,
    command: result.command,
    detail: result.ok ? `${kind} passed` : `${kind} failed`,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}
