import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
export interface ConfigurationOperation { readonly id: string; readonly root: string; readonly files: readonly { relativePath: string; sha256: string }[]; readonly createdAt: string; }
export interface RollbackResult { readonly removed: readonly string[]; readonly conflicts: readonly string[]; }
export class ConfigurationOperationStore {
  constructor(private readonly storageDirectory: string) {}
  async record(root: string, files: readonly { relativePath: string; content: string }[]): Promise<ConfigurationOperation> { const operation: ConfigurationOperation = { id: randomUUID(), root, files: files.map(file => ({ relativePath: file.relativePath, sha256: hash(file.content) })), createdAt: new Date().toISOString() }; const operations = await this.read(); operations.push(operation); await this.write(operations); return operation; }
  async latest(root: string): Promise<ConfigurationOperation | undefined> { return (await this.read()).filter(operation => operation.root === root).at(-1); }
  async rollback(operation: ConfigurationOperation): Promise<RollbackResult> { const removed: string[] = [], conflicts: string[] = []; for (const file of operation.files) { const target = safeResolve(operation.root, file.relativePath); try { const content = await fs.readFile(target, 'utf8'); if (hash(content) !== file.sha256) { conflicts.push(file.relativePath); continue; } await fs.unlink(target); removed.push(file.relativePath); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') conflicts.push(file.relativePath); } } return { removed, conflicts }; }
  private async read(): Promise<ConfigurationOperation[]> { try { return JSON.parse(await fs.readFile(path.join(this.storageDirectory, 'configuration-operations.json'), 'utf8')) as ConfigurationOperation[]; } catch { return []; } }
  private async write(operations: readonly ConfigurationOperation[]): Promise<void> { await fs.mkdir(this.storageDirectory, { recursive: true }); const target = path.join(this.storageDirectory, 'configuration-operations.json'); const temporary = `${target}.${Date.now()}.tmp`; await fs.writeFile(temporary, JSON.stringify(operations), { encoding: 'utf8', mode: 0o600 }); await fs.rename(temporary, target); }
}
const hash = (content: string): string => createHash('sha256').update(content).digest('hex');
const safeResolve = (root: string, relativePath: string): string => { if (!relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes('..')) throw new Error('Unsafe configuration operation path.'); const target = path.resolve(root, relativePath); if (!target.startsWith(`${path.resolve(root)}${path.sep}`)) throw new Error('Configuration operation path escapes workspace.'); return target; };
