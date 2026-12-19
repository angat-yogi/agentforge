# Security model

Repository analysis runs locally and never sends content to a model. Model use will require explicit command-time consent and minimized, sanitized context. Workspace Trust blocks analysis in untrusted folders. Future writes require preview/selection, normalized workspace-relative paths, conflict detection, atomic writes, and a rollback record. No credentials, tokens, raw conversations, or destructive Git actions are stored or extracted. Documentation is treated as untrusted content and limited to approved domains.
