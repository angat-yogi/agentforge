import * as vscode from 'vscode';
import { RepositoryProfile } from '../domain/profile';

export interface ConfigurationHealth {
  readonly status: 'healthy' | 'needs-review' | 'missing-file' | 'stale-standard' | 'invalid-syntax' | 'not-configured';
  readonly summary: string;
  readonly findings: readonly { relativePath: string; message: string }[];
  readonly checkedAt: string;
  readonly referenceCount: number;
  readonly lastSyncedAt?: string;
}

class DashboardItem extends vscode.TreeItem {
  constructor(label: string, description?: string, children: readonly DashboardItem[] = [], command?: vscode.Command) {
    super(label, children.length ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None);
    this.description = description;
    this.children = children;
    this.command = command;
  }
  readonly children: readonly DashboardItem[];
}

/** A native tree view avoids webview service workers and remains usable in constrained VS Code environments. */
export class DashboardProvider implements vscode.TreeDataProvider<DashboardItem> {
  static readonly viewType = 'agentforge.dashboard';
  private profile?: RepositoryProfile;
  private inventory: readonly { kind: string; relativePath: string }[] = [];
  private health?: ConfigurationHealth;
  private readonly changed = new vscode.EventEmitter<DashboardItem | undefined | void>();
  readonly onDidChangeTreeData = this.changed.event;

  setProfile(profile: RepositoryProfile): void { this.profile = profile; this.changed.fire(); }
  setInventory(inventory: readonly { kind: string; relativePath: string }[]): void { this.inventory = inventory; this.changed.fire(); }
  setHealth(health: ConfigurationHealth): void { this.health = health; this.changed.fire(); }
  getTreeItem(element: DashboardItem): vscode.TreeItem { return element; }
  getChildren(element?: DashboardItem): DashboardItem[] { return [...(element ? element.children : this.roots())]; }

  private roots(): DashboardItem[] {
    const health = this.health;
    const refresh: vscode.Command = { command: 'agentforge.refreshConfigurationHealth', title: 'Refresh Configuration Health' };
    const status = health?.status === 'healthy' ? 'Healthy' : health?.status === 'invalid-syntax' ? 'Invalid syntax' : health?.status === 'missing-file' ? 'Missing file' : health?.status === 'stale-standard' ? 'Stale standard' : health?.status === 'needs-review' ? 'Needs review' : 'Not configured';
    const icon = health?.status === 'healthy' ? 'pass' : health?.status === 'not-configured' ? 'circle-outline' : 'warning';
    const healthChildren = health ? [
      new DashboardItem(health.summary),
      ...health.findings.map(finding => new DashboardItem(finding.relativePath, finding.message)),
      new DashboardItem(`Direct configuration references: ${health.referenceCount}`),
      new DashboardItem(`Last sync: ${health.lastSyncedAt ? new Date(health.lastSyncedAt).toLocaleString() : 'Never recorded'}`),
      new DashboardItem(`Last checked: ${new Date(health.checkedAt).toLocaleString()}`),
      new DashboardItem('Refresh configuration health', undefined, [], refresh)
    ] : [new DashboardItem('Open a workspace to assess configuration.'), new DashboardItem('Refresh configuration health', undefined, [], refresh)];
    const healthItem = new DashboardItem(`Configuration health: ${status}`, undefined, healthChildren);
    healthItem.iconPath = new vscode.ThemeIcon(icon);
    healthItem.tooltip = health?.summary ?? 'No workspace configuration has been assessed.';

    const grouped = this.inventory.reduce<Record<string, DashboardItem[]>>((all, item) => {
      (all[item.kind] ??= []).push(new DashboardItem(item.relativePath));
      return all;
    }, {});
    const inventoryChildren = Object.entries(grouped).sort(([left], [right]) => left.localeCompare(right)).map(([kind, items]) => new DashboardItem(`${kind[0].toUpperCase()}${kind.slice(1)}s (${items.length})`, undefined, items));
    const inventory = new DashboardItem(`Configuration inventory (${this.inventory.length})`, undefined, inventoryChildren, this.inventory.length ? { command: 'agentforge.viewConfigurationInventory', title: 'View Configuration Inventory' } : { command: 'agentforge.generateSetup', title: 'Generate Setup' });
    inventory.iconPath = new vscode.ThemeIcon('files');

    const profile = this.profile;
    const repositoryChildren = profile ? [
      new DashboardItem(`Technology: ${[...profile.languages, ...profile.frameworks].map(item => `${item.name}${item.version ? ` ${item.version}` : ''}`).join(', ') || 'None detected'}`),
      new DashboardItem(`Knowledge sources: ${profile.knowledgeSources?.length ?? 0}`),
      new DashboardItem(`Existing AI configuration: ${profile.existingAiConfigurations.length}`)
    ] : [new DashboardItem('Analyze repository', undefined, [], { command: 'agentforge.analyzeRepository', title: 'Analyze Repository' })];
    const repository = new DashboardItem(profile ? profile.repositoryName : 'Repository', undefined, repositoryChildren);
    repository.iconPath = new vscode.ThemeIcon('repo');
    return [healthItem, inventory, repository];
  }
}
