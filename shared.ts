// Discovery of the one active installation-wide filter list. Runtime thing ids come from the kind listing, never from
// configuration or hardcoded ids.

import { idOf, PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { useThing, useThings } from "@earendil-works/pi-roam/v1/web";

import { MODEL_FILTERS_READ, ModelFiltersKind } from "./contract.ts";

/** The Pi-root Settings row and its live hold, shared by the form wrapper and ModelPicker. */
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
  return { hold, listed, multiple, row, thing };
}
