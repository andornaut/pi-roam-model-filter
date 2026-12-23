// Text shown by the installation-wide Model filters Settings thing, its form and the inactive legacy export.

import { modelFilterPlugin } from "./plugin.ts";

export const messages = modelFilterPlugin.messages({
  en: {
    preferenceTitle: "Model filters",
    preferenceDescription:
      "Choose which models ModelPicker shows for this Pi. Every enabled filter must pass.",
    tickRead: "Read the installation-wide model filters",
    tickEdit: "Edit the installation-wide model filters",
    readOnlyNote: "Read-only here. Edit at the Pi-root Settings thing.",
    multipleSettings: [
      "More than one installation-wide Model filters Settings thing was found.",
      "Showing the full catalog until this is resolved.",
    ].join(" "),
    settingsNote: [
      "Only ModelPicker is filtered. The current choice and other model lists are unchanged.",
      "Missing or ambiguous Settings show all models.",
    ].join(" "),
    latestLabel: "Latest versions only",
    latestDescription: "Hide superseded model versions.",
    latestProviderLabel: "Provider regex for latest filter (optional)",
    excludeLabel: "Model regex (exclusion)",
    excludeFilterLabel: "Exclusion filter",
    excludeDescription: "Hide matching model IDs or names.",
    onlyLabel: "Model regex (only)",
    onlyFilterLabel: "Only filter",
    onlyDescription: "Show only matching model IDs or names.",
    modelRegexLabel: "Model regex",
    modelRegexPlaceholder: "^mistral[- ]5\\b",
    providerLabel: "Provider regex (optional)",
    providerDescription:
      "Matches provider account or type name, case-insensitively. Blank means all providers.",
    providerPlaceholder: "^mistral$",
    addFilterTitle: "Add filter",
    addFilterTypeLabel: "Filter type",
    addFilterTypePlaceholder: "Choose filter type",
    addFilter: "Add filter",
    recentLabel: "Recent models",
    recentDescription:
      "Keep models within the month window. Unknown dates stay visible.",
    monthsLabel: "Months",
    basisLabel: "Date basis",
    releasedBasis: "Released",
    updatedBasis: "Updated",
    removeFilter: "Remove filter",
    saveFilters: "Save filters",
    cancelChanges: "Cancel",
    blankExclusion: "Model regex (exclusion) cannot be blank.",
    blankOnly: "Model regex (only) cannot be blank.",
    invalidRegex: "Enter a valid JavaScript regular expression.",
    invalidProvider: "Enter a valid provider regular expression.",
    invalidMonths: "Months must be a whole number from 1 to 120.",
    duplicateFilter: "That filter is already in the list.",
    saveFailed: "Could not save model filters.",
  },
});
