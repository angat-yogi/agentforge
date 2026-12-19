import { promises as fs } from 'node:fs';
import path from 'node:path';
import { GeneratedFile } from '../domain/configuration';
export interface ApplyResult { readonly written: readonly string[]; readonly conflicts: readonly string[]; }
export class SafeFileWriter {
  async apply(root: string, files: readonly GeneratedFile[]): Promise<ApplyResult> { const written: string[] = [], conflicts: string[] = []; for (const file of files) { const target = this.resolve(root, file.relativePath); try { await fs.access(target); conflicts.push(file.relativePath); continue; } catch { /* expected: target does not exist */ } await fs.mkdir(path.dirname(target), { recursive: true }); const temporary = `${target}.agentforge-${Date.now()}.tmp`; await fs.writeFile(temporary, file.content, { encoding: 'utf8', mode: 0o600 }); await fs.rename(temporary, target); written.push(file.relativePath); } return { written, conflicts }; }
  private resolve(root: string, relativePath: string): string { if (!relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes('..')) throw new Error(`Unsafe generated path: ${relativePath}`); const target = path.resolve(root, relativePath); if (!target.startsWith(`${path.resolve(root)}${path.sep}`)) throw new Error(`Path escapes workspace: ${relativePath}`); return target; }
}
