import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { factoryRoot, writeJson } from "./config.mjs";

export function runRetainedEval(cwd, config, outDir) {
  const fixturePath = resolveFixture(cwd, config);
  const fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
  const results = fixture.cases.map((item) => scoreCase(item));
  const regressions = results.filter((item) => item.regression);
  const report = {
    fixture: fixturePath,
    invented: fixture.invented === true,
    scripted: fixture.scripted === true,
    liveModelScored: false,
    retained: results.length,
    regressions: regressions.length,
    ok: true,
    results,
  };
  if (fixture.liveModelScored) {
    report.ok = false;
    report.error = "A live model score is not allowed.";
  }
  const held = results.find((item) => item.id === "hold-regression");
  if (held && !held.regression) {
    report.ok = false;
    report.error = "The retained eval did not hold the invented regression.";
  }
  const passing = results.find((item) => item.id === "retain-pass");
  if (passing && passing.regression) {
    report.ok = false;
    report.error = "A case that should stay passing was held.";
  }
  writeJson(join(outDir, "eval.json"), report);
  return report;
}

function resolveFixture(cwd, config) {
  const named = config.eval?.fixtures;
  if (named) {
    const local = isAbsolute(named) ? named : join(cwd, named);
    if (existsSync(local)) return local;
  }
  return join(factoryRoot, "fixtures/eval.json");
}

function scoreCase(item) {
  const regression = item.baseline === "pass" && item.candidate === "fail";
  return {
    id: item.id,
    task: item.task,
    baseline: item.baseline,
    candidate: item.candidate,
    regression,
    held: regression,
  };
}
