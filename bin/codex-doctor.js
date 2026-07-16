#!/usr/bin/env node
import { buildReport, renderTextReport } from "../src/doctor.js";

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(`codex-doctor

Usage:
  codex-doctor [--json]

Checks local Codex setup signals for Windows, WSL, Git, GitHub CLI, npm, Node, config, proxy, and CI readiness.
`);
    return;
  }

  const report = await buildReport();
  if (args.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(renderTextReport(report));
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
