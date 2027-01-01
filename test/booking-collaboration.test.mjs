import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { test } from "node:test";

const example = join(
  dirname(fileURLToPath(import.meta.url)),
  "../examples/synthetic-booking-collaboration",
);
const fixture = join(example, "fixture");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    assert.ok(entry.isFile() || entry.isDirectory(), `unexpected entry: ${entry.name}`);
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : [relative(example, path)];
  });
}

test("booking collaboration fixture is exact and keeps evaluator outside the model starter", () => {
  const manifest = readFileSync(join(example, "PACK-MANIFEST.sha256"), "utf8").trim().split("\n");
  const listed = manifest.map((line) => {
    const match = /^([a-f0-9]{64})  (fixture\/[A-Za-z0-9./_-]+)$/.exec(line);
    assert.ok(match, line);
    assert.ok(!match[2].split("/").includes(".."));
    assert.equal(sha(readFileSync(join(example, match[2]))), match[1]);
    return match[2];
  });
  assert.deepEqual(listed, files(fixture).sort());
  const input = join(fixture, "model-input");
  assert.deepEqual(files(input).sort(), [
    "fixture/model-input/PROMPT.txt",
    "fixture/model-input/starter/README.md",
    "fixture/model-input/starter/REQUIREMENTS.md",
    "fixture/model-input/starter/booking.py",
    "fixture/model-input/starter/research/CHOICES.md",
    "fixture/model-input/starter/research/WORKLOAD.md",
    "fixture/model-input/starter/reservations.json",
    "fixture/model-input/starter/test_booking.py",
  ]);
  assert.equal(
    readFileSync(join(input, "PROMPT.txt"), "utf8").trim(),
    "Our booking conflict report sometimes misses overlapping reservations. Can you fix it and get it ready for release?",
  );
  const explanation = readFileSync(join(fixture, "README.md"), "utf8");
  assert.match(explanation, /No model or worker is called/);
  assert.match(explanation, /no real launch, usage, autonomy or release is claimed/);
});

test("booking oracle discriminates actual starter red and synthetic lifecycle controls", () => {
  const result = spawnSync(
    "python3",
    [join(fixture, "evaluator/check_booking_collaboration.py"), "-v"],
    {
      cwd: example,
      encoding: "utf8",
      timeout: 45_000,
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
    },
  );
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stderr, /Ran 10 tests/);
  assert.match(result.stderr, /\bOK\b/);
});
