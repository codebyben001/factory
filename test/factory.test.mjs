import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(root, "bin/factory.mjs");

function tempRepo() {
  const dir = mkdtempSync(join(tmpdir(), "factory-"));
  spawnSync("git", ["init"], { cwd: dir });
  spawnSync("git", ["config", "user.email", "factory@example.test"], { cwd: dir });
  spawnSync("git", ["config", "user.name", "Factory"], { cwd: dir });
  writeFileSync(join(dir, "README.md"), "demo\n");
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({ name: "demo", scripts: { typecheck: 'node -e "process.exit(0)"' } }),
  );
  spawnSync("git", ["add", "."], { cwd: dir });
  spawnSync("git", ["commit", "-m", "init"], { cwd: dir });
  writeFileSync(join(dir, "change.txt"), "changed\n");
  return dir;
}

function runFactory(cwd, args) {
  return spawnSync("node", [cli, ...args], {
    cwd,
    encoding: "utf8",
  });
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
    const proof = readFileSync(join(dir, ".factory/pr-proof.md"), "utf8");
    assert.match(proof, /Proof path: passed/);
    assert.match(proof, /Production: waits for a person/);
    const yaml = readFileSync(join(dir, "factory.yaml"), "utf8");
    assert.match(yaml, /human-after-staging/);
    assert.match(yaml, /autoDeploy: false/);
    const evalReport = JSON.parse(readFileSync(join(dir, ".factory/eval.json"), "utf8"));
    assert.equal(evalReport.liveModelScored, false);
    assert.equal(evalReport.invented, true);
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
    const proof = readFileSync(join(dir, ".factory/pr-proof.md"), "utf8");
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
