import * as vscode from 'vscode';

const actions: Record<string, { command: string; title: string }> = {
  analyze: { command: 'agentforge.analyzeRepository', title: 'Analyze repository' },
  analyzeAi: { command: 'agentforge.analyzeRepositoryWithAi', title: 'Analyze with AI' },
  createAgent: { command: 'agentforge.createCustomAgent', title: 'Create custom agent' },
  updateAgent: { command: 'agentforge.updateCustomAgent', title: 'Update custom agent' },
  deleteAgent: { command: 'agentforge.deleteCustomAgent', title: 'Delete custom agent' },
  updateSkill: { command: 'agentforge.updateSkill', title: 'Update skill' },
  deleteConfiguration: { command: 'agentforge.deleteConfiguration', title: 'Delete configuration' },
  inventory: { command: 'agentforge.viewConfigurationInventory', title: 'View configuration inventory' },
  restoreRevision: { command: 'agentforge.restoreLastConfigurationRevision', title: 'Restore last configuration revision' },
  configureHooks: { command: 'agentforge.configureRestrictedHooks', title: 'Configure restricted hooks' },
  syncSetup: { command: 'agentforge.syncAuditedSetup', title: 'Sync AgentForge setup' },
  createTask: { command: 'agentforge.createTask', title: 'Create task' },
  checkpoint: { command: 'agentforge.createCheckpoint', title: 'Create checkpoint' },
  publishHandoff: { command: 'agentforge.publishHandoff', title: 'Publish active handoff' },
  generateSetup: { command: 'agentforge.generateSetup', title: 'Generate agentic setup' }
};

const shortcuts = [
  { value: '/analyze', label: 'Analyze repository', detail: 'Run a private local scan' },
  { value: '/analyze-ai', label: 'Analyze with AI', detail: 'Choose an installed AI model' },
  { value: '/setup', label: 'Generate setup', detail: 'Preview agents, skills, and instructions' },
  { value: '/agent create', label: 'Create agent', detail: 'Draft a constrained custom agent' },
  { value: '/agent update', label: 'Update agent', detail: 'Revise an existing agent' },
  { value: '/agent delete', label: 'Delete agent', detail: 'Remove a custom agent after confirmation' },
  { value: '/skill update', label: 'Update skill', detail: 'Revise an existing skill with AI review' },
  { value: '/delete', label: 'Delete configuration', detail: 'Preview reference cleanup before deletion' },
  { value: '/inventory', label: 'View configuration inventory', detail: 'List agents, skills, hooks, and instructions' },
  { value: '/restore', label: 'Restore last configuration revision', detail: 'Restore the latest safe edit or deletion' },
  { value: '/hooks', label: 'Configure restricted hooks', detail: 'Enable local lifecycle records only' },
  { value: '/sync', label: 'Sync AgentForge setup', detail: 'Review missing files and current standards' },
  { value: '/task create', label: 'Create task', detail: 'Start durable work tracking' },
  { value: '/checkpoint', label: 'Create checkpoint', detail: 'Record completed and remaining work' },
  { value: '/handoff publish', label: 'Publish handoff', detail: 'Write the active cross-agent handoff' }
] as const;

export class StudioPanel {
  static readonly command = 'agentforge.openStudio';

  static show(context: vscode.ExtensionContext): void {
    const panel = vscode.window.createWebviewPanel(
      'agentforge.studio',
      'AgentForge Studio',
      vscode.ViewColumn.One,
      { enableScripts: true, retainContextWhenHidden: true }
    );
    panel.webview.html = StudioPanel.html(panel.webview);
    panel.webview.onDidReceiveMessage(async message => {
      if (message?.type === 'action' && typeof message.action === 'string' && actions[message.action]) {
        await vscode.commands.executeCommand(actions[message.action].command);
        void panel.webview.postMessage({ type: 'activity', text: actions[message.action].title });
        return;
      }
      if (message?.type === 'slash' && typeof message.value === 'string') {
        const key = StudioPanel.slash(message.value);
        if (key && actions[key]) {
          await vscode.commands.executeCommand(actions[key].command);
          void panel.webview.postMessage({ type: 'activity', text: actions[key].title });
        } else {
          void panel.webview.postMessage({ type: 'notice', text: 'Choose a command from the menu after typing /.' });
        }
      }
      if (message?.type === 'natural' && typeof message.value === 'string') {
        const key = StudioPanel.intent(message.value);
        if (key && actions[key]) {
          await vscode.commands.executeCommand(actions[key].command, message.value);
          void panel.webview.postMessage({ type: 'activity', text: `Interpreted request as: ${actions[key].title}` });
        } else {
          void panel.webview.postMessage({ type: 'notice', text: 'I could not safely identify an action. Try a slash command, or say “update an existing agent” or “update an existing skill”.' });
        }
      }
    }, undefined, context.subscriptions);
  }

