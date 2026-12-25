// Discovery of the installation-wide filter list at Pi root, with missing and multiple rows left unresolved. Runtime
// thing ids come from the kind listing, never from configuration or hardcoded ids.

import { idOf, PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { useThing, useThings } from "@earendil-works/pi-roam/v1/web";

import { MODEL_FILTERS_READ, ModelFiltersKind } from "./contract.ts";

export function useModelFiltersThing() {
  const listed = useThings(PI_WORKSPACE, {
    kind: ModelFiltersKind,
    from: "here",
  });
  const row =
    listed.kind === "ready" && listed.rows.length === 1
      ? listed.rows[0]
      : undefined;
  const multiple = listed.kind === "ready" && listed.rows.length > 1;
  const thing = row === undefined ? undefined : idOf(ModelFiltersKind, row);
  const hold = useThing(
    ModelFiltersKind,
    PI_WORKSPACE,
    thing,
    MODEL_FILTERS_READ,
  );
  return { hold, multiple, thing };
}
