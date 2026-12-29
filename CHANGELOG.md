# Changelog

What changed in each version of Eli's Utilities.

## 0.1.0 - 2026-12-29

The first release.

### Tools

- **QR Codes:** make QR codes with your own colors, shapes, logo and label. The tool checks that the code scans and warns about low contrast. Save as PNG, SVG, JPEG or WebP, and keep your settings as a profile.
- **File Shrinker:** make scanned PDFs and images smaller. PDF pages become images, so their text is no longer selectable.
- **Word Counter:** count words and characters, with and without spaces.

Files and text are processed in your browser and are never uploaded.

### Site

- Light and dark themes. QR codes always show their real colors.
- Any tool can be embedded in another website with an iframe. The site around it can set the theme and switch it without reloading the tool.
- New tools can be added with one line in `js/tools.js` and a folder in `tools/`.

### Good to know

- You need to be online, because some libraries load from a CDN.
- Embedded tools always use the newest version of the site, not a fixed release.
