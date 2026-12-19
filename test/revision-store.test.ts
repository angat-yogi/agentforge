import { ConfigurationRevisionStore } from '../src/configuration/revision-store';
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const dirs: string[] = []; afterEach(async () => Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true }))));
describe('configuration revisions', () => { it('restores a deleted file when it has not been recreated', async () => { const root = await mkdtemp(path.join(tmpdir(), 'agentforge-root-')); const storage = await mkdtemp(path.join(tmpdir(), 'agentforge-store-')); dirs.push(root, storage); const store = new ConfigurationRevisionStore(storage); await store.record(root, 'Delete skill', [{ relativePath: '.github/skills/a/SKILL.md', before: 'original' }]); const revision = await store.latest(root); expect(revision).toBeDefined(); await expect(store.restore(revision!)).resolves.toEqual({ restored: ['.github/skills/a/SKILL.md'], conflicts: [] }); await expect(readFile(path.join(root, '.github/skills/a/SKILL.md'), 'utf8')).resolves.toBe('original'); }); });
