// Turns workshop settings into an SVG with qr-code.js, and exports that SVG to a file.

import { NOVELTY_STYLES } from "./config.js";
import { blobToDataUrl, canvasToBlob, loadImage } from "../../js/utils.js";

// Pinned: option names and defaults have changed between releases.
const LIBRARY_URL = "https://cdn.jsdelivr.net/npm/@qr-platform/qr-code.js@0.20.16/+esm";

const WEB_FONT_STYLESHEETS = {
  Manrope: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;700&display=swap"
};

/** Raster exports are drawn at twice the chosen size so they stay crisp on dense screens and in print. */
export const RASTER_SCALE = 2;

/** Smallest useful logo, in SVG units (one QR module is 10 units). */
const MIN_IMAGE_WIDTH = 20;

let libraryPromise;

function loadLibrary() {
  libraryPromise ??= import(LIBRARY_URL).catch(() => {
    libraryPromise = undefined;
    throw new Error("The QR library could not be loaded. Check your connection and reload the page.");
  });
  return libraryPromise;
}

/** Shapes used by corners set to Auto, plus the background rounding. */
function cornerProfile(sharpness) {
  if (sharpness <= 33) {
    return { square: "rounded", dot: "dot", backgroundRound: 0.34 };
  }
  if (sharpness <= 66) {
    return { square: "classy", dot: "classy", backgroundRound: 0.18 };
  }
  return { square: "square", dot: "square", backgroundRound: sharpness === 100 ? 0 : 0.05 };
}

function resolveShapes(settings) {
  const profile = cornerProfile(settings.cornerSharpness);
  const shapes = {
    dotType: settings.dotType,
    cornerSquareType: settings.cornerSquareType === "auto" ? profile.square : settings.cornerSquareType,
    cornerDotType: settings.cornerDotType === "auto" ? profile.dot : settings.cornerDotType
  };
  const novelty = NOVELTY_STYLES.find((style) => style.value === settings.optionalStyle);

  if (novelty?.overrides) {
    shapes[novelty.overrides] = novelty.type;
  }

  return { ...shapes, backgroundRound: profile.backgroundRound };
}

function buildGradient(settings) {
  return {
    type: settings.gradientType,
    rotation: settings.gradientType === "linear" ? (settings.gradientRotation * Math.PI) / 180 : 0,
    colorStops: [
      { offset: 0, color: settings.gradientStart },
      { offset: 1, color: settings.gradientEnd }
    ]
  };
}

function hasLabel(settings) {
  return settings.enableTextDecoration && settings.textDecorationValue.trim() !== "";
}

function buildBorder(settings, backgroundColor) {
  const labelled = hasLabel(settings);
  // The label sits inside the frame, so the frame has to be tall enough for its text.
  const labelThickness = labelled ? Math.round(settings.textDecorationSize * 1.8) : 0;
  const outlineThickness = settings.enableOutline ? settings.outlineThickness : 0;

  return {
    hasBorder: settings.enableOutline || labelled,
    thickness: Math.max(outlineThickness, labelThickness),
    color: settings.enableOutline ? settings.outlineColor : backgroundColor,
    radius: `${settings.outlineRadius}%`,
    // List only the side in use: qr-code.js thins the frame on sides marked as disabled.
    decorations: labelled
      ? {
          [settings.textDecorationPosition]: {
            type: "text",
            value: settings.textDecorationValue.trim(),
            enableText: true,
            disabled: false,
            offset: 0,
            curveDisabled: !settings.textDecorationCurved,
            style: {
              fontFace: settings.textDecorationFont,
              fontSize: settings.textDecorationSize,
              fontWeight: settings.textDecorationWeight,
              fontColor: settings.textDecorationColor,
              letterSpacing: 0,
              textTransform: settings.textDecorationTransform
            }
          }
        }
      : {}
  };
}

function buildQrOptions(settings, imageDataUrl, DotType) {
  const shapes = resolveShapes(settings);
  const data = settings.qrData.trim();
  const backgroundColor = settings.noBackground ? "transparent" : settings.backgroundColor;

  const options = {
    data,
    width: settings.qrSize,
    height: settings.qrSize,
    margin: settings.qrMargin,
    shape: settings.shape,
    qrOptions: { errorCorrectionLevel: settings.errorCorrection },
    dotsOptions: { type: DotType[shapes.dotType], color: settings.dotColor },
    cornersSquareOptions: { type: shapes.cornerSquareType, color: settings.cornerColor },
    cornersDotOptions: { type: shapes.cornerDotType, color: settings.cornerColor },
    backgroundOptions: { color: backgroundColor, round: shapes.backgroundRound },
    borderOptions: buildBorder(settings, backgroundColor)
  };

  // Accented Latin text would otherwise be stored as Latin-1, which many scanners misread.
  if (/\P{ASCII}/u.test(data)) {
    options.qrOptions.mode = "unicode";
  }

  if (settings.enableGradient) {
    options.dotsOptions.gradient = buildGradient(settings);
  }

  if (imageDataUrl) {
    options.image = imageDataUrl;
    options.imageOptions = {
      mode: settings.imageMode,
      imageSize: settings.imageSize,
      margin: settings.imageMargin,
      // Color of the light modules drawn over the image in background mode; black if left out.
      backgroundColor: settings.backgroundColor
    };
  }

  return options;
}

