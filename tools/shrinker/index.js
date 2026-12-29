// File shrinker view: file selection, size projection, batch processing, and results.

import { compressFile, describeFile, estimateFile, getFileKind, PDF_MAX_DPI } from "./compress.js";
import { byId, formatBytes, pluralize, setStatus, updateRangeOutputs } from "../../js/utils.js";

const HOSTED_BATCH_LIMIT_BYTES = 120 * 1024 * 1024;
const PROJECTION_DELAY_MS = 220;
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

const isLocal = LOCAL_HOSTNAMES.has(window.location.hostname);
const batchLimit = isLocal ? Infinity : HOSTED_BATCH_LIMIT_BYTES;

const form = byId("shrinkerForm");
const fileInput = byId("shrinkFiles");
const status = byId("shrinkerStatus");
const projection = byId("shrinkerProjection");
const summary = byId("shrinkerSummary");
const results = byId("shrinkerResults");
const processButton = byId("processShrinkFiles");
const clearButton = byId("clearShrinkResults");

/** Selected files as { file, kind, details, error }. */
let entries = [];
let isProcessing = false;
let selectionId = 0;
let projectionId = 0;
let projectionTimer;
let downloadUrls = [];

const usableEntries = () => entries.filter((entry) => !entry.error);
const totalSize = (files) => files.reduce((sum, file) => sum + file.size, 0);

function describeChange(originalSize, outputSize) {
  const percent = Math.round((Math.abs(originalSize - outputSize) / originalSize) * 100);
  const direction = outputSize <= originalSize ? "smaller" : "larger";
  return `${formatBytes(originalSize)} → ${formatBytes(outputSize)} (${percent}% ${direction})`;
}

function readOptions() {
  return {
    scale: Number(byId("shrinkScale").value) / 100,
    quality: Number(byId("shrinkQuality").value) / 100,
    pdfRasterFormat: byId("pdfRasterFormat").value,
    imageOutputMode: byId("imageOutputMode").value,
    grayscale: byId("convertGrayscale").checked
  };
}

/* ---------- Rendering ---------- */

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function createCard({ title, badge, text, isError = false }) {
  const card = createElement("article", "card", "");
  const head = createElement("div", "card-head", "");
  head.append(createElement("h4", "", title), createElement("span", `badge${isError ? " badge--error" : ""}`, badge));
  card.append(head, createElement("p", "", text));
  return card;
}

function setCallout(element, lines) {
  element.replaceChildren(
    ...lines.map(([heading, text]) => {
      const line = document.createElement("p");
      line.append(createElement("strong", "", `${heading}: `), text);
      return line;
    })
  );
  element.hidden = lines.length === 0;
}

function renderSelection() {
  byId("shrinkFilesSummary").textContent = entries.length
    ? `${pluralize(entries.length, "file")}, ${formatBytes(totalSize(entries.map((entry) => entry.file)))} total.`
    : "No files selected yet.";

  byId("shrinkFilesList").replaceChildren(
    ...entries.map(({ file, kind, details, error }) =>
      createCard({
        title: file.name,
        badge: error ? "Skipped" : kind.toUpperCase(),
        text: `${formatBytes(file.size)}, ${error ?? details}`,
        isError: Boolean(error)
      })
    )
  );
}

function clearResults() {
  downloadUrls.forEach((url) => URL.revokeObjectURL(url));
  downloadUrls = [];
  results.replaceChildren();
  setCallout(summary, []);
}

function updateControls() {
  updateRangeOutputs(form);
  const dpi = Math.round((PDF_MAX_DPI * Number(byId("shrinkScale").value)) / 100);
  byId("shrinkScaleHint").textContent =
    `PDF pages are drawn at ${dpi} DPI and keep their paper size. Images are scaled to this percentage.`;
  processButton.disabled = isProcessing || usableEntries().length === 0;
  clearButton.disabled = isProcessing;
  fileInput.disabled = isProcessing;
}

/* ---------- Projection ---------- */

function cancelProjection() {
  clearTimeout(projectionTimer);
  projectionId += 1;
}

function scheduleProjection() {
  cancelProjection();
  if (isProcessing || usableEntries().length === 0) {
    return;
  }
  projectionTimer = setTimeout(updateProjection, PROJECTION_DELAY_MS);
}