  private static slash(value: string): keyof typeof actions | undefined {
    const input = value.trim().toLowerCase();
    return ({
      '/analyze': 'analyze',
      '/analyze-ai': 'analyzeAi',
      '/agent create': 'createAgent',
      '/agent update': 'updateAgent',
      '/agent delete': 'deleteAgent',
      '/skill update': 'updateSkill',
      '/delete': 'deleteConfiguration',
      '/inventory': 'inventory',
      '/restore': 'restoreRevision',
      '/hooks': 'configureHooks',
      '/sync': 'syncSetup',
      '/task create': 'createTask',
      '/checkpoint': 'checkpoint',
      '/handoff publish': 'publishHandoff',
      '/setup': 'generateSetup'
    } as Record<string, keyof typeof actions>)[input];
  }

  private static intent(value: string): keyof typeof actions | undefined {
    const input = value.toLowerCase();
    if (/\b(delete|remove)\b/.test(input) && /\b(skill|hook|instructions?|configuration)\b/.test(input)) return 'deleteConfiguration';
    if (/\b(inventory|list|show)\b/.test(input) && /\b(configuration|agents?|skills?|hooks?|instructions?)\b/.test(input)) return 'inventory';
    if (/\b(restore|rollback|undo)\b/.test(input) && /\b(configuration|change|delet|edit)\b/.test(input)) return 'restoreRevision';
    if (/\b(hooks?|handoff tracking|lifecycle tracking)\b/.test(input) && /\b(enable|configure|add|set up|setup)\b/.test(input)) return 'configureHooks';
    if (/\b(sync|synchroni[sz]e|reconcile|repair)\b/.test(input) && /\b(setup|configuration|agents?|skills?|standards?)\b/.test(input)) return 'syncSetup';
    if (/\b(update|edit|revise|change)\b/.test(input) && /\bskill\b/.test(input)) return 'updateSkill';
    if (/\b(delete|remove)\b/.test(input) && /\bagent\b/.test(input)) return 'deleteAgent';
    if (/\b(create|add|make|new)\b/.test(input) && /\bagent\b/.test(input)) return 'createAgent';
    if (/\b(update|edit|revise|change)\b/.test(input) && /\bagent\b/.test(input)) return 'updateAgent';
    if (/\b(analy[sz]e|scan|inspect)\b/.test(input) && /\b(ai|copilot|model)\b/.test(input)) return 'analyzeAi';
    if (/\b(analy[sz]e|scan|inspect)\b/.test(input)) return 'analyze';
    if (/\b(generate|create|set up|setup)\b/.test(input) && /\b(setup|configuration|agents?|skills?)\b/.test(input)) return 'generateSetup';
    if (/\b(create|start|new)\b/.test(input) && /\btask\b/.test(input)) return 'createTask';
    if (/\b(checkpoint|progress)\b/.test(input)) return 'checkpoint';
    if (/\b(publish|write|create)\b/.test(input) && /\bhandoff\b/.test(input)) return 'publishHandoff';
    return undefined;
  }

