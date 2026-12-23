// Best-effort, device-local model definition history. First sight is not an update: lastChangedAt is written only when
// a previously seen definition's hash changes. Storage is a cache, so failures never break model selection.

import type {
  ModelInfo,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";

export const MODEL_HISTORY_KEY = "andornaut.model-filter.history.v1";
const MAX_ENTRIES = 5000;

export type HistoryStorage = Pick<Storage, "getItem" | "setItem">;
type HistoryEntry = {
  readonly hash: string;
  readonly firstSeenAt: string;
  readonly lastSeenAt: string;
  readonly lastChangedAt?: string;
};

export type ModelHistory = {
  readonly observe: (
    provider: ProviderRows,
    model: ModelInfo,
    at?: Date,
  ) => void;
  readonly updatedAt: (
    provider: ProviderRows,
    model: ModelInfo,
  ) => number | undefined;
  readonly flush: () => void;
};

/** A stable JSON representation, so property insertion order does not look like a model change. */
function stable(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map((one) => stable(one)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .filter((key) => record[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${stable(record[key])}`)
    .join(",")}}`;
}

/** A small non-cryptographic definition hash; it is only a change detector, not a security boundary. */
function definitionHash(model: ModelInfo): string | undefined {
  try {
    const text = stable(model);
    let hash = 0x811c9dc5;
    for (let at = 0; at < text.length; at++) {
      hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193);
    }
    return (hash >>> 0).toString(16);
  } catch {
    return undefined;
  }
}

function keyOf(provider: ProviderRows, model: ModelInfo): string {
  return JSON.stringify([provider.provider, model.model]);
}

function validTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function readEntries(
  storage: HistoryStorage | undefined,
): Record<string, HistoryEntry> {
  const entries: Record<string, HistoryEntry> = Object.create(null) as Record<
    string,
    HistoryEntry
  >;
  if (storage === undefined) {
    return entries;
  }
  try {
    const raw = storage.getItem(MODEL_HISTORY_KEY);
    if (raw === null) {
      return entries;
    }
    const parsed = JSON.parse(raw) as { version?: unknown; entries?: unknown };
    if (
      parsed.version !== 1 ||
      typeof parsed.entries !== "object" ||
      parsed.entries === null
    ) {
      return entries;
    }
    for (const [key, value] of Object.entries(parsed.entries)) {
      if (typeof value !== "object" || value === null) {
        continue;
      }
      const entry = value as Record<string, unknown>;
      if (
        typeof entry.hash !== "string" ||
        !validTimestamp(entry.firstSeenAt) ||
        !validTimestamp(entry.lastSeenAt) ||
        (entry.lastChangedAt !== undefined &&
          !validTimestamp(entry.lastChangedAt))
      ) {
        continue;
      }
      entries[key] = {
        hash: entry.hash,
        firstSeenAt: entry.firstSeenAt,
        lastSeenAt: entry.lastSeenAt,
        ...(entry.lastChangedAt === undefined
          ? {}
          : { lastChangedAt: entry.lastChangedAt }),
      };
    }
  } catch {
    // Malformed or unavailable storage simply starts with an empty, in-memory history.
  }
  return entries;
}

/** Create an isolated history, with injectable storage for tests and optional persistence for the web facet. */
export function createModelHistory(storage?: HistoryStorage): ModelHistory {
  const entries = readEntries(storage);
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    timer = undefined;
    if (!dirty || storage === undefined) {
      return;
    }
    dirty = false;
    try {
      storage.setItem(
        MODEL_HISTORY_KEY,
        JSON.stringify({ version: 1, entries }),
      );
    } catch {
      // Quota/privacy failures leave the in-memory history usable for this page.
    }
  };
  const schedule = () => {
    dirty = true;
    if (storage !== undefined && timer === undefined) {
      timer = setTimeout(flush, 250);
    }
  };
  const prune = () => {
    const keys = Object.keys(entries);
    if (keys.length <= MAX_ENTRIES) {
      return;
    }
    keys.sort(
      (left, right) =>
        Date.parse(entries[left]!.lastSeenAt) -
        Date.parse(entries[right]!.lastSeenAt),
    );
    for (const key of keys.slice(0, keys.length - MAX_ENTRIES)) {
      delete entries[key];
    }
  };

  return {
    observe(provider, model, at = new Date()) {
      if (!Number.isFinite(at.getTime())) {
        return;
      }
      const hash = definitionHash(model);
      if (hash === undefined) {
        return;
      }
      const key = keyOf(provider, model);
      const previous = entries[key];
      const timestamp = at.toISOString();
      if (previous?.hash === hash) {
        if (previous.lastSeenAt === timestamp) {
          return;
        }
        entries[key] = { ...previous, lastSeenAt: timestamp };
      } else {
        entries[key] = {
          hash,
          firstSeenAt: previous?.firstSeenAt ?? timestamp,
          lastSeenAt: timestamp,
          // A new model has no known update yet; an actually changed definition does.
          ...(previous === undefined ? {} : { lastChangedAt: timestamp }),
        };
      }
      prune();
      schedule();
    },
    updatedAt(provider, model) {
      const changed = entries[keyOf(provider, model)]?.lastChangedAt;
      const timestamp =
        changed === undefined ? Number.NaN : Date.parse(changed);
      return Number.isFinite(timestamp) ? timestamp : undefined;
    },
    flush,
  };
}

let shared: ModelHistory | undefined;

/** The page's shared history, lazily using localStorage when the browser permits it. */
export function sharedModelHistory(): ModelHistory {
  if (shared === undefined) {
    let storage: HistoryStorage | undefined;
    try {
      storage = globalThis.localStorage;
    } catch {
      storage = undefined;
    }
    shared = createModelHistory(storage);
  }
  return shared;
}
