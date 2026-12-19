# AgentForge architecture

AgentForge is a local-first VS Code extension. The domain layer holds repository profiles and later task-state entities without VS Code dependencies. Adapters provide file-system, AI-provider, harness, persistence, and documentation implementations. UI and command handlers are thin composition roots.

The implemented Phase 1 path is `VS Code command → RepositoryAnalyzer → RepositoryProfile → sidebar/state`. The analyzer is cancellation-aware, skips common generated/dependency directories, and returns evidence with each finding. Architecture heuristics are deliberately confidence-scored rather than inferred from a single directory.

Future configuration writes must flow through `Recommendation → HarnessAdapter → Validator → Preview/Diff → explicit user selection → atomic writer → rollback journal`. Persistent task state is independent of model sessions and will use a migration-backed SQLite adapter with portable YAML/Markdown handoffs.
