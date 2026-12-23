// The central Preferences section: the same installation-wide Settings form as the thing's Settings face, with the
// seeded thing found by kind at Pi root rather than by a hardcoded runtime id.

import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import {
  ErrorLine,
  NotAvailable,
  useMessages,
  type ViewRoute,
} from "@earendil-works/pi-roam/v1/web";
import { ModelFilterForm } from "./form.tsx";
import { messages } from "./messages.ts";
import { useModelFiltersThing } from "./shared.ts";

/** Settings parts have no route segments of their own. */
const NO_ROUTE: ViewRoute<undefined> = {
  value: undefined,
  inner: [],
  go: () => {},
  replace: () => {},
};

/** The central Preferences section, holding Pi's one model-filter Settings thing and reusing its form. */
export function ModelFiltersPreferences() {
  const { t } = useMessages(messages);
  const { hold, listed, multiple, row, thing } = useModelFiltersThing();
  if (multiple) return <ErrorLine text={t("multipleSettings")} />;
  if (listed.kind === "failed") return <ErrorLine text={listed.error} />;
  if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
  if (listed.kind === "unavailable" || hold.kind === "unavailable")
    return <NotAvailable />;
  if (listed.kind === "ready" && thing === undefined) return <NotAvailable />;
  if (
    listed.kind === "loading" ||
    hold.kind === "loading" ||
    thing === undefined
  )
    return null;
  if (hold.kind !== "ready") return null;
  return (
    <ModelFilterForm
      held={hold.held}
      readOnly={false}
      kept={row?.kept ?? null}
      route={NO_ROUTE}
      thing={thing}
      workspace={PI_WORKSPACE}
    />
  );
}
