import { loadConfig, saveConfig } from "./config.mjs";
import { runLoop } from "./loop.mjs";
import { detectStaging, looksLikeProduction, setupHelp } from "./staging.mjs";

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
  if (rejectedLocalStagingFlag(flags)) return 1;
  const config = loadConfig(cwd);
  saveConfig(cwd, config);
  let report;
  let proofPath;
  try {
    ({ report, proofPath } = runLoop(cwd));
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
  return report.proofOk ? 0 : 1;
}

function prove(cwd, flags) {
  if (rejectedLocalStagingFlag(flags)) return 1;
  let report;
  let proofPath;
  try {
    ({ report, proofPath } = runLoop(cwd));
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
  let report;
  let proofPath;
  try {
    ({ report, proofPath } = runLoop(cwd, {
      stage: true,
      authorize: flags.authorize,
      stagingUrl: flags.stagingUrl,
      stagingDeploy: flags.stagingDeploy,
    }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
  printReport(report, proofPath);
  if (report.stageError) console.log(report.stageError);
  if (report.staging.status === "unavailable") {
    console.log(setupHelp(cwd));
    console.log("Staging is still unavailable. Proof path stayed mandatory.");
  }
  console.log("Stopped before production. A person approves production.");
  return report.proofOk && report.stageOk ? 0 : 1;
}

function rejectedLocalStagingFlag(flags) {
  if (!flags.stagingUrl && !flags.authorize && !flags.stagingDeploy) return false;
  if (flags.stagingUrl && looksLikeProduction(flags.stagingUrl)) {
    console.error("Production cannot be used as staging.");
    return true;
  }
  console.error("init and prove collect local evidence only. Use factory stage to request staging.");
  return true;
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
  console.log(`Staging deploy ran: ${report.deploy.ran === true}`);
  console.log(`Staging deploy: ${report.deploy.detail}`);
  console.log(`Staging retest ran: ${report.retest.ran === true}`);
  console.log(`Staging retest: ${report.retest.detail}`);
  console.log("No live model was scored.");
}

function label(item) {
  if (!item) return "failed";
  if (item.status) return item.status;
  return item.ok ? "passed" : "failed";
}

function parseArgs(argv) {
  const flags = { help: false, authorize: false, stagingUrl: "", stagingDeploy: "" };
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") flags.help = true;
    else if (arg === "--authorize") flags.authorize = true;
    else if (arg === "--staging-url") flags.stagingUrl = argv[++i] ?? "";
    else if (arg === "--staging-deploy") flags.stagingDeploy = argv[++i] ?? "";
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
  factory stage --authorize --staging-url URL --staging-deploy CMD
  factory production

Day 1 always runs review, retained eval, TypeScript/correctness, and PR proof.
init and prove collect local evidence only. They detect staging configuration and skip deploy and retest.
stage runs only after successful proof, explicit authorization, and an approved non-production target and command.
Production waits for a person.
`);
}
