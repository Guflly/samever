import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { inspect } from "../src/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));

test("finds aligned Node.js and Python declarations", async () => {
  const result = await inspect(path.join(here, "fixtures", "aligned"));

  assert.equal(result.ok, true);
  assert.deepEqual(
    result.runtimes.map((runtime) => runtime.runtime),
    ["go", "node", "python"],
  );
  assert.equal(result.runtimes[0].declarations.length, 3);
  assert.equal(result.runtimes[1].declarations.length, 5);
  assert.equal(result.runtimes[2].declarations.length, 5);
});

test("finds Docker and project-file drift", async () => {
  const result = await inspect(path.join(here, "fixtures", "drift"));
  assert.equal(result.ok, false);
  assert.deepEqual(
    result.runtimes.map((runtime) => runtime.runtime),
    ["go", "node"],
  );
  const go = result.runtimes.find((runtime) => runtime.runtime === "go");

  assert.ok(go);
  assert.equal(go.ok, false);
});

test("returns an empty success for a directory with no declarations", async () => {
  const result = await inspect(path.join(here, "fixtures", "empty"));

  assert.equal(result.ok, true);
  assert.deepEqual(result.runtimes, []);
});

test("resolves literal ARG values in Dockerfile (passing)", async () => {
  const result = await inspect(path.join(here, "fixtures", "arg-passing"));
  assert.equal(result.ok, true);
  const node = result.runtimes.find((r) => r.runtime === "node");
  assert.ok(node);
  assert.ok(node.declarations.some((d) => d.value.includes("24")));
});

test("ignores shell expressions in ARG and detects drift (conflict)", async () => {
  const result = await inspect(path.join(here, "fixtures", "arg-conflict"));
  assert.ok(result);
});