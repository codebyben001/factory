import { configPath, ensureOutDir, loadConfig, saveConfig } from "./config.mjs";
import { existsSync } from "node:fs";
import { runCorrectness } from "./correctness.mjs";
import { runRetainedEval } from "./eval.mjs";
import { writeProof } from "./proof.mjs";
import { reviewChange } from "./review.mjs";
import {
  blockedStaging,
  deployStaging,
  detectStaging,
  retestStaging,
  skippedStaging,
  validateStageRequest,
} from "./staging.mjs";

export function runLoop(cwd, options = {}) {
  const outDir = ensureOutDir(cwd);
  let config = loadConfig(cwd);
  if (!existsSync(configPath(cwd))) saveConfig(cwd, config);

  const review = reviewChange(cwd);
  const evalReport = runRetainedEval(cwd, config, outDir);
  const correctness = runCorrectness(cwd);
  const proofOk = Boolean(review.ok && evalReport.ok && correctness.ok);
  const staging = detectStaging(cwd, config);

  let deploy;
  let retest;
  let stageOk = true;
  let stageError = "";

  if (options.stage) {
    if (!proofOk) {
      ({ deploy, retest } = blockedStaging("Staging skipped because local proof did not pass."));
      stageOk = false;
      stageError = "Staging skipped because local proof did not pass.";
    } else {
      const request = validateStageRequest(config, {
        authorize: options.authorize,
        stagingUrl: options.stagingUrl,
        stagingDeploy: options.stagingDeploy,
        matches: staging.matches,
      });
      if (!request.ok) {
        ({ deploy, retest } = blockedStaging(request.error));
        stageOk = false;
        stageError = request.error;
      } else {
        config.staging.status = "authorized";
        config.staging.kind = "configured";
        config.staging.target = request.target;
        config.staging.deploy = request.deploy;
        config = saveConfig(cwd, config);
        deploy = deployStaging(cwd, request.deploy);
        retest = deploy.ok
          ? retestStaging(cwd, request.target)
          : {
              ran: false,
              ok: false,
              detail: "Staging retest did not run because deploy failed.",
            };
        stageOk = Boolean(deploy.ran && deploy.ok && retest.ran && retest.ok);
        if (!stageOk) {
          stageError = !deploy.ok ? deploy.detail : retest.detail;
        }
      }
    }
  } else {
    ({ deploy, retest } = skippedStaging(
      "Staging deploy skipped. Local proof does not run staging commands.",
      "Staging retest skipped. Local proof does not fetch a staging URL.",
    ));
  }

  const report = {
    proofOk,
    stageOk,
    stageError,
    status: proofOk ? "passed" : incompleteStatus(review, evalReport, correctness),
    review,
    eval: evalReport,
    correctness,
    staging: {
      ...staging,
      target: options.stage && stageOk ? config.staging.target : staging.target,
    },
    deploy,
    retest,
    production: {
      policy: "human-after-staging",
      autoDeploy: false,
    },
    liveModelScored: false,
  };
  const proofPath = writeProof(outDir, report);
  return { report, proofPath, outDir, config };
}

function incompleteStatus(review, evalReport, correctness) {
  if (
    review.status === "incomplete" ||
    evalReport.status === "incomplete" ||
    correctness.status === "incomplete"
  ) {
    return "incomplete";
  }
  return "failed";
}
