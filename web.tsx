// The plugin's page facet: register the installation-wide Settings thing and its reusable form, expose the same form in
// central Preferences, and replace only ModelPicker. Change model… and @mentions keep their built-in behavior.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
  Components,
  componentOf,
  SettingsIcon,
  thingPage,
} from "@earendil-works/pi-roam/v1/web";
import { preferenceSection } from "@earendil-works/pi-roam/v1/web/preferences";
import { ModelPicker } from "@earendil-works/pi-roam/v1/web/providers";
import { MODEL_FILTERS_READ, ModelFiltersKind } from "./contract.ts";
import { ModelFilterForm } from "./form.tsx";
import { messages } from "./messages.ts";
import { ModelPickerReplacement } from "./model-picker.tsx";
import { ModelFiltersPreferences } from "./preferences.tsx";

export default defineFacet((_host, self) => {
  thingPage(self, ModelFiltersKind, {
    title: messages.message("preferenceTitle"),
    icon: SettingsIcon,
    views: [],
    settings: { component: ModelFilterForm, read: MODEL_FILTERS_READ },
  });
  preferenceSection(self, {
    name: "model-filters",
    title: messages.message("preferenceTitle"),
    icon: SettingsIcon,
    component: ModelFiltersPreferences,
  });
  self.contribute(Translations, messages.translations);
  self.contribute(Components, [
    componentOf(ModelPicker, ModelPickerReplacement, { replaces: true }),
  ]);
});
