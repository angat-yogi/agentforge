# State management design

Tasks are durable entities, not chat sessions. The implemented SQLite store has migration tracking plus `tasks`, `execution_events`, and `checkpoints` tables, WAL mode, transactional checkpoint creation, and idempotent event IDs. The next migration will add projects, dependencies, sessions, artifacts, and validation evidence.

The journal is append-only; a resume operation will reconcile the latest checkpoint with observed Git/worktree state before presenting, rather than asserting, remaining work. Human-readable handoffs label statements as agent-reported, filesystem-observed, or independently verified.
