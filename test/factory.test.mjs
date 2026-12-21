import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(root, "bin/factory.mjs");
const bundledFixture = JSON.parse(readFileSync(join(root, "fixtures/eval.json"), "utf8"));

function stubDir() {
  const dir = mkdtempSync(join(tmpdir(), "factory-stub-"));
  writeFileSync(join(dir, "npx"), "#!/bin/sh\necho npx-called >&2\nexit 99\n");
  writeFileSync(join(dir, "curl"), "#!/bin/sh\necho curl-stub\nexit 0\n");
  chmodSync(join(dir, "npx"), 0o755);
  chmodSync(join(dir, "curl"), 0o755);
  return dir;
}

const stubs = stubDir();

function testEnv(extra = {}) {
  return {
    ...process.env,
    PATH: `${stubs}:${process.env.PATH}`,
    npm_config_offline: "true",
    ...extra,
  };
}

function tempRepo(options = {}) {
  const dir = mkdtempSync(join(tmpdir(), "factory-"));
  spawnSync("git", ["init"], { cwd: dir });
  spawnSync("git", ["config", "user.email", "factory@example.test"], { cwd: dir });
  spawnSync("git", ["config", "user.name", "Factory"], { cwd: dir });
  writeFileSync(join(dir, "README.md"), "demo\n");
  const scripts = options.scripts ?? { typecheck: 'node -e "process.exit(0)"' };
  if (options.packageJson !== false) {
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", scripts }));
  }
  if (options.tsconfig) {
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true } }));
  }
  if (options.fixture !== false) {
    mkdirSync(join(dir, "fixtures"), { recursive: true });
    writeFileSync(
      join(dir, "fixtures/eval.json"),
      `${JSON.stringify(options.fixture ?? passingFixture(), null, 2)}\n`,
    );
  }
  spawnSync("git", ["add", "."], { cwd: dir });
  spawnSync("git", ["commit", "-m", "init"], { cwd: dir });
  writeFileSync(join(dir, "change.txt"), "changed\n");
  return dir;
}

function passingFixture() {
  return {
    name: "local-project-eval",
    invented: true,
    scripted: true,
    liveModelScored: false,
    cases: [
      {
        id: "local-pass",
        task: "keep-local-pass",
        baseline: "pass",
        candidate: "pass",
      },
    ],
  };
}

function runFactory(cwd, args) {
  return spawnSync("node", [cli, ...args], {
    cwd,
    encoding: "utf8",
    env: testEnv(),
  });
}

function readProof(dir) {
  return readFileSync(join(dir, ".factory/pr-proof.md"), "utf8");
}

function readEval(dir) {
  return JSON.parse(readFileSync(join(dir, ".factory/eval.json"), "utf8"));
}

