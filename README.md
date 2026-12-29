# Eli's Utilities

Small, free browser tools without ads, accounts, or a Pro plan. The site is static, hosted on GitHub Pages, and built so that new tools are easy to add.

- **QR Codes** - custom QR code generator built with [`@qr-platform/qr-code.js`](https://qr-platform.github.io/qr-code.js/).
- **File Shrinker** - reduces scanned PDFs and images in the browser.
- **Word Counter** - counts words and characters, with and without spaces.

## Features

- Live QR preview while editing payload and styling.
- Full style controls for:
  - dot type
  - corner square type
  - corner dot type
  - corner sharpness profile
  - shape (square or circle)
  - color palette
- Optional dot gradients (`linear` or `radial`)
- Optional transparent background mode.
- Custom transparent-preview backdrop color in the preview panel.
- Optional outline frame controls (thickness, radius, color).
- Optional text label on the outline with configurable font family, size, color, weight, and transform.
- Image inclusion via file upload or direct image URL (the image's site must allow cross-origin requests).
- Separate optional novelty style dropdown for non-standard motifs (stars, hearts, etc.).
- Upload and embed custom images/logos.
- Dedicated file-shrinker tab for scanned PDFs and JPG/PNG uploads.
- Batch processing for PDFs and images, with per-file download results.
- Adjustable resolution, compression quality, output format, and grayscale conversion.
- Per-file upload summaries that show selected file sizes before processing.
- Output-size projection before processing, with a likely range for PDFs.
- Hosted deployments apply a total batch-size safety cap, while local development stays uncapped.
- Save and load complete style profiles in JSON.
- Professional-ready style presets for conference and academic decks.
- One-click randomizer for exploratory design.
- Undo and redo for every change (buttons, or Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z outside text fields).
- Automatic scan check that reads each code back in the browser, plus a warning for low-contrast colors.
- Export to `PNG`, `SVG`, `JPEG`, or `WEBP`.
- Live word and character counts that handle accents and emoji correctly.

## Project Structure

- `index.html` - Page shell: header, introduction, and footer.
- `styles.css` - Design tokens and shared components, in the style of the [Ontology Companion Generator](https://ecrum19.github.io/ontology_companion_generator/) site. Change `--color-accent` and `--color-accent-strong` to recolor everything.
- `js/tools.js` - The list of tools.
- `js/main.js` - Builds the navigation from that list, and loads the open tool first, then the others in the background.
- `js/utils.js` - Helpers shared by all tools.
- `tools/qr/` - QR code generator
  - `view.html` - Markup and controls.
  - `index.js` - Form events, live preview, logo, profiles, and export.
  - `config.js` - Option lists, default settings, and presets.
  - `settings.js` - Reads, validates, and writes the settings form; migrates old profiles.
  - `renderer.js` - Maps settings to QRCode.js options, and exports to SVG and raster formats.
  - `history.js`, `color.js`, `randomizer.js` - Undo and redo, contrast, and random styles.
- `tools/shrinker/` - File shrinker
  - `view.html` - Markup and controls.
  - `index.js` - Selection, projection, and results.
  - `compress.js` - Image and PDF compression.
- `tools/word-counter/` - Word and character counter
- `.github/workflows/deploy-pages.yml` - GitHub Pages deployment pipeline.
- `.github/workflows/checks.yml` - Lint and formatting checks on pushes and pull requests.

## Adding a Tool

1. Add a line to `js/tools.js`. The `id` is the folder name and the address (`#uppercase`); the `name` is shown in the navigation.

   ```js
   { id: "uppercase", name: "Uppercase" }
   ```

2. Create `tools/uppercase/view.html` with the markup. Classes from `styles.css` give it the look of the other tools.

   ```html
   <header class="tool-head">
     <h2>Convert to uppercase</h2>
     <p>Type some text to see it in capitals.</p>
   </header>

   <section class="panel panel-body">
     <div class="field">
       <label for="uppercaseText">Text</label>
       <textarea id="uppercaseText" rows="6"></textarea>
     </div>
     <p id="uppercaseResult"></p>
   </section>
   ```

3. Create `tools/uppercase/index.js` that exports `init()`. It runs once, after the markup is on the page.

   ```js
   import { byId } from "../../js/utils.js";

   export function init() {
     byId("uppercaseText").addEventListener("input", (event) => {
       byId("uppercaseResult").textContent = event.target.value.toUpperCase();
     });
   }
   ```

`tools/word-counter/` is a small real example.

That is all: the navigation link, address, page title, and loading are handled for you. All tools stay on the page, so start element ids with the tool's name to keep them unique. A tool that fails to load does not affect the others.

## Local Development

1. Clone the repository.
2. Run a static file server from the project root:

```bash
python3 -m http.server 4173
```

3. Open [http://localhost:4173](http://localhost:4173).

Node.js is only needed for the code checks that also run in CI:

```bash
npm install
npm run check   # lint and formatting
npm run format  # fix formatting
```

## GitHub Pages Deployment

This project is configured to auto-deploy on pushes to `main` via `.github/workflows/deploy-pages.yml`.

1. In GitHub, go to `Settings > Pages`.
2. Set the source to `GitHub Actions`.
3. Push to `main` and wait for the `Deploy GitHub Pages` workflow.

After deployment, the site URL will appear in the workflow output and on the repository Pages settings screen.

## Development Notes

- There is no build step. The browser loads the ES modules in `js/` and `tools/` directly, and libraries come from the jsDelivr CDN at pinned versions. The PDF libraries load only when a PDF is selected.
- To add a QR setting, add a control to `tools/qr/view.html` and a default with the same key as its `id` to `DEFAULT_SETTINGS`. Reset, profiles, and validation then work automatically; add it to `BASE_STYLE` instead if presets should control it.
- Each render uses a new QRCode.js instance, because `update()` merges options and keeps removed images, gradients, and labels.
- QRCode.js silently ignores unknown options and replaces invalid values with defaults, so check its console warnings after changing `buildQrOptions` or its version.
- The scan check uses the scanner bundled with QRCode.js, loaded on first use. A pass is a good sign, not a guarantee for every phone, print size, or lighting.
- PNG, JPEG, and WebP exports are drawn at twice the selected size. Web fonts used in labels are embedded in exports.
- Images are stored as data URLs, so exports and saved profiles are self-contained.
- PDF pages are redrawn at up to 200 DPI (at 100% resolution) and keep their paper size. Text, vectors, forms, and annotations are flattened, so this suits scanned PDFs.
- Size projections are exact for images. For PDFs they are based on the first, middle, and last page.
- The hosted build limits each batch to 120 MB to reduce the chance of browser crashes; local development has no limit.

## Future Improvements

- Add a guided QR mode with preset checkpoints.
- Add visual regression snapshots to CI.
- Add optional PWA packaging so the tools can be used offline.
