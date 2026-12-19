import { promises as fs } from 'node:fs';
import path from 'node:path';
export type DocumentationCategory = 'framework' | 'harness';
export interface DocumentationSource { readonly id: string; readonly technology: string; readonly category: DocumentationCategory; readonly url: string; readonly versionPrefix?: string; }
export interface CachedDocumentation { readonly source: DocumentationSource; readonly retrievedAt: string; readonly status: number; readonly content: string; }
export interface DocumentationFetcher { fetch(url: string): Promise<{ status: number; content: string }>; }
export const OFFICIAL_SOURCES: readonly DocumentationSource[] = [
  { id: 'dotnet', technology: '.NET', category: 'framework', url: 'https://learn.microsoft.com/dotnet/' },
  { id: 'aspnet', technology: 'ASP.NET Core', category: 'framework', url: 'https://learn.microsoft.com/aspnet/core/' },
  { id: 'efcore', technology: 'Entity Framework Core', category: 'framework', url: 'https://learn.microsoft.com/ef/core/' },
  { id: 'angular', technology: 'Angular', category: 'framework', url: 'https://angular.dev/overview' },
  { id: 'typescript', technology: 'TypeScript', category: 'framework', url: 'https://www.typescriptlang.org/docs/' },
  { id: 'sqlserver', technology: 'SQL Server', category: 'framework', url: 'https://learn.microsoft.com/sql/sql-server/' },
  { id: 'copilot-lm', technology: 'GitHub Copilot', category: 'harness', url: 'https://code.visualstudio.com/api/extension-guides/ai/language-model' },
  { id: 'vscode-hooks', technology: 'VS Code', category: 'harness', url: 'https://code.visualstudio.com/docs/agent-customization/hooks' },
  { id: 'claude-hooks', technology: 'Claude Code', category: 'harness', url: 'https://code.claude.com/docs/en/hooks' }
];
const APPROVED_HOSTS = new Set(['code.visualstudio.com', 'docs.github.com', 'code.claude.com', 'learn.microsoft.com', 'angular.dev', 'www.typescriptlang.org']);
export class DocumentationRegistry {
  constructor(private readonly cacheDirectory: string, private readonly fetcher: DocumentationFetcher) {}
  resolve(technology: string, version?: string): DocumentationSource[] { return OFFICIAL_SOURCES.filter(source => source.technology.toLowerCase() === technology.toLowerCase() && (!source.versionPrefix || !version || version.startsWith(source.versionPrefix))); }
  async refresh(sources: readonly DocumentationSource[]): Promise<CachedDocumentation[]> { const cache = await this.read(); const results: CachedDocumentation[] = []; for (const source of sources) { this.assertApproved(source.url); const response = await this.fetcher.fetch(source.url); const entry: CachedDocumentation = { source, retrievedAt: new Date().toISOString(), status: response.status, content: response.content.slice(0, 1_000_000) }; cache[source.id] = entry; results.push(entry); } await this.write(cache); return results; }
  async cached(): Promise<CachedDocumentation[]> { return Object.values(await this.read()); }
  private assertApproved(url: string): void { const parsed = new URL(url); if (parsed.protocol !== 'https:' || !APPROVED_HOSTS.has(parsed.hostname)) throw new Error(`Documentation URL is not on an approved HTTPS domain: ${url}`); }
  private async read(): Promise<Record<string, CachedDocumentation>> { try { return JSON.parse(await fs.readFile(path.join(this.cacheDirectory, 'documentation-cache.json'), 'utf8')) as Record<string, CachedDocumentation>; } catch { return {}; } }
  private async write(cache: Record<string, CachedDocumentation>): Promise<void> { await fs.mkdir(this.cacheDirectory, { recursive: true }); const target = path.join(this.cacheDirectory, 'documentation-cache.json'); const temporary = `${target}.${Date.now()}.tmp`; await fs.writeFile(temporary, JSON.stringify(cache), { encoding: 'utf8', mode: 0o600 }); await fs.rename(temporary, target); }
}
