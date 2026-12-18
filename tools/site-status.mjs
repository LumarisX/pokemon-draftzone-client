import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { BUCKET, assertLoggedIn, aws, invalidate } from "./aws-site.mjs";

const KEY = "status/site-status.json";
const MAX_HOURS = 12;
const LEAD_MINUTES = 5;
const USAGE = `Usage:
  npm run status -- show
  npm run status -- set --start "2026-12-20 03:00" --end "2026-12-20 04:00" [--message "..."] [--dry-run]
  npm run status -- clear [--dry-run]

Times without an offset are read in this computer's time zone.`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    start: { type: "string" },
    end: { type: "string" },
    message: { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});
const command = positionals[0];
const dryRun = values["dry-run"];

function parseTime(label, value) {
  if (!value) throw new Error(`--${label} is required.\n\n${USAGE}`);
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) throw new Error(`--${label} "${value}" is not a date.`);
  return date;
}

function describe(date) {
  return `${date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })} (${date.toISOString()})`;
}

function windowFrom() {
  const start = parseTime("start", values.start);
  const end = parseTime("end", values.end);
  const now = Date.now();
  if (end <= start) throw new Error("The window ends before it starts.");
  if (end.getTime() - start.getTime() > MAX_HOURS * 3_600_000)
    throw new Error(`The window is longer than ${MAX_HOURS} hours, which the server refuses.`);
  if (end.getTime() <= now) throw new Error("The window has already ended.");
  const message = values.message?.trim() || undefined;
  if (message && message.length > 140) throw new Error("Keep the message to one short line (140 characters).");
  if (message?.includes(";")) throw new Error("Write the message as sentences, without semicolons.");
  const id = `m-${start.toISOString().replace(/[-:]/g, "").slice(0, 13)}Z`;
  return { id, start: start.toISOString(), end: end.toISOString(), ...(message ? { message } : {}) };
}

function publish(body) {
  const json = `${JSON.stringify(body, null, 2)}\n`;
  console.log(json);
  if (dryRun) {
    console.log(`(dryrun) upload s3://${BUCKET}/${KEY}`);
    invalidate([`/${KEY}`], true);
    return;
  }
  const scratch = mkdtempSync(join(tmpdir(), "pdz-status-"));
  try {
    const path = join(scratch, "site-status.json");
    writeFileSync(path, json);
    aws([
      "s3", "cp", path, `s3://${BUCKET}/${KEY}`,
      "--cache-control", "no-cache",
      "--content-type", "application/json",
      "--no-progress",
    ]);
    invalidate([`/${KEY}`], false);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function show() {
  try {
    console.log(aws(["s3", "cp", `s3://${BUCKET}/${KEY}`, "-"], { capture: true }));
  } catch (error) {
    if (/Not Found|NoSuchKey|does not exist|404/i.test(String(error.stderr))) {
      console.log("No status file yet. The site shows no notice.");
      return;
    }
    throw error;
  }
}

try {
  if (command === "set") {
    const maintenance = windowFrom();
    console.log(`Starts ${describe(new Date(maintenance.start))}`);
    console.log(`Ends   ${describe(new Date(maintenance.end))}\n`);
    if (!dryRun) assertLoggedIn("Publishing");
    publish({ maintenance });
    const lead = (new Date(maintenance.start).getTime() - Date.now()) / 60_000;
    console.log(
      lead < LEAD_MINUTES
        ? `Warning: the window starts in under ${LEAD_MINUTES} minutes. Wait ${LEAD_MINUTES} minutes before stopping the server, so it can pause draft clocks.`
        : `Draft clocks will pause across the window once the server reads this (within 2 minutes).`,
    );
  } else if (command === "clear") {
    if (!dryRun) assertLoggedIn("Publishing");
    publish({ maintenance: null });
    console.log("Notice cleared. The server resumes any paused draft clocks within 2 minutes.");
  } else if (command === "show") {
    show();
  } else {
    console.log(USAGE);
    process.exitCode = command ? 1 : 0;
  }
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
