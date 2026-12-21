import { writeFileSync } from "node:fs";
import { join } from "node:path";

export function writeProof(outDir, report) {
  const path = join(outDir, "pr-proof.md");
  const lines = [
    "# Factory proof",
    "",
    `Proof path: ${report.proofOk ? "passed" : "failed"}`,
    `Review: ${report.review.ok ? "passed" : "failed"}`,
    `Retained eval: ${report.eval.ok ? "passed" : "failed"}`,
    `TypeScript/correctness: ${report.correctness.ok ? "passed" : "failed"}`,
    `Staging: ${report.staging.status}`,
    `Staging target: ${report.staging.target || "none"}`,
    `Staging deploy: ${report.deploy.detail}`,
    `Staging retest: ${report.retest.detail}`,
    "Production: waits for a person. Factory does not auto-deploy production.",
    "No live model was scored.",
    "",
    "## Review files",
    ...(report.review.files.length ? report.review.files.map((file) => `- ${file}`) : ["- none"]),
    "",
    "## Review findings",
    ...(report.review.findings.length
      ? report.review.findings.map((item) => `- ${item}`)
      : ["- none"]),
    "",
    "## Eval",
    `Invented: ${report.eval.invented}`,
    `Scripted: ${report.eval.scripted}`,
    `Live model scored: ${report.eval.liveModelScored}`,
    `Retained cases: ${report.eval.retained}`,
    "",
    "## Correctness",
    report.correctness.detail,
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
