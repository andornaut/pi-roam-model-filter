// Pure export round trips for the approved-later migration runbook: no runtime reads or writes, and malformed or
// unsupported exports are refused before they can seed or roll back anything.

import assert from "node:assert/strict";
import { it } from "node:test";

import { SEED_FILTERS } from "../contract.ts";
import {
  exportFilters,
  FILTER_EXPORT_VERSION,
  readFiltersExport,
} from "../migration.ts";

it("round-trips a complete export without changing its source", () => {
  const before = structuredClone(SEED_FILTERS);
  const text = exportFilters(SEED_FILTERS);
  assert.deepEqual(JSON.parse(text), {
    version: FILTER_EXPORT_VERSION,
    value: SEED_FILTERS,
  });
  assert.deepEqual(readFiltersExport(text), SEED_FILTERS);
  assert.deepEqual(SEED_FILTERS, before);
});

it("refuses malformed JSON, unsupported versions and invalid filter lists", () => {
  assert.throws(() => readFiltersExport("{"), /not valid JSON/);
  assert.throws(
    () =>
      readFiltersExport(JSON.stringify({ version: 2, value: SEED_FILTERS })),
    /unsupported version or invalid filters/,
  );
  assert.throws(
    () =>
      readFiltersExport(
        JSON.stringify({
          version: FILTER_EXPORT_VERSION,
          value: {
            filters: [{ kind: "exclude", enabled: true, pattern: "" }],
          },
        }),
      ),
    /unsupported version or invalid filters/,
  );
  assert.throws(
    () =>
      readFiltersExport(
        JSON.stringify({
          version: FILTER_EXPORT_VERSION,
          value: {
            filters: [
              {
                kind: "recent",
                enabled: true,
                months: 6,
                basis: "updated",
              },
            ],
          },
        }),
      ),
    /unsupported version or invalid filters/,
    "the removed Recent kind is refused even with otherwise valid fields",
  );
});
