import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function buildReport(context = {}) {
  const platform = context.platform || {
    platform: process.platform,
    release: os.release(),
    arch: os.arch(),
    env: process.env
  };
  const run = context.run || runCommand;
  const exists = context.exists || existsSync;
  const readText = context.readText || ((file) => readFile(file, "utf8"));

  const sections = [
    platformSection(platform),
    await nodeSection(run),
    await gitSection(run),
    await githubSection(run),
    await npmSection(run),
    await codexSection(run),
    await configSection(platform, exists, readText),
    networkSection(platform),
    ciSection(platform)
  ];

  return {
    summary: {
      title: "Codex Doctor Report",
      status: summarizeStatus(sections)
    },
    generatedAt: new Date().toISOString(),
    sections
  };
}

export function summarizeStatus(items) {
  if (items.some((item) => item.status === "fail")) return "fail";
  if (items.some((item) => item.status === "warn")) return "warn";
  return "pass";
}

export function renderTextReport(report) {
  const lines = [
    report.summary.title,
    `Overall: ${report.summary.status.toUpperCase()}`,
    ""
  ];

  for (const section of report.sections) {
    lines.push(`${icon(section.status)} ${section.title}`);
    for (const check of section.checks) {
      lines.push(`  ${icon(check.status)} ${check.label}${check.detail ? ` - ${sanitize(check.detail)}` : ""}`);
    }
    for (const suggestion of section.suggestions || []) {
      lines.push(`  fix: ${sanitize(suggestion)}`);
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd();
}

async function nodeSection(run) {
  const node = await run("node", ["--version"]);
  return section("node", "Node.js", [
    check(node.ok ? "pass" : "fail", "node executable", node.ok ? node.stdout.trim() : "node was not found"),
    check(versionAtLeast(node.stdout, 20) ? "pass" : "warn", "node version", node.ok ? "Codex tooling usually expects Node 20+" : "unknown")
  ], node.ok ? [] : ["Install Node.js 20 or newer, then restart the terminal and Codex."]);
}

async function gitSection(run) {
  const git = await run("git", ["--version"]);
  return section("git", "Git", [
    check(git.ok ? "pass" : "warn", "git executable", git.ok ? git.stdout.trim() : "git was not found")
  ], git.ok ? [] : ["Install Git and make sure git is available on PATH."]);
}

async function githubSection(run) {
  const gh = await run("gh", ["--version"]);
  const auth = gh.ok ? await run("gh", ["auth", "status"]) : { ok: false, stderr: "gh not available" };
  return section("github", "GitHub CLI", [
    check(gh.ok ? "pass" : "warn", "gh executable", gh.ok ? firstLine(gh.stdout) : "GitHub CLI was not found"),
    check(auth.ok ? "pass" : "warn", "gh auth", auth.ok ? "authenticated" : "not authenticated")
  ], auth.ok ? [] : ["Run gh auth login if Codex needs to inspect issues, create releases, or trigger workflows."]);
}

async function npmSection(run) {
  const npm = await run("npm", ["--version"]);
  const whoami = npm.ok ? await run("npm", ["whoami"]) : { ok: false, stderr: "npm not available" };
  return section("npm", "npm", [
    check(npm.ok ? "pass" : "warn", "npm executable", npm.ok ? npm.stdout.trim() : "npm was not found"),
    check(whoami.ok ? "pass" : "warn", "npm auth", whoami.ok ? `logged in as ${whoami.stdout.trim()}` : "not logged in")
  ], whoami.ok ? ["Publishing may still require a one-time password when 2FA is enabled."] : ["Run npm login before publishing packages from a Codex workflow."]);
}

async function codexSection(run) {
  const codex = await run("codex", ["--version"]);
  return section("codex", "Codex CLI", [
    check(codex.ok ? "pass" : "warn", "codex executable", codex.ok ? firstLine(codex.stdout || codex.stderr) : "codex was not found on PATH")
  ], codex.ok ? [] : ["Install or update Codex CLI if this machine should run Codex from the terminal."]);
}

async function configSection(platform, exists, readText) {
  const home = platform.env.USERPROFILE || platform.env.HOME || os.homedir();
  const configPath = path.join(home, ".codex", "config.toml");
  const hasConfig = exists(configPath);
  let detail = "not found";
  let suggestions = ["Open Codex once to create local config, or verify CODEX_HOME if you use a custom setup."];

  if (hasConfig) {
    const text = await safeRead(readText, configPath);
    const wslEnabled = /runCodexInWindowsSubsystemForLinux\s*=\s*true/.test(text);
    detail = wslEnabled ? "found, WSL mode appears enabled" : "found";
    suggestions = wslEnabled && platform.platform === "win32"
      ? ["If Windows/WSL mode behaves oddly, collect this report before switching agent environments again."]
      : [];
  }

  return section("config", "Codex config", [
    check(hasConfig ? "pass" : "warn", "config.toml", detail)
  ], suggestions);
}

function platformSection(platform) {
  const isWsl = /microsoft|wsl/i.test(platform.release || "") || Boolean(platform.env.WSL_DISTRO_NAME);
  const checks = [
    check("pass", "platform", `${platform.platform} ${platform.release} ${platform.arch}`),
    check(isWsl ? "warn" : "pass", "WSL detection", isWsl ? "running inside or near WSL" : "not detected")
  ];
  const suggestions = isWsl
    ? ["For Codex Windows/WSL bugs, include whether the workspace is under /home, /mnt/c, or a Windows path."]
    : [];
  return section("platform", "Platform", checks, suggestions);
}

function networkSection(platform) {
  const proxy = platform.env.HTTP_PROXY || platform.env.HTTPS_PROXY || platform.env.ALL_PROXY;
  const noProxy = platform.env.NO_PROXY || platform.env.no_proxy || "";
  const checks = [
    check(proxy ? "warn" : "pass", "proxy env", proxy ? "proxy variables are set" : "no proxy env detected"),
    check(noProxy ? "pass" : "warn", "NO_PROXY", noProxy ? "configured" : "not configured")
  ];
  const suggestions = proxy
    ? ["If Codex browser, TLS, localhost, or Tailscale URLs fail, verify proxy bypass rules for localhost, 127.0.0.1, ::1, and private networks."]
    : [];
  return section("network", "Network and proxy", checks, suggestions);
}

function ciSection(platform) {
  const isActions = Boolean(platform.env.GITHUB_ACTIONS);
  return section("ci", "CI readiness", [
    check(isActions ? "pass" : "pass", "GitHub Actions", isActions ? "running in GitHub Actions" : "local machine"),
    check(platform.env.GITHUB_TOKEN ? "warn" : "pass", "GITHUB_TOKEN", platform.env.GITHUB_TOKEN ? "set in environment" : "not detected")
  ], platform.env.GITHUB_TOKEN ? ["Avoid printing tokens in Codex logs or issue reports."] : []);
}

async function runCommand(command, args = []) {
  try {
    const invocation = process.platform === "win32"
      ? await windowsInvocation(command, args)
      : [command, args];
    const { stdout, stderr } = await execFileWithLimits(invocation[0], invocation[1]);
    return { ok: true, stdout, stderr };
  } catch (error) {
    return {
      ok: false,
      stdout: error.stdout || "",
      stderr: error.stderr || error.message || String(error)
    };
  }
}

function execFileWithLimits(command, args) {
  return execFileAsync(command, args, {
    timeout: 15000,
    windowsHide: true,
    maxBuffer: 1024 * 256
  });
}

async function windowsInvocation(command, args) {
  const resolved = await resolveWindowsCommand(command);
  if (!resolved) return [command, args];
  if (/\.ps1$/i.test(resolved)) {
    return ["powershell.exe", [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      [`& ${powershellQuote(resolved)}`, ...args.map(powershellQuote)].join(" ")
    ]];
  }
  return [resolved, args];
}

async function resolveWindowsCommand(command) {
  try {
    const { stdout } = await execFileAsync("powershell.exe", [
      "-NoProfile",
      "-Command",
      `Get-Command ${JSON.stringify(command)} -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source`
    ], {
      timeout: 3000,
      windowsHide: true,
      maxBuffer: 1024 * 32
    });
    return stdout.trim().split(/\r?\n/).find(Boolean) || "";
  } catch {
    return "";
  }
}

function powershellQuote(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

async function safeRead(readText, file) {
  try {
    return await readText(file);
  } catch {
    return "";
  }
}

function section(id, title, checks, suggestions = []) {
  return {
    id,
    title,
    status: summarizeStatus(checks),
    checks,
    suggestions
  };
}

function check(status, label, detail = "") {
  return { status, label, detail };
}

function icon(status) {
  if (status === "pass") return "[OK]";
  if (status === "fail") return "[FAIL]";
  return "[WARN]";
}

function versionAtLeast(value, major) {
  const match = String(value || "").match(/v?(\d+)/);
  return Boolean(match && Number(match[1]) >= major);
}

function firstLine(value) {
  return String(value || "").split(/\r?\n/).find(Boolean) || "";
}

function sanitize(value) {
  return String(value)
    .replace(/_authToken\s*=\s*[^\s]+/gi, "_authToken=<redacted>")
    .replace(/token=[^\s]+/gi, "token=<redacted>");
}
