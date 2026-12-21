import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runCommand } from "./run.mjs";

export function runCorrectness(cwd) {
  const pkg = readPackage(cwd);
  const scripts = pkg?.scripts ?? {};

  if (scripts.typecheck) {
    return finish("typecheck", runCommand(pm(cwd, "typecheck"), cwd));
  }

  if (existsSync(join(cwd, "tsconfig.json"))) {
    const compiler = installedCompiler(cwd);
    if (!compiler) {
      return incomplete(
        "tsc",
        "The TypeScript compiler is not installed in this checkout. Factory did not fetch tsc.",
      );
    }
    return finish("tsc", runCommand(compiler, cwd));
  }

  if (scripts.test) {
    return finish("test", runCommand(pm(cwd, "test"), cwd));
  }

  return incomplete(
    "none",
    "No typecheck script, installed TypeScript compiler, or test script was found.",
  );
}

function readPackage(cwd) {
  const pkgPath = join(cwd, "package.json");
  if (!existsSync(pkgPath)) return null;
  try {
    return JSON.parse(readFileSync(pkgPath, "utf8"));
  } catch {
    return null;
  }
}

function installedCompiler(cwd) {
  const localBin = join(cwd, "node_modules", "typescript", "bin", "tsc");
  if (existsSync(localBin)) return `node ${JSON.stringify(localBin)} --noEmit`;
  const shim = join(cwd, "node_modules", ".bin", process.platform === "win32" ? "tsc.cmd" : "tsc");
  if (existsSync(shim)) return `${JSON.stringify(shim)} --noEmit`;
  return "";
}

function pm(cwd, script) {
  if (existsSync(join(cwd, "pnpm-lock.yaml"))) return `pnpm ${script}`;
  if (existsSync(join(cwd, "yarn.lock"))) return `yarn ${script}`;
  return `npm run ${script}`;
}

function finish(kind, result) {
  return {
    ok: result.ok,
    status: result.ok ? "passed" : "failed",
    kind,
    command: result.command,
    detail: result.ok ? `${kind} passed: ${result.command}` : `${kind} failed: ${result.command}`,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

function incomplete(kind, detail) {
  return {
    ok: false,
    status: "incomplete",
    kind,
    command: "",
    detail,
    stdout: "",
    stderr: "",
  };
}
