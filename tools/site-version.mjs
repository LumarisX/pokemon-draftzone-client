import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const MAPS_DIR = join(process.cwd(), ".sourcemaps");
const VERSIONS_KEPT = 10;
const VERSION_TAG = /(<meta\s+name="pdz-version"\s+content=")[^"]*(")/;

export function newVersion(now = new Date()) {
  const stamp = now.toISOString().replace(/\D/g, "").slice(0, 12);
  const commit = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { encoding: "utf8" }).trim();
  return `${stamp}-${commit}`;
}

export function stampVersion(buildDir, version) {
  const path = join(buildDir, "index.html");
  const html = readFileSync(path, "utf8");
  if (!VERSION_TAG.test(html)) throw new Error("index.html has no pdz-version tag to stamp.");
  writeFileSync(path, html.replace(VERSION_TAG, `$1${version}$2`));
}

export function keepSourceMaps(buildDir, version) {
  const maps = readdirSync(buildDir).filter((name) => name.endsWith(".js.map"));
  if (maps.length === 0) throw new Error("The build has no source maps, so crashes could not be read.");
  const target = join(MAPS_DIR, version);
  mkdirSync(target, { recursive: true });
  for (const name of maps) cpSync(join(buildDir, name), join(target, name));
  for (const old of savedVersions().slice(VERSIONS_KEPT))
    rmSync(join(MAPS_DIR, old), { recursive: true, force: true });
  return maps.length;
}

export function savedVersions() {
  if (!existsSync(MAPS_DIR)) return [];
  return readdirSync(MAPS_DIR)
    .filter((name) => /^\d{12}-[0-9a-f]+$/.test(name))
    .sort()
    .reverse();
}
