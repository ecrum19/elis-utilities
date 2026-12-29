export const byId = (id) => document.getElementById(id);

export function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.dataset.state = isError ? "error" : "ok";
}

export function formatBytes(byteCount) {
  if (!Number.isFinite(byteCount) || byteCount <= 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB"];
  const unitIndex = Math.min(Math.floor(Math.log(byteCount) / Math.log(1024)), units.length - 1);
  const value = byteCount / 1024 ** unitIndex;
  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

export function pluralize(count, noun) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}

/** Show each range input's value, with its data-unit, in the matching <output>. */
export function updateRangeOutputs(root) {
  for (const output of root.querySelectorAll("output[for]")) {
    const input = byId(output.htmlFor.value);
    const value = Math.round(Number(input.value) * Number(input.dataset.scale ?? 1));
    output.textContent = `${value}${input.dataset.unit ?? ""}`;
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Some browsers start the download asynchronously, so keep the URL alive briefly.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(blob);
  });
}

export async function loadImage(source) {
  const isBlob = source instanceof Blob;
  const url = isBlob ? URL.createObjectURL(source) : source;
  const image = new Image();
  image.src = url;

  try {
    await image.decode();
    return image;
  } catch {
    throw new Error("The file is not an image this browser can read.");
  } finally {
    if (isBlob) {
      URL.revokeObjectURL(url);
    }
  }
}

export function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The browser could not create the output image."))),
      mimeType,
      quality
    );
  });
}
