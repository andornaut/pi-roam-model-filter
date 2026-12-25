// The plugin's page facet: register the installation-wide Settings thing and its reusable form, and replace only
// ModelPicker. Change model… and @mentions keep their built-in behavior.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
  componentOf,
  Components,
  SettingsIcon,
  thingPage,
} from "@earendil-works/pi-roam/v1/web";
import { ModelPicker } from "@earendil-works/pi-roam/v1/web/providers";

import { MODEL_FILTERS_READ, ModelFiltersKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { ModelPickerReplacement } from "./picker/model-picker.tsx";
import { ModelFilterForm } from "./settings/model-filter-form.tsx";

export default defineFacet((_host, self) => {
  thingPage(self, ModelFiltersKind, {
    title: messages.message("preferenceTitle"),
    icon: SettingsIcon,
    views: [],
    settings: { component: ModelFilterForm, read: MODEL_FILTERS_READ },
  });
  self.contribute(Translations, messages.translations);
  self.contribute(Components, [
    componentOf(ModelPicker, ModelPickerReplacement, { replaces: true }),
  ]);
});
