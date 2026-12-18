import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");
const NAME_LIST = join(ROOT, "node_modules", "material-symbols", "index.d.ts");
const ICON_COMPONENT = join(SRC, "pdz", "shared", "images", "icon", "icon.component.ts");
const SERVER_CATALOGS = [
  join(ROOT, "..", "pokemon-draftzone-server", "src", "modules", "achievement", "domain", "catalog.ts"),
  join(ROOT, "..", "pokemon-draftzone-server", "src", "modules", "achievement", "domain", "person-catalog.ts"),
];
const OUT_DIR = join(SRC, "styles", "fonts");
const FONT_FILE = "material-symbols-subset.woff2";
const CSS_FILE = join(OUT_DIR, "material-symbols.css");
const MANIFEST = join(ROOT, "tools", "material-symbols-icons.json");
const AXES = "opsz,wght,FILL,GRAD@20..48,400,0..1,0";
const CSS_API = "https://fonts.googleapis.com/css2";
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const check = process.argv.includes("--check");

function allSymbolNames() {
  return new Set(
    readFileSync(NAME_LIST, "utf8")
      .match(/"[a-z0-9_]+"/g)
      .map((quoted) => quoted.slice(1, -1)),
  );
}

function svgRegistryNames() {
  const source = readFileSync(ICON_COMPONENT, "utf8");
  const body = source.match(/svgIconPaths[^=]*=\s*\{([\s\S]*?)\n\};/)?.[1] ?? "";
  return new Set([...body.matchAll(/^\s*'?([a-z0-9_-]+)'?\s*:/gm)].map((m) => m[1]));
}

function sourceFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sourceFiles(path, out);
    else if (/\.(ts|html)$/.test(name) && !name.endsWith(".spec.ts")) out.push(path);
  }
  return out;
}

function literalsIn(path) {
  return [...readFileSync(path, "utf8").matchAll(/['"`]([a-z0-9_]+)['"`]/g)].map((m) => m[1]);
}

function serverCatalogNames() {
  const missing = SERVER_CATALOGS.filter((path) => !existsSync(path));
  if (missing.length) {
    console.error(
      `gen-icon-font: server achievement catalogs not found next to the client:\n  ${missing
        .map((path) => relative(ROOT, path))
        .join("\n  ")}`,
    );
    process.exit(1);
  }
  return SERVER_CATALOGS.flatMap((path) =>
    [...readFileSync(path, "utf8").matchAll(/icon:\s*['"]([a-z0-9_]+)['"]/g)].map((m) => m[1]),
  );
}

function neededNames() {
  const symbols = allSymbolNames();
  const svg = svgRegistryNames();
  const found = new Set();
  for (const path of sourceFiles(SRC)) {
    for (const literal of literalsIn(path)) if (symbols.has(literal)) found.add(literal);
  }
  for (const name of serverCatalogNames()) {
    if (!symbols.has(name)) {
      console.error(`gen-icon-font: server catalog icon "${name}" is not a Material Symbol`);
      process.exit(1);
    }
    found.add(name);
  }
  return [...found].filter((name) => !svg.has(name)).sort();
}

async function fetchSubset(names) {
  const url = `${CSS_API}?family=Material+Symbols+Outlined:${AXES}&icon_names=${names.join(",")}&display=block`;
  const css = await fetch(url, { headers: { "User-Agent": BROWSER_UA } });
  if (!css.ok) throw new Error(`Google Fonts CSS request failed: ${css.status}`);
  const fontUrl = (await css.text()).match(/url\((https:[^)]+)\)\s*format\('woff2'\)/)?.[1];
  if (!fontUrl) throw new Error("Google Fonts CSS had no woff2 source");
  const font = await fetch(fontUrl);
  if (!font.ok) throw new Error(`Font download failed: ${font.status}`);
  return Buffer.from(await font.arrayBuffer());
}

const STYLESHEET = `@font-face {
  font-family: "Material Symbols Outlined";
  font-style: normal;
  font-weight: 400;
  font-display: block;
  src: url("./${FONT_FILE}") format("woff2");
}

.material-symbols-outlined {
  font-family: "Material Symbols Outlined";
  font-weight: normal;
  font-style: normal;
  font-size: 24px;
  line-height: 1;
  letter-spacing: normal;
  text-transform: none;
  display: inline-block;
  white-space: nowrap;
  word-wrap: normal;
  direction: ltr;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
  font-feature-settings: "liga";
}
`;

const names = neededNames();

if (check) {
  const shipped = new Set(existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : []);
  const missing = names.filter((name) => !shipped.has(name));
  if (missing.length) {
    console.error(
      `icon-font: ${missing.length} icon(s) not in the font subset: ${missing.join(", ")}\n  Run npm run gen:icons`,
    );
    process.exit(1);
  }
  console.log(`icon-font: all ${names.length} icons are in the subset`);
} else {
  const font = await fetchSubset(names);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, FONT_FILE), font);
  writeFileSync(CSS_FILE, STYLESHEET);
  writeFileSync(MANIFEST, `${JSON.stringify(names, null, 2)}\n`);
  console.log(`Wrote ${names.length} icons, ${(font.length / 1024).toFixed(1)} KB, to ${relative(ROOT, OUT_DIR)}`);
}
