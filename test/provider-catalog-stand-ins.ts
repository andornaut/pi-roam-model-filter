// Catalog fixtures and remote stand-ins for the real useSessionModels hook in public ThingPart tests.

import {
  allow,
  constant,
  deny,
  listOf,
  obj,
  ordered,
  plugin,
  Server,
  str,
} from "@earendil-works/pi-roam/v1";
import {
  ListedProvider,
  ModelInfo,
  ModelsRefreshedAt,
  ProviderId,
  type ProviderRows,
  SessionModels,
} from "@earendil-works/pi-roam/v1/providers";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import {
  type StandIn,
  standInRows,
} from "@earendil-works/pi-roam/v1/testing/page";

// Mirror the provider remote's wire declaration so the real useSessionModels hold reads this stand-in.
const ProviderModels = plugin("pi.providers").remote("model-provider-models", {
  version: 1,
  params: { provider: ProviderId },
  hostAddress: () => Server(),
  admission: obj({}),
  state: {
    providerName: str(),
    refreshedAt: ModelsRefreshedAt,
    defined: str(),
    models: listOf(ModelInfo),
  },
});
const ListedOrder = ordered(ListedProvider, {
  key: ["provider"],
  order: ["at"],
});
const ModelOrder = ordered(ModelInfo, {
  key: ["model"],
  order: ["name", "model"],
});

export type CatalogState =
  | { readonly kind: "ready"; readonly rows: readonly ProviderRows[] }
  | { readonly kind: "loading" | "unavailable" }
  | { readonly kind: "failed"; readonly error: string };

export function modelInfo(id: string, name: string): ModelInfo {
  return {
    model: ids.model(id),
    name,
    reasoning: false,
    contextWindow: 1_048_576,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  };
}

export function providerRow(
  id: string,
  name: string,
  providerName: string,
  models: readonly ModelInfo[],
): ProviderRows {
  return {
    provider: ids.thing(id) as ProviderId,
    name,
    providerName,
    models: [...models],
  };
}

export function readyCatalog(rows: readonly ProviderRows[]): CatalogState {
  return { kind: "ready", rows };
}

export function catalogStandIns(state: CatalogState): StandIn[] {
  const rows = state.kind === "ready" ? state.rows : [];
  const listed = standInRows(
    "preview-listed",
    ListedOrder,
    rows.map((row, at) => ({ provider: row.provider, name: row.name, at })),
  );
  const modelLists = rows.map((row, index) =>
    standInRows(`preview-models-${index}`, ModelOrder, row.models),
  );
  const session: StandIn = {
    serve: (host) => {
      host.serve(
        SessionModels,
        (_params, _principal, _admitted, self) => ({
          complete: constant(state.kind === "ready"),
          providers: constant(rows.map((row) => row.provider)),
          listed: listed.list(self, "listed").value,
          definition: async () => {
            throw new Error("Not used by the preview");
          },
          list: async () => [...rows],
          typed: async () => [],
        }),
        {
          admit: () =>
            constant(
              state.kind === "unavailable"
                ? deny("preview catalog unavailable")
                : allow({}),
            ),
        },
      );
    },
  };
  const providers: StandIn = {
    serve: (host) => {
      host.serve(
        ProviderModels,
        ({ provider }, _principal, _admitted, self) => {
          const index = rows.findIndex((row) => row.provider === provider);
          const row = rows[index];
          const models = modelLists[index];
          if (row === undefined || models === undefined) {
            throw new Error("Unknown preview provider");
          }
          return {
            providerName: constant(row.providerName),
            refreshedAt: constant<ModelsRefreshedAt>({ kind: "none" }),
            defined: constant(""),
            models: models.list(self, "models").value,
          };
        },
        { admit: () => constant(allow({})) },
      );
    },
  };
  return [listed, ...modelLists, session, providers];
}
