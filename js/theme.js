// Light and dark theme. Loaded as a classic script in <head>, so the page never flashes the wrong theme.
//
// The site follows the device until the visitor uses the toggle. Embedded tools are light unless the
// address has &theme=dark or &theme=auto, so that they do not surprise the site around them.
{
  const STORAGE_KEY = "theme";
  const root = document.documentElement;
  const deviceIsDark = window.matchMedia("(prefers-color-scheme: dark)");
  const query = new URLSearchParams(window.location.search);
  const isEmbedded = query.has("embed");

  // Storage can be blocked; the toggle then still works until the page is reloaded.
  let choice = null;
  if (isEmbedded) {
    choice = query.get("theme") ?? "light";
  } else {
    try {
      choice = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Follow the device.
    }
  }

  const deviceTheme = () => (deviceIsDark.matches ? "dark" : "light");

  const applyTheme = () => {
    root.dataset.theme = choice === "light" || choice === "dark" ? choice : deviceTheme();
    document.getElementById("themeToggle")?.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
  };

  const toggleTheme = () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    // Choosing the device's own theme means following the device again.
    choice = next === deviceTheme() ? null : next;
    try {
      if (choice) {
        localStorage.setItem(STORAGE_KEY, choice);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // The choice lasts until the page is reloaded.
    }
    applyTheme();
  };

  applyTheme();
  deviceIsDark.addEventListener("change", applyTheme);

  // The site around embedded tools can switch their theme without reloading them, which would lose any work.
  if (isEmbedded) {
    window.addEventListener("message", ({ source, data }) => {
      if (source === window.parent && ["light", "dark", "auto"].includes(data?.theme)) {
        choice = data.theme;
        applyTheme();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme();
    document.getElementById("themeToggle").addEventListener("click", toggleTheme);
  });
}
