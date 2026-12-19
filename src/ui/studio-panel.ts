import * as vscode from 'vscode';

const actions: Record<string, { command: string; title: string }> = {
  analyze: { command: 'agentforge.analyzeRepository', title: 'Analyze repository' },
  analyzeAi: { command: 'agentforge.analyzeRepositoryWithAi', title: 'Analyze with AI' },
  createAgent: { command: 'agentforge.createCustomAgent', title: 'Create custom agent' },
  updateAgent: { command: 'agentforge.updateCustomAgent', title: 'Update custom agent' },
  deleteAgent: { command: 'agentforge.deleteCustomAgent', title: 'Delete custom agent' },
  createTask: { command: 'agentforge.createTask', title: 'Create task' },
  checkpoint: { command: 'agentforge.createCheckpoint', title: 'Create checkpoint' },
  publishHandoff: { command: 'agentforge.publishHandoff', title: 'Publish active handoff' },
  generateSetup: { command: 'agentforge.generateSetup', title: 'Generate agentic setup' }
};

export class StudioPanel {
  static readonly command = 'agentforge.openStudio';
  static show(context: vscode.ExtensionContext): void {
    const panel = vscode.window.createWebviewPanel('agentforge.studio', 'AgentForge Studio', vscode.ViewColumn.One, { enableScripts: true, retainContextWhenHidden: true });
    panel.webview.html = StudioPanel.html(panel.webview);
    panel.webview.onDidReceiveMessage(async message => {
      if (message?.type === 'action' && typeof message.action === 'string' && actions[message.action]) { await vscode.commands.executeCommand(actions[message.action].command); void panel.webview.postMessage({ type: 'activity', text: actions[message.action].title }); return; }
      if (message?.type === 'slash' && typeof message.value === 'string') {
        const key = StudioPanel.slash(message.value);
        if (key && actions[key]) { await vscode.commands.executeCommand(actions[key].command); void panel.webview.postMessage({ type: 'activity', text: actions[key].title }); }
        else void panel.webview.postMessage({ type: 'notice', text: 'Try /analyze, /analyze-ai, /agent create, /agent update, /task create, /checkpoint, /handoff publish, or /setup.' });
      }
    }, undefined, context.subscriptions);
  }
  private static slash(value: string): keyof typeof actions | undefined {
    const input = value.trim().toLowerCase();
    return ({ '/analyze': 'analyze', '/analyze-ai': 'analyzeAi', '/agent create': 'createAgent', '/agent update': 'updateAgent', '/agent delete': 'deleteAgent', '/task create': 'createTask', '/checkpoint': 'checkpoint', '/handoff publish': 'publishHandoff', '/setup': 'generateSetup' } as Record<string, keyof typeof actions>)[input];
  }
  private static html(webview: vscode.Webview): string { const nonce = String(Date.now()); return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';"><style>body{font-family:var(--vscode-font-family);max-width:900px;margin:0 auto;padding:28px;color:var(--vscode-foreground)}h1{margin-bottom:4px}.muted{color:var(--vscode-descriptionForeground)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:20px 0}.card{border:1px solid var(--vscode-panel-border);padding:14px;border-radius:7px;background:var(--vscode-editor-background);cursor:pointer}.card:hover{background:var(--vscode-list-hoverBackground)}.card b{display:block;margin-bottom:5px}textarea{width:100%;min-height:80px;box-sizing:border-box;background:var(--vscode-input-background);color:var(--vscode-input-foreground);border:1px solid var(--vscode-input-border);padding:10px;border-radius:5px}button{margin-top:8px;background:var(--vscode-button-background);color:var(--vscode-button-foreground);border:0;padding:8px 12px;border-radius:4px;cursor:pointer}#activity{margin-top:18px;font-size:.9em;color:var(--vscode-descriptionForeground)}</style></head><body><h1>AgentForge Studio</h1><p class="muted">Plan, configure, and hand off work through reviewable AgentForge workflows.</p><div class="grid"><div class="card" data-action="analyze"><b>Analyze repository</b>Local, private stack and documentation scan.</div><div class="card" data-action="analyzeAi"><b>Analyze with AI</b>Choose a model and approve context first.</div><div class="card" data-action="generateSetup"><b>Generate setup</b>Preview agents, skills, and instructions.</div><div class="card" data-action="createAgent"><b>Create agent</b>Draft a constrained Copilot or Claude agent.</div><div class="card" data-action="updateAgent"><b>Update agent</b>Revise an existing agent with a diff preview.</div><div class="card" data-action="createTask"><b>Create task</b>Start durable work tracking.</div><div class="card" data-action="checkpoint"><b>Create checkpoint</b>Record completed and remaining work.</div><div class="card" data-action="publishHandoff"><b>Publish handoff</b>Write the active cross-agent handoff.</div></div><h2>Command composer</h2><p class="muted">Supported: <code>/analyze</code>, <code>/analyze-ai</code>, <code>/agent create</code>, <code>/agent update</code>, <code>/task create</code>, <code>/checkpoint</code>, <code>/handoff publish</code>, <code>/setup</code>.</p><textarea id="composer" placeholder="Try /agent create"></textarea><button id="run">Run safely</button><div id="activity">Ready. Studio always routes work through AgentForge commands and approval steps.</div><script nonce="${nonce}">const vscode=acquireVsCodeApi();const c=document.getElementById('composer'),a=document.getElementById('activity');document.querySelectorAll('[data-action]').forEach(x=>x.onclick=()=>vscode.postMessage({type:'action',action:x.dataset.action}));document.getElementById('run').onclick=()=>vscode.postMessage({type:'slash',value:c.value});window.addEventListener('message',e=>{if(e.data.type==='activity')a.textContent='Started: '+e.data.text; if(e.data.type==='notice')a.textContent=e.data.text;});</script></body></html>`; }
}
