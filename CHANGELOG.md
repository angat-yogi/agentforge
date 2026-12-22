# Changelog

## 0.1.18

- Replaced the sidebar webview dashboard with a native VS Code tree view, eliminating its dependency on the webview service-worker runtime.
- Added configuration health, integrity findings, managed-file inventory, and direct dashboard actions in the native view.

## 0.1.17

- Replaced the native SQLite task-state dependency with portable local JSON storage to prevent extension-host crashes on supported VS Code/Electron runtimes.
- Preserved durable tasks, checkpoints, handoffs, events, sessions, artifacts, and validation evidence without shipping native code.

## 0.1.16

- Restored compatibility with VS Code 1.96 and newer.

## 0.1.15

- Added audited setup sync and an all-clear status only after supported syntax, direct-reference, and standards checks pass.
- Added AgentForge Studio slash commands and common natural-language routing.
- Added configuration inventory, revision restore, and dependency-aware deletion.
- Added opt-in restricted lifecycle hooks with no executable actions.

## Earlier 0.1 releases

- Added local and optional AI-assisted repository analysis, generated Copilot/Claude configuration, task checkpoints, and portable handoffs.
