import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DocumentationFetcher, DocumentationRegistry } from '../src/documentation/documentation-registry';
const directories: string[] = [];
afterEach(async () => { await Promise.all(directories.splice(0).map(directory => rm(directory, { recursive: true, force: true }))); });
describe('DocumentationRegistry', () => { it('resolves only registered official sources and caches bounded content', async () => { const root = await mkdtemp(path.join(tmpdir(), 'agentforge-docs-')); directories.push(root); const fetcher: DocumentationFetcher = { fetch: async () => ({ status: 200, content: 'guidance'.repeat(200_000) }) }; const registry = new DocumentationRegistry(root, fetcher); const sources = registry.resolve('.NET'); expect(sources).toHaveLength(1); const entries = await registry.refresh(sources); expect(entries[0].content.length).toBe(1_000_000); expect(await registry.cached()).toHaveLength(1); }); });
