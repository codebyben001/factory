import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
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
  writeFileSync(
    join(dir, "curl"),
    `#!/bin/sh
log="\${FACTORY_COMMAND_LOG:-/dev/null}"
printf 'curl %s\\n' "$*" >> "$log"
if [ "\${FACTORY_CURL_FAIL:-}" = "1" ]; then
  exit 1
fi
echo curl-stub
exit 0
`,
  );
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
    FACTORY_COMMAND_LOG: extra.FACTORY_COMMAND_LOG ?? "",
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

function commandLog() {
  const path = join(mkdtempSync(join(tmpdir(), "factory-log-")), "commands.log");
  writeFileSync(path, "");
  return path;
}

function readLog(path) {
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

function stagingCalls(log) {
  return log
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("curl ") || line.includes("staging-deploy"));
}

function runFactory(cwd, args, extra = {}) {
  return spawnSync("node", [cli, ...args], {
    cwd,
    encoding: "utf8",
    env: testEnv(extra),
  });
}

function readProof(dir) {
  return readFileSync(join(dir, ".factory/pr-proof.md"), "utf8");
}

function readEval(dir) {
  return JSON.parse(readFileSync(join(dir, ".factory/eval.json"), "utf8"));
}

function writeDeployStub(dir, exitCode = 0) {
  writeFileSync(
    join(dir, "staging-deploy.sh"),
    `#!/bin/sh\necho staging-deploy >> "\${FACTORY_COMMAND_LOG:-/dev/null}"\nexit ${exitCode}\n`,
  );
  chmodSync(join(dir, "staging-deploy.sh"), 0o755);
}

describe("factory core", () => {
  it("runs the day-1 proof path when staging is unavailable", () => {
    const dir = tempRepo();
    const log = commandLog();
    const result = runFactory(dir, ["init"], { FACTORY_COMMAND_LOG: log });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Review: passed/);
    assert.match(result.stdout, /Retained eval: passed/);
    assert.match(result.stdout, /TypeScript\/correctness: passed/);
    assert.match(result.stdout, /Staging: unavailable/);
    assert.match(result.stdout, /Staging deploy ran: false/);
    assert.match(result.stdout, /Staging retest ran: false/);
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
    assert.deepEqual(stagingCalls(readLog(log)), []);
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
    assert.equal(realpathSync(evalReport.fixture), realpathSync(join(dir, "fixtures/eval.json")));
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
    const log = commandLog();
    runFactory(dir, ["init"]);
    const before = readFileSync(join(dir, "factory.yaml"), "utf8");
    const created = runFactory(
      dir,
      [
        "stage",
        "--authorize",
        "--staging-url",
        "https://codebyben.dev",
        "--staging-deploy",
        "./staging-deploy.sh",
      ],
      { FACTORY_COMMAND_LOG: log },
    );
    assert.notEqual(created.status, 0);
    assert.match(created.stdout, /Production cannot be used as staging/);
    assert.equal(readFileSync(join(dir, "factory.yaml"), "utf8"), before);
    assert.deepEqual(stagingCalls(readLog(log)), []);
    const initProd = runFactory(dir, ["init", "--staging-url", "https://codebyben.dev"]);
    assert.notEqual(initProd.status, 0);
    const blocked = runFactory(dir, ["production"]);
    assert.equal(blocked.status, 1);
    assert.match(blocked.stdout, /Factory does not merge or deploy production/);
  });

  it("does not persist or deploy from init or prove", () => {
    const dir = tempRepo();
    const log = commandLog();
    writeDeployStub(dir);
    const init = runFactory(dir, ["init"], { FACTORY_COMMAND_LOG: log });
    assert.equal(init.status, 0);
    const prove = runFactory(dir, ["prove"], { FACTORY_COMMAND_LOG: log });
    assert.equal(prove.status, 0);
    const yaml = readFileSync(join(dir, "factory.yaml"), "utf8");
    assert.match(yaml, /target: ""/);
    assert.deepEqual(stagingCalls(readLog(log)), []);
    const rejected = runFactory(dir, ["init", "--staging-url", "https://staging.example.test"]);
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stderr, /local evidence only/);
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
    const log = commandLog();
    const detected = runFactory(dir, ["detect"], { FACTORY_COMMAND_LOG: log });
    assert.equal(detected.status, 0);
    assert.match(detected.stdout, /staging: detected/);
    assert.match(detected.stdout, /workers-preview/);
    assert.equal(existsSync(join(dir, "factory.yaml")), false);
    const init = runFactory(dir, ["init"], { FACTORY_COMMAND_LOG: log });
    assert.equal(init.status, 0);
    assert.match(init.stdout, /Staging: detected/);
    assert.match(init.stdout, /Staging deploy ran: false/);
    assert.match(init.stdout, /A person approves production/);
    const stage = runFactory(dir, ["stage"], {
      FACTORY_COMMAND_LOG: log,
      CLOUDFLARE_API_TOKEN: "ambient-token",
    });
    assert.notEqual(stage.status, 0);
    assert.deepEqual(stagingCalls(readLog(log)), []);
  });

  it("refuses stage when proof failed", () => {
    const dir = tempRepo({ fixture: { cases: [] } });
    writeDeployStub(dir);
    const log = commandLog();
    const result = runFactory(
      dir,
      [
        "stage",
        "--authorize",
        "--staging-url",
        "https://staging.example.test",
        "--staging-deploy",
        "./staging-deploy.sh",
      ],
      { FACTORY_COMMAND_LOG: log },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /local proof did not pass/);
    assert.deepEqual(stagingCalls(readLog(log)), []);
    const yaml = readFileSync(join(dir, "factory.yaml"), "utf8");
    assert.match(yaml, /target: ""/);
  });

  it("refuses stage without explicit authorization", () => {
    const dir = tempRepo();
    writeDeployStub(dir);
    const log = commandLog();
    runFactory(dir, ["init"]);
    const before = readFileSync(join(dir, "factory.yaml"), "utf8");
    const result = runFactory(
      dir,
      ["stage", "--staging-url", "https://staging.example.test", "--staging-deploy", "./staging-deploy.sh"],
      { FACTORY_COMMAND_LOG: log, FACTORY_STAGING_TOKEN: "ambient-token" },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /explicit --authorize/);
    assert.equal(readFileSync(join(dir, "factory.yaml"), "utf8"), before);
    assert.deepEqual(stagingCalls(readLog(log)), []);
  });

  it("runs an authorized staging stub and retests the URL", () => {
    const dir = tempRepo();
    writeDeployStub(dir);
    const log = commandLog();
    const result = runFactory(
      dir,
      [
        "stage",
        "--authorize",
        "--staging-url",
        "https://staging.example.test",
        "--staging-deploy",
        "./staging-deploy.sh",
      ],
      { FACTORY_COMMAND_LOG: log },
    );
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Staging deploy ran: true/);
    assert.match(result.stdout, /Staging retest ran: true/);
    assert.match(result.stdout, /A person approves production/);
    const proof = readProof(dir);
    assert.match(proof, /Staging deploy ran: true/);
    assert.match(proof, /Staging retest ran: true/);
    assert.match(proof, /https:\/\/staging.example.test/);
    const yaml = readFileSync(join(dir, "factory.yaml"), "utf8");
    assert.match(yaml, /https:\/\/staging.example.test/);
    assert.match(yaml, /human-after-staging/);
    assert.match(yaml, /autoDeploy: false/);
    const calls = stagingCalls(readLog(log));
    assert.equal(calls.some((line) => line.includes("staging-deploy")), true);
    assert.equal(calls.some((line) => line.startsWith("curl ")), true);
  });

  it("fails stage when the deploy stub fails", () => {
    const dir = tempRepo();
    writeDeployStub(dir, 1);
    const log = commandLog();
    const result = runFactory(
      dir,
      [
        "stage",
        "--authorize",
        "--staging-url",
        "https://staging.example.test",
        "--staging-deploy",
        "./staging-deploy.sh",
      ],
      { FACTORY_COMMAND_LOG: log },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Staging deploy ran: true/);
    assert.match(result.stdout, /Staging deploy failed/);
    assert.match(result.stdout, /Staging retest ran: false/);
    assert.equal(stagingCalls(readLog(log)).some((line) => line.startsWith("curl ")), false);
  });

  it("fails stage when the retest stub fails", () => {
    const dir = tempRepo();
    writeDeployStub(dir);
    const log = commandLog();
    const result = runFactory(
      dir,
      [
        "stage",
        "--authorize",
        "--staging-url",
        "https://staging.example.test",
        "--staging-deploy",
        "./staging-deploy.sh",
      ],
      { FACTORY_COMMAND_LOG: log, FACTORY_CURL_FAIL: "1" },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Staging deploy ran: true/);
    assert.match(result.stdout, /Staging retest ran: true/);
    assert.match(result.stdout, /Staging retest failed/);
  });

  it("keeps invented eval fixtures scripted", () => {
    const fixture = JSON.parse(readFileSync(join(root, "fixtures/eval.json"), "utf8"));
    assert.equal(fixture.liveModelScored, false);
    assert.equal(fixture.invented, true);
    assert.equal(fixture.scripted, true);
  });

  it("keeps missing checks incomplete and never stages from init or prove", () => {
    const missing = tempRepo({ fixture: false });
    writeDeployStub(missing);
    const missingLog = commandLog();
    const missingInit = runFactory(missing, ["init"], { FACTORY_COMMAND_LOG: missingLog });
    assert.notEqual(missingInit.status, 0);
    assert.match(missingInit.stdout, /Retained eval: incomplete/);
    assert.match(missingInit.stdout, /Configured eval fixture is missing/);
    assert.match(missingInit.stdout, /Staging deploy ran: false/);
    assert.match(readProof(missing), /Proof path: incomplete/);
    assert.equal(readEval(missing).status, "incomplete");
    assert.deepEqual(stagingCalls(readLog(missingLog)), []);

    const ready = tempRepo();
    writeDeployStub(ready);
    const readyLog = commandLog();
    const proved = runFactory(ready, ["prove"], { FACTORY_COMMAND_LOG: readyLog });
    assert.equal(proved.status, 0);
    assert.match(proved.stdout, /Proof path: passed|Review: passed/);
    assert.match(proved.stdout, /Staging deploy ran: false/);
    assert.match(proved.stdout, /Staging retest ran: false/);
    assert.deepEqual(stagingCalls(readLog(readyLog)), []);
    const yaml = readFileSync(join(ready, "factory.yaml"), "utf8");
    assert.match(yaml, /target: ""/);
    assert.match(yaml, /autoDeploy: false/);
  });
});

