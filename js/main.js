// Site shell: builds the navigation from the tool registry, and loads the tools, starting with the open one.

import { showEmbedCode } from "./embed-code.js";
import { TOOLS } from "./tools.js";
import { byId } from "./utils.js";

const SITE_NAME = document.title;

/** The only tool to show, when the page is embedded as ?embed=<tool id>. */
const embeddedId = new URLSearchParams(window.location.search).get("embed");

const nav = byId("toolNav");
const host = byId("toolHost");

/** The section of each opened tool, by tool id. Tools stay on the page, so switching keeps their state. */
const views = new Map();

function buildNavigation() {
  nav.replaceChildren(
    ...TOOLS.map(({ id, name }) => {
      const link = document.createElement("a");
      link.className = "nav-link";
      link.href = `#${id}`;
      link.textContent = name;
      return link;
    })
  );
}

async function loadTool(id, view) {
  const folder = new URL(`../tools/${id}/`, import.meta.url);
  const response = await fetch(new URL("view.html", folder));
  if (!response.ok) {
    throw new Error(`view.html answered with status ${response.status}`);
  }

  // The markup goes first: tool modules may look up their elements as soon as they are imported.
  view.innerHTML = await response.text();
  const { init } = await import(new URL("index.js", folder));
  await init();
}

function showLoadError({ id, name }, view) {
  const message = document.createElement("p");
  message.textContent = `${name} could not be loaded. Check that you are online, or that your local server is still running.`;

  const retry = document.createElement("button");
  retry.className = "btn";
  retry.type = "button";
  retry.textContent = "Try again";
  retry.addEventListener("click", () => {
    view.remove();
    views.delete(id);
    showToolFromHash();
  });

  view.className = "panel panel-body load-error";
  view.replaceChildren(message, retry);
}

/** Add a tool to the page, hidden, unless it is already there. Resolves once it has loaded or failed. */
async function openTool(tool) {
  if (views.has(tool.id)) {
    return;
  }

  const view = document.createElement("section");
  view.setAttribute("aria-label", tool.name);
  view.textContent = "Loading…";
  view.hidden = true;
  views.set(tool.id, view);
  host.append(view);

  try {
    await loadTool(tool.id, view);
  } catch (error) {
    console.error(`Could not load the tool "${tool.id}":`, error);
    showLoadError(tool, view);
  }
}

// The URL hash selects the tool, so tools can be linked to and the back button works.
function showToolFromHash() {
  const activeId = embeddedId || window.location.hash.slice(1);
  const active = TOOLS.find((tool) => tool.id === activeId) ?? TOOLS[0];
  const loading = openTool(active);

  for (const [id, view] of views) {
    view.hidden = id !== active.id;
  }
  for (const link of nav.children) {
    if (link.hash === `#${active.id}`) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
  document.title = `${active.name} | ${SITE_NAME}`;
  showEmbedCode(active);
  return loading;
}

buildNavigation();
window.addEventListener("hashchange", showToolFromHash);
await showToolFromHash();

// Load the other tools in the background, so they still open if the connection drops later.
if (!embeddedId) {
  for (const tool of TOOLS) {
    await openTool(tool);
  }
}
