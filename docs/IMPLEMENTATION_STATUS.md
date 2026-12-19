# Implementation status

Updated: 2026-12-19

## Completed

- Phase 1 extension manifest, activity-bar dashboard, command registration, trusted-workspace analyzer command.
- Repository profiling for C#, .NET target framework, TypeScript/JavaScript, Angular, React dependency evidence, Vitest/Jest, Docker, SQL scripts, CI pipelines, and Copilot/Claude configuration discovery.
- Repository knowledge discovery for ADRs/decisions, architecture/C4 materials, domain glossaries, requirements, API contracts, runbooks, and conventional documentation folders.
- Opt-in AI repository analysis through a user-selected VS Code language model, bounded safe-text context, explicit pre-send confirmation, structured-result validation, and evidence citation filtering.
- Portable cross-agent handoff publishing to `.agentforge/handoffs/ACTIVE.md` and Copilot/Claude resume skills; the handoff remains explicit and reviewable rather than an executable hook.
- Evidence/confidence model and conservative architecture heuristics.
- Architecture, security, state, plan, and compatibility documentation.

## Verified

- `npm run compile`: passed.
- `npm test`: passed — 8 files / 13 tests.
- `npm run test:integration`: passed — activated in a VS Code 1.146 extension host and verified primary workflow command registration.
- `npm run package`: passed — `agentforge-0.1.0.vsix` generated with the SQLite runtime dependency included. VSCE reports only a missing repository metadata warning.

## Current / remaining

- Phase 2: model-provider abstraction, user-selected VS Code language-model analysis, consent-gated Copilot adapter, and non-invasive Claude Code CLI detection are implemented. Live provider access remains untested.
- Phase 3: deterministic recommendations plus validated Copilot/Claude instructions, custom agents/subagents, and reusable skills. When repository knowledge is detected, a grounded clarification skill is generated with actual source paths. Preview and selective new-file application preserve conflicts; rollback and update detection are implemented.
- Phase 4 foundation: persisted SQLite tasks, projects, dependencies, sessions, artifacts, validation evidence, state transitions, append-only events, transactional checkpoints, handoff rendering, and create/view/checkpoint/handoff/resume commands.
- Resume compares checkpoint evidence with the Git worktree, and configuration rollback deletes only unchanged AgentForge-created files.
- Safe lifecycle events are implemented for AgentForge-managed events and VS Code file saves. Generated Copilot/Claude hooks remain intentionally out of scope pending an opt-in secure handler design; explicit repository handoff publishing is available instead.
- Documentation update detection is available through the explicit check command: approved HTTPS domains only, response-size limits, local cache, and no execution of retrieved content.
- Extension-host activation coverage is in place. Remaining: broader VS Code integration scenarios and product polish.

## Known limitations

- Configuration generation covers documented instructions, Copilot custom agents/skills, and Claude subagents/skills. Hooks, MCP, and settings remain intentionally unavailable. Existing files are preserved rather than merged or overwritten.
- Git reconciliation reports differences; it does not assert that the saved checkpoint is correct.
- No live Copilot or Claude environment has been exercised.
- AI analysis requires a provider that exposes a VS Code Language Model API; provider-specific models, quotas, and organizational policy control availability. Claude CLI detection does not make Claude Code a selectable VS Code language model.
- The VSIX includes native `better-sqlite3` prebuilds and is larger as a result; platform-specific publishing remains a release optimization.
