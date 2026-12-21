import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { git } from "./run.mjs";

const secretPatterns = [
  /BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY/,
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /AKIA[0-9A-Z]{16}/,
];

export function reviewChange(cwd) {
  const findings = [];
  const inside = git(cwd, ["rev-parse", "--is-inside-work-tree"]);
  if (!inside.ok) {
    return {
      ok: false,
      status: "failed",
      findings: ["This directory is not a git repository."],
      files: [],
      coverage: emptyCoverage(),
      diffstat: "",
    };
  }

  const head = git(cwd, ["rev-parse", "--verify", "HEAD"]);
  const tracked = head.ok ? splitLines(git(cwd, ["diff", "--name-only", "HEAD"]).stdout) : [];
  const untracked = splitLines(git(cwd, ["ls-files", "--others", "--exclude-standard"]).stdout);
  const files = [...new Set([...tracked, ...untracked])];
  const diff = head.ok ? git(cwd, ["diff", "HEAD"]) : { stdout: "" };
  const unstaged = git(cwd, ["diff"]);
  let text = `${diff.stdout}\n${unstaged.stdout}`;

  const untrackedChecked = [];
  const uncheckedUntracked = [];
  for (const file of untracked) {
    try {
      text += `\n${readFileSync(join(cwd, file), "utf8")}`;
      untrackedChecked.push(file);
    } catch {
      uncheckedUntracked.push(file);
    }
  }

  for (const pattern of secretPatterns) {
    if (pattern.test(text)) findings.push("The diff looks like it contains a secret. Remove it.");
  }

  const configFile = join(cwd, "factory.yaml");
  if (existsSync(configFile)) {
    const yaml = readFileSync(configFile, "utf8");
    if (/autoDeploy:\s*true/.test(yaml) && /production:/.test(yaml)) {
      findings.push("factory.yaml must not auto-deploy production.");
    }
    if (!/policy:\s*human-after-staging/.test(yaml)) {
      findings.push("Production policy must stay human-after-staging.");
    }
  }

  if (uncheckedUntracked.length) {
    findings.push(
      `Review coverage is missing for untracked files: ${uncheckedUntracked.join(", ")}`,
    );
  }

  if (files.length === 0)
    findings.push("No changed files were found. Review recorded the current tree.");

  const blocked = findings.some(
    (item) =>
      item.includes("secret") || item.includes("production") || item.includes("coverage is missing"),
  );

  return {
    ok: !blocked,
    status: blocked ? "failed" : "passed",
    findings,
    files,
    coverage: {
      trackedDiff: head.ok,
      untrackedChecked,
      uncheckedUntracked,
    },
    diffstat: head.ok ? git(cwd, ["diff", "--stat", "HEAD"]).stdout : "",
  };
}

function emptyCoverage() {
  return { trackedDiff: false, untrackedChecked: [], uncheckedUntracked: [] };
}

function splitLines(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
