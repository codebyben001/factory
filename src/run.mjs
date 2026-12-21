import { spawnSync } from "node:child_process";

export function runCommand(command, cwd, env = process.env) {
  const result = spawnSync(command, {
    cwd,
    env,
    shell: true,
    encoding: "utf8",
  });
  return {
    command,
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    ok: (result.status ?? 1) === 0,
  };
}

export function git(cwd, args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  return {
    status: result.status ?? 1,
    stdout: (result.stdout ?? "").trim(),
    stderr: (result.stderr ?? "").trim(),
    ok: (result.status ?? 1) === 0,
  };
}
