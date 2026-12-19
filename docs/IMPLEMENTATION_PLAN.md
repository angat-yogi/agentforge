# Implementation plan

1. **Foundation — complete:** manifest, commands, dashboard, local repository analyzer, strict TypeScript, unit test.
2. **AI integration — next:** a `ModelProvider` abstraction; Copilot `vscode.lm` adapter called only from an explicit command; Claude Code capability detection and a user-initiated fallback, without credential access.
3. **Configuration:** compatibility registry, deterministic recommendations, per-harness serializers/validators, preview, selected apply, rollback.
4. **State:** SQLite migrations, tasks/events/checkpoints, portable handoffs, recovery reconciliation.
5. **Lifecycle and polish:** only officially supported hooks, extension integration tests, VSIX packaging, accessibility and update detection.

Risks: harness formats change; VS Code LM access is consent/quota dependent; Claude Code programmatic availability differs by installed version and account; local SQLite native dependencies complicate extension packaging. Each is isolated behind an adapter and recorded as verified compatibility rather than assumed behavior.
