import { ensureOutDir, loadConfig, saveConfig } from "./config.mjs";
import { runCorrectness } from "./correctness.mjs";
import { runRetainedEval } from "./eval.mjs";
import { writeProof } from "./proof.mjs";
import { reviewChange } from "./review.mjs";
import { applyCreatedStaging, deployStaging, detectStaging, retestStaging } from "./staging.mjs";

export function runLoop(cwd, options = {}) {
  const outDir = ensureOutDir(cwd);
  let config = loadConfig(cwd);
  if (options.stagingUrl) {
    applyCreatedStaging(config, options.stagingUrl);
  }
  saveConfig(cwd, config);

  const review = reviewChange(cwd);
  const evalReport = runRetainedEval(cwd, config, outDir);
  const correctness = runCorrectness(cwd);

  let staging = detectStaging(cwd, config);
  if (options.stagingUrl) {
    staging = {
      ...staging,
      status: "created",
      kind: "configured",
      target: options.stagingUrl,
      help: "",
    };
  }
  config.staging.status = staging.status;
  config.staging.kind = staging.kind;
  config.staging.target = staging.target;
  saveConfig(cwd, config);

  const deploy = deployStaging(cwd, staging, config);
  const retest = retestStaging(cwd, staging, deploy);
  const proofOk = review.ok && evalReport.ok && correctness.ok;
  const report = {
    proofOk,
    review,
    eval: evalReport,
    correctness,
    staging,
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
