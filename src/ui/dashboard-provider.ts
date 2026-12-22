import * as vscode from 'vscode';
import { RepositoryProfile } from '../domain/profile';

export interface ConfigurationHealth {
  readonly status: 'healthy' | 'needs-review' | 'not-configured';
  readonly summary: string;
  readonly findings: readonly { relativePath: string; message: string }[];
  readonly checkedAt: string;
}

const escape = (value: string): string => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));

export class DashboardProvider implements vscode.WebviewViewProvider {
  static readonly viewType = 'agentforge.dashboard';
  private view?: vscode.WebviewView;
  private profile?: RepositoryProfile;
  private inventory: readonly { kind: string; relativePath: string }[] = [];
  private health?: ConfigurationHealth;
  resolveWebviewView(view: vscode.WebviewView): void { this.view = view; view.webview.options = { enableScripts: false, enableCommandUris: true }; this.render(); }
  setProfile(profile: RepositoryProfile): void { this.profile = profile; this.render(); }
  setInventory(inventory: readonly { kind: string; relativePath: string }[]): void { this.inventory = inventory; this.render(); }
  setHealth(health: ConfigurationHealth): void { this.health = health; this.render(); }
  private render(): void {
    if (!this.view) return;
    const p = this.profile;
    const groups = this.inventory.reduce<Record<string, string[]>>((all, item) => { (all[item.kind] ??= []).push(item.relativePath); return all; }, {});
    const counts = Object.entries(groups).map(([kind, files]) => `<span class="count"><b>${escape(kind)}</b><strong>${files.length}</strong></span>`).join('');
    const health = this.health;
    const healthContent = !health ? '<p class="muted">Open a workspace to assess AgentForge configuration.</p>' : `<section class="health ${health.status}"><div class="health-title"><span class="dot"></span><div><b>${health.status === 'healthy' ? 'Healthy' : health.status === 'needs-review' ? 'Needs review' : 'Not configured'}</b><p>${escape(health.summary)}</p></div></div>${health.findings.length ? `<ul>${health.findings.map(finding => `<li><code>${escape(finding.relativePath)}</code><br>${escape(finding.message)}</li>`).join('')}</ul>` : ''}<p class="checked">Checked ${escape(new Date(health.checkedAt).toLocaleString())}</p><p><a href="command:agentforge.refreshConfigurationHealth">Refresh health</a>${health.status === 'needs-review' ? ' · <a href="command:agentforge.viewConfigurationInventory">View configuration</a>' : health.status === 'not-configured' ? ' · <a href="command:agentforge.generateSetup">Generate setup</a>' : ' · <a href="command:agentforge.syncAuditedSetup">Check for standards updates</a>'}</p></section>`;
    const inventory = Object.keys(groups).length ? `<section><h3>Configuration inventory</h3><div class="counts">${counts}</div><details><summary>Show ${this.inventory.length} managed file${this.inventory.length === 1 ? '' : 's'}</summary><ul>${this.inventory.map(item => `<li><code>${escape(item.relativePath)}</code> <span class="tag">${escape(item.kind)}</span></li>`).join('')}</ul></details><p><a href="command:agentforge.viewConfigurationInventory">Open full inventory</a></p></section>` : '<section><h3>Configuration inventory</h3><p class="muted">No supported AgentForge configuration files found.</p></section>';
    const repository = p ? `<section><h3>${escape(p.repositoryName)}</h3><p><b>Technology</b><br>${[...p.languages, ...p.frameworks].map(item => escape(`${item.name}${item.version ? ` ${item.version}` : ''}`)).join('<br>') || 'No technology detected'}</p><p><b>Repository knowledge</b><br>${p.knowledgeSources?.length ? `${p.knowledgeSources.length} source(s): ${escape([...new Set(p.knowledgeSources.map(source => source.category))].join(', '))}` : 'None detected'}</p></section>` : '<section><p class="muted">Analyze this workspace to show its technology and knowledge sources.</p><p><a href="command:agentforge.analyzeRepository">Analyze repository</a></p></section>';
    this.view.webview.html = `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:var(--vscode-font-family);color:var(--vscode-foreground);padding:0 8px}h2{letter-spacing:.08em;font-size:14px;margin:16px 0}h3{font-size:14px;margin:0 0 10px}section{border:1px solid var(--vscode-panel-border);border-radius:8px;padding:12px;margin:12px 0;background:var(--vscode-sideBar-background)}p{line-height:1.45;margin:7px 0}.muted,.checked{color:var(--vscode-descriptionForeground);font-size:12px}.health{border-left:4px solid var(--vscode-charts-green)}.health.needs-review{border-left-color:var(--vscode-editorWarning-foreground)}.health.not-configured{border-left-color:var(--vscode-descriptionForeground)}.health-title{display:flex;gap:9px}.dot{width:9px;height:9px;border-radius:50%;background:var(--vscode-charts-green);margin-top:5px;flex:none}.needs-review .dot{background:var(--vscode-editorWarning-foreground)}.not-configured .dot{background:var(--vscode-descriptionForeground)}ul{padding-left:18px}li{margin:7px 0}code{font-family:var(--vscode-editor-font-family);font-size:11px;overflow-wrap:anywhere}.counts{display:flex;gap:7px;flex-wrap:wrap}.count{display:inline-flex;gap:7px;align-items:center;border:1px solid var(--vscode-panel-border);border-radius:999px;padding:3px 8px;font-size:11px}.count strong{background:var(--vscode-badge-background);color:var(--vscode-badge-foreground);border-radius:999px;padding:0 5px}.tag{font-size:10px;color:var(--vscode-descriptionForeground)}a{color:var(--vscode-textLink-foreground);text-decoration:none}a:hover{text-decoration:underline}summary{cursor:pointer;margin-top:12px}</style></head><body><h2>AGENTFORGE · HEALTH</h2>${healthContent}${inventory}${repository}</body></html>`;
  }
}
