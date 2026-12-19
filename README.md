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

Generated files include documented project instructions, focused custom agents, and reusable skills: `.github/copilot-instructions.md`, `.github/agents/*.agent.md`, `.github/skills/*/SKILL.md`, `CLAUDE.md`, `.claude/agents/*.md`, and `.claude/skills/*/SKILL.md`. AgentForge always creates planning, testing, and read-only review roles; it adds backend and frontend implementation roles only when repository evidence supports them. Existing files are preserved. Rollback only deletes unchanged files created by the latest AgentForge apply operation.

When analysis finds repository-owned knowledge, AgentForge additionally creates a `clarify-with-repository-context` skill. It identifies up to 30 relevant sources from common documentation locations, including ADRs/decisions, architecture and C4 diagrams, domain glossaries, requirements, API contracts, and runbooks. The generated skill directs agents to read the applicable sources, cite them, and ask focused questions instead of inventing unresolved requirements.

## Safety and limitations

- Workspace analysis requires VS Code Workspace Trust.
- AgentForge does not extract credentials or automatically use paid APIs.
- Copilot model selection requires user consent and has not been live-tested against an authenticated account.
- Claude Code support currently detects the CLI and provides project configuration; it does not assume Claude authentication grants API access.
- Hook, MCP, and settings generation are intentionally unavailable until their schemas and opt-in security model are fully implemented.
- Resume reconciles saved checkpoint evidence against `git status`; it reports differences instead of asserting that saved state is correct.

The source distribution includes implementation-status, harness-compatibility, and security-model documentation under `docs/`.
