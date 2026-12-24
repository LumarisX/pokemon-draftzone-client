import { existsSync, readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import { join } from "node:path";
import { MAPS_DIR, savedVersions } from "./site-version.mjs";

const [version, ...frames] = process.argv.slice(2);
const FRAME = /^([\w.-]+\.js):(\d+):(\d+)$/;

if (!version || frames.length === 0) {
  console.error("Usage: npm run stack -- <version> <file.js:line:column> ...");
  process.exit(1);
}

const versions = savedVersions();
if (!versions.includes(version)) {
  console.error(
    `No source maps saved for ${version}. Saved: ${versions.join(", ") || "none"}. They are kept on the computer that ran the deploy.`,
  );
  process.exit(1);
}

const maps = new Map();
function mapFor(file) {
  if (!maps.has(file)) {
    const path = join(MAPS_DIR, version, `${file}.map`);
    maps.set(file, existsSync(path) ? new SourceMap(JSON.parse(readFileSync(path, "utf8"))) : null);
  }
  return maps.get(file);
}

for (const frame of frames) {
  const [, file, line, column] = FRAME.exec(frame) ?? [];
  const entry = file ? mapFor(file)?.findEntry(Number(line) - 1, Number(column) - 1) : null;
  console.log(
    entry?.originalSource
      ? `${entry.originalSource}:${entry.originalLine + 1}:${entry.originalColumn + 1}${entry.name ? `  ${entry.name}` : ""}`
      : `${frame}  (not found)`,
  );
}
