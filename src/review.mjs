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
      findings: ["This directory is not a git repository."],
      files: [],
      diffstat: "",
    };
  }

  const files = changedFiles(cwd);
  const diff = git(cwd, ["diff", "HEAD"]);
  const unstaged = git(cwd, ["diff"]);
  const text = `${diff.stdout}\n${unstaged.stdout}`;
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

  if (files.length === 0)
    findings.push("No changed files were found. Review recorded the current tree.");

  return {
    ok: !findings.some((item) => item.includes("secret") || item.includes("production")),
    findings,
    files,
    diffstat: git(cwd, ["diff", "--stat", "HEAD"]).stdout,
  };
}

function changedFiles(cwd) {
  const tracked = git(cwd, ["diff", "--name-only", "HEAD"]);
  const untracked = git(cwd, ["ls-files", "--others", "--exclude-standard"]);
  return [...new Set([...splitLines(tracked.stdout), ...splitLines(untracked.stdout)])];
}

function splitLines(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