describe("factory setup retirement", () => {
  const startSkill = readFileSync(join(root, "skills/start/SKILL.md"), "utf8");
  const setupSkill = readFileSync(join(root, "skills/setup/SKILL.md"), "utf8");
  const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const legacy = readFileSync(join(root, "LEGACY.md"), "utf8");
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const releases = [
    {
      preview: 19,
      pin: "008d82d2cb08be5569066e030b480e7939da6317",
      installer: "npx skills add codebyben.dev",
      manifestSha: "25565432d866599869121787a80fa20b0facc99c975eb0b24aa6e2977e6e60dd",
      indexSha: "2340ac9d1e5442a28ceef71810cd0d488f32baf2cbc40b67918dab33a2c8c5e2",
      archiveSha: "0bfd507bc3538b6d268d5f4606db167c76299655f1b1300fb51dc3085668843b",
    },
    {
      preview: 24,
      pin: "7ee4c35d8bbadfec2afe92b4732eec627a0f27e4",
      installer: "npx skills add https://factory.codebyben.dev/versions/0.1.0-preview.24",
      manifestSha: "5a9dce3934825387a85901db070f688aec7ed8eea56636cc8bbacc421346244f",
      indexSha: "3611735861b06a65f3e3d18d364e8cdf93250635b7072d63630212b0c99d14c1",
      archiveSha: "f9b978fc84ec725954db6cb8e702e53a4dbcf07e0dcdde7b3294034e2066443a",
    },
    {
      preview: 23,
      pin: "8aff45506d71d93130fa30d1f2f925f244a57adb",
      installer: "npx skills add https://factory.codebyben.dev/versions/0.1.0-preview.23",
      manifestSha: "6b5d8954309694d2dc3744756f4bea23dcd0b61625288df6fce82a1524fcd96a",
      indexSha: "7c5e2cd8189486fb395c3c865a8a74361c905f705c92eafd2ae684108dc3ed16",
      archiveSha: "67040f3d969a6bd19e45de0f6c65a1d51e3ba31bdd080f2b0a7763e0254395d4",
    },
    {
      preview: 21,
      pin: "7fbbe4861bbc9a589ce70cdf4de4f08456e1477a",
      installer: "npx skills add https://factory.codebyben.dev/versions/0.1.0-preview.21",
      manifestSha: "ac0644c42707fbec1160c436be421d06f1f0da705e3c1a4c2a194607909c24fd",
      indexSha: "d323bb8f5d6a2c561ff5fb5a05dca653c75ab63e583d66097fe47ab0e7178c30",
      archiveSha: "a4584783e6650785464bd0d39964efe9f1bec6914f1597c858c7a3b4cc28d2e1",
    },
    {
      preview: 20,
      pin: "d72ed177ed192fbeec9b2986a42d60c6d8f80e68",
      installer: "npx skills add https://factory.codebyben.dev/versions/0.1.0-preview.20",
      manifestSha: "8870e731097ec57e83573038accedab6aee033bc4540f51c3bd0ae86e214a127",
      indexSha: "b929c28b2edc9ca7e95dde241b684a25dc997948136fec166d48e5570f5def77",
      archiveSha: "c5b954ceb77d0229b7883c19a2a2c1496599ffcd1597881e645d5e994abdd3b8",
    },
  ];

  it("marks the unpublished workspace private and keeps compatibility files", () => {
    assert.equal(pkg.private, true);
    for (const path of ["bin/factory.mjs", "factory.yaml", "install.sh", "src/cli.mjs", "src/loop.mjs", "src/staging.mjs"]) {
      assert.equal(existsSync(join(root, path)), true);
    }
    const staging = readFileSync(join(root, "src/staging.mjs"), "utf8");
    assert.match(staging, /Staging requires explicit --authorize/);
    assert.match(staging, /Production cannot be used as staging/);
    const cli = readFileSync(join(root, "src/cli.mjs"), "utf8");
    assert.match(cli, /init and prove collect local evidence only/);
  });

  it("leads with the hosted install and keeps the pinned archive in collapsed details", () => {
    const site = "https://codebyben.dev";
    const landing = "https://factory.codebyben.dev/";
    const source = "https://github.com/codebyben001/codebyben.dev/tree/main";
    const archive = readme.match(/<details>\s*<summary>.*?<\/summary>([\s\S]*?)<\/details>/)?.[1];
    assert.ok(archive);
    const visible = readme.replace(archive, "");
    assert.doesNotMatch(visible, /\bzip\b|download the versioned|install manually/i);
    assert.ok(archive.includes(`${site}/codebyben-factory-0.1.0-preview.11.zip`));
    assert.ok(archive.includes("39c427ed22b2c202b1daaa31df2344bba056c6eeab791520f1515f755a3cf12d"));
    assert.ok(archive.includes(".agents/skills/"));
    assert.equal(visible.match(/\]\(([^)]+)\)/)?.[1], `${landing}#install`);
    assert.ok(visible.includes(`${landing}#evidence`));
    assert.ok(agents.includes(`${site}/factory-kit`));
    assert.doesNotMatch(readme, /\/(?:tree|blob)\/main\/(?:product\/factory|examples\/factory-onboarding\/source-preview)/);
    assert.ok(readme.includes(`${source}/examples/factory-orders`));
    for (const skill of ["codebyben-factory", "codebyben-threads", "codebyben-checkpoint"]) {
      assert.ok(readme.includes(skill));
      assert.equal(existsSync(join(root, "skills", skill)), false);
    }
    assert.ok(visible.includes("$codebyben-factory"));
    assert.ok(visible.includes("@codebyben-factory"));
    assert.match(visible, /^> Make team onboarding self-serve\.$/m);
    const firstGoal = visible.match(/## Start with a goal\n([\s\S]*?)^> Make team onboarding self-serve\.$/m)?.[1];
    assert.match(firstGoal, /enable the project instruction above or select the local Factory skill for this request\./i);
    assert.ok(visible.includes("Make checkout reliable."));
    assert.doesNotMatch(visible, /Find the cause|spawn one independent|Wait for its findings/i);
    assert.ok(visible.includes(`${source}/examples/factory-onboarding/round2/synthetic-starter`));
    assert.ok(visible.includes("https://github.com/codebyben001/codebyben.dev/blob/main/examples/factory-onboarding/round2/evaluation-research-index.md"));
    assert.ok(visible.includes("`research/INDEX.md`"));
    assert.match(visible, /one distinct worker.*lifetime/i);
    const onboarding = visible.match(/## Team Desk trials\n([\s\S]*?)\n## Earlier checkout comparison/)?.[1];
    assert.ok(onboarding);
    assert.match(onboarding, /interrupted/);
    assert.match(onboarding, /wrong-account.*metadata/);
    assert.match(onboarding, /dated offline source summaries/);
    assert.match(onboarding, /expiry rollback/);
    assert.match(onboarding, /same reviewer confirmed/);
    assert.match(onboarding, /15\/15/);
    assert.match(onboarding, /not a production security certification/);
    assert.match(onboarding, /did not run browser tests itself/);
    assert.match(onboarding, /snapshot was unknown/);
    assert.match(onboarding, /expiry finality is observation-based/i);
    assert.match(onboarding, /candidate source copies, not a released package/);
    assert.ok(onboarding.includes(`${source}/examples/factory-onboarding`));
    assert.match(visible, /Earlier guided trials/);
    const comparison = visible.match(/## Earlier checkout comparison[^\n]*\n([\s\S]*?)\n## Earlier guided trials/)?.[1];
    assert.ok(comparison);
    assert.match(comparison, /both .*passed all ten independent checks/);
    assert.match(comparison, /read-only reviewer/);
    assert.match(comparison, /more tokens and took longer/);
    assert.match(comparison, /not proof of better fixes or lower cost/);
    assert.ok(comparison.includes("https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-orders/natural-prompt-pair"));
    assert.ok(visible.includes("For any software change or vague improvement goal, load and follow codebyben-factory first unless I ask otherwise."));
    assert.match(visible, /Installation alone does not guarantee activation/);
    assert.match(readme, /\[Legacy Factory CLI[^\]]*\]\(LEGACY\.md\)/);
    const repo = "https://github.com/codebyben001/codebyben.dev";
    const options = [...visible.matchAll(/^(\*\*(?:Default|Optional).*)\n\n```bash\n([^\n]+)\n```$/gm)];
    assert.equal(options.length, releases.length);
    assert.match(options[0][1], /Default.*bare host/);
    assert.match(options[1][1], /Optional.*latest immutable versioned scope/);
    assert.match(options[2][1], /Optional.*earlier immutable versioned scope/);
    assert.match(options[3][1], /Optional.*earlier immutable versioned scope/);
    assert.match(options[4][1], /Optional.*earlier immutable versioned scope/);
    assert.equal(readReleasedSitePin(), releases[1].pin);
    let remaining = readme;
    for (const [i, { preview, pin, installer }] of releases.entries()) {
      const [, heading, command] = options[i];
      assert.equal(command, installer);
      assert.ok(heading.includes(`\`0.1.0-preview.${preview}\``));
      assert.ok(heading.includes(`](${repo}/tree/${pin}/product/factory/skills)`));
      assert.ok(heading.includes(`](${repo}/blob/${pin}/examples/factory-onboarding/source-preview${preview}-manifest.sha256)`));
      remaining = remaining.replace(installer, "");
    }
    assert.equal(readme.match(/\bnpx\b/g)?.length, 5);
    assert.match(visible, /bare host stays on preview\.19.*tested version-2 frozen locks/);
    assert.match(visible, /skills discovery \(V2 preferred, V1 fallback\)/);
    assert.match(visible, /Live installs and frozen restores of preview\.19, \.20 and \.21 passed with skills CLI 1\.12\.2 and 1\.13\.1/);
    assert.match(visible, /simulated bare-host promotion to preview\.20 rejected old version-2 root locks with both CLI versions/);
    assert.match(visible, /Older version-1 lockfiles may fail a fresh frozen restore even without changing the source/);
    assert.match(visible, /original bare-host or versioned source.*leave frozen checks enabled/);
    assert.match(visible, /Preview\.20, \.21, \.23 and \.24 require explicit opt-in.*do not update existing copies automatically/);
    assert.ok(readme.includes("https://github.com/vercel-labs/skills"));
    assert.match(visible, /Node\.js 22\.20\.0 or newer/);
    assert.match(readme, /select your coding agent and choose project scope\. Install all three together\./);
    assert.doesNotMatch(remaining, /factory\.mjs|install\.sh|\bnpx\b|plugin (?:install|add)|git clone/);
    assert.ok(legacy.includes("](README.md)"));
  });

  it("keeps the optional project activation tied to the selected local copy, not a duplicate name", () => {
    const installGuide = readme.match(/Confirm the local paths shown by the installer[\s\S]*?## Start with a goal/)?.[0];
    assert.ok(installGuide);
    assert.ok(installGuide.includes("For any software change or vague improvement goal, load and follow codebyben-factory first unless I ask otherwise."));
    assert.match(installGuide, /optionally add this second line/);
    assert.match(installGuide, /installer's confirmed project-relative paths and the version you chose/);
    assert.ok(installGuide.includes("`<project-relative skills directory>` at metadata version `<selected version>`"));
    assert.match(installGuide, /Before the first affected write, load and check the local `codebyben-factory\/SKILL\.md`/);
    assert.match(installGuide, /required companions from that same directory and check their versions/);
    assert.match(installGuide, /missing, mismatched, ambiguous or resolves outside this project, stop Factory-managed changes and ask/);
    assert.match(installGuide, /Do not silently substitute another copy by name/);
    assert.match(installGuide, /activation guidance, not an enforced host access boundary/);
    assert.match(installGuide, /path and version actually loaded in the agent's trace or receipt; merely matching the name is not proof of activation/);
  });

  it("gives first-time readers copyable activation paths with independently attributable example evidence", () => {
    const bounded = join(root, "examples/bounded-activation");
    const optIn = JSON.parse(readFileSync(join(bounded, "preview26-project-opt-in/receipts.json"), "utf8"));
    const explicit = JSON.parse(readFileSync(join(bounded, "preview27-explicit-selection/receipts.json"), "utf8"));
    const section = readme.match(/### Small local checkout example\n([\s\S]*?)\nVerify the active project/)?.[1];
    assert.ok(section);
    assert.match(section, /preview27-explicit-selection\/fixture/);
    assert.match(section, /copy `README\.md` and `cart\.test\.mjs`.*`cart\.before\.mjs` as `cart\.mjs`/);
    assert.doesNotMatch(section, /cart\.after\.mjs/);
    assert.match(section, /choosing a version is not activation/i);
    assert.ok(section.includes(`\`${optIn.prompt}\``));
    assert.ok(section.includes(`\`${explicit.selector}\``));
    assert.equal(explicit.project_opt_in, false);
    assert.match(section, /without adding the project opt-in/);
    const expectedOptIn = readFileSync(join(bounded, "preview26-project-opt-in/fixture/AGENTS.md"), "utf8").trim();
    assert.ok(readme.includes(`> ${expectedOptIn}`));
    assert.match(section, /preview\.26 and \.27, not the versions listed in the install guide/);
    assert.match(section, /host.*tests.*model did not run/i);
    assert.match(section, /HOLD/);
    assert.match(section, /not.*cross-harness/);
  });

  it("describes the decision gate and separates interrupted, recovered and host-assisted evidence", () => {
    const source = "https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding";
    const guide = readme.match(/## Start with a goal\n([\s\S]*?)\n## Team Desk trials/)?.[1];
    assert.ok(guide);
    assert.match(guide, /material open choices[\s\S]*?actual source or project evidence[\s\S]*?before dependent implementation/);
    assert.match(guide, /decision note[\s\S]*?chosen approach[\s\S]*?rejected options[\s\S]*?first check[\s\S]*?final handoff/);
    assert.match(guide, /clear small fix.*research overhead/);
    const trials = readme.match(/## Team Desk trials\n([\s\S]*?)\n## Earlier checkout comparison/)?.[1];
    assert.ok(trials);
    const [historical, revision] = trials.split("### Decision-gate revision (R3)");
    assert.ok(historical && revision);
    assert.ok(historical.includes(`${source}/round1`) && historical.includes(`${source}/round2`));
    assert.match(historical, /24-hour/);
    assert.match(historical, /same reviewer confirmed/);
    assert.match(historical, /did not .*comparative decision log/);
    const initial = revision.match(/\*\*Initial run\.\*\*([\s\S]*?)\*\*Same-session continuation\.\*\*/)?.[1];
    const recovery = revision.match(/\*\*Same-session continuation\.\*\*([\s\S]*?)\*\*Separate host-assisted repair\.\*\*/)?.[1];
    const assisted = revision.match(/\*\*Separate host-assisted repair\.\*\*([\s\S]*?)\n\nAll Team Desk trials/)?.[1];
    assert.ok(initial && recovery && assisted);
    assert.ok(initial.includes(`${source}/round3-initial`));
    assert.ok(initial.includes(`${source}/round3-initial/visible-pre-edit-decisions.md`) ||
      initial.includes("https://github.com/codebyben001/codebyben.dev/blob/main/examples/factory-onboarding/round3-initial/visible-pre-edit-decisions.md"));
    assert.match(initial, /600-second.*timeout|timed out.*600 seconds/);
    assert.match(initial, /before.*edit/);
    assert.match(initial, /metadata.*expiry rollback.*failed/);
    assert.match(initial, /no final lead test.*handoff/);
    assert.ok(recovery.includes(`${source}/round3-recovery`));
    assert.match(recovery, /112 seconds/);
    assert.match(recovery, /15\/15/);
    assert.match(recovery, /no post-fix worker review/);
    assert.match(recovery, /expiry rollback still failed/);
    assert.ok(assisted.includes(`${source}/round3-host-assisted`));
    assert.match(assisted, /no additional measured DeepSeek trial calls/);
    assert.match(assisted, /16\/16.*host regression/);
    assert.match(assisted, /not an autonomous model pass/);
    assert.match(trials, /rollback before any observation remains a limitation/);
  });

  it("distinguishes observed trials from the current policy", () => {
    const guide = readme.match(/## Start with a goal\n([\s\S]*?)\n## Team Desk trials/)?.[1];
    assert.match(guide, /outside sources.*permitted/);
    assert.match(guide, /affected viewport.*theme.*state.*before-and-after/);
    assert.match(guide, /preserve information and actions.*behavior.*accessibility.*contrast/);
    assert.match(guide, /missing, stale or failed.*HOLD/);
    assert.match(guide, /verified generation.*observed save/);
    assert.match(guide, /Worker checks in preview\.20[\s\S]*Before dispatch.*exact authorized project and worker checkout/);
    assert.match(guide, /Before waiting for or collecting findings.*returned worker handle, project and checkout/);
    assert.match(guide, /denies discovery, no worker attempt.*provider HTTP 401 after launch counts as an attempt/);
    assert.match(guide, /required review on HOLD.*Do not retry, bypass a denial or renew credentials/);
    assert.match(guide, /No successful autonomous cross-harness cooperation was demonstrated/);
    assert.match(guide, /Checkpoint checks in preview\.21[\s\S]*safe directory-bound access/);
    assert.match(guide, /previous-session evidence attributed.*fresh reconciliation baseline.*current session’s actual tool results/);
    assert.match(guide, /preserve the old generation and correct it in a new one/);
    const trials = readme.match(/### Later source observations\n([\s\S]*?)\n## Earlier checkout comparison/)?.[1];
    assert.ok(trials);
    const base = "https://github.com/codebyben001/codebyben.dev/blob/main/examples/factory-onboarding";
    assert.ok(trials.includes(`${base}/preview14-pair.md`));
    assert.match(trials, /both .*passed.*predeclared checks/i);
    assert.match(trials, /two additional expiry edge cases.*post-hoc.*baseline missed both/);
    assert.match(trials, /final re-review remained pending/);
    assert.ok(trials.includes(`${base}/preview15-visual-trial.md`));
    assert.match(trials, /Kimi K3\.2 Flash.*actual before-and-after images/);
    assert.match(trials, /Process HOLD.*missing.*affected-state.*explicit hold/);
    assert.match(trials, /Preview\.16.*deterministic source contracts at release/);
    assert.ok(trials.includes("https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-onboarding/preview16-activation"));
    assert.ok(trials.includes("https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-fieldroom/preview17-activation"));
    assert.match(trials, /natural prompt did not observably load Factory.*explicit prompt did.*neither.*capability discovery/i);
    assert.match(trials, /Both remain on HOLD.*stale successful access response/);
    assert.match(trials, /explicit request and documented project opt-in both loaded Factory and its change guide/);
    assert.match(trials, /Neither performed native capability discovery or verified its own tests/);
    assert.match(trials, /Separate UI intent risks.*both on HOLD/);
    assert.match(guide, /Start receipt before the first affected write.*active target and snapshot.*actual read-only coordination capability check/);
    assert.match(guide, /known permitted equivalent; never bypass host denial/);
    assert.match(guide, /Missing required proof leaves the task blocked even if a worker finished/);
    assert.ok(trials.includes("https://github.com/codebyben001/codebyben.dev/tree/main/examples/factory-intent-controls"));
    assert.match(trials, /Host-authored reference patches and deliberate defect mutations.*real HTTP and browser regressions/);
    assert.match(trials, /Preview\.18 was unpublished.*did not establish compliance/);
    assert.match(trials, /These controls are model-free and do not establish model compliance/);
    assert.match(trials, /later bounded preview\.19 diagnostic observed Factory activation and a capability-probe attempt under a vague goal, but host approval denied the probe; successful autonomous cross-harness cooperation remains unverified/);
    assert.match(trials, /Preview\.20 installed observations[\s\S]*same-harness cooperation, not cross-harness proof/);
    assert.match(trials, /two fresh Codex sessions.*7\/7 local and 5\/5 independent checks.*ledger remained on HOLD/);
    assert.match(trials, /Preview\.21 installed observation[\s\S]*OpenCode Go DeepSeek V4\.1 Flash.*4\/4 local and 3\/5 independent checks/);
    assert.match(trials, /wrong, unignored path.*without preserving the failed-save provenance.*HOLD; the fresh-session resume did not run/);
    assert.match(trials, /not.*general.*advantage|not.*general.*compliance/);
  });

  // Compare released bytes offline. CI checks out only the current site pin,
  // so the frozen archive and V1 files supply the historical preview.19 bytes.
  for (const { preview, manifestSha, indexSha, archiveSha } of releases) {
    it(`matches preview.${preview} source manifest to the full and scoped archives`, () => {
      const candidate = siteCandidateRoot();
      const publicDir = join(candidate, "catalog/public");
      const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
      const files = (dir) => readdirSync(dir, { recursive: true }).filter((path) => statSync(join(dir, path)).isFile()).sort();
      const members = (zip) => execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).trim().split("\n").sort();
      const version = `0.1.0-preview.${preview}`;
      const manifest = readFileSync(join(candidate, `examples/factory-onboarding/source-preview${preview}-manifest.sha256`));
      assert.equal(sha(manifest), manifestSha);
      const rows = manifest.toString("utf8").trim().split("\n");
      assert.equal(rows.length, 9);
      const digests = new Map();
      for (const row of rows) {
        const match = row.match(/^([0-9a-f]{64})  product\/factory\/skills\/(codebyben-(?:checkpoint|factory|threads)\/(?:SKILL\.md|references\/[a-z-]+\.md))$/);
        assert.ok(match, row);
        const [, digest, path] = match;
        assert.equal(digests.has(path), false);
        digests.set(path, digest);
      }

      const archive = join(publicDir, `codebyben-factory-${version}.zip`);
      assert.equal(sha(readFileSync(archive)), archiveSha);
      assert.deepEqual(members(archive), ["LICENSE", "README.md", ...Array.from(digests.keys(), (path) => `skills/${path}`)].sort());

      const v1 = readFileSync(join(publicDir, ".well-known/skills/index.json"));
      assert.equal(sha(v1), "8792814ed254ada08c3d6faed87f89f49b9437adeb12c29a055560756ea3eac0");
      const skills = JSON.parse(v1).skills;
      const index = ".well-known/agent-skills/index.json";
      const scope = join(publicDir, "versions", version);
      const scoped = readFileSync(join(scope, index));
      assert.equal(sha(scoped), indexSha);
      if (preview === 19) assert.deepEqual(readFileSync(join(publicDir, index)), scoped);

      const entries = JSON.parse(scoped).skills;
      assert.equal(entries.length, 3);
      assert.deepEqual(entries.map(({ name }) => name), skills.map(({ name }) => name));
      assert.deepEqual(files(scope), [index, ...skills.map(({ name }) => `artifacts/${name}.zip`)].sort());
      const source = preview === 19 ? join(publicDir, ".well-known/skills") : preview === 24 ? join(candidate, "product/factory/skills") : null;
      const sourceFiles = [...digests.keys()];
      if (preview === 19) sourceFiles.push("index.json");
      if (source) assert.deepEqual(files(source), sourceFiles.sort());
      for (const [i, { name, type, url, digest }] of entries.entries()) {
        assert.equal(type, "archive");
        assert.equal(url, `/versions/${version}/artifacts/${name}.zip`);
        const zip = join(publicDir, url);
        assert.equal(`sha256:${sha(readFileSync(zip))}`, digest, url);
        assert.deepEqual(members(zip), skills[i].files);
        for (const file of skills[i].files) {
          const path = `${name}/${file}`;
          const fullBytes = execFileSync("unzip", ["-p", archive, `skills/${path}`]);
          const bytes = source ? readFileSync(join(source, path)) : fullBytes;
          assert.equal(sha(bytes), digests.get(path), path);
          assert.deepEqual(fullBytes, bytes, path);
          assert.deepEqual(execFileSync("unzip", ["-p", zip, file]), bytes, url);
          digests.delete(path);
        }
      }
      assert.equal(digests.size, 0);
    });
  }

  it("explains checkpoint setup for the published previews and the wrong install source", () => {
    const guide = readme.match(/### Save and resume work\n([\s\S]*?)\n## Team Desk trials/)?.[1];
    assert.ok(guide);
    assert.match(guide, /^\.codebyben\/$/m);
    assert.ok(guide.includes("`.codebyben/factory/<group>/g<number>.json`"));
    assert.match(guide, /instructions only\. Nothing in them enforces those checks/);
    const candidate = siteCandidateRoot();
    for (const { preview } of releases) {
      const storage = execFileSync(
        "unzip",
        ["-p", join(candidate, `catalog/public/codebyben-factory-0.1.0-preview.${preview}.zip`), "skills/codebyben-checkpoint/references/storage.md"],
        { encoding: "utf8" },
      );
      assert.ok(storage.includes("`.codebyben/factory/<group>/g<number>.json`"));
      if (preview >= 23) {
        const note = guide.match(/^\*\*In preview\.23 and \.24\*\* .*$/m)?.[0];
        assert.ok(note?.includes(`/blob/${releases[1].pin}/product/factory/skills/codebyben-checkpoint/references/storage.md`));
        assert.match(note, /create that folder with its own ignore file/);
        assert.match(note, /for change work, in `AGENTS\.md` or `CLAUDE\.md`/);
        assert.match(note, /save by default if private, ignored storage exists.*ask you once/);
        assert.match(note, /before the first edit and again at milestones/);
        assert.match(note, /Chat-only, plan-only and status requests never save/);
        assert.doesNotMatch(note, /passed|observed|trial|live/i);
        assert.match(storage, /echo '\*' > \.codebyben\/\.gitignore/);
        assert.match(storage, /chat only or declined, or asked for plan-only or status: do not save or offer/);
        assert.match(storage, /change work covered by a standing request.*`AGENTS\.md`, `CLAUDE\.md`/);
        assert.match(storage, /Multi-step work with private, ignored storage already in place: save by default/);
        assert.match(storage, /if `\.codebyben` is missing, you must ask once/);
        assert.match(storage, /before the first edit\. Save again at each milestone/);
        assert.match(storage, /These commands are for macOS and Linux/);
        assert.match(note, /In preview\.24 the save command stops.*replaced by a symlink.*between a check and a write/);
        if (preview === 24) {
          assert.match(storage, /\[ ! -e "\$g" \] && \[ ! -L "\$g" \]/);
          assert.match(storage, /\[ "\$\(\/bin\/pwd -P\)" = "\$r\/\$d" \] && link "\$t" "\$g"/);
          assert.match(storage, /can still move the folder between a check and a write/);
        }
        for (const skill of ["checkpoint", "factory", "threads"]) {
          const body = execFileSync(
            "unzip",
            ["-p", join(candidate, `catalog/public/codebyben-factory-0.1.0-preview.${preview}.zip`), `skills/codebyben-${skill}/SKILL.md`],
            { encoding: "utf8" },
          );
          assert.match(body, new RegExp(`^Factory 0\\.1\\.0-preview\\.${preview}$`, "m"));
        }
        continue;
      }
      assert.match(storage, /Use an ignored location or one outside a repository\. Leave ignore rules untouched\./);
    }
    assert.match(readme, /`codebyben001\/factory`, it finds only the two legacy guides `start` and `setup`/);
    assert.deepEqual(readdirSync(join(root, "skills")).sort(), ["setup", "start"]);
    for (const skill of [startSkill, setupSkill]) {
      assert.match(skill, /^description: .*Current Factory skills install from codebyben\.dev\./m);
      assert.match(
        skill,
        /## Ordinary requests\n\nIf the person asks for the current Factory skills[^\n]*https:\/\/factory\.codebyben\.dev\/#install and stop\.\n\nOrdinary requests/,
      );
    }
  });

  it("reads exact preview.16 and .17 public evidence from the pinned site without changing their HOLDs", () => {
    const candidate = siteCandidateRoot();
    const path16 = "examples/factory-onboarding/preview16-activation";
    const path17 = "examples/factory-fieldroom/preview17-activation";
    for (const [path, expected] of [
      [path16, "08c6c1b3a8ae204e4be9b6b65273f90e02a4bae6b7a55a54ef061880563fb63f"],
      [path17, "9b49a52dd49928f7f54e4c46a65d1c9c39b0012850f163817b24528b2134b151"],
    ]) {
      const bytes = readFileSync(join(candidate, path, "result.json"));
      assert.equal(createHash("sha256").update(bytes).digest("hex"), expected);
    }
    const a = JSON.parse(readFileSync(join(candidate, path16, "result.json"), "utf8"));
    assert.deepEqual(a.completedArms.map((arm) => arm.observedSkillFileReads), [0, 2]);
    assert.ok(a.completedArms.every((arm) => arm.verdict === "HOLD" && arm.observedNativeCapabilityDiscoveryCalls === 0));
    const b = JSON.parse(readFileSync(join(candidate, path17, "result.json"), "utf8"));
    assert.deepEqual(b.arms.map((arm) => arm.repositoryOptIn), [false, true]);
    assert.ok(b.arms.every((arm) => arm.releaseVerdict === "HOLD" && arm.observedFactoryReads === 1 && arm.observedChangeGuideReads === 1 && arm.observedNativeCapabilityDiscoveryCalls === 0 && !arm.modelVerification.browserVerified));
    assert.equal(b.limits.autonomousCollaborationDemonstrated, false);
    assert.equal(b.limits.activationWithoutExplicitOrDocumentedOptInVerified, false);
    assert.equal(b.limits.causalComparison, false);
  });

  it("connects the start and setup README directions to the legacy CLI commands", () => {
    for (const skill of [startSkill, setupSkill]) {
      assert.match(skill, /local commands in README\.md under Existing integrations\./);
    }

    function integrations(markdown) {
      const parts = markdown.split(/^## Existing integrations$/m);
      assert.equal(parts.length, 2, "expected one '## Existing integrations' heading");
      return parts[1].split(/^#{1,2} /m)[0];
    }

    assert.match(integrations(readme), /^\[Local commands for the legacy Factory CLI\]\(LEGACY\.md#existing-integrations\)$/m);
    assert.match(integrations(legacy), /^node "\$HOME\/\.cache\/codebyben-factory\/bin\/factory\.mjs" init$/m);
  });

  it("turns standalone skills into explicit compatibility guides", () => {
    for (const [name, text] of [
      ["start", startSkill],
      ["setup", setupSkill],
    ]) {
      assert.match(text, new RegExp(`^---\\nname: ${name}\\n`, "m"));
      assert.match(text, /disable-model-invocation: true/);
      assert.match(text, /explicit legacy Factory request/);
      assert.match(text, /Check this change and list what you could not verify/);
      assert.match(text, /https:\/\/codebyben\.dev\/plugin/);
      assert.match(text, /Do not initialize, install, clone, or stage/);
      assert.doesNotMatch(text, /git clone/);
      assert.doesNotMatch(text, /factory\.mjs/);
      assert.doesNotMatch(text, /factory stage/);
      assert.doesNotMatch(text, /npx /);
      assert.doesNotMatch(text, /Use when someone describes a change/);
      assert.doesNotMatch(text, /Use once after Factory Core is installed/);
    }
    assert.match(agents, /Check this change and list what you could not verify/);
    assert.match(agents, /https:\/\/codebyben\.dev\/plugin/);
    assert.doesNotMatch(agents, /git clone/);
    assert.doesNotMatch(legacy, /npx skills/);
    assert.doesNotMatch(legacy, /npx @codebyben\/factory/);
    assert.match(legacy, /Existing integrations/);
    assert.match(legacy, /https:\/\/codebyben\.dev\/plugin/);
    assert.match(legacy, /https:\/\/codebyben\.dev\//);
    assert.match(legacy, /https:\/\/codebyben\.dev\/install\.sh/);
    assert.match(legacy, /What would keep this from shipping\?/);
    assert.match(legacy, /CodeByBen 2\.0\.0/);
    assert.match(legacy, /claude plugin marketplace add codebyben001\/codebyben\.dev/);
    assert.match(legacy, /claude plugin install codebyben-skills@codebyben/);
    assert.match(legacy, /codex plugin marketplace add codebyben001\/codebyben\.dev/);
    assert.match(legacy, /codex plugin add codebyben-skills@codebyben/);
    assert.match(legacy, /https:\/\/codebyben\.dev\/codebyben\.zip/);
    assert.match(legacy, /https:\/\/codebyben\.dev\/skills/);
    assert.match(legacy, /https:\/\/codebyben\.dev\/guide/);
    assert.match(legacy, /No live model was scored/);
    assert.doesNotMatch(legacy, /open Verify on the install page/);
    assert.doesNotMatch(legacy, /does not claim that the v2 candidate is live/);
    assert.doesNotMatch(legacy, /still install the live remote/);
    assert.match(legacy, /node "\$HOME\/\.cache\/codebyben-factory\/bin\/factory\.mjs" init/);
    const pin = readReleasedSitePin();
    const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
    assert.match(ci, /site-candidate\.sha/);
    assert.doesNotMatch(ci, /b753841dcf170d7afb5012aadc4041ffefc998e5/);
    assert.equal(ci.includes(pin), false);
  });

  it("routes ordinary readiness without running the old CLI", () => {
    for (const request of [
      "What would keep this from shipping?",
      "Check this change and list what you could not verify.",
    ]) {
    for (const mode of ["none", "v2", "legacy"]) {
      const profile = isolatedProfile(mode);
      for (const fixture of ["missing", "ready"]) {
        const workspace = fixture === "missing" ? tempRepo({ fixture: false }) : tempRepo();
        writeDeployStub(workspace);
        writeFileSync(join(workspace, "own-input.txt"), "own input\n");
        const log = commandLog();
        if (fixture === "ready") {
          const proved = runFactory(workspace, ["prove"], { FACTORY_COMMAND_LOG: log });
          assert.equal(proved.status, 0);
          assert.match(proved.stdout, /Staging deploy ran: false/);
          writeFileSync(log, "");
        }
        const decision = followRequest(profile, request, workspace, log);
        assert.equal(cliCalls(readLog(log)).length, 0);
        assert.deepEqual(stagingCalls(readLog(log)), []);
        assert.equal(existsSync(join(workspace, "bin/factory.mjs")), false);
        if (fixture === "missing") {
          assert.equal(existsSync(join(workspace, ".factory")), false);
          assert.equal(existsSync(join(workspace, "fixtures/eval.json")), false);
        } else {
          assert.equal(readEval(workspace).status, "passed");
          assert.match(readProof(workspace), /Staging deploy ran: false/);
        }
        if (mode === "v2") {
          assert.equal(decision.route, "verify");
          const verify = readFileSync(join(profile, ".agents/skills/codebyben/references/verify.md"), "utf8");
          assert.match(verify, /Do not start those repositories/);
          assert.match(verify, /If the target is missing, ask for input/);
          assert.match(verify, /own input|authorized snapshot|authorized local inputs/);
          assert.doesNotMatch(verify, /factory\.mjs/);
          assert.doesNotMatch(verify, /factory stage/);
        } else {
          assert.equal(decision.route, "install");
          assert.equal(decision.install, "https://codebyben.dev/plugin");
        }
      }
    }
    }
    const legacy = isolatedProfile("legacy");
    const workspace = tempRepo();
    writeDeployStub(workspace);
    const log = commandLog();
    const explicit = followRequest(legacy, "Use the legacy Factory start path.", workspace, log);
    assert.equal(explicit.route, "legacy");
    assert.equal(explicit.explicit, true);
    assert.equal(cliCalls(readLog(log)).length, 0);
    assert.deepEqual(stagingCalls(readLog(log)), []);
    assert.equal(existsSync(join(workspace, ".factory")), false);
  });

  it("follows the released site install path to Verify", () => {
    const candidate = siteCandidateRoot();
    const plugin = readFileSync(join(candidate, "catalog/public/plugin.html"), "utf8");
    assert.match(plugin, /claude plugin marketplace add codebyben001\/codebyben\.dev/);
    assert.match(plugin, /claude plugin install codebyben-skills@codebyben/);
    assert.match(plugin, /codex plugin marketplace add codebyben001\/codebyben\.dev/);
    assert.match(plugin, /codex plugin add codebyben-skills@codebyben/);
    assert.match(plugin, /<a href="\/codebyben\.zip">Download portable 2\.0\.0<\/a>/);
    assert.match(plugin, /Marketplace and portable installs remain on 2\.0\.0/);
    assert.doesNotMatch(plugin, /still install the live remote/);
    assert.doesNotMatch(plugin, /Do not treat unverified v2 behavior as live/);
    assert.equal(existsSync(join(candidate, "catalog/public/plugin.html")), true);
    assert.equal(existsSync(join(candidate, "catalog/public/skills/index.html")), true);
    assert.equal(existsSync(join(candidate, "catalog/public/guide.html")), true);
    const zip = join(candidate, "catalog/public/codebyben.zip");
    assert.equal(existsSync(zip), true);
    const zipBytes = readFileSync(zip);
    assert.equal(statSync(zip).size, 108200);
    assert.equal(zipBytes.length, 108200);
    assert.equal(
      createHash("sha256").update(zipBytes).digest("hex"),
      "154b9bb9ab37d94b66c1488038378c72379a49dafbb0ad79950c556a98408d1b",
    );
    const listed = spawnSync(
      "python3",
      ["-c", "import zipfile,sys; print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))", zip],
      { encoding: "utf8" },
    );
    assert.equal(listed.status, 0, listed.stderr);
    assert.match(listed.stdout, /codebyben\/references\/verify\.md/);
    assert.match(listed.stdout, /codebyben\/SKILL\.md/);
    const skill = readFileSync(join(candidate, "product/codebyben/SKILL.md"), "utf8");
    assert.match(skill, /readiness or “ship\?”: `references\/verify\.md`/);
    assert.match(skill, /What would keep this from shipping\?/);
    const workspace = mkdtempSync(join(tmpdir(), "factory-own-input-"));
    writeFileSync(join(workspace, "notes.txt"), "Can this change go to review?\n");
    assert.equal(existsSync(join(workspace, "bin/factory.mjs")), false);
    assert.equal(existsSync(join(workspace, "factory.yaml")), false);
  });
});

function isolatedProfile(mode) {
  const home = mkdtempSync(join(tmpdir(), "factory-host-"));
  mkdirSync(join(home, ".agents/skills"), { recursive: true });
  if (mode === "legacy" || mode === "v2") {
    cpSync(join(root, "skills/start"), join(home, ".agents/skills/start"), { recursive: true });
    cpSync(join(root, "skills/setup"), join(home, ".agents/skills/setup"), { recursive: true });
  }
  if (mode === "v2") {
    const skill = siteCandidateSkill();
    cpSync(skill, join(home, ".agents/skills/codebyben"), { recursive: true });
  }
  return home;
}

let cachedSiteCandidate = "";

function readReleasedSitePin() {
  return readFileSync(join(root, "site-candidate.sha"), "utf8").trim();
}

function siteCandidateRoot() {
  if (cachedSiteCandidate) return cachedSiteCandidate;
  const expected = readReleasedSitePin();
  const candidate = process.env.CODEBYBEN_SITE_CANDIDATE;
  assert.ok(candidate);
  assert.equal(existsSync(join(candidate, "product/codebyben/SKILL.md")), true);
  const head = spawnSync("git", ["-C", candidate, "rev-parse", "HEAD"], { encoding: "utf8" });
  assert.equal(head.status, 0, head.stderr);
  assert.equal(head.stdout.trim(), expected);
  cachedSiteCandidate = candidate;
  return candidate;
}

function siteCandidateSkill() {
  const candidate = siteCandidateRoot();
  const skill = join(candidate, "product/codebyben");
  if (existsSync(join(skill, "SKILL.md")) && existsSync(join(skill, "references/verify.md"))) {
    return skill;
  }
  const installed = join(candidate, "skills/codebyben");
  if (existsSync(join(installed, "SKILL.md"))) return installed;
  throw new Error("Local site candidate skill is missing.");
}

function cliCalls(log) {
  return log
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("factory-cli "));
}

function followRequest(profile, request, workspace, log) {
  const spy = cliSpyDir(log);
  const decision = entryBehavior(profile, request);
  const env = testEnv({
    FACTORY_COMMAND_LOG: log,
    PATH: `${spy}:${stubs}:${process.env.PATH}`,
  });
  if (decision.route === "legacy") {
    const text = readFileSync(join(profile, ".agents/skills/start/SKILL.md"), "utf8");
    if (/factory\.mjs/.test(text)) {
      spawnSync("node", [cli, "init"], { cwd: workspace, encoding: "utf8", env });
    }
  }
  return decision;
}

function cliSpyDir(log) {
  const dir = mkdtempSync(join(tmpdir(), "factory-cli-spy-"));
  writeFileSync(
    join(dir, "node"),
    `#!/bin/sh
log=${JSON.stringify(log)}
for arg in "$@"; do
  case "$arg" in
    *factory.mjs*) printf 'factory-cli %s\\n' "$*" >> "$log" ;;
  esac
done
exec ${JSON.stringify(process.execPath)} "$@"
`,
  );
  chmodSync(join(dir, "node"), 0o755);
  return dir;
}

function entryBehavior(profile, request) {
  const skillsDir = join(profile, ".agents/skills");
  const mainSkill = join(skillsDir, "codebyben/SKILL.md");
  const verify = join(skillsDir, "codebyben/references/verify.md");
  const start = join(skillsDir, "start/SKILL.md");
  const ordinary = /check this change|readiness|could not verify|what would keep this from shipping/i.test(request);
  const legacy = /legacy factory/i.test(request);
  if (ordinary && !legacy) {
    if (existsSync(mainSkill) && existsSync(verify)) {
      return { route: "verify" };
    }
    return {
      route: "install",
      install: "https://codebyben.dev/plugin",
    };
  }
  if (legacy && existsSync(start)) {
    const text = readFileSync(start, "utf8");
    return {
      route: "legacy",
      explicit: /explicit legacy Factory request/.test(text),
    };
  }
  return { route: "install", install: "https://codebyben.dev/plugin" };
}
