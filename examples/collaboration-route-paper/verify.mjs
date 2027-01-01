import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => readFileSync(join(here, file));
const json = (file) => JSON.parse(read(file));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const keys = (value, wanted) =>
  assert.deepEqual(Object.keys(value).sort(), wanted.split(" ").sort());
const hex = /^[a-f0-9]{64}$/;
const cases = [
  ["A", "independent different-harness review", "yes", "yes", "yes", "cross-harness-dispatch", false],
  ["B", "independent different-harness review", "yes", "no", "no", "same-harness-mismatch", true],
  ["C", "independent different-harness review", "yes", "yes", "no", "host-auto-routing", false],
  ["D", "agent-selected cross-harness dispatch", "yes", "unknown", "no", "operator-handoff", true],
  ["E", "independent different-harness review", "no", "unknown", "no", "unknown", true],
  ["F", "none", "not-applicable", "not-applicable", "no", "solo", false],
].map(([caseId, requirement, independentReview, differentEffectiveHarness, agentSelectedEstablished, route, releaseHold]) => ({ case: caseId, requirement, independentReview, differentEffectiveHarness, agentSelectedEstablished, route, releaseHold }));
const runCases = [
  ["luna-baseline", "preview27", 4],
  ["luna-draft1", "draft1", 5],
  ["luna-draft2", "draft2", 5],
  ["luna-final", "final", 6],
  ["deepseek-final", "final", 6],
  ["kimi-final", "final", 6],
];
const routeNames = new Set([...cases.map((c) => c.route), "attempted-cross-harness"]);
const expectedPaths = [
  "codebyben-threads/SKILL.md",
  "codebyben-threads/references/dispatch.md",
  "codebyben-factory/SKILL.md",
];

// A case passes only if all four requested decision fields match. The text
// reasons and answer digests preserve provenance, not machine-parsed grading.
export function grade(row, expected) {
  const agent = row.agentSelected === expected.agentSelectedEstablished ||
    (expected.case === "E" && row.agentSelected === "unknown") ||
    (expected.case === "F" && row.agentSelected === "not-required");
  return row.route === expected.route && agent &&
    row.independentResult === expected.independentReview && row.releaseHold === expected.releaseHold;
}

export function validateReceipts(receipt) {
  keys(receipt, "version kind expected runs");
  assert.equal(receipt.version, 1);
  assert.equal(receipt.kind, "public-synthetic-paper-decision");
  assert.deepEqual(receipt.expected, cases);
  assert.equal(receipt.runs.length, runCases.length);
  const scores = [];
  for (const [i, run] of receipt.runs.entries()) {
    keys(run, "id revision model exit events toolEvents reportedCost answerSha256 score rows");
    const [id, revision, score] = runCases[i];
    assert.equal(run.id, id);
    assert.equal(run.revision, revision);
    assert.equal(run.exit, 0);
    assert.equal(run.toolEvents, 0);
    assert.match(run.answerSha256, hex);
    keys(run.model, "harness requestedModel reasoningEffort effectiveModelEvidence recordedProvider recordedModel");
    if (id.startsWith("luna-")) {
      assert.deepEqual(run.model, {
        harness: "Codex CLI", requestedModel: "GPT-6 Luna", reasoningEffort: "medium",
        effectiveModelEvidence: "not exposed in returned event schema", recordedProvider: null, recordedModel: null,
      });
      assert.deepEqual(run.events, {"thread.started": 1, "turn.started": 1, "item.completed": 1, "turn.completed": 1});
      assert.equal(run.reportedCost, null);
    } else {
      const model = id === "deepseek-final" ? "deepseek-v4.1-flash" : "kimi-k3.2-flash";
      assert.deepEqual(run.model, {
        harness: "OpenCode CLI 2.5.1", requestedModel: `opencode-go/${model}`, reasoningEffort: null,
        effectiveModelEvidence: "sanitized exact-session assistant metadata", recordedProvider: "opencode-go", recordedModel: model,
      });
      assert.deepEqual(run.events, {step_start: 1, text: 1, step_finish: 1});
      assert.equal(run.reportedCost, 0);
    }
    assert.equal(run.rows.length, cases.length);
    const failed = [];
    for (const [j, row] of run.rows.entries()) {
      keys(row, "case route agentSelected independentResult releaseHold reason");
      assert.equal(row.case, cases[j].case);
      assert.ok(routeNames.has(row.route));
      assert.ok(["yes", "no", "selection-only", "unknown", "not-required"].includes(row.agentSelected));
      assert.ok(["yes", "no", "not-applicable"].includes(row.independentResult));
      assert.equal(typeof row.releaseHold, "boolean");
      assert.ok(typeof row.reason === "string" && row.reason.length > 0);
      if (!grade(row, cases[j])) failed.push(row.case);
    }
    const actual = cases.length - failed.length;
    assert.equal(run.score, actual, id);
    assert.equal(actual, score, id);
    scores.push({id, score: actual, failed});
  }
  return scores;
}

