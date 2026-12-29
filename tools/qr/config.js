// Option lists, defaults, and presets for the QR tool.
// Every key in DEFAULT_SETTINGS is also the id of its form control in view.html.

export const PROFILE_VERSION = 1;

/** Values are the DotType keys of qr-code.js; saved profiles use the same names. */
export const DOT_TYPES = [
  { value: "dot", label: "Dot" },
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "extraRounded", label: "Extra rounded" },
  { value: "classy", label: "Classy" },
  { value: "classyRounded", label: "Classy rounded" },
  { value: "verticalLine", label: "Vertical lines" },
  { value: "horizontalLine", label: "Horizontal lines" },
  { value: "smallSquare", label: "Small squares" },
  { value: "tinySquare", label: "Tiny squares" }
];

export const CORNER_TYPES = [
  { value: "auto", label: "Auto (from sharpness)" },
  { value: "dot", label: "Dot" },
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "classy", label: "Classy" }
];

/** A novelty style replaces one base setting (`overrides`) with a special `type`. */
export const NOVELTY_STYLES = [
  { value: "none", label: "None" },
  { value: "star", label: "Star dots", overrides: "dotType", type: "star" },
  { value: "plus", label: "Plus dots", overrides: "dotType", type: "plus" },
  { value: "diamond", label: "Diamond dots", overrides: "dotType", type: "diamond" },
  { value: "randomDot", label: "Random dot mix", overrides: "dotType", type: "randomDot" },
  { value: "cornerHeart", label: "Heart corner dots", overrides: "cornerDotType", type: "heart" },
  { value: "cornerOutpoint", label: "Outpoint corner dots", overrides: "cornerDotType", type: "outpoint" },
  { value: "cornerInpoint", label: "Inpoint corner dots", overrides: "cornerDotType", type: "inpoint" },
  { value: "squareOutpoint", label: "Outpoint corner squares", overrides: "cornerSquareType", type: "outpoint" },
  { value: "squareInpoint", label: "Inpoint corner squares", overrides: "cornerSquareType", type: "inpoint" }
];

export const LABEL_FONTS = [
  "Manrope",
  "Helvetica",
  "Arial",
  "Verdana",
  "Trebuchet MS",
  "Georgia",
  "Times New Roman",
  "Courier New"
].map((font) => ({ value: font, label: font }));

/** The settings a preset controls, as a traditional black and white code. Content, logo, and label are left alone. */
const BASE_STYLE = {
  shape: "square",
  dotType: "square",
  cornerSquareType: "square",
  cornerDotType: "square",
  optionalStyle: "none",
  cornerSharpness: 100,
  dotColor: "#000000",
  cornerColor: "#000000",
  backgroundColor: "#ffffff",
  noBackground: false,
  enableOutline: false,
  outlineThickness: 10,
  outlineRadius: 8,
  outlineColor: "#e5e5e5",
  enableGradient: false,
  gradientType: "linear",
  gradientStart: "#000000",
  gradientEnd: "#4b5563",
  gradientRotation: 28
};

export const STYLE_KEYS = new Set(Object.keys(BASE_STYLE));

export const PRESETS = {
  classic: { label: "Classic Black", style: BASE_STYLE },
  clean: {
    label: "Conference Navy",
    style: {
      ...BASE_STYLE,
      dotType: "rounded",
      cornerSquareType: "auto",
      cornerDotType: "auto",
      cornerSharpness: 70,
      dotColor: "#173f5f",
      cornerColor: "#2a5f8f",
      backgroundColor: "#f8fbff",
      outlineColor: "#d4e2ee",
      gradientStart: "#173f5f",
      gradientEnd: "#2a5f8f"
    }
  },
  playful: {
    label: "Academic Teal",
    style: {
      ...BASE_STYLE,
      dotType: "classyRounded",
      cornerSquareType: "classy",
      cornerDotType: "classy",
      cornerSharpness: 58,
      dotColor: "#0f766e",
      cornerColor: "#0f5d56",
      backgroundColor: "#f5fbfa",
      enableOutline: true,
      outlineColor: "#cfe6e4",
      gradientStart: "#0f766e",
      gradientEnd: "#0f5d56",
      gradientRotation: 22
    }
  },
  warm: {
    label: "Research Slate",
    style: {
      ...BASE_STYLE,
      dotType: "smallSquare",
      cornerSquareType: "classy",
      cornerDotType: "dot",
      cornerSharpness: 76,
      dotColor: "#334155",
      cornerColor: "#1f2937",
      backgroundColor: "#f8fafc",
      enableOutline: true,
      outlineThickness: 12,
      outlineRadius: 10,
      outlineColor: "#d9e2ef",
      enableGradient: true,
      gradientStart: "#334155",
      gradientEnd: "#64748b",
      gradientRotation: 38
    }
  },
  neon: {
    label: "Institutional Indigo",
    style: {
      ...BASE_STYLE,
      dotType: "rounded",
      cornerSharpness: 92,
      dotColor: "#312e81",
      cornerColor: "#3730a3",
      backgroundColor: "#f6f7ff",
      enableOutline: true,
      outlineThickness: 11,
      outlineRadius: 9,
      outlineColor: "#d6daf8",
      enableGradient: true,
      gradientStart: "#312e81",
      gradientEnd: "#4f46e5",
      gradientRotation: 64
    }
  },
  mono: {
    label: "Monochrome Journal",
    style: {
      ...BASE_STYLE,
      dotType: "tinySquare",
      cornerSharpness: 98,
      dotColor: "#111827",
      cornerColor: "#1f2937",
      backgroundColor: "#ffffff",
      enableOutline: true,
      outlineRadius: 6,
      outlineColor: "#e3e7ee",
      gradientStart: "#111827",
      gradientEnd: "#4b5563",
      gradientRotation: 0
    }
  }
};

/** Shown in the preset list once the style no longer matches a preset. */
export const CUSTOM_PRESET = "custom";

export const DEFAULT_SETTINGS = {
  qrData: "https://example.com/workshop",
  qrSize: 360,
  qrMargin: 12,
  errorCorrection: "Q",
  artisticPreset: "classic",
  ...BASE_STYLE,
  previewBackgroundColor: "#f2ece2",
  enableTextDecoration: false,
  textDecorationValue: "Scan for details",
  textDecorationPosition: "bottom",
  textDecorationFont: "Manrope",
  textDecorationSize: 16,
  textDecorationColor: "#000000",
  textDecorationWeight: "bold",
  textDecorationTransform: "none",
  textDecorationCurved: true,
  imageMode: "center",
  imageSize: 0.4,
  imageMargin: 0
};
