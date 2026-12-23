// The model-list policy, pure and independent of Pi Roam: explicit latest aliases supersede numeric snapshots, clear
// versions are compared within one family and variant, and an optional age cutoff recognizes only explicit dates.
// Anything ambiguous stays visible: hiding a distinct model is worse than leaving an old one in the list.

/** The model fields the policy reads. Pi Roam's `ModelInfo` satisfies this shape. */
export type PolicyModel = {
  readonly model: string;
  readonly name: string;
};

/** The policy's inputs. `now` is injectable for tests; the plugin uses the default latest-only policy. */
export type ModelFilterOptions = {
  /** Hide superseded families and older clear versions. Default: true. */
  readonly latestOnly?: boolean;
  /** Hide recognized release months before this many calendar months ago. Null/undefined: no age cutoff. */
  readonly maxAgeMonths?: number | null;
  /** The current time for the age cutoff, in UTC. Default: now. */
  readonly now?: Date;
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

/** A conservative best-effort calendar date. Short `YYMM` ids have no known day. */
export type ExplicitDate = {
  readonly year: number;
  readonly month: number;
  readonly day?: number;
};

/** Whether a calendar day exists (the month is one-based here). */
function validDay(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Parse an explicit full date in an id or display name. `shortSuffix` additionally recognizes a conservative `YYMM`
 * id suffix; four digits never mean `MMDD`. Invalid or ambiguous date-like text returns none.
 */
export function explicitDate(
  text: string,
  shortSuffix = false,
): ExplicitDate | undefined {
  const separated =
    /(?:^|[-_.:/(\s])(\d{4})[-_.](\d{2})[-_.](\d{2})(?=$|[-_.:/)\s])/.exec(
      text,
    );
  if (separated !== null) {
    const year = Number(separated[1]);
    const month = Number(separated[2]);
    const day = Number(separated[3]);
    return validDay(year, month, day) ? { year, month, day } : undefined;
  }
  const compact = /(?:^|[-_.:/(\s])(\d{4})(\d{2})(\d{2})(?=$|[-_.:/)\s])/.exec(
    text,
  );
  if (compact !== null) {
    const year = Number(compact[1]);
    const month = Number(compact[2]);
    const day = Number(compact[3]);
    return validDay(year, month, day) ? { year, month, day } : undefined;
  }
  if (!shortSuffix) {
    return undefined;
  }
  const short = /(?:^|[-_.:/])(\d{2})(\d{2})$/.exec(text);
  if (short === null) {
    return undefined;
  }
  const year = 2000 + Number(short[1]);
  const month = Number(short[2]);
  return year <= 2100 && month >= 1 && month <= 12
    ? { year, month }
    : undefined;
}

/** A month as a single comparable integer. */
export function monthNumber({
  month,
  year,
}: {
  year: number;
  month: number;
}): number {
  return year * 12 + month - 1;
}

/**
 * The ids to hide from one provider's selection list. The default hides superseded models only; `maxAgeMonths` adds a
 * calendar-month cutoff. Unknown ids, invalid dates, variant families and equal newest versions stay visible.
 */
export function hiddenModelIds(
  models: readonly PolicyModel[],
  {
    latestOnly = true,
    maxAgeMonths = null,
    now = new Date(),
  }: ModelFilterOptions = {},
): ReadonlySet<string> {
  if (
    maxAgeMonths !== null &&
    (!Number.isInteger(maxAgeMonths) || maxAgeMonths < 0)
  ) {
    throw new RangeError("maxAgeMonths must be a non-negative integer or null");
  }
  if (maxAgeMonths !== null && Number.isNaN(now.getTime())) {
    throw new RangeError("now must be a valid Date");
  }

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

  if (maxAgeMonths !== null) {
    const cutoff =
      monthNumber({
        year: now.getUTCFullYear(),
        month: now.getUTCMonth() + 1,
      }) - maxAgeMonths;
    for (const [at, id] of ids.entries()) {
      const released = explicitDate(id, true);
      if (released !== undefined && monthNumber(released) < cutoff) {
        hidden.add(models[at]!.model);
      }
    }
  }
  return hidden;
}
