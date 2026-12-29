// QR tool: connects the settings form, live preview, logo, profiles, and export.

import {
  CORNER_TYPES,
  CUSTOM_PRESET,
  DEFAULT_SETTINGS,
  DOT_TYPES,
  LABEL_FONTS,
  NOVELTY_STYLES,
  PRESETS,
  PROFILE_VERSION,
  STYLE_KEYS
} from "./config.js";
import { contrastRatio, luminance } from "./color.js";
import { createHistory } from "./history.js";
import { randomStyle } from "./randomizer.js";
import { exportQr, isImageVisible, RASTER_SCALE, renderQr } from "./renderer.js";
import { applySettings, normalizeProfileSettings, readSettings } from "./settings.js";
import {
  blobToDataUrl,
  byId,
  downloadBlob,
  loadImage,
  setStatus,
  todayStamp,
  updateRangeOutputs
} from "../../js/utils.js";

const RENDER_DELAY_MS = 30;
const HISTORY_DELAY_MS = 500;
const SCAN_CHECK_DELAY_MS = 400;
/** Below this ratio, phone cameras start to struggle in poor light. */
const MIN_SCAN_CONTRAST = 3;

const form = byId("controlsForm");
const mount = byId("qrMount");
const statusText = byId("statusText");
const downloadButton = byId("downloadButton");
const scanCheck = byId("scanCheck");

/** The embedded image as a data URL, or null. */
let imageDataUrl = null;
/** The SVG on screen and the settings it was made from, or null if the last render failed. */
let rendered = null;
let renderId = 0;
let renderTimer;
let imageRequestId = 0;
let historyTimer;
let scanCheckTimer;

const history = createHistory(
  (a, b) => a.imageDataUrl === b.imageDataUrl && JSON.stringify(a.settings) === JSON.stringify(b.settings)
);

const reportStatus = (message) => setStatus(statusText, message);
const reportError = (message) => setStatus(statusText, message, true);

/* ---------- Form ---------- */

function fillSelect(id, options) {
  byId(id).replaceChildren(...options.map(({ value, label }) => new Option(label, value)));
}

/** Show only the controls that apply to the current settings. */
function syncForm(settings) {
  updateRangeOutputs(form);

  byId("backgroundColor").disabled = settings.noBackground;
  byId("previewBackgroundFields").hidden = !settings.noBackground;
  byId("gradientFields").hidden = !settings.enableGradient;
  byId("gradientRotationField").hidden = settings.gradientType !== "linear";
  byId("dotColor").disabled = settings.enableGradient;
  byId("imageFields").hidden = !imageDataUrl;
  byId("outlineFields").hidden = !settings.enableOutline;
  byId("textDecorationFields").hidden = !settings.enableTextDecoration;

  const novelty = NOVELTY_STYLES.find((style) => style.value === settings.optionalStyle);
  const effect = byId("optionalStyleEffect");
  effect.hidden = !novelty?.overrides;
  if (novelty?.overrides) {
    const replaced = document.querySelector(`label[for="${novelty.overrides}"]`).textContent;
    effect.textContent = `“${novelty.label}” replaces the “${replaced}” setting.`;
  }

  mount.style.setProperty("--preview-backdrop", settings.noBackground ? settings.previewBackgroundColor : "");
}

/* ---------- Rendering ---------- */

function showRenderError(message) {
  rendered = null;
  clearTimeout(scanCheckTimer);
  setScanCheck("");
  mount.classList.add("is-stale");
  downloadButton.disabled = true;
  reportError(message);
}

async function render(message = "Preview updated.") {
  clearTimeout(renderTimer);
  clearTimeout(scanCheckTimer);
  renderId += 1;
  const id = renderId;
  const settings = readSettings();
  syncForm(settings);

  if (!settings.qrData.trim()) {
    showRenderError("Enter a URL or some text to create a QR code.");
    return;
  }

  try {
    const { svg, isReadable } = await renderQr(settings, imageDataUrl);
    if (id !== renderId) {
      return; // A newer change is already being rendered.
    }

    rendered = { svg, settings };
    mount.replaceChildren(svg);
    mount.classList.remove("is-stale");
    downloadButton.disabled = false;
    updateExportNote();
    scanCheckTimer = setTimeout(() => checkScan(id, settings, isReadable), SCAN_CHECK_DELAY_MS);

    if (imageDataUrl && !isImageVisible(svg)) {
      reportError("The image is too small to see. Increase its size or the error correction, or reduce its margin.");
    } else {
      reportStatus(message);
    }
  } catch (error) {
    if (id === renderId) {
      showRenderError(error.message);
    }
  }
}

/** Apply a complete change, such as a preset, as one undo step. */
function applyChange(change, message) {
  recordHistory(); // Keep edits made just before this change as their own step.
  change();
  recordHistory();
  return render(message);
}

