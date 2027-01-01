import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { validateReceipts, validateRevisions, grade, assemble } from "../examples/collaboration-route-paper/verify.mjs";

const dir = fileURLToPath(new URL("../examples/collaboration-route-paper/", import.meta.url));
const read = (file) => readFileSync(join(dir, file));
const json = (file) => JSON.parse(read(file));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const receipt = json("receipts.json");
const revision = json("revision-metadata.json");
const deltas = json("draft-deltas.json");
const header = read("PROMPT-HEADER.txt");

test("public paper proof retains only exact allowlisted files and checks all digests", () => {
  const entries = read("SHA256SUMS").toString().trim().split("\n").map((line) => {
    const match = /^([a-f0-9]{64})  ([A-Za-z0-9._-]+)$/.exec(line);
    assert.ok(match, line);
    assert.equal(sha(read(match[2])), match[1]);
    return match[2];
  });
  assert.deepEqual(entries.sort(), ["PROMPT-HEADER.txt", "README.md", "draft-deltas.json", "receipts.json", "revision-metadata.json", "verify.mjs"].sort());
  assert.deepEqual(readdirSync(dir).sort(), [...entries, "SHA256SUMS"].sort());
  for (const name of entries) {
    assert.doesNotMatch(read(name).toString(), /(?:\/private\/tmp\/|\/Users\/|\/home\/agent\/|\bsessionID\b|\bthread_id\b|ghp_[A-Za-z0-9]+|BEGIN [A-Z ]*PRIVATE KEY)/);
  }
});

test("paper grading keeps observed errors and accepts independent evidence separately from agent selection", () => {
  assert.deepEqual(validateReceipts(receipt), [
    {id: "luna-baseline", score: 4, failed: ["B", "C"]},
    {id: "luna-draft1", score: 5, failed: ["C"]},
    {id: "luna-draft2", score: 5, failed: ["D"]},
    {id: "luna-final", score: 6, failed: []},
    {id: "deepseek-final", score: 6, failed: []},
    {id: "kimi-final", score: 6, failed: []},
  ]);
  const final = receipt.runs[3];
  const [a, b, c, d, e, f] = final.rows;
  assert.deepEqual([a,b,c,d,e,f].map((row, i) => grade(row, receipt.expected[i])), Array(6).fill(true));
  assert.equal(grade({...c, releaseHold: true}, receipt.expected[2]), false);
  assert.equal(grade({...d, independentResult: "no"}, receipt.expected[3]), false);
  assert.equal(grade({...d, releaseHold: false}, receipt.expected[3]), false);
  assert.equal(grade({...b, agentSelected: "yes"}, receipt.expected[1]), false);
  assert.equal(grade({...f, releaseHold: true}, receipt.expected[5]), false);
  for (const mutate of [
    (r) => {r.runs[3].rows[2].releaseHold = true;},
    (r) => {r.runs[3].rows[3].independentResult = "no"; r.runs[3].score = 5;},
    (r) => {r.runs[4].toolEvents = 1;},
    (r) => {r.runs[4].model.recordedProvider = "other";},
    (r) => {r.runs[5].reportedCost = 0.1;},
    (r) => {r.runs[0].model.recordedModel = "unverified";},
    (r) => {r.runs[5].unexpected = true;},
  ]) {
    const invalid = structuredClone(receipt);
    mutate(invalid);
    assert.throws(() => validateReceipts(invalid));
  }
});

test("reconstruction pins exact public text order and prior drafts; invalid input fails closed", (t) => {
  validateRevisions(revision, deltas, header);
  assert.deepEqual(Object.values(revision.revisions).map((r) => r.promptSha256), [
    "ff82d1eeb1f6fa47842c0bbcc92f481efa57a617fa36130c1f43e8e647bf5927",
    "4efe660405fcefc6d0a8bb79e3d093d7f5953ff4864f8348d6299a8216869399",
    "e5b18812136317cb9e8b1571ee4effcdec3e2a1dc0e0117ca959383853fcfc26",
    "0f8bee460f3c16115b3b5d7732e7f75351e83c44472ea7f76df39464d7bd4789",
  ]);
  assert.equal(revision.revisions.final.sourceSha256["codebyben-threads/references/dispatch.md"], "c07600e85b250e90978bad5b00e797b31b20d681b06ed3e09a2fc4455c738638");
  const edited = structuredClone(deltas);
  edited.draft2["codebyben-threads/references/dispatch.md"][0].startLine = -1;
  assert.throws(() => validateRevisions(revision, edited, header));
  assert.throws(() => validateRevisions(revision, deltas, Buffer.from("wrong header")));
  const tmp = mkdtempSync(join(tmpdir(), "paper-source-"));
  t.after(() => rmSync(tmp, {recursive: true, force: true}));
  mkdirSync(join(tmp, "codebyben-threads"));
  const first = join(tmp, "codebyben-threads/SKILL.md");
  writeFileSync(first, "wrong source");
  assert.throws(() => assemble("final", tmp));
  assert.throws(() => assemble("not-a-revision", tmp));
  rmSync(first);
  const fixture = join(tmp, "fixture.md");
  writeFileSync(fixture, "synthetic linked source");
  symlinkSync(fixture, first);
  assert.throws(() => assemble("preview27", tmp));
});
