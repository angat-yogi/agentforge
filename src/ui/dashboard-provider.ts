import * as vscode from 'vscode';
import { RepositoryProfile } from '../domain/profile';
export class DashboardProvider implements vscode.WebviewViewProvider {
  static readonly viewType = 'agentforge.dashboard'; private view?: vscode.WebviewView; private profile?: RepositoryProfile;
  resolveWebviewView(view: vscode.WebviewView): void { this.view = view; view.webview.options = { enableScripts: false, enableCommandUris: true }; this.render(); }
  setProfile(profile: RepositoryProfile): void { this.profile = profile; this.render(); }
  private render(): void { if (!this.view) return; const p = this.profile; this.view.webview.html = `<!doctype html><html><body><h2>AGENTFORGE</h2>${p ? `<h3>${p.repositoryName}</h3><p><b>Technology</b><br>${[...p.languages, ...p.frameworks].map(x => `${x.name}${x.version ? ` ${x.version}` : ''}`).join('<br>') || 'No technology detected'}</p><p><b>Repository knowledge</b><br>${p.knowledgeSources?.length ? `${p.knowledgeSources.length} source(s): ${[...new Set(p.knowledgeSources.map(source => source.category))].join(', ')}` : 'None detected'}</p><p><b>AI configurations</b><br>${p.existingAiConfigurations.length || 'None'}</p>` : '<p>Analyze a workspace to begin.</p>'}<p><a href="command:agentforge.analyzeRepository">Analyze Repository</a></p></body></html>`; }
}
