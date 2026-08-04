import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

async function read(root, relative) {
  try {
    return await readFile(path.join(root, relative), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function add(output, runtime, file, value, line = null) {
  const cleaned = String(value)
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!cleaned) return;
  output.push({ runtime, file, line, value: cleaned });
}

async function detectVersionFiles(root, output) {
  for (const [file, runtime] of [
    [".nvmrc", "node"],
    [".node-version", "node"],
    [".python-version", "python"],
  ]) {
    const content = await read(root, file);
    if (content) add(output, runtime, file, content.split(/\r?\n/, 1)[0], 1);
  }
}

async function detectPackageJson(root, output) {
  const content = await read(root, "package.json");
  if (!content) return;

  let data;
  try {
    data = JSON.parse(content);
  } catch {
    return;
  }

  if (data.engines?.node)
    add(output, "node", "package.json", data.engines.node);
  if (data.volta?.node) add(output, "node", "package.json", data.volta.node);

  const runtimes = Array.isArray(data.devEngines?.runtime)
    ? data.devEngines.runtime
    : [data.devEngines?.runtime].filter(Boolean);
  for (const runtime of runtimes) {
    if (runtime.name === "node" && runtime.version) {
      add(output, "node", "package.json", runtime.version);
    }
  }
}

async function detectPyproject(root, output) {
  const content = await read(root, "pyproject.toml");
  if (!content) return;
  const lines = content.split(/\r?\n/);

  for (const [index, line] of lines.entries()) {
    const match = line.match(/^\s*requires-python\s*=\s*["']([^"']+)["']/);
    if (match) add(output, "python", "pyproject.toml", match[1], index + 1);
  }
}

async function detectCargoToml(root, output) {
  const content = await read(root, "Cargo.toml");
  if (!content) return;
  const lines = content.split(/\r?\n/);

  for (const [index, line] of lines.entries()) {
    const match = line.match(/^\s*rust-version\s*=\s*["']([^"']+)["']/);
    if (match) {
      add(output, "rust", "Cargo.toml", match[1], index + 1);
    }
  }
}

async function detectRustToolchain(root, output) {
  const content = await read(root, "rust-toolchain.toml");
  if (!content) return;
  const lines = content.split(/\r?\n/);

  for (const [index, line] of lines.entries()) {
    const match = line.match(/^\s*channel\s*=\s*["']([^"']+)["']/);
    if (match) {
      add(output, "rust", "rust-toolchain.toml", match[1], index + 1);
    }
  }
}

async function detectGoMod(root, output) {
  const content = await read(root, "go.mod");
  if (!content) return;

  const lines = content.split(/\r?\n/);

  for (const [index, line] of lines.entries()) {
    const go = line.match(/^\s*go\s+(\S+)/);
    if (go) {
      add(output, "go", "go.mod", go[1], index + 1);
    }

    const toolchain = line.match(/^\s*toolchain\s+go(\S+)/);
    if (toolchain) {
      add(output, "go", "go.mod", toolchain[1], index + 1);
    }
  }
}

async function detectToolVersions(root, output) {
  const content = await read(root, ".tool-versions");
  if (!content) return;

  for (const [index, line] of content.split(/\r?\n/).entries()) {
    const match = line.trim().match(/^(nodejs|python)\s+(\S+)/);
    if (match) {
      add(
        output,
        match[1] === "nodejs" ? "node" : "python",
        ".tool-versions",
        match[2],
        index + 1,
      );
    }
  }
}

async function detectMise(root, output) {
  const content = await read(root, ".mise.toml");
  if (!content) return;

  for (const [index, line] of content.split(/\r?\n/).entries()) {
    const match = line.match(/^\s*(node|python)\s*=\s*["']([^"']+)["']/);
    if (match) add(output, match[1], ".mise.toml", match[2], index + 1);
  }
}

async function detectDockerfiles(root, output) {
  let entries = [];
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (!entry.isFile() || !/^Dockerfile(?:\..+)?$/i.test(entry.name)) continue;
    const content = await read(root, entry.name);

    const args = new Map();

    for (const [index, line] of content.split(/\r?\n/).entries()) {
      const argMatch = line.match(/^\s*ARG\s+([A-Za-z0-9_]+)=(.*)$/i);
      if (argMatch) {
        const [, key, val] = argMatch;
        const cleanedVal = val.trim().replace(/^["']|["']$/g, "");

        if (!cleanedVal.includes("$") && !cleanedVal.includes("`")) {
          args.set(key, cleanedVal);
        }
      }

      const fromMatch = line.match(
        /^\s*FROM\s+(?:[^/\s]+\/)?(node|python|golang|rust):([^\s@]+)/i,
      );

      if (fromMatch) {
        let tag = fromMatch[2];

        tag = tag.replace(/\$\{?([A-Za-z0-9_]+)\}?/g, (match, varName) =>
          args.has(varName) ? args.get(varName) : match,
        );

        add(
          output,
          fromMatch[1].toLowerCase() === "golang"
            ? "go"
            : fromMatch[1].toLowerCase(),
          entry.name,
          tag,
          index + 1,
        );
      }
    }
  }
}

async function walkYamlFiles(root, relative = ".github/workflows") {
  const directory = path.join(root, relative);
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return entries
    .filter((entry) => entry.isFile() && /\.ya?ml$/i.test(entry.name))
    .map((entry) =>
      path.posix.join(relative.replaceAll("\\", "/"), entry.name),
    );
}

async function detectGithubActions(root, output) {
  for (const file of await walkYamlFiles(root)) {
    const content = await read(root, file);
    const lines = content.split(/\r?\n/);
    let runtime = null;
    let remaining = 0;

    for (const [index, line] of lines.entries()) {
      const action = line.match(
        /uses:\s*(?:actions\/setup-(node|python|go)|dtolnay\/rust-toolchain)@/i,
      );
      if (action) {
        runtime = action[1] ? action[1].toLowerCase() : "rust";
        remaining = 12;
        continue;
      }
      if (remaining <= 0) {
        runtime = null;
        continue;
      }
      remaining -= 1;
      const declared =
        runtime === "rust"
          ? line.match(/toolchain:\s*["']?([^"'#\s]+)/i)
          : line.match(
              /(?:node-version|python-version|go-version):\s*["']?([^"'#\s]+)/i,
            );
      if (runtime && declared && !declared[1].startsWith("${{")) {
        add(output, runtime, file, declared[1], index + 1);
        runtime = null;
      }
    }
  }
}

export async function detectDeclarations(root) {
  const output = [];
  await Promise.all([
    detectVersionFiles(root, output),
    detectPackageJson(root, output),
    detectPyproject(root, output),
    detectGoMod(root, output),
    detectCargoToml(root, output),
    detectRustToolchain(root, output),
    detectToolVersions(root, output),
    detectMise(root, output),
    detectDockerfiles(root, output),
    detectGithubActions(root, output),
  ]);
  return output.sort(
    (left, right) =>
      left.runtime.localeCompare(right.runtime) ||
      left.file.localeCompare(right.file) ||
      (left.line ?? 0) - (right.line ?? 0),
  );
}
