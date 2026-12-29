# Eli's Utilities

Small, free browser tools. No ads, no accounts, no "free" trials.

**[Open the site](https://ecrum19.github.io/elis-utilities/)**

| Tool              | What it does                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| **QR Codes**      | Makes QR codes with your own colors, shapes, logo and label. Checks that they scan. Saves PNG, SVG, JPEG or WebP. |
| **File Shrinker** | Makes scanned PDFs and images smaller. PDF pages become images, so their text is no longer selectable.            |
| **Word Counter**  | Counts words and characters, with and without spaces.                                                             |

Your files and text are processed in your browser and are never uploaded. There is a light and a dark theme; QR codes always show their real colors.

## Use a tool on your own website

No install, account or API key needed. Save this as `example.html` and open it in your browser:

```html
<!doctype html>
<html lang="en">
  <body>
    <h1>My website</h1>

    <iframe
      src="https://ecrum19.github.io/elis-utilities/?embed=qr"
      title="QR code generator"
      width="100%"
      height="800"
      style="border: 0"
    ></iframe>
  </body>
</html>
```

That's it: a working QR code generator on your page. To use it on an existing page, copy only the `<iframe>` part.

To show a different tool, change the end of the `src` address:

| Ending                | Shows                |
| --------------------- | -------------------- |
| `?embed=qr`           | QR Codes             |
| `?embed=shrinker`     | File Shrinker        |
| `?embed=word-counter` | Word Counter         |
| `?embed`              | All tools, with tabs |

If the tool does not fit your page, change `height`. For a dark page, add `&theme=dark` to the address, or `&theme=auto` to follow the visitor's device.

If your page has its own theme button, send the new theme (`light`, `dark` or `auto`) to the iframe. The tool switches without reloading, so visitors keep their work:

```js
iframe.contentWindow.postMessage({ theme: "dark" }, "https://ecrum19.github.io");
```

## Run it locally

From the project folder, start a server and open <http://localhost:4173>:

```bash
python3 -m http.server 4173
```

There is no build step. Libraries load from a CDN, so you need to be online.

## Add a tool

1. Add a line to `js/tools.js`:

   ```js
   { id: "my-tool", name: "My Tool" }
   ```

2. Create `tools/my-tool/view.html` with the tool's HTML.
3. Create `tools/my-tool/index.js` with its code:

   ```js
   export function init() {
     // Runs once, when the HTML is on the page.
   }
   ```

The tab, the link (`#my-tool`) and the embed code are created for you. All tools share one page, so give element ids a unique prefix, such as `myToolInput`. For a small example to copy, see [`tools/word-counter/`](tools/word-counter/).

## Find your way around

| Path         | Contents                                          |
| ------------ | ------------------------------------------------- |
| `index.html` | Header, introduction and footer                   |
| `styles.css` | All styling; the theme colors are at the top      |
| `js/`        | The tool list, the tool loader and shared helpers |
| `tools/`     | One folder per tool                               |

## Contribute

Before opening a pull request, run the same checks as GitHub (needs Node.js):

```bash
npm install
npm run format
npm run check
```

Merging to `main` publishes the site.

To make a release, set the new version with `npm version <version> --no-git-tag-version`, describe it in [`CHANGELOG.md`](CHANGELOG.md), and merge. Then create a GitHub release with the tag `v<version>`.

Ideas for later: a guided QR mode, automatic screenshot comparisons, and offline use.

## Credits

QR codes are drawn with [QRCode.js](https://www.npmjs.com/package/@qr-platform/qr-code.js). PDFs are handled by [PDF.js](https://mozilla.github.io/pdf.js/) and [pdf-lib](https://pdf-lib.js.org/).

## License

[MIT](LICENSE): free to use, change and share, as long as you keep the copyright notice.