async function updateProjection() {
  const id = projectionId;
  const options = readOptions();
  const total = { original: 0, bytes: 0, minimum: 0, maximum: 0 };
  setCallout(projection, [["Projected output", "estimating…"]]);

  for (const { file, kind } of usableEntries()) {
    let estimate;
    try {
      estimate = await estimateFile(file, kind, options);
    } catch {
      estimate = null; // Processing reports the reason; leave the file out of the projection.
    }

    if (id !== projectionId) {
      return; // The files or settings changed in the meantime.
    }

    if (estimate) {
      total.original += file.size;
      total.bytes += estimate.bytes;
      total.minimum += estimate.minimum;
      total.maximum += estimate.maximum;
    }
  }

  if (total.original === 0) {
    setCallout(projection, [["Projected output", "not available for these files."]]);
    return;
  }

  const lines = [["Projected output", `${describeChange(total.original, total.bytes)}.`]];
  const minimum = formatBytes(total.minimum);
  const maximum = formatBytes(total.maximum);
  if (minimum !== maximum) {
    lines.push(["Likely range", `${minimum} to ${maximum}, based on sample pages.`]);
  }
  if (total.bytes > total.original) {
    lines.push(["Tip", "lower the resolution or quality, or keep the original files."]);
  }
  setCallout(projection, lines);
}

/* ---------- Selection ---------- */

async function inspectFile(file) {
  const kind = getFileKind(file);
  if (kind === "unsupported") {
    return { file, kind, error: "not a PDF, PNG or JPG file" };
  }

  try {
    return { file, kind, details: await describeFile(file, kind) };
  } catch (error) {
    return { file, kind, error: error.message };
  }
}

function resetSelection() {
  selectionId += 1; // Ignore any inspection still running.
  cancelProjection();
  entries = [];
  setCallout(projection, []);
  renderSelection();
  updateControls();
}

async function handleFileSelection() {
  const files = [...fileInput.files];
  resetSelection();
  const id = selectionId;

  if (files.length === 0) {
    setStatus(status, "Select files to begin.");
    return;
  }

  const batchSize = totalSize(files);
  if (batchSize > batchLimit) {
    setStatus(
      status,
      `These files total ${formatBytes(batchSize)}; the limit is ${formatBytes(batchLimit)}. Select fewer files at a time.`,
      true
    );
    return;
  }

  setStatus(status, `Reading ${pluralize(files.length, "file")}…`);
  const inspected = await Promise.all(files.map(inspectFile));
  if (id !== selectionId) {
    return;
  }

  entries = inspected;
  renderSelection();
  updateControls();
  scheduleProjection();

  const usableCount = usableEntries().length;
  const skippedCount = entries.length - usableCount;
  const skippedNote = skippedCount ? ` ${pluralize(skippedCount, "file")} will be skipped.` : "";
  setStatus(status, `${pluralize(usableCount, "file")} ready to shrink.${skippedNote}`, usableCount === 0);
}

function handleClear() {
  clearResults();
  fileInput.value = "";
  resetSelection();
  setStatus(status, "Select files to begin.");
}

/* ---------- Processing ---------- */

function addResult(file, output) {
  const card = createCard({
    title: output.name,
    badge: output.blob.size < file.size ? "Done" : "Not smaller",
    text: describeChange(file.size, output.blob.size)
  });

  const url = URL.createObjectURL(output.blob);
  downloadUrls.push(url);
  const link = createElement("a", "btn", "Download");
  link.href = url;
  link.download = output.name;
  card.append(link);
  results.append(card);
}

async function handleSubmit(event) {
  event.preventDefault();
  const batch = usableEntries();
  if (isProcessing || batch.length === 0) {
    return;
  }

  isProcessing = true;
  cancelProjection();
  clearResults();
  updateControls();

  const options = readOptions();
  let originalBytes = 0;
  let outputBytes = 0;
  let failedCount = 0;

  for (const [index, { file, kind }] of batch.entries()) {
    const progress = `Shrinking ${file.name} (${index + 1} of ${batch.length})`;
    setStatus(status, `${progress}…`);

    try {
      const output = await compressFile(file, kind, options, (page, pageCount) => {
        setStatus(status, `${progress}: page ${page} of ${pageCount}…`);
      });
      originalBytes += file.size;
      outputBytes += output.blob.size;
      addResult(file, output);
    } catch (error) {
      failedCount += 1;
      results.append(createCard({ title: file.name, badge: "Failed", text: error.message, isError: true }));
    }
  }

  isProcessing = false;
  updateControls();

  if (originalBytes > 0) {
    setCallout(summary, [["Total", `${describeChange(originalBytes, outputBytes)}.`]]);
  }
  setStatus(
    status,
    failedCount
      ? `Finished, but ${pluralize(failedCount, "file")} could not be processed.`
      : `Finished ${pluralize(batch.length, "file")}.`,
    failedCount > 0
  );
}

/* ---------- Setup ---------- */

export function init() {
  byId("shrinkLimitNote").textContent = isLocal
    ? "Running locally: no batch size limit. Very large batches can still use a lot of memory."
    : `Up to ${formatBytes(HOSTED_BATCH_LIMIT_BYTES)} per batch, to keep the browser responsive.`;

  fileInput.addEventListener("change", handleFileSelection);
  form.addEventListener("input", (event) => {
    if (event.target !== fileInput) {
      updateControls();
      scheduleProjection();
    }
  });
  form.addEventListener("submit", handleSubmit);
  clearButton.addEventListener("click", handleClear);

  updateControls();
}