/** Dot styles whose neighboring modules join into larger shapes. */
const JOINED_DOT_TYPES = new Set([
  "rounded",
  "extraRounded",
  "classy",
  "classyRounded",
  "verticalLine",
  "horizontalLine"
]);

/** Close the hairline gaps that antialiasing leaves between neighboring modules. */
function closeSeams(svg, dotType) {
  const dots = svg.querySelector('mask[id^="mask-dot-color"]');
  if (dotType === "square") {
    dots?.setAttribute("shape-rendering", "crispEdges");
  } else if (JOINED_DOT_TYPES.has(dotType)) {
    dots?.setAttribute("stroke", "#fff"); // White means visible inside a mask.
    dots?.setAttribute("stroke-width", "0.5");
  }
}

/** Read a rendered code back with the scanner in qr-code.js (ZBar, then ZXing). */
async function isReadable(qrCode, expectedText) {
  const result = await qrCode.validateScanning();
  return result.isValid && !result.isInverted && result.data === expectedText;
}

/** Render the settings to a new SVG element, with a function that checks whether it scans. */
export async function renderQr(settings, imageDataUrl) {
  const { QRCodeJs, DotType } = await loadLibrary();

  // Always start from a fresh instance: update() merges options, so a reused one keeps removed
  // images, gradients, and labels. The constructor renders without reporting errors, so give it a
  // placeholder and pass the real options to update(), which can be awaited. serialize() waits for
  // the placeholder to finish; otherwise its late border step draws over the real code.
  const qrCode = new QRCodeJs({ data: "0" });
  await qrCode.serialize();

  try {
    await qrCode.update(buildQrOptions(settings, imageDataUrl, DotType));
  } catch (error) {
    if (/overflow/i.test(error.message)) {
      throw new Error("That is too much content for one QR code. Shorten it or lower the error correction.", {
        cause: error
      });
    }
    throw error;
  }

  const container = document.createElement("div");
  qrCode.append(container);
  const svg = container.querySelector("svg");
  closeSeams(svg, resolveShapes(settings).dotType);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "QR code preview");
  return { svg, isReadable: () => isReadable(qrCode, settings.qrData.trim()) };
}

/** Whether qr-code.js found room for the embedded image; it silently shrinks images to nothing. */
export function isImageVisible(svg) {
  const width = Number.parseFloat(svg.querySelector("image")?.getAttribute("width") ?? "0");
  return width >= MIN_IMAGE_WIDTH;
}

/** @font-face rules with inlined font files, because exported images cannot load web fonts. */
async function inlineWebFont(stylesheetUrl) {
  const css = await (await fetch(stylesheetUrl)).text();
  const latinRules = [...css.matchAll(/\/\* latin(?:-ext)? \*\/\s*(@font-face\s*{[^}]*})/g)].map((match) => match[1]);

  const inlined = await Promise.all(
    latinRules.map(async (rule) => {
      const fontUrl = rule.match(/url\(([^)]+)\)/)[1];
      const fontBlob = await (await fetch(fontUrl)).blob();
      return rule.replace(fontUrl, await blobToDataUrl(fontBlob));
    })
  );
  return inlined.join("\n");
}

async function prepareExportSvg(svg, settings, size) {
  const copy = svg.cloneNode(true);
  copy.setAttribute("width", size);
  copy.setAttribute("height", size);
  copy.removeAttribute("aria-label");

  const stylesheetUrl = hasLabel(settings) && WEB_FONT_STYLESHEETS[settings.textDecorationFont];
  if (stylesheetUrl) {
    try {
      const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
      style.textContent = await inlineWebFont(stylesheetUrl);
      copy.prepend(style);
    } catch (error) {
      console.warn("Exporting with a fallback label font:", error);
    }
  }

  const markup = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(copy)}`;
  return new Blob([markup], { type: "image/svg+xml" });
}

/** Export a rendered SVG as "svg", "png", "jpeg", or "webp". */
export async function exportQr(svg, settings, format) {
  if (format === "svg") {
    return prepareExportSvg(svg, settings, settings.qrSize);
  }

  const size = settings.qrSize * RASTER_SCALE;
  const image = await loadImage(await prepareExportSvg(svg, settings, size));
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");

  if (format === "jpeg") {
    // JPEG has no transparency; without this, clear areas turn black.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size, size);
  }

  context.drawImage(image, 0, 0, size, size);
  return canvasToBlob(canvas, `image/${format}`, 0.95);
}
