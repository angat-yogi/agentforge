import { createHash, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface RevisionChange { readonly relativePath: string; readonly before?: string; readonly after?: string; }
interface StoredChange extends RevisionChange { readonly afterHash?: string; }
export interface ConfigurationRevision { readonly id: string; readonly root: string; readonly label: string; readonly createdAt: string; readonly changes: readonly StoredChange[]; }
export interface RestoreResult { readonly restored: readonly string[]; readonly conflicts: readonly string[]; }

const hash = (value: string): string => createHash('sha256').update(value).digest('hex');
const resolve = (root: string, relativePath: string): string => { if (!relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes('..')) throw new Error('Unsafe configuration revision path.'); const target = path.resolve(root, relativePath); if (!target.startsWith(`${path.resolve(root)}${path.sep}`)) throw new Error('Configuration revision path escapes workspace.'); return target; };

export class ConfigurationRevisionStore {
  constructor(private readonly storageDirectory: string) {}
  async record(root: string, label: string, changes: readonly RevisionChange[]): Promise<void> { const revisions = await this.read(); revisions.push({ id: randomUUID(), root, label, createdAt: new Date().toISOString(), changes: changes.map(change => ({ ...change, afterHash: change.after === undefined ? undefined : hash(change.after) })) }); await this.write(revisions); }
  async latest(root: string): Promise<ConfigurationRevision | undefined> { return (await this.read()).filter(item => item.root === root).at(-1); }
  async latestSync(root: string): Promise<ConfigurationRevision | undefined> { return (await this.read()).filter(item => item.root === root && item.label === 'Synchronize AgentForge setup').at(-1); }
  async restore(revision: ConfigurationRevision): Promise<RestoreResult> { const restored: string[] = [], conflicts: string[] = []; for (const change of revision.changes) { const target = resolve(revision.root, change.relativePath); let current: string | undefined; try { current = await fs.readFile(target, 'utf8'); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') { conflicts.push(change.relativePath); continue; } } if (change.afterHash && (!current || hash(current) !== change.afterHash)) { conflicts.push(change.relativePath); continue; } if (!change.afterHash && current !== undefined) { conflicts.push(change.relativePath); continue; } if (change.before === undefined) { try { await fs.unlink(target); restored.push(change.relativePath); } catch { conflicts.push(change.relativePath); } } else { await fs.mkdir(path.dirname(target), { recursive: true }); await fs.writeFile(target, change.before, { encoding: 'utf8', mode: 0o600 }); restored.push(change.relativePath); } } return { restored, conflicts }; }
  private async read(): Promise<ConfigurationRevision[]> { try { return JSON.parse(await fs.readFile(path.join(this.storageDirectory, 'configuration-revisions.json'), 'utf8')) as ConfigurationRevision[]; } catch { return []; } }
  private async write(value: readonly ConfigurationRevision[]): Promise<void> { await fs.mkdir(this.storageDirectory, { recursive: true }); const target = path.join(this.storageDirectory, 'configuration-revisions.json'); const temporary = `${target}.${Date.now()}.tmp`; await fs.writeFile(temporary, JSON.stringify(value), { encoding: 'utf8', mode: 0o600 }); await fs.rename(temporary, target); }
}
