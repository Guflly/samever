import path from "node:path";
import { detectDeclarations } from "./detect.js";
import { analyze } from "./constraints.js";
import { formatHuman, formatJson } from "./format.js";

export async function inspect(cwd = process.cwd()) {
  const root = path.resolve(cwd);
  const declarations = await detectDeclarations(root);
  return analyze(root, declarations);
}

export async function run({ cwd = process.cwd(), json = false } = {}) {
  const result = await inspect(cwd);
  console.log(json ? formatJson(result) : formatHuman(result));
  return result;
}

export { analyze, detectDeclarations };
