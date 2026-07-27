const MAX = Number.POSITIVE_INFINITY;

function version(major = 0, minor = 0, patch = 0) {
  return [major, minor, patch];
}

function compare(left, right) {
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) {
      return left[index] < right[index] ? -1 : 1;
    }
  }
  return 0;
}

function increment(input, part) {
  const next = [...input];
  next[part] += 1;
  for (let index = part + 1; index < 3; index += 1) {
    next[index] = 0;
  }
  return next;
}

function parseNumberParts(input) {
  const match = String(input).trim().match(/^v?(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?/i);
  if (!match) return null;

  const values = match.slice(1).map((part) => {
    if (part === undefined || part === "x" || part === "*") return null;
    return Number(part);
  });

  return {
    value: version(values[0], values[1] ?? 0, values[2] ?? 0),
    precision: values.filter((part) => part !== null).length,
    wildcard: values.some((part, index) => index > 0 && part === null),
  };
}

function bounded(min = version(), max = version(MAX, MAX, MAX), includeMax = false) {
  return { min, max, includeMax };
}

function intersect(left, right) {
  const min = compare(left.min, right.min) >= 0 ? left.min : right.min;
  const maxComparison = compare(left.max, right.max);
  const max = maxComparison <= 0 ? left.max : right.max;
  const includeMax =
    maxComparison < 0
      ? left.includeMax
      : maxComparison > 0
        ? right.includeMax
        : left.includeMax && right.includeMax;
  const order = compare(min, max);

  if (order > 0 || (order === 0 && !includeMax)) return null;
  return bounded(min, max, includeMax);
}

function parseComparator(token) {
  const match = token.match(/^(>=|<=|>|<|\^|~)?\s*(v?\d+(?:\.(?:\d+|x|\*)){0,2})/i);
  if (!match) return null;

  const operator = match[1] ?? "";
  const parsed = parseNumberParts(match[2]);
  if (!parsed) return null;

  const { value: current, precision, wildcard } = parsed;

  if (operator === ">=") return bounded(current);
  if (operator === ">") return bounded(increment(current, 2));
  if (operator === "<") return bounded(version(), current);
  if (operator === "<=") return bounded(version(), current, true);
  if (operator === "^") {
    const part = current[0] > 0 ? 0 : current[1] > 0 ? 1 : 2;
    return bounded(current, increment(current, part));
  }
  if (operator === "~") {
    return bounded(current, increment(current, precision <= 1 ? 0 : 1));
  }
  if (wildcard || precision < 3) {
    return bounded(current, increment(current, Math.max(0, precision - 1)));
  }
  return bounded(current, current, true);
}

function parseAlternative(input) {
  const cleaned = input.trim().replace(/^[= ]+/, "");
  if (!cleaned || cleaned === "*" || cleaned.toLowerCase() === "latest") {
    return bounded();
  }

  const hyphen = cleaned.match(
    /^(v?\d+(?:\.\d+){0,2})\s+-\s+(v?\d+(?:\.\d+){0,2})$/,
  );
  if (hyphen) {
    const min = parseNumberParts(hyphen[1]);
    const max = parseNumberParts(hyphen[2]);
    if (!min || !max) return null;
    return bounded(min.value, max.value, true);
  }

  const tokens = cleaned.match(/(?:>=|<=|>|<|\^|~)?\s*v?\d+(?:\.(?:\d+|x|\*)){0,2}/gi);
  if (!tokens || tokens.length === 0) return null;

  let result = bounded();
  for (const token of tokens) {
    const next = parseComparator(token.trim());
    if (!next) return null;
    result = intersect(result, next);
    if (!result) return null;
  }
  return result;
}

export function parseConstraint(input) {
  const alternatives = String(input)
    .split("||")
    .map(parseAlternative)
    .filter(Boolean);
  return alternatives.length > 0 ? alternatives : null;
}

function intersectSets(left, right) {
  const output = [];
  for (const leftRange of left) {
    for (const rightRange of right) {
      const overlap = intersect(leftRange, rightRange);
      if (overlap) output.push(overlap);
    }
  }
  return output;
}

function runtimeResult(runtime, declarations) {
  const parsed = declarations.map((declaration) => ({
    ...declaration,
    ranges: parseConstraint(declaration.value),
  }));
  const valid = parsed.filter((declaration) => declaration.ranges);
  let overlap = [bounded()];

  for (const declaration of valid) {
    overlap = intersectSets(overlap, declaration.ranges);
    if (overlap.length === 0) break;
  }

  return {
    runtime,
    ok: overlap.length > 0,
    declarations: parsed.map(({ ranges, ...declaration }) => ({
      ...declaration,
      parsed: Boolean(ranges),
    })),
  };
}

export function analyze(root, declarations) {
  const grouped = Map.groupBy(declarations, (declaration) => declaration.runtime);
  const runtimes = [...grouped]
    .map(([runtime, values]) => runtimeResult(runtime, values))
    .sort((left, right) => left.runtime.localeCompare(right.runtime));

  return {
    root,
    ok: runtimes.every((runtime) => runtime.ok),
    runtimes,
  };
}
