import { execFileSync } from "node:child_process";

export const BUCKET = "pokemondraftzone.com";
export const DISTRIBUTION_ID = "E1FL60DTYOOOFE";
export const PROFILE = process.env.AWS_PROFILE ?? "pdz-deploy";
export const UNMANAGED_PREFIXES = [".deploy/", "status/"];

export function aws(args, { capture = false } = {}) {
  return execFileSync("aws", [...args, "--profile", PROFILE], {
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
  });
}

export function assertLoggedIn(verb) {
  try {
    const identity = JSON.parse(aws(["sts", "get-caller-identity", "--output", "json"], { capture: true }));
    console.log(`${verb} as ${identity.Arn}`);
  } catch {
    throw new Error(`AWS CLI profile "${PROFILE}" has no valid credentials. Run: aws login --profile ${PROFILE}`);
  }
}

export function invalidate(paths, dryRun) {
  if (dryRun) {
    console.log(`(dryrun) invalidate ${paths.join(" ")} on ${DISTRIBUTION_ID}`);
    return;
  }
  const out = aws(
    ["cloudfront", "create-invalidation", "--distribution-id", DISTRIBUTION_ID, "--paths", ...paths, "--output", "json"],
    { capture: true },
  );
  console.log(`Invalidation ${JSON.parse(out).Invalidation.Id} created`);
}
