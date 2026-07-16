# codex-doctor Design

`codex-doctor` is a small diagnostic CLI for Codex setup problems. It does not patch Codex itself; it collects local signals and prints a practical health report for Windows, WSL, Git, GitHub CLI, npm, Node, Codex CLI, configuration, sandbox prerequisites, proxy hints, and CI readiness.

The first release is intentionally read-only and dependency-free. It should run with `npx codex-doctor`, avoid secrets, and produce text by default with optional JSON for issue reports.
