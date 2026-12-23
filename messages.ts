// Text shown in the personal Model filters preference and its form.

import { modelFilterPlugin } from "./plugin.ts";

export const messages = modelFilterPlugin.messages({
  en: {
    preferenceTitle: "Model filters",
    preferenceGroup: "Models",
    preferenceDescription:
      "Choose which models appear in selection lists. Every enabled filter must pass.",
    settingsNote:
      "Filters apply to ModelPicker choices in composers, start/project forms and session defaults. Change model… and @mentions are not filtered. Provider scopes are optional. The current selection, read-only catalog and agent availability are unchanged.",
    latestLabel: "Latest versions only",
    latestDescription:
      "Hide superseded models using latest aliases and clear version families.",
    latestProviderLabel: "Latest provider regex (optional)",
    excludeLabel: "Exclusion regex",
    excludeDescription:
      "Hide models whose id or display name matches this JavaScript regex, case-insensitively.",
    onlyLabel: "Only regex",
    onlyDescription:
      "Keep only models whose id or display name matches this JavaScript regex, case-insensitively.",
    providerLabel: "Provider regex (optional)",
    providerDescription:
      "Provider regex is matched against account and provider type names, case-insensitively. Leave it blank for every provider; a prefix such as ^mistral works.",
    providerPlaceholder: "^mistral$",
    addExclusion: "Add exclusion",
    addOnly: "Add only filter",
    addRecent: "Add recent filter",
    recentLabel: "Recent models",
    recentDescription:
      "Keep models inside the month window using a best-effort released or updated date. Unknown dates stay visible.",
    monthsLabel: "Months",
    basisLabel: "Date basis",
    releasedBasis: "Released date (best effort)",
    updatedBasis: "Updated date (local history, then released)",
    removeFilter: "Remove filter",
    saveFilters: "Save filters",
    cancelChanges: "Cancel",
    blankExclusion: "Exclusion regex cannot be blank.",
    blankOnly: "Only regex cannot be blank.",
    invalidRegex: "Enter a valid JavaScript regular expression.",
    invalidProvider: "Enter a valid provider regular expression.",
    invalidMonths: "Months must be a whole number from 1 to 120.",
    duplicateFilter: "That filter is already in the list.",
    saveFailed: "Could not save model filters.",
  },
});
