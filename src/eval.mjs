import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { factoryRoot, writeJson } from "./config.mjs";

const BUNDLED_IDS = ["retain-pass", "hold-regression", "control-fail"];

export function runRetainedEval(cwd, config, outDir) {
  const selfCheck = scoreFixture(join(factoryRoot, "fixtures/eval.json"), {
    source: "bundled",
    requireControls: true,
  });
  const project = loadProjectEvidence(cwd, config);
  const ok = Boolean(project.ok && selfCheck.ok);
  const report = {
    ok,
    status: !project.ok ? project.status : selfCheck.ok ? "passed" : selfCheck.status,
    source: project.source,
    error: !project.ok ? project.error : selfCheck.ok ? "" : selfCheck.error,
    fixture: project.fixture,
    invented: project.invented,
    scripted: project.scripted,
    liveModelScored: project.liveModelScored,
    retained: project.retained,
    regressions: project.regressions,
    results: project.results,
    selfCheck,
  };
  writeJson(join(outDir, "eval.json"), report);
  return report;
}

function loadProjectEvidence(cwd, config) {
  const named = config.eval?.fixtures;
  if (!named) {
    return emptyReport("incomplete", "missing", "", "No eval fixture is configured.");
  }
  const fixturePath = isAbsolute(named) ? named : join(cwd, named);
  if (!existsSync(fixturePath)) {
    return emptyReport(
      "incomplete",
      "missing",
      fixturePath,
      `Configured eval fixture is missing: ${named}`,
    );
  }
  return scoreFixture(fixturePath, { source: "project", requireControls: false });
}

function scoreFixture(fixturePath, options) {
  let raw;
  try {
    raw = readFileSync(fixturePath, "utf8");
  } catch {
    return emptyReport(
      "incomplete",
      options.source,
      fixturePath,
      `Eval fixture could not be read: ${fixturePath}`,
    );
  }

  let fixture;
  try {
    fixture = JSON.parse(raw);
  } catch {
    return emptyReport("failed", options.source, fixturePath, "Eval fixture is malformed.");
  }

  if (
    !fixture ||
    typeof fixture !== "object" ||
    Array.isArray(fixture) ||
    !Array.isArray(fixture.cases)
  ) {
    return emptyReport("failed", options.source, fixturePath, "Eval fixture is malformed.");
  }
  if (fixture.cases.length === 0) {
    return emptyReport(
      "incomplete",
      options.source,
      fixturePath,
      "Eval fixture has no cases. Missing retained evidence.",
    );
  }
  if (fixture.cases.some((item) => !validCase(item))) {
    return emptyReport("failed", options.source, fixturePath, "Eval fixture is malformed.");
  }

  const results = fixture.cases.map((item) => scoreCase(item));
  const regressions = results.filter((item) => item.regression);
  const report = {
    ok: true,
    status: "passed",
    source: options.source,
    error: "",
    fixture: fixturePath,
    invented: fixture.invented === true,
    scripted: fixture.scripted === true,
    liveModelScored: fixture.liveModelScored === true,
    retained: results.length,
    regressions: regressions.length,
    results,
  };

  if (fixture.liveModelScored) {
    fail(report, "A live model score is not allowed.");
  }

  if (options.requireControls) {
    for (const id of BUNDLED_IDS) {
      if (!results.find((item) => item.id === id)) {
        fail(report, `The bundled self-check is missing the ${id} control.`);
      }
    }
  }

  const held = results.find((item) => item.id === "hold-regression");
  if (held && !held.regression) {
    fail(report, "The retained eval did not hold the invented regression.");
  }
  if (options.requireControls && !held) {
    fail(report, "The bundled self-check is missing the hold-regression control.");
  }

  const passing = results.find((item) => item.id === "retain-pass");
  if (passing && passing.regression) {
    fail(report, "A case that should stay passing was held.");
  }

  const unexpected = results.filter((item) => item.regression && item.id !== "hold-regression");
  if (unexpected.length) {
    fail(
      report,
      `Unexpected regression held the candidate: ${unexpected.map((item) => item.id).join(", ")}`,
    );
  }

  return report;
}

function fail(report, error) {
  report.ok = false;
  report.status = "failed";
  report.error = error;
}

function validCase(item) {
  return (
    item &&
    typeof item === "object" &&
    typeof item.id === "string" &&
    item.id &&
    typeof item.baseline === "string" &&
    typeof item.candidate === "string"
  );
}

function scoreCase(item) {
  const regression = item.baseline === "pass" && item.candidate === "fail";
  return {
    id: item.id,
    task: item.task ?? "",
    baseline: item.baseline,
    candidate: item.candidate,
    regression,
    held: regression,
  };
}

function emptyReport(status, source, fixture, error) {
  return {
    ok: false,
    status,
    source,
    error,
    fixture,
    invented: false,
    scripted: false,
    liveModelScored: false,
    retained: 0,
    regressions: 0,
    results: [],
  };
}