function handleFormInput(event) {
  const key = event.target.id;
  if (!(key in DEFAULT_SETTINGS)) {
    return; // File inputs and the image URL have their own handlers.
  }

  if (key === "artisticPreset") {
    applyPreset(event.target.value);
    return;
  }

  if (STYLE_KEYS.has(key)) {
    byId("artisticPreset").value = CUSTOM_PRESET;
  }

  syncForm(readSettings());
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, RENDER_DELAY_MS);
  // Dragging a slider or typing becomes one step once it pauses.
  clearTimeout(historyTimer);
  historyTimer = setTimeout(recordHistory, HISTORY_DELAY_MS);
}

function applyPreset(name) {
  const preset = PRESETS[name];
  if (preset) {
    applySettings(preset.style);
    recordHistory();
    render(`Applied preset: ${preset.label}.`);
  }
}

function randomizeAppearance() {
  applyChange(() => applySettings(randomStyle()), "Randomized a new look.");
}

function resetDefaults() {
  applyChange(() => {
    setImage(null);
    applySettings(DEFAULT_SETTINGS);
  }, "Settings reset to defaults.");
}

/* ---------- Scan check ---------- */

function setScanCheck(message, isWarning = false) {
  scanCheck.hidden = !message;
  // Leave unchanged text alone so screen readers do not repeat it after every edit.
  if (scanCheck.textContent !== message) {
    scanCheck.textContent = message;
  }
  scanCheck.dataset.state = isWarning ? "warning" : "ok";
}

/** A warning about the chosen colors, or an empty string. */
function describeContrastProblem(settings) {
  const background = settings.noBackground ? settings.previewBackgroundColor : settings.backgroundColor;
  const surface = settings.noBackground ? "preview backdrop" : "background";
  const dotColors = settings.enableGradient ? [settings.gradientStart, settings.gradientEnd] : [settings.dotColor];
  const colors = [...dotColors, settings.cornerColor];

  if (colors.some((color) => luminance(color) > luminance(background))) {
    return `Some colors are lighter than the ${surface}. Many scanners need dark dots on a light background.`;
  }

  const lowest = Math.min(...colors.map((color) => contrastRatio(color, background)));
  // Round down, so a ratio just under the minimum is not shown as meeting it.
  return lowest < MIN_SCAN_CONTRAST
    ? `Low contrast with the ${surface} (${(Math.floor(lowest * 10) / 10).toFixed(1)}:1). Aim for at least ${MIN_SCAN_CONTRAST}:1.`
    : "";
}

async function checkScan(id, settings, isReadable) {
  const contrastProblem = describeContrastProblem(settings);
  if (contrastProblem) {
    setScanCheck(contrastProblem, true);
    return;
  }

  let readable;
  try {
    readable = await isReadable();
  } catch {
    readable = null; // The scanner could not be loaded, so there is nothing to report.
  }
  if (id !== renderId) {
    return;
  }

  if (readable === null) {
    setScanCheck("");
  } else if (readable) {
    setScanCheck("Scan check passed.");
  } else {
    setScanCheck("Scan check failed: this code may not be readable. Try simpler shapes or a smaller image.", true);
  }
}

/* ---------- Undo and redo ---------- */

function updateHistoryButtons() {
  byId("undoButton").disabled = !history.canUndo;
  byId("redoButton").disabled = !history.canRedo;
}

function recordHistory() {
  clearTimeout(historyTimer);
  history.record({ settings: readSettings(), imageDataUrl });
  updateHistoryButtons();
}

function stepHistory(direction) {
  recordHistory(); // Include an edit that has not been recorded yet.
  if (direction === "undo" ? !history.canUndo : !history.canRedo) {
    return;
  }

  const snapshot = history[direction]();
  setImage(snapshot.imageDataUrl);
  applySettings(snapshot.settings);
  updateHistoryButtons();
  render(direction === "undo" ? "Undid the last change." : "Redid the change.");
}

function handleShortcut(event) {
  const isUndoKey = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "z";
  // Text fields keep the browser's own undo, and the shortcut only applies while this tool is open.
  if (!isUndoKey || event.target.matches("textarea, input[type=text], input[type=url]") || !form.offsetParent) {
    return;
  }
  event.preventDefault();
  stepHistory(event.shiftKey ? "redo" : "undo");
}

/* ---------- Embedded image ---------- */

function setImage(dataUrl) {
  imageRequestId += 1; // Drop any image that is still loading.
  imageDataUrl = dataUrl;
  byId("logoUpload").value = "";
  byId("imageUrlInput").value = "";
}

/** Load an image as a self-contained data URL, so previews, exports, and profiles all include it. */
async function embedImage(getBlob, description) {
  imageRequestId += 1;
  const id = imageRequestId;
  reportStatus(`Loading ${description}…`);

  try {
    const dataUrl = await blobToDataUrl(await getBlob());
    await loadImage(dataUrl);
    if (id !== imageRequestId) {
      return;
    }
    applyChange(() => setImage(dataUrl), `Embedded ${description}.`);
  } catch (error) {
    if (id === imageRequestId) {
      reportError(`Could not embed ${description}. ${error.message}`);
    }
  }
}

async function fetchImage(url) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error("The site is unreachable or does not allow embedding. Download the image and upload it instead.");
  }
  if (!response.ok) {
    throw new Error(`The server answered with status ${response.status}.`);
  }
  return response.blob();
}