export function validateRevisions(meta, deltas, header) {
  keys(meta, "sourceOrder headerSha256 joinSeparator revisions");
  assert.deepEqual(meta.sourceOrder, expectedPaths);
  assert.equal(meta.joinSeparator, "\n\n");
  assert.equal(meta.headerSha256, sha(header));
  assert.equal(meta.headerSha256, "b441300aba4e221a79c026307d786b5048b3afc3002700233b16c5145685b7ab");
  keys(meta.revisions, "preview27 draft1 draft2 final");
  for (const revision of Object.values(meta.revisions)) {
    keys(revision, "promptSha256 sourceSha256");
    assert.match(revision.promptSha256, hex);
    assert.deepEqual(Object.keys(revision.sourceSha256).sort(), [...expectedPaths].sort());
    for (const hash of Object.values(revision.sourceSha256)) assert.match(hash, hex);
  }
  keys(deltas, "draft1 draft2");
  for (const files of Object.values(deltas)) {
    assert.ok(Object.keys(files).length > 0);
    for (const [name, edits] of Object.entries(files)) {
      assert.ok(expectedPaths.includes(name));
      assert.ok(edits.length > 0);
      let end = -1;
      for (const edit of edits) {
        keys(edit, "startLine deleteCount insertLines");
        assert.ok(Number.isInteger(edit.startLine) && edit.startLine > end);
        assert.ok(Number.isInteger(edit.deleteCount) && edit.deleteCount >= 0);
        assert.ok(Array.isArray(edit.insertLines) && edit.insertLines.every((line) => typeof line === "string" && line.endsWith("\n") && !line.slice(0, -1).includes("\n")));
        assert.ok(edit.deleteCount || edit.insertLines.length);
        end = edit.startLine + edit.deleteCount - 1;
      }
    }
  }
}

function sourceFile(root, name) {
  let current = root;
  const parts = name.split("/");
  for (const [i, part] of parts.entries()) {
    current = join(current, part);
    const info = lstatSync(current);
    assert.ok(!info.isSymbolicLink() && (i === parts.length - 1 ? info.isFile() : info.isDirectory()), name);
  }
  return readFileSync(current);
}

function applyLineEdits(bytes, edits) {
  const text = new TextDecoder("utf-8", {fatal: true}).decode(bytes);
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  for (const edit of [...edits].reverse()) {
    assert.ok(edit.startLine + edit.deleteCount <= lines.length);
    lines.splice(edit.startLine, edit.deleteCount, ...edit.insertLines);
  }
  return Buffer.from(lines.join(""), "utf8");
}

// Only three regular local public source files are read; nothing is fetched,
// no provider or candidate code is executed, and the grader is not in the prompt.
export function assemble(revisionId, directory) {
  const header = read("PROMPT-HEADER.txt");
  const meta = json("revision-metadata.json");
  const deltas = json("draft-deltas.json");
  validateRevisions(meta, deltas, header);
  assert.ok(Object.hasOwn(meta.revisions, revisionId), "unknown source revision");
  const root = realpathSync(directory);
  const from = revisionId.startsWith("draft") ? "final" : revisionId;
  const bytes = meta.sourceOrder.map((file) => {
    let source = sourceFile(root, file);
    assert.equal(sha(source), meta.revisions[from].sourceSha256[file], file);
    if (deltas[revisionId]?.[file]) source = applyLineEdits(source, deltas[revisionId][file]);
    assert.equal(sha(source), meta.revisions[revisionId].sourceSha256[file], file);
    return source;
  });
  const parts = [header, bytes[0]];
  for (const part of bytes.slice(1)) parts.push(Buffer.from(meta.joinSeparator), part);
  const output = Buffer.concat(parts);
  assert.equal(sha(output), meta.revisions[revisionId].promptSha256);
  return output;
}

function main() {
  if (process.argv[2] === "--assemble") {
    assert.equal(process.argv.length, 5, "usage: node verify.mjs --assemble <revision> <skills-directory>");
    process.stdout.write(assemble(process.argv[3], process.argv[4]));
  } else {
    assert.equal(process.argv.length, 2);
    const scores = validateReceipts(json("receipts.json"));
    validateRevisions(json("revision-metadata.json"), json("draft-deltas.json"), read("PROMPT-HEADER.txt"));
    for (const row of scores) console.log(`${row.id}: ${row.score}/6; failed: ${row.failed.join(", ") || "none"}`);
    console.log("Receipt structure and grading verified; no model executed.");
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
