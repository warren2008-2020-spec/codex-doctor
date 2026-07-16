# codex-doctor

`codex-doctor` is a small read-only diagnostic CLI for Codex setup problems.

It helps collect a quick health report for the local machine before debugging Codex CLI/Desktop issues around Windows, WSL, GitHub, npm, sandbox behavior, proxy settings, and CI workflows.

It does **not** patch Codex itself. It only reports local signals and suggested next checks.

## Usage

Run without installing:

```bash
npx --yes codex-doctor
```

JSON output for issue reports:

```bash
npx --yes codex-doctor --json
```

Local development:

```bash
npm install
npm test
node ./bin/codex-doctor.js
```

## What it checks

- platform and WSL signals
- Node.js and npm availability
- npm login state
- Git availability
- GitHub CLI availability and auth state
- Codex CLI availability
- local Codex config signals
- proxy and `NO_PROXY` hints
- CI environment hints

## Example output

```text
Codex Doctor Report
Overall: WARN

[OK] Node.js
  [OK] node executable - v24.15.0
  [OK] node version - Codex tooling usually expects Node 20+

[WARN] npm
  [OK] npm executable - 11.6.2
  [WARN] npm auth - not logged in
  fix: Run npm login before publishing packages from a Codex workflow.
```

## Why this exists

Many Codex problems are not caused by the model or the prompt. They come from local setup details: Windows vs WSL mode, missing tools on PATH, npm two-factor auth, GitHub CLI auth, proxy rules, or config state after switching environments.

This tool gives maintainers and Codex users a small report they can paste into an issue without leaking tokens.

## Safety

- read-only checks
- no config changes
- no token printing
- no shell scripts downloaded at runtime

## License

MIT
