// Word counter: live word and character totals for the entered text.

import { byId } from "../../js/utils.js";

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function countText(text) {
  // Dashes and other loose punctuation between spaces are not words.
  const words = (text.match(/\S+/g) ?? []).filter((part) => /[\p{L}\p{N}]/u.test(part)).length;

  // Count what a reader sees as one character, so accents and emoji are not counted double.
  let characters = 0;
  let spaces = 0;
  for (const { segment } of segmenter.segment(text)) {
    characters += 1;
    if (/^\s+$/.test(segment)) {
      spaces += 1;
    }
  }

  return { words, characters, noSpaces: characters - spaces };
}

export function init() {
  const input = byId("wordCounterText");

  const update = () => {
    const { words, characters, noSpaces } = countText(input.value);
    byId("wordCounterWords").textContent = words.toLocaleString("en");
    byId("wordCounterCharacters").textContent = characters.toLocaleString("en");
    byId("wordCounterNoSpaces").textContent = noSpaces.toLocaleString("en");
  };

  input.addEventListener("input", update);
  update();
}
