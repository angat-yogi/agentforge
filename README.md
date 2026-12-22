# AgentForge

AgentForge is a local-first VS Code extension for creating, reviewing, synchronizing, and recovering repository-specific AI development configuration. It supports GitHub Copilot and Claude Code project configuration without requiring an AgentForge API key.

AgentForge follows the current VS Code customization model: shared conventions belong in instructions, repeatable task workflows in skills, and focused role behavior in custom agents. It keeps generated configuration small, repository-specific, source-controlled, and reviewable.

## Install

1. Download the release VSIX, or build one with `npm install` and `npm run package`.
2. In VS Code, run **Extensions: Install from VSIX** and select `agentforge-<version>.vsix`.
3. Restart VS Code, open a trusted repository folder, and run **AgentForge: Open Studio**.

AgentForge targets VS Code 1.96 or newer. Its task and handoff state uses portable local JSON storage, so it does not ship a native database addon. Test the VSIX on every operating system your organization supports before broad rollout.

## Recommended workflow

1. Open **AgentForge Studio** and run **Analyze repository**. This local scan detects the stack, tests, CI, existing AI configuration, and relevant repository documentation.
2. Optionally choose **Analyze with AI**. AgentForge asks the user to select an available VS Code language model, shows the exact bounded file context, and requires approval before sending it.
3. Choose **Generate setup**, preview the generated agents, skills, and instructions, then selectively apply them.
4. Use **Sync setup** regularly. It audits supported configuration syntax and direct references before comparing the workspace with the standards in the installed AgentForge version. Missing files are preselected; existing files are never overwritten unless explicitly selected and confirmed.
5. Open the **AgentForge: Dashboard** view to see agents, skills, instructions, hooks, direct references, last sync, and health status. It distinguishes **Healthy**, **Invalid syntax**, **Missing file**, **Stale standard**, and **Needs review**; supported configuration-file changes refresh the view automatically.
6. Use **Create task**, **Create checkpoint**, and **Publish handoff** to maintain a durable `.agentforge/handoffs/ACTIVE.md` that another agent can safely resume.

Studio also supports slash commands such as `/analyze`, `/sync`, `/inventory`, `/restore`, `/hooks`, and `/delete`. Common plain-language requests are routed to the relevant reviewable workflow; ambiguous requests are not executed automatically.

## Configuration management

AgentForge manages these repository-scoped configuration types:

- Copilot instructions, agents, and skills under `.github/`
- Claude instructions, agents, and skills under `CLAUDE.md` and `.claude/`
- AgentForge’s local handoff and restricted-hook configuration under `.agentforge/`

Use **Configuration inventory** to see supported files. Updating an agent or skill uses a selected VS Code language model and always offers a diff preview. Deleting a supported configuration scans AgentForge configuration files for direct references, previews the cleanup, updates selected references, and moves the target to Trash.

Every AgentForge edit, sync, and dependency-aware deletion is recorded locally. Use **Restore last revision** to recover the latest change without overwriting newer manual edits.

## Restricted hooks

**Restricted hooks** are opt-in local lifecycle records only. They write `.agentforge/hooks.json` and permit only these fixed events:

- `file.saved`
- `task.checkpoint`
- `handoff.published`

They cannot run shell commands, access URLs, invoke arbitrary actions, change permissions, or create MCP servers. AgentForge does not generate executable Claude or Copilot hooks.

## Safety and privacy

- Workspace analysis and writes require VS Code Workspace Trust.
- Local analysis does not send repository content anywhere.
- AI analysis and AI-assisted edits require a user-selected VS Code language model and explicit consent before content is shared.
- AI analysis excludes `.env`, certificates/private keys, and filenames indicating secrets or credentials. Model output is treated as untrusted and checked against the approved context.
- Sync’s “healthy and up to date” message means supported AgentForge configuration passed its syntax/reference audit and matches the standards shipped in the installed extension version. It does not prove application-code correctness or validate arbitrary third-party configuration.
- Existing configuration is only replaced after preview, selection, and confirmation.

## Development and release checks

Run the following before publishing a VSIX:

```sh
npm run compile
npm test
npm run package
```

For a production rollout, also test the packaged VSIX in a clean VS Code profile on each supported platform, authenticate with the organization-approved AI providers, review generated files in representative repositories, and obtain security/privacy approval for the allowed model providers. Publishing to the VS Code Marketplace additionally requires a verified publisher identity, Marketplace listing assets, and a release process; internal Azure DevOps distribution can use the signed VSIX instead.

## GitHub release process

The verification workflow runs on every pull request and push to `main`. To publish a tested VSIX, update the version and changelog, merge the verified change to `main`, then create and push a matching version tag such as `v0.1.16`. The release workflow rebuilds, tests, packages, publishes to the Visual Studio Marketplace through OIDC Trusted Publishing, and attaches the VSIX to a GitHub Release. Create the tag only after validating the artifact on the intended platforms.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/SECURITY_MODEL.md`](docs/SECURITY_MODEL.md), and [`docs/HARNESS_COMPATIBILITY.md`](docs/HARNESS_COMPATIBILITY.md) for implementation details.
