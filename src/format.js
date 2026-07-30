function location(declaration) {
  return declaration.line ? `${declaration.file}:${declaration.line}` : declaration.file;
}

const LABELS = {
  go: "Go",
  node: "Node.js",
  python: "Python",
  rust: "Rust",
};

export function formatHuman(result) {
  if (result.runtimes.length === 0) {
    return "No supported runtime declarations found.";
  }

  const blocks = result.runtimes.map((runtime) => {
    const rows = runtime.declarations.map((declaration) => {
      const mark = !declaration.parsed ? "?" : runtime.ok ? "✓" : "✗";
      return `  ${mark} ${location(declaration).padEnd(34)} ${declaration.value}`;
    });

    if (!runtime.ok) {
      const label = LABELS[runtime.runtime] ?? runtime.runtime;
      const label = LABELS[runtime.runtime] ?? runtime.runtime;
      rows.push("", `  No ${label} version satisfies every declaration.`);
    } else if (runtime.declarations.some((declaration) => !declaration.parsed)) {
      rows.push("", "  Some declarations could not be parsed.");
    }

    return [runtime.runtime, ...rows].join("\n");
  });

  return blocks.join("\n\n");
}

export function formatJson(result) {
  return JSON.stringify(result, null, 2);
}
