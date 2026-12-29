// The "Add this to your own website" panel: an <iframe> for the open tool, or for all tools.

import { byId, setStatus } from "./utils.js";

const code = byId("embedCode");
const includeAll = byId("embedAll");
const theme = byId("embedTheme");
const copyStatus = byId("copyEmbedStatus");

let activeTool;

function update() {
  const url = new URL("./", window.location.href);
  url.search = includeAll.checked ? "?embed" : `?embed=${activeTool.id}`;
  if (theme.value !== "light") {
    url.search += `&theme=${theme.value}`;
  }
  const title = includeAll.checked ? "Eli's Utilities" : activeTool.name;

  code.textContent = `<iframe src="${url}" title="${title}" width="100%" height="800" style="border: 0" loading="lazy"></iframe>`;
  setStatus(copyStatus, "");
}

export function showEmbedCode(tool) {
  activeTool = tool;
  update();
}

includeAll.addEventListener("change", update);
theme.addEventListener("change", update);

byId("copyEmbedCode").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(code.textContent);
    setStatus(copyStatus, "Copied.");
  } catch {
    window.getSelection().selectAllChildren(code);
    setStatus(copyStatus, "Could not copy automatically. The code is selected, so you can copy it yourself.");
  }
});
