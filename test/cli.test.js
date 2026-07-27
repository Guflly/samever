import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "bin", "samever.js");
const fixture = (...parts) => path.join(root, "test", "fixtures", ...parts);

test("prints JSON and exits zero for aligned declarations", () => {
  const run = spawnSync(process.execPath, [cli, fixture("aligned"), "--json"], {
    encoding: "utf8",
  });

  assert.equal(run.status, 0, run.stderr);
  assert.equal(JSON.parse(run.stdout).ok, true);
});

test("exits one for drift", () => {
  const run = spawnSync(process.execPath, [cli, fixture("drift")], {
    encoding: "utf8",
  });

  assert.equal(run.status, 1, run.stderr);
  assert.match(run.stdout, /No Node\.js version satisfies every declaration/);
});

test("rejects unknown options", () => {
  const run = spawnSync(process.execPath, [cli, "--wat"], { encoding: "utf8" });

  assert.equal(run.status, 2);
  assert.match(run.stderr, /Unknown option/);
});
