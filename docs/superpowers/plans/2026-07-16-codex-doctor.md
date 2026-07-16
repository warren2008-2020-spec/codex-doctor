# codex-doctor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and publish a minimal `npx codex-doctor` diagnostic CLI.

**Architecture:** The CLI gathers read-only checks through small command probes and filesystem probes, then renders a text or JSON report. It avoids writing local configuration and never prints tokens.

**Tech Stack:** Node.js >=20, built-in modules only, `node:test`.

## Global Constraints

- No runtime dependencies.
- Read-only diagnostics only.
- Do not print secrets, tokens, or full private config.
- Output must be useful for Codex Windows/WSL/GitHub/npm troubleshooting.

---

### Task 1: Core Report

- [x] Add package metadata and CLI entry.
- [x] Add tests for report shape and rendering.
- [x] Implement command probes and text/JSON output.
- [x] Verify tests and package dry run.
