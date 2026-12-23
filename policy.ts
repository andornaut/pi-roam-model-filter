// The model-list policy, pure and independent of Pi Roam: explicit latest aliases supersede numeric snapshots and
// clear versions are compared within one family and variant. Anything ambiguous stays visible: hiding a distinct
// model is worse than leaving an old one in the list.

/** The model fields the policy reads. Pi Roam's `ModelInfo` satisfies this shape. */
export type PolicyModel = {
  readonly model: string;
  readonly name: string;
};

/** The policy's inputs; the plugin uses the default latest-only policy. */
export type ModelFilterOptions = {
  /** Hide superseded families and older clear versions. Default: true. */
  readonly latestOnly?: boolean;
};

/** A model id canonicalized for comparisons; display names never determine family membership. */
function canonical(id: string): string {
  return id.trim().toLowerCase();
}

/** The base of an explicit `*-latest` alias (`provider/model:latest` included), else none. */
function latestBase(id: string): string | undefined {
  return /^(.+?)[-_.:/]latest$/.exec(id)?.[1];
}

/** Numeric components of a version, or none when any component is outside the safe integer range. */
function versionOf(text: string): number[] | undefined {
  const parts = text.split(/[-_.]/).map(Number);
  return parts.every((part) => Number.isSafeInteger(part)) ? parts : undefined;
}

/**
 * The numeric version suffix of `id` below `base`, or none. The whole suffix must be numeric: a variant such as
 * `codex` or `flash` is a different family and is never hidden by a latest alias for the base model.
 */
function numericSuffix(id: string, base: string): number[] | undefined {
  if (!id.startsWith(base)) {
    return undefined;
  }
  const match = /^[-_.:/]v?(\d+(?:[-_.]\d+)*)$/.exec(id.slice(base.length));
  return match?.[1] === undefined ? undefined : versionOf(match[1]);
}

/** Numeric components compare lexicographically, with missing components read as zero. */
function compareVersions(
  left: readonly number[],
  right: readonly number[],
): number {
  for (let at = 0; at < Math.max(left.length, right.length); at++) {
    const difference = (left[at] ?? 0) - (right[at] ?? 0);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

/**
 * A clear version near the id's end, its family and its variant. Multi-part forms are parsed first, preserving their
 * existing meaning; a single integer is retained as a possible base version such as `claude-opus-5` below `5-6`.
 */
function parsedVersion(
  id: string,
): { family: string; variant: string; version: number[] } | undefined {
  const multiple =
    /^(.*?)[-_.:/]v?(\d+(?:[-_.]\d+)+)(?:[-_.:]([a-z][a-z0-9-]*))?$/.exec(id);
  const match =
    multiple ?? /^(.*?)[-_.:/]v?(\d+)(?:[-_.:]([a-z][a-z0-9-]*))?$/.exec(id);
  if (match?.[1] === undefined || match[2] === undefined) {
    return undefined;
  }
  const version = versionOf(match[2]);
  return version === undefined
    ? undefined
    : { family: match[1], variant: match[3] ?? "", version };
}

/**
 * The ids to hide from one provider's selection list. Unknown ids, variant families and equal newest versions stay
 * visible.
 */
export function hiddenModelIds(
  models: readonly PolicyModel[],
  { latestOnly = true }: ModelFilterOptions = {},
): ReadonlySet<string> {
  const ids = models.map(({ model }) => canonical(model));
  const hidden = new Set<string>();
  if (latestOnly) {
    const latestBases = ids
      .map(latestBase)
      .filter((base): base is string => base !== undefined);
    // An explicit latest alias supersedes every wholly numeric snapshot below its base, whatever their relative
    // version numbers say. Non-numeric suffixes are variants and stay.
    for (const [at, id] of ids.entries()) {
      if (latestBases.some((base) => numericSuffix(id, base) !== undefined)) {
        hidden.add(models[at]!.model);
      }
    }

    // Without an explicit alias, compare versions in the same family and variant. Equal newest versions all
    // stay; lower ones are hidden.
    const families = new Map<
      string,
      { original: string; version: number[] }[]
    >();
    for (const [at, id] of ids.entries()) {
      if (latestBase(id) !== undefined || hidden.has(models[at]!.model)) {
        continue;
      }
      const parsed = parsedVersion(id);
      if (parsed === undefined) {
        continue;
      }
      const key = `${parsed.family}\n${parsed.variant}`;
      const family = families.get(key) ?? [];
      family.push({ original: models[at]!.model, version: parsed.version });
      families.set(key, family);
    }
    for (const family of families.values()) {
      // A family containing only single integers is ambiguous and stays. Once a clear multi-part version
      // establishes the family, base integers compare too, with missing components read as zero.
      if (
        family.length < 2 ||
        family.every((one) => one.version.length === 1)
      ) {
        continue;
      }
      const newest = family.reduce((best, one) =>
        compareVersions(one.version, best.version) > 0 ? one : best,
      ).version;
      for (const one of family) {
        if (compareVersions(one.version, newest) < 0) {
          hidden.add(one.original);
        }
      }
    }
  }
  return hidden;
}
