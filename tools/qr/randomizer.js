// Random but scannable styles: foreground colors are darkened until they contrast with the background.

import { contrastRatio, hslToHex } from "./color.js";
import { CORNER_TYPES, CUSTOM_PRESET, DOT_TYPES, NOVELTY_STYLES } from "./config.js";

const MIN_CONTRAST = 4.5;

const randomInteger = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomPick = (values) => values[randomInteger(0, values.length - 1)];
const chance = (probability) => Math.random() < probability;

function darkColor(hue, background) {
  const saturation = randomInteger(52, 92);
  let lightness = randomInteger(24, 50);

  while (lightness > 0 && contrastRatio(hslToHex(hue, saturation, lightness), background) < MIN_CONTRAST) {
    lightness -= 1;
  }

  return hslToHex(hue, saturation, lightness);
}

export function randomStyle() {
  const hue = randomInteger(0, 359);
  const accentHue = (hue + randomInteger(18, 84)) % 360;
  const background = hslToHex((hue + 180) % 360, randomInteger(28, 54), randomInteger(92, 98));
  const noveltyStyles = NOVELTY_STYLES.filter((style) => style.value !== "none");

  return {
    artisticPreset: CUSTOM_PRESET,
    shape: randomPick(["square", "circle"]),
    dotType: randomPick(DOT_TYPES).value,
    cornerSquareType: randomPick(CORNER_TYPES).value,
    cornerDotType: randomPick(CORNER_TYPES).value,
    optionalStyle: chance(0.2) ? randomPick(noveltyStyles).value : "none",
    cornerSharpness: randomInteger(20, 100),
    dotColor: darkColor(hue, background),
    cornerColor: darkColor(accentHue, background),
    backgroundColor: background,
    noBackground: chance(0.15),
    enableOutline: chance(0.55),
    outlineThickness: randomInteger(6, 16),
    outlineRadius: randomInteger(4, 20),
    outlineColor: hslToHex((hue + 210) % 360, randomInteger(18, 35), randomInteger(78, 92)),
    enableGradient: chance(0.6),
    gradientType: randomPick(["linear", "radial"]),
    gradientStart: darkColor(hue, background),
    gradientEnd: darkColor(accentHue, background),
    gradientRotation: randomInteger(0, 360)
  };
}
