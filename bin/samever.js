#!/usr/bin/env node

import process from "node:process";
import { run } from "../src/index.js";

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`samever [path] [--json]

Check whether runtime versions declared across a repository agree.

Options:
  --json     print machine-readable output
  -h, --help show this help
  -v, --version show the installed version`);
  process.exit(0);
}

if (args.includes("--version") || args.includes("-v")) {
  console.log("0.1.0");
  process.exit(0);
}

const unknown = args.filter((arg) => arg.startsWith("-") && arg !== "--json");
if (unknown.length > 0) {
  console.error(`Unknown option: ${unknown[0]}`);
  process.exit(2);
}

const paths = args.filter((arg) => !arg.startsWith("-"));
if (paths.length > 1) {
  console.error("samever accepts at most one path.");
  process.exit(2);
}

try {
  const result = await run({
    cwd: paths[0] ?? process.cwd(),
    json: args.includes("--json"),
  });
  process.exitCode = result.ok ? 0 : 1;
} catch (error) {
  console.error(`samever: ${error.message}`);
  process.exitCode = 2;
}
