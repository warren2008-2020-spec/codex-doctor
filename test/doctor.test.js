import test from "node:test";
import assert from "node:assert/strict";
import { buildReport, renderTextReport, summarizeStatus } from "../src/doctor.js";

test("summarizeStatus returns the highest severity", () => {
  assert.equal(summarizeStatus([{ status: "pass" }, { status: "warn" }]), "warn");
  assert.equal(summarizeStatus([{ status: "pass" }, { status: "fail" }]), "fail");
  assert.equal(summarizeStatus([{ status: "pass" }]), "pass");
});

test("buildReport includes the expected Codex setup sections", async () => {
  const report = await buildReport({
    platform: { platform: "win32", release: "10.0.0", arch: "x64", env: { PATH: "C:\\Windows" } },
    run: async (command) => {
      if (command === "node") return { ok: true, stdout: "v24.0.0" };
      if (command === "npm") return { ok: true, stdout: "11.0.0" };
      if (command === "git") return { ok: false, stderr: "not found" };
      if (command === "gh") return { ok: true, stdout: "2.0.0" };
      if (command === "codex") return { ok: false, stderr: "not found" };
      return { ok: false, stderr: "not found" };
    },
    exists: () => false,
    readText: async () => ""
  });

  assert.deepEqual(report.sections.map((section) => section.id), [
    "platform",
    "node",
    "git",
    "github",
    "npm",
    "codex",
    "config",
    "network",
    "ci"
  ]);
  assert.equal(report.summary.status, "warn");
});

test("renderTextReport prints actionable suggestions without secrets", async () => {
  const report = {
    summary: { status: "warn", title: "Codex Doctor Report" },
    sections: [
      {
        id: "npm",
        title: "npm",
        status: "warn",
        checks: [{ status: "warn", label: "npm auth", detail: "not logged in" }],
        suggestions: ["Run npm login before publishing packages."]
      }
    ]
  };

  const output = renderTextReport(report);
  assert.match(output, /Codex Doctor Report/);
  assert.match(output, /Run npm login/);
  assert.doesNotMatch(output, /_authToken|token=/i);
});
