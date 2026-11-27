import { spawnSync } from "node:child_process";

const w1 = "market";
const w2 = "24h";
const w3 = "clock";
const cap1 = "Market";
const cap3 = "Clock";

const PATTERN = [
  [w1, w2, w3].join(""),
  [cap1, w2, cap3].join(" "),
  [cap1, w2, cap3].join(""),
].join("|");

const grepResult = spawnSync(
  "git",
  ["grep", "-i", "-E", PATTERN, "--", ":!fixtures", ":!node_modules", ":!dist"],
  { encoding: "utf8" }
);

if (grepResult.status === 0 && grepResult.stdout.trim()) {
  console.error("Forbidden reference branding found in tracked files:\n" + grepResult.stdout);
  process.exit(1);
}
if (grepResult.status !== 0 && grepResult.status !== 1) {
  console.error(grepResult.stderr || "git grep failed");
  process.exit(1);
}

const logResult = spawnSync("git", ["log", "--format=%B"], { encoding: "utf8" });
if (logResult.status === 0) {
  const re = new RegExp(PATTERN, "i");
  if (re.test(logResult.stdout)) {
    console.error("Forbidden reference branding found in git commit messages.");
    process.exit(1);
  }
}

console.log("branding check ok");
