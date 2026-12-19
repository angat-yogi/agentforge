# Harness compatibility registry

Verified: 2026-12-18. This registry records documentation facts, not runtime claims.

| Harness | Supported basis | Configuration / limitation | Validation strategy |
|---|---|---|---|
| VS Code + GitHub Copilot | [Language Model API](https://code.visualstudio.com/api/extension-guides/ai/language-model) | `vscode.lm.selectChatModels({ vendor: 'copilot' })` may return no model; user consent must be requested from a user-initiated action. API messages are User/Assistant; no system-message role. AgentForge currently targets VS Code 1.146+. | Select a model at command time; handle `LanguageModelError` and empty results. |
| GitHub Copilot customization | [VS Code Copilot documentation](https://code.visualstudio.com/docs/copilot) | Output schemas/locations require per-feature confirmation against currently installed VS Code/Copilot documentation; no generator is implemented yet. | Schema-specific validation before preview/apply. |
| Claude Code | [Subagents](https://code.claude.com/docs/en/sub-agents), [settings](https://code.claude.com/docs/en/settings) | Project shared settings are `.claude/settings.json`; project instructions and agent/skill formats must be validated at generation time. Claude authentication is not treated as Anthropic API access. | Detect files/CLI; use user-initiated continuation fallback when no supported programmatic integration is available. |

Phase 3 generator scope: `.github/copilot-instructions.md`, `CLAUDE.md`, and `.claude/skills/<name>/SKILL.md` only. These locations are supported by the official [VS Code custom instruction](https://code.visualstudio.com/docs/agent-customization/custom-instructions), [Claude memory](https://code.claude.com/docs/en/memory), and [Claude skills](https://code.claude.com/docs/en/skills) documentation. Custom agents, settings, hooks, and MCP configuration are deliberately not generated yet.

Lifecycle review verified 2026-12-18: [VS Code agent hooks](https://code.visualstudio.com/docs/agent-customization/hooks) and [Claude Code hooks](https://code.claude.com/docs/en/hooks) are documented, but both have security-sensitive handler surfaces. AgentForge records its own bounded local lifecycle events and editor saves; it does **not** generate executable hook configuration, invoke external commands, or claim harness event coverage.

Approved documentation domains: `code.visualstudio.com`, `docs.github.com`, `code.claude.com`, `learn.microsoft.com`, `angular.dev`, `typescriptlang.org`.