  private static html(webview: vscode.Webview): string {
    const nonce = String(Date.now());
    const shortcutJson = JSON.stringify(shortcuts).replace(/</g, '\\u003c');
    return `<!doctype html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
body{font-family:var(--vscode-font-family);max-width:900px;margin:0 auto;padding:28px;color:var(--vscode-foreground)}
h1{margin-bottom:4px}.muted{color:var(--vscode-descriptionForeground)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:20px 0}
.card{border:1px solid var(--vscode-panel-border);padding:14px;border-radius:7px;background:var(--vscode-editor-background);cursor:pointer}
.card:hover{background:var(--vscode-list-hoverBackground)}.card b{display:block;margin-bottom:5px}
.composer{position:relative}textarea{width:100%;min-height:80px;box-sizing:border-box;background:var(--vscode-input-background);color:var(--vscode-input-foreground);border:1px solid var(--vscode-input-border);padding:10px;border-radius:5px}
.suggestions{position:absolute;z-index:2;top:8px;left:8px;right:8px;border:1px solid var(--vscode-widget-border);border-radius:5px;background:var(--vscode-editorWidget-background);box-shadow:0 4px 14px rgba(0,0,0,.25);overflow:hidden}
.suggestion{display:block;width:100%;margin:0;padding:9px 12px;text-align:left;background:transparent;color:var(--vscode-foreground);border:0;border-radius:0}.suggestion:hover,.suggestion:focus{background:var(--vscode-list-hoverBackground);outline:0}.suggestion strong{display:block;font-family:var(--vscode-editor-font-family)}.suggestion span{display:block;margin-top:2px;font-size:.9em;color:var(--vscode-descriptionForeground)}
button{margin-top:8px;background:var(--vscode-button-background);color:var(--vscode-button-foreground);border:0;padding:8px 12px;border-radius:4px;cursor:pointer}#activity{margin-top:18px;font-size:.9em;color:var(--vscode-descriptionForeground)}
</style></head><body>
<h1>AgentForge Studio</h1><p class="muted">Plan, configure, and hand off work through reviewable AgentForge workflows.</p>
<div class="grid">
<div class="card" data-action="analyze"><b>Analyze repository</b>Local, private stack and documentation scan.</div>
<div class="card" data-action="analyzeAi"><b>Analyze with AI</b>Choose a model and approve context first.</div>
<div class="card" data-action="generateSetup"><b>Generate setup</b>Preview agents, skills, and instructions.</div>
<div class="card" data-action="createAgent"><b>Create agent</b>Draft a constrained Copilot or Claude agent.</div>
<div class="card" data-action="updateAgent"><b>Update agent</b>Revise an existing agent with a diff preview.</div>
<div class="card" data-action="updateSkill"><b>Update skill</b>Revise an existing skill with AI and a diff preview.</div>
<div class="card" data-action="deleteConfiguration"><b>Delete configuration</b>Preview and clean direct configuration references first.</div>
<div class="card" data-action="inventory"><b>Configuration inventory</b>See agents, skills, hooks, and instructions.</div>
<div class="card" data-action="restoreRevision"><b>Restore last revision</b>Safely restore the latest edit or deletion.</div>
<div class="card" data-action="configureHooks"><b>Restricted hooks</b>Opt in to local lifecycle records only.</div>
<div class="card" data-action="syncSetup"><b>Sync setup</b>Review missing files and updated AgentForge standards.</div>
<div class="card" data-action="createTask"><b>Create task</b>Start durable work tracking.</div>
<div class="card" data-action="checkpoint"><b>Create checkpoint</b>Record completed and remaining work.</div>
<div class="card" data-action="publishHandoff"><b>Publish handoff</b>Write the active cross-agent handoff.</div>
</div>
<h2>Command composer</h2><p class="muted">Type <code>/</code> to browse commands, or describe what you need in plain language. AgentForge recognizes common requests and still asks you to approve any AI use or file change.</p>
<div class="composer"><textarea id="composer" aria-label="AgentForge command composer" placeholder="Type / to browse commands"></textarea><div id="suggestions" class="suggestions" hidden></div></div>
<button id="run">Run safely</button><div id="activity">Ready. Studio always routes work through AgentForge commands and approval steps.</div>
<script nonce="${nonce}">
const vscode=acquireVsCodeApi();
const shortcuts=${shortcutJson};
const composer=document.getElementById('composer');
const suggestions=document.getElementById('suggestions');
const activity=document.getElementById('activity');
const renderSuggestions=()=>{
  const value=composer.value.trim().toLowerCase();
  if(!value.startsWith('/')){suggestions.hidden=true;suggestions.innerHTML='';return;}
  const matches=shortcuts.filter(item=>item.value.startsWith(value)||item.label.toLowerCase().includes(value.slice(1)));
  if(!matches.length){suggestions.hidden=true;suggestions.innerHTML='';return;}
  suggestions.innerHTML=matches.map(item=>'<button class="suggestion" data-value="'+item.value+'"><strong>'+item.value+'</strong><span>'+item.label+' — '+item.detail+'</span></button>').join('');
  suggestions.hidden=false;
  suggestions.querySelectorAll('.suggestion').forEach(button=>button.addEventListener('click',()=>{composer.value=button.dataset.value;composer.focus();renderSuggestions();}));
};
document.querySelectorAll('[data-action]').forEach(element=>element.onclick=()=>vscode.postMessage({type:'action',action:element.dataset.action}));
composer.addEventListener('input',renderSuggestions);
const runComposer=()=>{const value=composer.value.trim();vscode.postMessage({type:value.startsWith('/')?'slash':'natural',value});};
composer.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&composer.value.trim()){event.preventDefault();suggestions.hidden=true;runComposer();}});
document.getElementById('run').onclick=runComposer;
window.addEventListener('message',event=>{if(event.data.type==='activity')activity.textContent='Started: '+event.data.text;if(event.data.type==='notice')activity.textContent=event.data.text;});
</script></body></html>`;
  }
}
