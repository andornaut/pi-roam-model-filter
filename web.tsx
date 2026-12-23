// The plugin's page facet on public Pi Roam: register preferences and replace only the ModelPicker component. Change
// model… and @mentions keep their built-in behavior; no core registry or fork is required.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, componentOf } from "@earendil-works/pi-roam/v1/web";
import { preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { ModelPicker } from "@earendil-works/pi-roam/v1/web/providers";
import { ModelFilters } from "./contract.ts";
import { ModelFilterForm } from "./form.tsx";
import { messages } from "./messages.ts";
import { ModelPickerReplacement } from "./model-picker.tsx";

export default defineFacet((_host, self) => {
  preferenceView(self, {
    preference: ModelFilters,
    title: messages.message("preferenceTitle"),
    group: messages.message("preferenceGroup"),
    description: messages.message("preferenceDescription"),
    component: ModelFilterForm,
  });
  self.contribute(Translations, messages.translations);
  self.contribute(Components, [
    componentOf(ModelPicker, ModelPickerReplacement, { replaces: true }),
  ]);
});
