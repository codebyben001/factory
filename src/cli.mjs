import { loadConfig, saveConfig } from "./config.mjs";
import { runLoop } from "./loop.mjs";
import { detectStaging, setupHelp } from "./staging.mjs";

export async function run(argv, cwd) {
  const { command, flags } = parseArgs(argv);
  if (command === "help" || flags.help) {
    printHelp();
    return 0;
  }
  if (command === "init") return init(cwd, flags);
  if (command === "prove") return prove(cwd, flags);
  if (command === "detect") return detect(cwd);
  if (command === "stage") return stage(cwd, flags);
  if (command === "production") {
    console.log("Production waits for a person. Factory does not merge or deploy production.");
    return 1;
  }
  printHelp();
  return 1;
}

function init(cwd, flags) {
  const config = loadConfig(cwd);
  saveConfig(cwd, config);
  let report;
  let proofPath;
  try {
    ({ report, proofPath } = runLoop(cwd, { stagingUrl: flags.stagingUrl }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
  printReport(report, proofPath);
  if (report.staging.status === "unavailable") {
    console.log("");
    console.log(report.staging.help || setupHelp(cwd));
  }
  console.log("A person approves production. Factory does not merge or deploy production.");
  return report.proofOk && report.deploy.ok && report.retest.ok ? 0 : 1;
}

function prove(cwd, flags) {
  let report;
  let proofPath;
  try {
    ({ report, proofPath } = runLoop(cwd, { stagingUrl: flags.stagingUrl }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
  printReport(report, proofPath);
  return report.proofOk ? 0 : 1;
}

function detect(cwd) {
  const staging = detectStaging(cwd, loadConfig(cwd));
  console.log(`staging: ${staging.status}`);
  console.log(`kind: ${staging.kind}`);
  console.log(`target: ${staging.target || "none"}`);
  if (staging.help) console.log(staging.help);
  return 0;
}

function stage(cwd, flags) {
  if (flags.stagingUrl) {
    const config = loadConfig(cwd);
    config.staging.status = "created";
    config.staging.kind = "configured";
    config.staging.target = flags.stagingUrl;
    saveConfig(cwd, config);
  }
  let report;
  let proofPath;
  try {
    ({ report, proofPath } = runLoop(cwd, { stagingUrl: flags.stagingUrl }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
  printReport(report, proofPath);
  if (report.staging.status === "unavailable") {
    console.log(setupHelp(cwd));
    console.log("Staging is still unavailable. Proof path stayed mandatory.");
  }
  console.log("Stopped before production. A person approves production.");
  return report.proofOk && report.deploy.ok ? 0 : 1;
}

function printReport(report, proofPath) {
  console.log("Factory Core");
  console.log(`Review: ${label(report.review)}`);
  console.log(`Retained eval: ${label(report.eval)}`);
  console.log(`TypeScript/correctness: ${label(report.correctness)}`);
  console.log(`PR proof: ${proofPath}`);
  if (report.eval.error) console.log(`Eval detail: ${report.eval.error}`);
  if (report.correctness.detail) console.log(`Correctness: ${report.correctness.detail}`);
  if (report.eval.source) console.log(`Eval evidence: ${report.eval.source}`);
  if (report.eval.selfCheck) console.log(`Bundled self-check: ${label(report.eval.selfCheck)}`);
  console.log(`Staging: ${report.staging.status}`);
  console.log(`Staging deploy: ${report.deploy.detail}`);
  console.log(`Staging retest: ${report.retest.detail}`);
  console.log("No live model was scored.");
}

function label(item) {
  if (!item) return "failed";
  if (item.status) return item.status;
  return item.ok ? "passed" : "failed";
}

function parseArgs(argv) {
  const flags = { help: false, stagingUrl: "" };
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") flags.help = true;
    else if (arg === "--staging-url") flags.stagingUrl = argv[++i] ?? "";
    else rest.push(arg);
  }
  return { command: rest[0] ?? "init", flags };
}

function printHelp() {
  console.log(`Factory Core

Usage:
  factory init
  factory prove
  factory detect
  factory stage [--staging-url URL]
  factory production

Day 1 always runs review, retained eval, TypeScript/correctness, and PR proof.
If staging exists or is created, Factory deploys staging only and retests.
Production waits for a person.
`);
}
