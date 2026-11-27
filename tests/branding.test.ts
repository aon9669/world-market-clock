import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SCRIPT_PATH = path.join(process.cwd(), "scripts/check-branding.mjs");

function buildForbiddenSamples(): { pattern: string; spaced: string; domain: string } {
  const w1 = "market";
  const w2 = "24h";
  const w3 = "clock";
  const cap1 = "Market";
  const cap3 = "Clock";
  const compact = [w1, w2, w3].join("");
  const spaced = [cap1, w2, cap3].join(" ");
  const camel = [cap1, w2, cap3].join("");
  const domain = [compact, "com"].join(".");
  return {
    pattern: [compact, spaced, camel].join("|"),
    spaced,
    domain,
  };
}

describe("branding and ops checks", () => {
  it("finds no forbidden reference names in any tracked file (zero exclusions) or commit history", () => {
    const r = spawnSync("node", [SCRIPT_PATH], { encoding: "utf8" });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/branding check ok/);

    const { pattern } = buildForbiddenSamples();
    const rawGrep = spawnSync("git", ["grep", "-n", "-i", "-E", pattern], {
      encoding: "utf8",
    });
    expect(rawGrep.stdout.trim()).toBe("");
    expect(rawGrep.status).toBe(1);
  });

  it("detects a planted reference name or domain leak, including under docs/superpowers", () => {
    const { spaced, domain } = buildForbiddenSamples();
    const tempDir = path.join(process.cwd(), "test-results", `brand-probe-${process.pid}`);
    rmSync(tempDir, { recursive: true, force: true });
    mkdirSync(path.join(tempDir, "docs/superpowers"), { recursive: true });

    try {
      spawnSync("git", ["init", "-q"], { cwd: tempDir, encoding: "utf8" });
      const leakFile = path.join(tempDir, "docs/superpowers/leak.md");
      writeFileSync(leakFile, `Leaked name: ${spaced} and ${domain}\n`, "utf8");
      spawnSync("git", ["add", "docs/superpowers/leak.md"], { cwd: tempDir, encoding: "utf8" });

      const r = spawnSync("node", [SCRIPT_PATH], { cwd: tempDir, encoding: "utf8" });
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/Forbidden reference branding found/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("README has no home-folder path, no paid services, 2026-only holidays, and Pages workflow", () => {
    const readme = readFileSync(path.join(process.cwd(), "README.md"), "utf8");
    expect(readme).toContain("World Market Clock");
    expect(readme).not.toContain("~/");
    expect(readme).not.toContain("/Users/");
    expect(readme.toLowerCase()).toContain("no paid services");
    expect(readme).toContain("Holiday coverage: 2026 only");

    const workflow = readFileSync(path.join(process.cwd(), ".github/workflows/pages.yml"), "utf8");
    expect(workflow).toContain("BASE_PATH: /world-market-clock/");
  });

  it("untracks and gitignores WORLD_MARKET_CLOCK_BUILD_PROMPT.md and exposes no ~/ home folders in tracked files", () => {
    const trackedPrompt = spawnSync("git", ["ls-files", "WORLD_MARKET_CLOCK_BUILD_PROMPT.md"], {
      encoding: "utf8",
    });
    expect(trackedPrompt.stdout.trim()).toBe("");

    const ignoredPrompt = spawnSync("git", ["check-ignore", "WORLD_MARKET_CLOCK_BUILD_PROMPT.md"], {
      encoding: "utf8",
    });
    expect(ignoredPrompt.status).toBe(0);

    const homePrefix = ["~", "/"].join("");
    const homePattern = `${homePrefix}[A-Za-z0-9._-]+`;
    const homeGrep = spawnSync("git", ["grep", "-h", "-o", "-E", homePattern], {
      encoding: "utf8",
    });
    const matches = homeGrep.stdout
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    expect([...new Set(matches)]).toEqual([]);
  });
});
