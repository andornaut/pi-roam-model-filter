// The active Pi-wide Settings thing and the legacy preference declaration. The preference remains registered only so a
// separately approved migration can export its stored rows; this facet never reads, migrates or deletes those rows.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";

import {
  FilterSettings,
  ModelFilters,
  ModelFiltersKind,
  SEED_FILTERS,
} from "./contract.ts";
import { modelFilterPlugin } from "./plugin.ts";

const FiltersValue = modelFilterPlugin.thingValue(ModelFiltersKind, "filters", {
  version: 1,
  schema: FilterSettings,
  empty: SEED_FILTERS,
});

export default defineFacet((host, self) => {
  self.contribute(Preferences, [ModelFilters]);
  thingServer(host, ModelFiltersKind, {
    values: [FiltersValue],
    implement: ({ self, thing }) => {
      const value = FiltersValue.at(self, thing);
      const stored = value.value;
      return {
        filters: () => self.derive([stored], ([now]) => now.filters),
        configure: async (next, ctx) => {
          await value.update(() => next, ctx);
          return next;
        },
      };
    },
    making: async ({ input, thing }, ctx) => {
      await FiltersValue.start(thing, input, ctx);
    },
  });
});
