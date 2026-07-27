import assert from "node:assert/strict";
import test from "node:test";
import { analyze, parseConstraint } from "../src/constraints.js";

function declaration(value, file = "test") {
  return { runtime: "node", file, line: 1, value };
}

test("accepts exact versions inside a shared range", () => {
  const result = analyze(".", [
    declaration("22.14.0", ".nvmrc"),
    declaration(">=22 <23", "package.json"),
    declaration("22-alpine", "Dockerfile"),
  ]);

  assert.equal(result.ok, true);
});

test("reports declarations with no common version", () => {
  const result = analyze(".", [
    declaration("22", ".nvmrc"),
    declaration(">=22", "package.json"),
    declaration("20-alpine", "Dockerfile"),
  ]);

  assert.equal(result.ok, false);
  assert.equal(result.runtimes[0].ok, false);
});

test("supports union, caret, tilde, and hyphen ranges", () => {
  for (const value of ["^22.1.0", "~22.1", "20 - 22", "^20 || ^22"]) {
    assert.ok(parseConstraint(value), value);
  }

  const result = analyze(".", [
    declaration("^20 || ^22", "package.json"),
    declaration("22.4.1", ".nvmrc"),
  ]);
  assert.equal(result.ok, true);
});

test("keeps unparsed declarations visible without inventing a conflict", () => {
  const result = analyze(".", [
    declaration("lts/*", ".nvmrc"),
    declaration(">=20", "package.json"),
  ]);

  assert.equal(result.ok, true);
  assert.equal(result.runtimes[0].declarations[0].parsed, false);
});
