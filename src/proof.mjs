import { writeFileSync } from "node:fs";
import { join } from "node:path";

export function writeProof(outDir, report) {
  const path = join(outDir, "pr-proof.md");
  const coverage = report.review.coverage ?? {
    trackedDiff: false,
    untrackedChecked: [],
    uncheckedUntracked: [],
  };
  const lines = [
    "# Factory proof",
    "",
    `Proof path: ${report.status ?? (report.proofOk ? "passed" : "failed")}`,
    `Review: ${label(report.review)}`,
    `Retained eval: ${label(report.eval)}`,
    `TypeScript/correctness: ${label(report.correctness)}`,
    `Staging: ${report.staging.status}`,
    `Staging target: ${report.staging.target || "none"}`,
    `Staging deploy ran: ${report.deploy.ran === true}`,
    `Staging deploy: ${report.deploy.detail}`,
    `Staging retest ran: ${report.retest.ran === true}`,
    `Staging retest: ${report.retest.detail}`,
    "Production: waits for a person. Factory does not auto-deploy production.",
    "No live model was scored.",
    "",
    "## Review files",
    ...(report.review.files.length ? report.review.files.map((file) => `- ${file}`) : ["- none"]),
    "",
    "## Review coverage",
    `Tracked diff: ${coverage.trackedDiff ? "checked" : "not checked"}`,
    `Untracked files checked: ${coverage.untrackedChecked.length ? coverage.untrackedChecked.join(", ") : "none"}`,
    `Unchecked untracked files: ${coverage.uncheckedUntracked.length ? coverage.uncheckedUntracked.join(", ") : "none"}`,
    "",
    "## Review findings",
    ...(report.review.findings.length
      ? report.review.findings.map((item) => `- ${item}`)
      : ["- none"]),
    "",
    "## Eval",
    `Project evidence: ${report.eval.source}`,
    `Project fixture: ${report.eval.fixture || "none"}`,
    `Invented: ${report.eval.invented}`,
    `Scripted: ${report.eval.scripted}`,
    `Live model scored: ${report.eval.liveModelScored}`,
    `Retained cases: ${report.eval.retained}`,
    `Eval detail: ${report.eval.error || "none"}`,
    `Bundled self-check: ${label(report.eval.selfCheck)}`,
    `Bundled self-check invented: ${report.eval.selfCheck?.invented === true}`,
    `Bundled self-check scripted: ${report.eval.selfCheck?.scripted === true}`,
    `Bundled retained cases: ${report.eval.selfCheck?.retained ?? 0}`,
    "",
    "## Correctness",
    report.correctness.detail,
    `Command: ${report.correctness.command || "none"}`,
    "",
    "## Staging help",
    report.staging.help || "none",
    "",
    "A person approves production.",
    "",
  ];
  writeFileSync(path, lines.join("\n"));
  return path;
}

function label(item) {
  if (!item) return "failed";
  if (item.status) return item.status;
  return item.ok ? "passed" : "failed";
}
