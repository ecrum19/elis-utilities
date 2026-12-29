// The tools on this site, in navigation order. The first one opens by default.
//
// Each entry needs a folder tools/<id>/ containing:
//   view.html - the tool's markup
//   index.js  - exports init(), called once after the markup is on the page
//
// The id is also the tool's address: #<id>. See "Adding a Tool" in the README.

export const TOOLS = [
  { id: "qr", name: "QR Codes" },
  { id: "shrinker", name: "File Shrinker" },
  { id: "word-counter", name: "Word Counter" }
];