function handleImageUpload(event) {
  const [file] = event.target.files;
  if (file) {
    embedImage(() => file, file.name);
  }
}

function handleImageUrlLoad() {
  const value = byId("imageUrlInput").value.trim();
  if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) {
    reportError("Enter an image URL that starts with http:// or https://.");
    return;
  }
  embedImage(() => fetchImage(value), "image from URL");
}

/* ---------- Profiles ---------- */

function saveProfile() {
  const profile = {
    profileVersion: PROFILE_VERSION,
    savedAt: new Date().toISOString(),
    settings: { ...readSettings(), imageDataUrl }
  };
  const blob = new Blob([`${JSON.stringify(profile, null, 2)}\n`], { type: "application/json" });
  downloadBlob(blob, `qr-style-profile-${todayStamp()}.json`);
  reportStatus("Profile saved.");
}

async function handleProfileUpload(event) {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  try {
    const parsed = JSON.parse(await file.text());
    const rawSettings = parsed?.settings ?? parsed;
    if (
      typeof rawSettings !== "object" ||
      rawSettings === null ||
      !Object.keys(DEFAULT_SETTINGS).some((key) => key in rawSettings)
    ) {
      throw new Error("It does not contain QR code settings.");
    }

    const image = typeof rawSettings.imageDataUrl === "string" ? rawSettings.imageDataUrl : "";
    await applyChange(() => {
      setImage(image.startsWith("data:image/") ? image : null);
      applySettings(normalizeProfileSettings(rawSettings));
    }, `Loaded profile: ${file.name}.`);

    // Older profiles stored the address of an image instead of the image itself.
    if (/^https?:\/\//i.test(image)) {
      await embedImage(() => fetchImage(image), "image from profile");
    }
  } catch (error) {
    reportError(
      `Could not load ${file.name}. ${error instanceof SyntaxError ? "It is not valid JSON." : error.message}`
    );
  } finally {
    event.target.value = "";
  }
}

/* ---------- Export ---------- */

function updateExportNote() {
  const isVector = byId("downloadFormat").value === "svg";
  const pixels = Number(byId("qrSize").value) * RASTER_SCALE;
  byId("exportNote").textContent = isVector
    ? "Vector file that scales to any size."
    : `Exports at ${pixels} × ${pixels} pixels.`;
}

/** Name files after the encoded site, or the first words of other text. */
function exportFilename(data, format) {
  const text = data.trim();
  const source = /^https?:\/\//i.test(text) && URL.canParse(text) ? new URL(text).hostname.replace(/^www\./, "") : text;
  const slug = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
  return `qr-${slug || "code"}-${todayStamp()}.${format === "jpeg" ? "jpg" : format}`;
}

async function downloadQr() {
  if (!rendered) {
    return;
  }

  const { svg, settings } = rendered;
  const format = byId("downloadFormat").value;
  downloadButton.disabled = true;

  try {
    const filename = exportFilename(settings.qrData, format);
    downloadBlob(await exportQr(svg, settings, format), filename);
    reportStatus(`Downloaded ${filename}.`);
  } catch (error) {
    reportError(`Download failed. ${error.message}`);
  } finally {
    downloadButton.disabled = !rendered;
  }
}

/* ---------- Setup ---------- */

export function init() {
  const presetOptions = Object.entries(PRESETS).map(([value, { label }]) => ({ value, label }));
  fillSelect("artisticPreset", [...presetOptions, { value: CUSTOM_PRESET, label: "Custom" }]);
  fillSelect("dotType", DOT_TYPES);
  fillSelect("cornerSquareType", CORNER_TYPES);
  fillSelect("cornerDotType", CORNER_TYPES);
  fillSelect("optionalStyle", NOVELTY_STYLES);
  fillSelect("textDecorationFont", LABEL_FONTS);

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", handleFormInput);

  byId("logoUpload").addEventListener("change", handleImageUpload);
  byId("loadImageUrl").addEventListener("click", handleImageUrlLoad);
  byId("imageUrlInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleImageUrlLoad();
    }
  });
  byId("removeImage").addEventListener("click", () => {
    applyChange(() => setImage(null), "Removed the embedded image.");
  });

  byId("saveProfile").addEventListener("click", saveProfile);
  byId("loadProfile").addEventListener("click", () => byId("profileUpload").click());
  byId("profileUpload").addEventListener("change", handleProfileUpload);
  byId("resetDefaults").addEventListener("click", resetDefaults);
  byId("randomizeStyle").addEventListener("click", randomizeAppearance);
  byId("undoButton").addEventListener("click", () => stepHistory("undo"));
  byId("redoButton").addEventListener("click", () => stepHistory("redo"));
  document.addEventListener("keydown", handleShortcut);
  byId("downloadFormat").addEventListener("change", updateExportNote);
  downloadButton.addEventListener("click", downloadQr);

  applySettings(DEFAULT_SETTINGS);
  recordHistory();
  render("Ready.");
}
