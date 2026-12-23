// The server facet registers the personal preference's declaration and schema. Preference storage and live reads are
// the preferences plugin's; this plugin owns only the filter list's meaning.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { ModelFilters } from "./contract.ts";

export default defineFacet((_host, self) => {
  self.contribute(Preferences, [ModelFilters]);
});
