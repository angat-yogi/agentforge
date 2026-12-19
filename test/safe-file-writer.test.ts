import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SafeFileWriter } from '../src/generation/safe-file-writer';
const directories: string[] = [];
afterEach(async () => { await Promise.all(directories.splice(0).map(directory => rm(directory, { recursive: true, force: true }))); });
describe('SafeFileWriter', () => { it('creates new files and preserves existing files', async () => { const root = await mkdtemp(path.join(tmpdir(), 'agentforge-')); directories.push(root); await writeFile(path.join(root, 'existing.md'), 'original'); const writer = new SafeFileWriter(); const result = await writer.apply(root, [{ harness: 'copilot', relativePath: 'new/file.md', content: 'new', reason: 'test', citations: [] }, { harness: 'copilot', relativePath: 'existing.md', content: 'replacement', reason: 'test', citations: [] }]); expect(result).toEqual({ written: ['new/file.md'], conflicts: ['existing.md'] }); await expect(readFile(path.join(root, 'new/file.md'), 'utf8')).resolves.toBe('new'); await expect(readFile(path.join(root, 'existing.md'), 'utf8')).resolves.toBe('original'); }); });
