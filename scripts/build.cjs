"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");
const source = path.join(root, "public");
// Only this project's generated output is replaced; source files are untouched.
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(source, dist, { recursive: true });
fs.writeFileSync(path.join(dist, ".nojekyll"), "");
for (const file of ["index.html", "config.js", "core.js", "app.js", "styles.css", "favicon.svg"]) {
  if (!fs.statSync(path.join(dist, file)).size) throw new Error(`File kosong: ${file}`);
}
console.log("Build berhasil. File publik siap di dist/.");
