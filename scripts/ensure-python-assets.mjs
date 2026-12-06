#!/usr/bin/env node
// Build gate for the pinned Python runtime assets.
//
// - Assets already prepared and verified: continue.
// - Missing on Workers Builds (WORKERS_CI=1) or with ROOTORIAL_PYTHON_AUTO_DOWNLOAD=1:
//   download the official pinned release once and prepare them (~1 minute).
//   Workers Builds cannot cache work/pyodide, so every build prepares from scratch.
// - Missing anywhere else: fail with the prepare instructions; local builds never
//   start a ~389 MB download on their own.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const prepareScript = fileURLToPath(new URL("./prepare-python-assets.mjs", import.meta.url));

function run(args, { quiet = false } = {}) {
  return spawnSync(process.execPath, [prepareScript, ...args], {
    stdio: quiet ? "pipe" : "inherit",
    encoding: "utf8",
    windowsHide: true,
  });
}

const check = run(["--check"], { quiet: true });
if (check.status === 0) {
  process.stdout.write(check.stdout);
  process.exit(0);
}

const autoDownload = process.env.WORKERS_CI === "1" || process.env.ROOTORIAL_PYTHON_AUTO_DOWNLOAD === "1";
if (!autoDownload) {
  process.stderr.write(check.stderr || check.stdout);
  process.stderr.write(
    "\nPython runtime assets are not prepared. Run once: npm run python:prepare -- --download\n",
  );
  process.exit(check.status ?? 1);
}

console.log("Python runtime assets missing; preparing the pinned official release (auto-download enabled).");
const prepared = run(["--download"]);
if (prepared.status !== 0) process.exit(prepared.status ?? 1);

const verified = run(["--check"]);
process.exit(verified.status ?? 1);
