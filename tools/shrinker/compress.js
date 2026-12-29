// File compression without any UI: images are redrawn smaller, PDFs are rebuilt from page images.

import { canvasToBlob, loadImage } from "../../js/utils.js";

const PDFJS_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build/pdf.mjs";
const PDFJS_WORKER_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build/pdf.worker.mjs";
const PDF_LIB_URL = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm";

/** Page resolution at 100%. PDF units are 1/72 inch. */
export const PDF_MAX_DPI = 200;
const PDF_UNITS_PER_INCH = 72;
/** Keeps poster-sized pages within browser canvas limits. */
const MAX_PAGE_PIXELS = 40_000_000;

// The PDF libraries are large, so load them only once a PDF is selected.
let pdfJsPromise;

function loadPdfJs() {
  pdfJsPromise ??= import(PDFJS_URL).then(
    (pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      return pdfjs;
    },
    () => {
      pdfJsPromise = undefined;
      throw new Error("The PDF library could not be loaded. Check your connection.");
    }
  );
  return pdfJsPromise;
}

/** Open a PDF, pass it to `callback`, and always release its worker. */
async function withPdf(file, callback) {
  const pdfjs = await loadPdfJs();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });

  try {
    return await callback(await loadingTask.promise);
  } catch (error) {
    if (error.name === "PasswordException") {
      throw new Error("This PDF is password-protected. Remove the password first.", { cause: error });
    }
    if (error.name === "InvalidPDFException") {
      throw new Error("This file is damaged or not a valid PDF.", { cause: error });
    }
    throw error;
  } finally {
    await loadingTask.destroy();
  }
}

export function getFileKind(file) {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    return "pdf";
  }
  return file.type.startsWith("image/") ? "image" : "unsupported";
}

/** A short description of the file's contents, such as "3 pages". Throws if it cannot be read. */
export async function describeFile(file, kind) {
  if (kind === "pdf") {
    const pageCount = await withPdf(file, (pdf) => pdf.numPages);
    return pageCount === 1 ? "1 page" : `${pageCount} pages`;
  }
  const image = await loadImage(file);
  return `${image.naturalWidth} × ${image.naturalHeight} px`;
}

/* ---------- Canvas helpers ---------- */

function createCanvas(width, height, background) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");

  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  return { canvas, context };
}

function convertToGrayscale({ canvas, context }) {
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = imageData;

  for (let index = 0; index < data.length; index += 4) {
    const gray = Math.round(data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114);
    data[index] = gray;
    data[index + 1] = gray;
    data[index + 2] = gray;
  }

  context.putImageData(imageData, 0, 0);
}

function hasTransparency({ canvas, context }) {
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);

  for (let index = 3; index < data.length; index += 4) {
    if (data[index] !== 255) {
      return true;
    }
  }

  return false;
}

/* ---------- Images ---------- */

async function compressImage(file, options) {
  const image = await loadImage(file);
  const width = image.naturalWidth * options.scale;
  const height = image.naturalHeight * options.scale;
  let surface = createCanvas(width, height);
  surface.context.drawImage(image, 0, 0, surface.canvas.width, surface.canvas.height);

  const usePng = options.imageOutputMode === "png" || (options.imageOutputMode === "auto" && hasTransparency(surface));
  if (!usePng) {
    // JPEG has no transparency; without a white base, clear areas turn black.
    const opaque = createCanvas(width, height, "#ffffff");
    opaque.context.drawImage(surface.canvas, 0, 0);
    surface = opaque;
  }

  if (options.grayscale) {
    convertToGrayscale(surface);
  }

  return {
    blob: await canvasToBlob(surface.canvas, usePng ? "image/png" : "image/jpeg", options.quality),
    extension: usePng ? "png" : "jpg"
  };
}

/* ---------- PDFs ---------- */

function getPageRaster(page, options) {
  const pageSize = page.getViewport({ scale: 1 });
  const requested = (PDF_MAX_DPI / PDF_UNITS_PER_INCH) * options.scale;
  const limit = Math.sqrt(MAX_PAGE_PIXELS / (pageSize.width * pageSize.height));
  const viewport = page.getViewport({ scale: Math.min(requested, limit) });
  return { pageSize, viewport, pixels: viewport.width * viewport.height };
}

async function renderPage(page, viewport, options) {
  const surface = createCanvas(viewport.width, viewport.height, "#ffffff");
  await page.render({ canvasContext: surface.context, viewport }).promise;

  if (options.grayscale) {
    convertToGrayscale(surface);
  }

  return canvasToBlob(surface.canvas, `image/${options.pdfRasterFormat}`, options.quality);
}

async function compressPdf(file, options, onProgress) {
  const { PDFDocument } = await import(PDF_LIB_URL);

  return withPdf(file, async (pdf) => {
    const output = await PDFDocument.create();

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      onProgress?.(pageNumber, pdf.numPages);
      const page = await pdf.getPage(pageNumber);
      const { pageSize, viewport } = getPageRaster(page, options);
      const bytes = await (await renderPage(page, viewport, options)).arrayBuffer();
      const image = options.pdfRasterFormat === "png" ? await output.embedPng(bytes) : await output.embedJpg(bytes);

      // Only the image resolution changes; the page keeps its original paper size.
      const { width, height } = pageSize;
      output.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
      page.cleanup();
    }

    return { blob: new Blob([await output.save()], { type: "application/pdf" }), extension: "pdf" };
  });
}

/** Compress one file. Resolves to its new contents and file name. */
export async function compressFile(file, kind, options, onProgress) {
  const { blob, extension } =
    kind === "pdf" ? await compressPdf(file, options, onProgress) : await compressImage(file, options);
  const baseName = file.name.replace(/\.[^./\\]+$/, "");
  return { blob, name: `${baseName}-shrunk.${extension}` };
}

/* ---------- Estimates ---------- */

async function estimatePdf(file, options) {
  return withPdf(file, async (pdf) => {
    // Render the first, middle, and last page, then scale by the area of all pages.
    const samplePages = new Set([1, Math.ceil(pdf.numPages / 2), pdf.numPages]);
    const bytesPerPixel = [];
    let totalPixels = 0;

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const { viewport, pixels } = getPageRaster(page, options);
      totalPixels += pixels;

      if (samplePages.has(pageNumber)) {
        bytesPerPixel.push((await renderPage(page, viewport, options)).size / pixels);
      }
      page.cleanup();
    }

    const average = bytesPerPixel.reduce((sum, rate) => sum + rate, 0) / bytesPerPixel.length;
    return {
      bytes: average * totalPixels,
      minimum: Math.min(...bytesPerPixel) * totalPixels,
      maximum: Math.max(...bytesPerPixel) * totalPixels
    };
  });
}

/** Predict the output size: exact for images, sampled for PDFs. */
export async function estimateFile(file, kind, options) {
  if (kind === "pdf") {
    return estimatePdf(file, options);
  }
  const { size } = (await compressImage(file, options)).blob;
  return { bytes: size, minimum: size, maximum: size };
}
