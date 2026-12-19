# AgentForge

AgentForge is a local-first VS Code extension that profiles a repository and prepares a conservative, harness-specific AI development setup.

## Install

1. Run `npm install`, `npm run compile`, and `npm run package` from this repository, or use the included `agentforge-0.1.0.vsix`.
2. In VS Code, choose **Extensions: Install from VSIX** and select the VSIX.
3. Open a trusted repository folder and run **AgentForge: Analyze Repository**.

The package currently targets VS Code 1.146 or newer. The packaged SQLite driver includes native prebuilds; test the target platform before Marketplace publication.

## Current workflow

1. Analyze a trusted workspace.
2. Run **Generate Agentic Setup**, choose Copilot and/or Claude Code, preview the proposed files, then selectively apply them.
3. Use **Create Task**, **Create Checkpoint**, **Generate Handoff**, and **Resume Task** to persist work independently of an AI chat.
4. Use **Check for Configuration Updates** to fetch a bounded cache of approved official documentation. This command makes HTTPS requests only when explicitly invoked.

Generated files are limited to documented instruction/skill anchors: `.github/copilot-instructions.md`, `CLAUDE.md`, and `.claude/skills/*/SKILL.md`. Existing files are preserved. Rollback only deletes unchanged files created by the latest AgentForge apply operation.

## Safety and limitations

- Workspace analysis requires VS Code Workspace Trust.
- AgentForge does not extract credentials or automatically use paid APIs.
- Copilot model selection requires user consent and has not been live-tested against an authenticated account.
- Claude Code support currently detects the CLI and provides project configuration; it does not assume Claude authentication grants API access.
- Hook, custom-agent, MCP, and settings generation are intentionally unavailable until their schemas and opt-in security model are fully implemented.
- Resume reconciles saved checkpoint evidence against `git status`; it reports differences instead of asserting that saved state is correct.

The source distribution includes implementation-status, harness-compatibility, and security-model documentation under `docs/`.
