import * as vscode from 'vscode';
import { LocalFileSystem } from './analyzer/file-system';
import { RepositoryAnalyzer } from './analyzer/repository-analyzer';
import { AiRepositoryAnalyzer } from './analyzer/ai-repository-analyzer';
import { DashboardProvider } from './ui/dashboard-provider';
import { CopilotModelProvider } from './adapters/copilot-model-provider';
import { ClaudeCodeDetector } from './adapters/claude-code-detector';
import { ConfigurationGenerator } from './generation/configuration-generator';
import { SafeFileWriter } from './generation/safe-file-writer';
import { HarnessId } from './domain/configuration';
import { RepositoryProfile } from './domain/profile';
import { TaskStore } from './persistence/task-store';
import { renderHandoff } from './state/handoff-renderer';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { ConfigurationOperationStore } from './generation/configuration-operation-store';
import { GitWorktreeStatusReader, RecoveryEngine } from './state/recovery-engine';
import { LifecycleBridge } from './lifecycle/lifecycle-bridge';
import { DocumentationRegistry } from './documentation/documentation-registry';
import { OfficialDocumentationFetcher } from './documentation/official-documentation-fetcher';

export function activate(context: vscode.ExtensionContext): void {
  const dashboard = new DashboardProvider();
  const generator = new ConfigurationGenerator();
  mkdirSync(context.globalStorageUri.fsPath, { recursive: true });
  const tasks = new TaskStore(path.join(context.globalStorageUri.fsPath, 'agentforge.sqlite'));
  const configurationOperations = new ConfigurationOperationStore(context.globalStorageUri.fsPath);
  const recovery = new RecoveryEngine(new GitWorktreeStatusReader());
  const lifecycle = new LifecycleBridge(tasks);
  const documentation = new DocumentationRegistry(context.globalStorageUri.fsPath, new OfficialDocumentationFetcher());
  context.subscriptions.push({ dispose: () => tasks.close() });
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(DashboardProvider.viewType, dashboard));
  context.subscriptions.push(vscode.workspace.onDidSaveTextDocument(document => { const activeTaskId = context.workspaceState.get<string>('activeTaskId'); const folder = vscode.workspace.getWorkspaceFolder(document.uri); if (!activeTaskId || !folder || !vscode.workspace.isTrusted) return; const relativePath = path.relative(folder.uri.fsPath, document.uri.fsPath); if (!relativePath || relativePath.startsWith('..')) return; try { lifecycle.record({ taskId: activeTaskId, eventType: 'file.saved', summary: `Saved ${relativePath}`, evidence: [relativePath], source: 'extension' }); } catch { /* lifecycle observation must never block editing */ } }));
  const getProfile = async (): Promise<{ profile: RepositoryProfile; root: string } | undefined> => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) { void vscode.window.showWarningMessage('AgentForge needs an open workspace folder.'); return undefined; }
    const cached = context.workspaceState.get<RepositoryProfile>(`profile:${folder.uri.fsPath}`);
    const profile = cached ?? await new RepositoryAnalyzer(new LocalFileSystem()).analyze(folder.uri.fsPath);
    return { profile, root: folder.uri.fsPath };
  };
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.analyzeRepository', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0]; if (!folder) { void vscode.window.showWarningMessage('AgentForge needs an open workspace folder.'); return; }
    if (!vscode.workspace.isTrusted) { void vscode.window.showWarningMessage('Trust this workspace before AgentForge analyzes it.'); return; }
    await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'AgentForge: analyzing repository', cancellable: true }, async (_, token) => { const profile = await new RepositoryAnalyzer(new LocalFileSystem()).analyze(folder.uri.fsPath, token); dashboard.setProfile(profile); await context.workspaceState.update(`profile:${folder.uri.fsPath}`, profile); void vscode.window.showInformationMessage(`AgentForge detected ${profile.frameworks.length + profile.languages.length} technologies.`); });
  }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.analyzeRepositoryWithAi', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) { void vscode.window.showWarningMessage('AgentForge needs an open workspace folder.'); return; }
    if (!vscode.workspace.isTrusted) { void vscode.window.showWarningMessage('Trust this workspace before AgentForge analyzes it.'); return; }
    const models = await vscode.lm.selectChatModels();
    if (!models.length) { void vscode.window.showWarningMessage('No VS Code language models are available. Install and sign in to an approved AI provider, then try again.'); return; }
    const selected = await vscode.window.showQuickPick(models.map(model => ({ label: model.name, description: `${model.vendor} · ${model.family}`, detail: model.id, model })), { title: 'Choose the AI model for repository analysis', placeHolder: 'Only the selected model receives the approved context.' });
    if (!selected) return;
    const localFileSystem = new LocalFileSystem();
    const localProfile = await new RepositoryAnalyzer(localFileSystem).analyze(folder.uri.fsPath);
    const analyzer = new AiRepositoryAnalyzer(localFileSystem);
    const aiContext = await analyzer.prepare(folder.uri.fsPath, localProfile);
    if (!aiContext.files.length) { void vscode.window.showWarningMessage('AgentForge found no safe text files to include in AI analysis.'); return; }
    const preview = aiContext.files.map(file => `• ${file}`).join('\n');
    const approval = await vscode.window.showWarningMessage(`AgentForge will send ${aiContext.files.length} local file excerpt(s), up to ${aiContext.characterCount.toLocaleString()} characters, to ${selected.model.name} (${selected.model.vendor}).\n\n${preview}`, { modal: true }, 'Analyze with selected model');
    if (approval !== 'Analyze with selected model') return;
    try {
      const analysis = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: `AgentForge: analyzing with ${selected.model.name}`, cancellable: true }, async (_, token) => {
        const response = await selected.model.sendRequest([vscode.LanguageModelChatMessage.User(analyzer.prompt(aiContext))], {}, token);
        let text = '';
        for await (const fragment of response.text) text += fragment;
        return analyzer.parse(`${selected.model.name} (${selected.model.vendor})`, text, aiContext);
      });
      const profile: RepositoryProfile = { ...localProfile, aiAnalysis: analysis };
      dashboard.setProfile(profile);
      await context.workspaceState.update(`profile:${folder.uri.fsPath}`, profile);
      const document = await vscode.workspace.openTextDocument({ content: `# AI-assisted repository assessment\n\nModel: ${analysis.model}\n\n## Summary\n${analysis.summary}\n\n## Architecture\n${analysis.architecture.map(item => `- ${item}`).join('\n') || '- None identified.'}\n\n## Domain concepts\n${analysis.domainConcepts.map(item => `- ${item}`).join('\n') || '- None identified.'}\n\n## Workflows\n${analysis.workflows.map(item => `- ${item}`).join('\n') || '- None identified.'}\n\n## Questions to resolve\n${analysis.questions.map(item => `- ${item}`).join('\n') || '- None identified.'}\n\n## Evidence to verify\n${analysis.evidence.map(item => `- \`${item.path}\`: ${item.claim}`).join('\n') || '- No valid file evidence returned.'}\n`, language: 'markdown' });
      await vscode.window.showTextDocument(document, { preview: true });
      void vscode.window.showInformationMessage('AI analysis saved locally for this workspace. Generate setup to include it in the preview.');
    } catch (error) { void vscode.window.showWarningMessage(`AI repository analysis failed: ${error instanceof Error ? error.message : 'unknown error'}`); }
  }));
  const chooseHarnesses = async (): Promise<HarnessId[] | undefined> => { const choices = await vscode.window.showQuickPick([{ label: 'GitHub Copilot', value: 'copilot' as const }, { label: 'Claude Code', value: 'claude' as const }], { canPickMany: true, title: 'Generate documented harness configuration for' }); return choices?.map(choice => choice.value); };
  let prepared: ReturnType<ConfigurationGenerator['generate']> = [];
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.generateSetup', async () => { const input = await getProfile(); const harnesses = await chooseHarnesses(); if (!input || !harnesses?.length) return; prepared = generator.generate(input.profile, harnesses); const validation = generator.validate(prepared); void vscode.window.showInformationMessage(validation.valid ? `Prepared ${prepared.length} configuration files. Preview them before applying.` : validation.errors.join('; ')); }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.previewConfiguration', async () => { if (!prepared.length) { void vscode.window.showInformationMessage('Generate a setup first.'); return; } const selected = await vscode.window.showQuickPick(prepared.map(file => ({ label: file.relativePath, description: file.reason, file })), { title: 'Preview generated configuration' }); if (selected) { const document = await vscode.workspace.openTextDocument({ content: selected.file.content, language: 'markdown' }); await vscode.window.showTextDocument(document, { preview: true }); } }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.validateConfiguration', () => { const result = generator.validate(prepared); void vscode.window.showInformationMessage(result.valid ? 'Prepared configuration is valid.' : result.errors.join('; ')); }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.applyConfiguration', async () => { if (!vscode.workspace.isTrusted) { void vscode.window.showWarningMessage('Trust this workspace before applying configuration.'); return; } const input = await getProfile(); const result = generator.validate(prepared); if (!input || !prepared.length || !result.valid) { void vscode.window.showWarningMessage('Generate valid configuration before applying it.'); return; } const selected = await vscode.window.showQuickPick(prepared.map(file => ({ label: file.relativePath, description: file.reason, picked: true, file })), { canPickMany: true, title: 'Select generated files to apply' }); if (!selected?.length) return; const files = selected.map(item => item.file); const applied = await new SafeFileWriter().apply(input.root, files); const created = files.filter(file => applied.written.includes(file.relativePath)); if (created.length) await configurationOperations.record(input.root, created); void vscode.window.showInformationMessage(`Created ${applied.written.length} file(s). Preserved ${applied.conflicts.length} existing file(s).`); }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.rollbackConfiguration', async () => { const folder = vscode.workspace.workspaceFolders?.[0]; if (!folder) return; const operation = await configurationOperations.latest(folder.uri.fsPath); if (!operation) { void vscode.window.showInformationMessage('No AgentForge configuration operation is available to roll back.'); return; } const answer = await vscode.window.showWarningMessage(`Remove ${operation.files.length} AgentForge-created file(s) from the last operation? Files changed since creation will be preserved.`, { modal: true }, 'Roll Back'); if (answer !== 'Roll Back') return; const rolledBack = await configurationOperations.rollback(operation); void vscode.window.showInformationMessage(`Removed ${rolledBack.removed.length} file(s). Preserved ${rolledBack.conflicts.length} changed or unavailable file(s).`); }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.checkForConfigurationUpdates', async () => { const input = await getProfile(); if (!input) return; const technologies = [...input.profile.frameworks, ...input.profile.dependencies].flatMap(item => documentation.resolve(item.name, item.version)); const sources = [...new Map([...technologies, ...documentation.resolve('GitHub Copilot'), ...documentation.resolve('Claude Code')].map(source => [source.id, source])).values()]; await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'AgentForge: checking official documentation', cancellable: false }, async () => { try { const entries = await documentation.refresh(sources); const available = entries.filter(entry => entry.status >= 200 && entry.status < 400).length; const copilot = await new CopilotModelProvider().isAvailable(); const claude = await new ClaudeCodeDetector().detect(); void vscode.window.showInformationMessage(`Checked ${entries.length} official sources (${available} reachable). Copilot: ${copilot ? 'available' : 'unavailable'}; Claude Code: ${claude.available ? claude.version : 'unavailable'}.`); } catch (error) { void vscode.window.showWarningMessage(`Documentation check failed: ${error instanceof Error ? error.message : 'unknown error'}`); } }); }));
  const projectId = (): string | undefined => { const folder = vscode.workspace.workspaceFolders?.[0]; return folder ? tasks.upsertProject(folder.uri.fsPath, path.basename(folder.uri.fsPath)).id : undefined; };
  const chooseTask = async () => { const project = projectId(); if (!project) return undefined; const candidates = tasks.listTasks(project, true); const choice = await vscode.window.showQuickPick(candidates.map(task => ({ label: task.title, description: task.status, detail: task.id, task })), { title: 'Select active AgentForge task' }); return choice?.task; };
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.createTask', async () => { const project = projectId(); if (!project) { void vscode.window.showWarningMessage('Open a workspace folder first.'); return; } const title = await vscode.window.showInputBox({ title: 'Create AgentForge task', prompt: 'Task title', validateInput: value => value.trim() ? undefined : 'A title is required.' }); if (!title) return; const description = await vscode.window.showInputBox({ title: 'Task objective', prompt: 'Describe the outcome' }); const task = tasks.createTask({ projectId: project, title, description: description ?? title }); await context.workspaceState.update('activeTaskId', task.id); void vscode.window.showInformationMessage(`Created task ${task.id}.`); }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.viewTasks', async () => { const task = await chooseTask(); if (!task) return; await context.workspaceState.update('activeTaskId', task.id); const document = await vscode.workspace.openTextDocument({ content: `# ${task.title}\n\nStatus: ${task.status}\n\n${task.description}\n\nRemaining:\n${task.remainingWork.map(item => `- ${item}`).join('\n') || '- None recorded.'}\n`, language: 'markdown' }); await vscode.window.showTextDocument(document, { preview: true }); }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.createCheckpoint', async () => { const active = context.workspaceState.get<string>('activeTaskId'); const task = active ? tasks.getTask(active) : await chooseTask(); if (!task) { void vscode.window.showWarningMessage('Create or select a task first.'); return; } const summary = await vscode.window.showInputBox({ title: 'Create checkpoint', prompt: 'What was completed or observed?' }); if (!summary) return; const remaining = await vscode.window.showInputBox({ title: 'Remaining work', prompt: 'One item per line', value: task.remainingWork.join('\n') }); const checkpoint = tasks.checkpoint(task.id, summary, (remaining ?? '').split(/\r?\n/).map(item => item.trim()).filter(Boolean), task.modifiedFiles); await context.workspaceState.update('activeTaskId', task.id); void vscode.window.showInformationMessage(`Created checkpoint ${checkpoint.id}.`); }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.generateHandoff', async () => { const active = context.workspaceState.get<string>('activeTaskId'); const task = active ? tasks.getTask(active) : await chooseTask(); if (!task) return; const document = await vscode.workspace.openTextDocument({ content: renderHandoff(tasks.getHandoff(task.id)), language: 'markdown' }); await vscode.window.showTextDocument(document, { preview: true }); }));
  context.subscriptions.push(vscode.commands.registerCommand('agentforge.resumeTask', async () => { const task = await chooseTask(); const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath; if (!task || !root) return; await context.workspaceState.update('activeTaskId', task.id); const handoff = tasks.getHandoff(task.id); const assessment = await recovery.reconcile(root, handoff.checkpoint); const discrepancy = !assessment.isGitRepository ? ' Git reconciliation unavailable outside a Git repository.' : assessment.unrecordedChanges.length || assessment.recordedButMissing.length ? ` Reconciliation found ${assessment.unrecordedChanges.length} unrecorded and ${assessment.recordedButMissing.length} no-longer-observed changes.` : ' Recorded checkpoint matches the current Git worktree.'; tasks.recordEvent({ taskId: task.id, eventType: 'task.resumed', summary: `Recovery assessed ${assessment.observedFiles.length} worktree changes.${discrepancy}`, evidence: assessment.observedFiles, source: 'extension' }); void vscode.window.showInformationMessage(`Resuming “${task.title}”. Next: ${(handoff.checkpoint?.remainingWork ?? task.remainingWork)[0] ?? 'review task state'}.${discrepancy}`); }));
}
export function deactivate(): void {}
