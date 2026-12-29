// Reads and writes the QR settings form, and migrates loaded profiles.

import { DEFAULT_SETTINGS, NOVELTY_STYLES } from "./config.js";
import { byId } from "../../js/utils.js";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function readControl(control) {
  switch (control.type) {
    case "checkbox":
      return control.checked;
    case "range":
      return Number(control.value);
    default:
      return control.value;
  }
}

/** Whether a value, possibly from an edited profile file, suits its control. */
function isValidFor(control, value) {
  switch (control.type) {
    case "checkbox":
      return typeof value === "boolean";
    case "range":
      return typeof value === "number" && Number.isFinite(value);
    case "color":
      return HEX_COLOR.test(value);
    case "select-one":
      return [...control.options].some((option) => option.value === value);
    default:
      return typeof value === "string";
  }
}

export function readSettings() {
  return Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map((key) => [key, readControl(byId(key))]));
}

/** Write the given settings to the form. Unknown keys are ignored, invalid values use the default. */
export function applySettings(settings) {
  for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
    if (!(key in settings)) {
      continue;
    }

    const control = byId(key);
    const value = isValidFor(control, settings[key]) ? settings[key] : fallback;

    if (control.type === "checkbox") {
      control.checked = value;
    } else {
      control.value = String(value); // Range inputs clamp to their own min and max.
    }
  }
}

/** Complete a loaded profile, and move novelty types that early profiles stored on the base selectors. */
export function normalizeProfileSettings(rawSettings) {
  const settings = { ...DEFAULT_SETTINGS, ...rawSettings };

  if (settings.optionalStyle === "none") {
    const legacyStyle = NOVELTY_STYLES.find((style) => style.overrides && settings[style.overrides] === style.type);
    settings.optionalStyle = legacyStyle?.value ?? "none";
  }

  return settings;
}