describe("factory core", () => {
  it("runs the day-1 proof path when staging is unavailable", () => {
    const dir = tempRepo();
    const result = runFactory(dir, ["init"]);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Review: passed/);
    assert.match(result.stdout, /Retained eval: passed/);
    assert.match(result.stdout, /TypeScript\/correctness: passed/);
    assert.match(result.stdout, /Staging: unavailable/);
    assert.match(result.stdout, /No live model was scored/);
    assert.match(result.stdout, /A person approves production/);
    const proof = readProof(dir);
    assert.match(proof, /Proof path: passed/);
    assert.match(proof, /Production: waits for a person/);
    const yaml = readFileSync(join(dir, "factory.yaml"), "utf8");
    assert.match(yaml, /human-after-staging/);
    assert.match(yaml, /autoDeploy: false/);
    const evalReport = readEval(dir);
    assert.equal(evalReport.liveModelScored, false);
    assert.equal(evalReport.source, "project");
    assert.equal(evalReport.selfCheck.source, "bundled");
    assert.equal(evalReport.selfCheck.invented, true);
    assert.equal(evalReport.ok, true);
  });

  it("fails an empty git repo and keeps stdout, proof, eval, and exit aligned", () => {
    const dir = mkdtempSync(join(tmpdir(), "factory-empty-"));
    spawnSync("git", ["init", "-q"], { cwd: dir });
    const result = runFactory(dir, ["init"]);
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stdout, /Proof path: passed/);
    assert.doesNotMatch(result.stdout, /Retained eval: passed/);
    assert.doesNotMatch(result.stdout, /TypeScript\/correctness: passed/);
    assert.match(result.stdout, /Retained eval: incomplete/);
    assert.match(result.stdout, /TypeScript\/correctness: incomplete/);
    assert.match(result.stdout, /Configured eval fixture is missing/);
    const proof = readProof(dir);
    assert.match(proof, /Proof path: incomplete/);
    assert.match(proof, /Retained eval: incomplete/);
    assert.match(proof, /TypeScript\/correctness: incomplete/);
    assert.doesNotMatch(proof, /Proof path: passed/);
    const evalReport = readEval(dir);
    assert.equal(evalReport.ok, false);
    assert.equal(evalReport.status, "incomplete");
    assert.match(evalReport.error, /missing/);
  });

  it("rejects a malformed local eval fixture", () => {
    const dir = tempRepo();
    writeFileSync(join(dir, "fixtures/eval.json"), "{not-json\n");
    const result = runFactory(dir, ["prove"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Retained eval: failed/);
    assert.match(result.stdout, /malformed/);
    const evalReport = readEval(dir);
    assert.equal(evalReport.ok, false);
    assert.match(evalReport.error, /malformed/);
    assert.match(readProof(dir), /Retained eval: failed/);
  });

  it("rejects an empty local eval fixture", () => {
    const dir = tempRepo({ fixture: { cases: [] } });
    const result = runFactory(dir, ["prove"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Retained eval: incomplete/);
    assert.doesNotMatch(result.stdout, /Retained eval: passed/);
    const evalReport = readEval(dir);
    assert.equal(evalReport.ok, false);
    assert.equal(evalReport.retained, 0);
    assert.match(evalReport.error, /no cases/);
    assert.match(readProof(dir), /Retained eval: incomplete/);
  });

  it("isolates eval with a real passing local fixture", () => {
    const dir = tempRepo();
    const result = runFactory(dir, ["prove"]);
    assert.equal(result.status, 0);
    const evalReport = readEval(dir);
    assert.equal(evalReport.ok, true);
    assert.equal(evalReport.source, "project");
    assert.equal(evalReport.fixture, join(dir, "fixtures/eval.json"));
    assert.equal(evalReport.retained, 1);
    assert.equal(evalReport.results[0].id, "local-pass");
    assert.equal(evalReport.selfCheck.retained, 3);
    assert.equal(evalReport.selfCheck.source, "bundled");
    assert.match(result.stdout, /Eval evidence: project/);
    assert.match(result.stdout, /Bundled self-check: passed/);
  });

  it("reports a missing compiler offline without fetching tsc", () => {
    const dir = tempRepo({
      scripts: {},
      tsconfig: true,
      packageJson: true,
    });
    const result = runFactory(dir, ["init"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /TypeScript\/correctness: incomplete/);
    assert.match(result.stdout, /did not fetch tsc/);
    assert.doesNotMatch(result.stderr, /npx-called/);
    const proof = readProof(dir);
    assert.match(proof, /TypeScript\/correctness: incomplete/);
    assert.match(proof, /Command: none/);
    assert.doesNotMatch(proof, /npx/);
  });

  it("uses the checkout compiler for a successful typecheck", () => {
    const dir = tempRepo({ scripts: {}, tsconfig: true });
    mkdirSync(join(dir, "node_modules/typescript/bin"), { recursive: true });
    writeFileSync(
      join(dir, "node_modules/typescript/bin/tsc"),
      "#!/usr/bin/env node\nprocess.exit(0);\n",
    );
    writeFileSync(join(dir, "index.ts"), "const n: number = 1;\n");
    const result = runFactory(dir, ["prove"]);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /TypeScript\/correctness: passed/);
    const proof = readProof(dir);
    assert.match(proof, /node_modules\/typescript\/bin\/tsc"? --noEmit/);
    assert.doesNotMatch(proof, /npx/);
  });

  it("fails when the checkout compiler reports a type error", () => {
    const dir = tempRepo({ scripts: {}, tsconfig: true });
    mkdirSync(join(dir, "node_modules/typescript/bin"), { recursive: true });
    writeFileSync(
      join(dir, "node_modules/typescript/bin/tsc"),
      "#!/usr/bin/env node\nconsole.error('type error');\nprocess.exit(1);\n",
    );
    const result = runFactory(dir, ["prove"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /TypeScript\/correctness: failed/);
    assert.match(readProof(dir), /TypeScript\/correctness: failed/);
  });

  it("accepts a tests-only repo", () => {
    const dir = tempRepo({ scripts: { test: 'node -e "process.exit(0)"' } });
    const result = runFactory(dir, ["prove"]);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /TypeScript\/correctness: passed/);
    assert.match(readProof(dir), /npm run test/);
  });

  it("rejects an explicitly configured missing fixture", () => {
    const dir = tempRepo({ fixture: false });
    writeFileSync(
      join(dir, "factory.yaml"),
      [
        "name: factory",
        "proof:",
        "  review: true",
        "  eval: true",
        "  typecheck: true",
        "  prProof: true",
        "eval:",
        "  fixtures: fixtures/missing.json",
        "staging:",
        "  status: unavailable",
        "  kind: none",
        '  target: ""',
        '  deploy: ""',
        "production:",
        "  policy: human-after-staging",
        "  autoDeploy: false",
        "",
      ].join("\n"),
    );
    const result = runFactory(dir, ["prove"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Configured eval fixture is missing: fixtures\/missing.json/);
    const evalReport = readEval(dir);
    assert.equal(evalReport.ok, false);
    assert.equal(evalReport.source, "missing");
    assert.match(readProof(dir), /Project evidence: missing/);
  });

  it("holds an unexpected regression under a different ID", () => {
    const dir = tempRepo({
      fixture: {
        invented: true,
        scripted: true,
        liveModelScored: false,
        cases: [
          {
            id: "other-case",
            task: "broke-after-change",
            baseline: "pass",
            candidate: "fail",
          },
        ],
      },
    });
    const result = runFactory(dir, ["prove"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Retained eval: failed/);
    assert.match(result.stdout, /Unexpected regression held the candidate: other-case/);
    const evalReport = readEval(dir);
    assert.equal(evalReport.ok, false);
    assert.equal(evalReport.results[0].held, true);
    assert.match(readProof(dir), /Retained eval: failed/);
  });

  it("keeps the three bundled controls including hold-regression", () => {
    assert.equal(bundledFixture.liveModelScored, false);
    assert.equal(bundledFixture.invented, true);
    assert.equal(bundledFixture.scripted, true);
    assert.deepEqual(
      bundledFixture.cases.map((item) => item.id),
      ["retain-pass", "hold-regression", "control-fail"],
    );
    const dir = tempRepo({ fixture: bundledFixture });
    const result = runFactory(dir, ["prove"]);
    assert.equal(result.status, 0);
    const evalReport = readEval(dir);
    assert.equal(evalReport.selfCheck.ok, true);
    const held = evalReport.selfCheck.results.find((item) => item.id === "hold-regression");
    assert.equal(held.held, true);
    assert.equal(evalReport.results.find((item) => item.id === "hold-regression").held, true);
  });

  it("scans untracked files and records review coverage", () => {
    const dir = tempRepo();
    writeFileSync(join(dir, "secret.txt"), "token ghp_abcdefghijklmnopqrstuvwxyz1234\n");
    const result = runFactory(dir, ["prove"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Review: failed/);
    const proof = readProof(dir);
    assert.match(proof, /secret.txt/);
    assert.match(proof, /Untracked files checked: .*secret.txt/);
    assert.match(proof, /Unchecked untracked files: none/);
    assert.match(proof, /contains a secret/);
  });

  it("refuses production as staging and never auto-deploys production", () => {
    const dir = tempRepo();
    const created = runFactory(dir, ["init", "--staging-url", "https://codebyben.dev"]);
    assert.notEqual(created.status, 0);
    const blocked = runFactory(dir, ["production"]);
    assert.equal(blocked.status, 1);
    assert.match(blocked.stdout, /Factory does not merge or deploy production/);
  });

  it("records a created staging URL and still stops before production", () => {
    const dir = tempRepo();
    const result = runFactory(dir, ["init", "--staging-url", "https://staging.example.test"]);
    assert.match(result.stdout, /Staging: created/);
    assert.match(result.stdout, /A person approves production/);
    const proof = readProof(dir);
    assert.match(proof, /Staging: created/);
    assert.match(proof, /https:\/\/staging.example.test/);
  });

  it("detects a preview staging hint without treating production deploy as staging", () => {
    const dir = tempRepo();
    mkdirSync(join(dir, "catalog"));
    writeFileSync(join(dir, "catalog/wrangler.jsonc"), '{ "preview_urls": true }\n');
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({
        name: "demo",
        scripts: {
          typecheck: 'node -e "process.exit(0)"',
          preview: "wrangler dev",
        },
      }),
    );
    const detected = runFactory(dir, ["detect"]);
    assert.match(detected.stdout, /staging: found/);
    assert.match(detected.stdout, /workers-preview/);
    const init = runFactory(dir, ["init"]);
    assert.match(init.stdout, /Factory does not run wrangler deploy/);
    assert.match(init.stdout, /A person approves production/);
  });

  it("keeps invented eval fixtures scripted", () => {
    const fixture = JSON.parse(readFileSync(join(root, "fixtures/eval.json"), "utf8"));
    assert.equal(fixture.liveModelScored, false);
    assert.equal(fixture.invented, true);
    assert.equal(fixture.scripted, true);
  });
});
