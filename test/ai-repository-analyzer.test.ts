import { describe, expect, it } from 'vitest';
import { AiRepositoryAnalyzer } from '../src/analyzer/ai-repository-analyzer';
import { FileSystem } from '../src/analyzer/file-system';
import { RepositoryProfile } from '../src/domain/profile';

class MemoryFileSystem implements FileSystem {
  constructor(private readonly files: Record<string, string>) {}
  async readFile(file: string): Promise<string> { return this.files[file]; }
  async listFiles(): Promise<string[]> { return Object.keys(this.files); }
}

const profile: RepositoryProfile = { schemaVersion: '1.0', repositoryName: 'demo', rootPath: '/repo', languages: [], frameworks: [], dependencies: [], packageManagers: [], testing: [], databases: [], cicd: [], containerization: [], architecture: [], knowledgeSources: [{ category: 'Decision records', path: 'cabinet/adr-001.md', detail: 'decision record detected' }], existingAiConfigurations: [], analyzedAt: '2026-12-19T00:00:00.000Z' };

describe('AiRepositoryAnalyzer', () => {
  it('prepares a bounded, safe context and validates evidence citations', async () => {
    const analyzer = new AiRepositoryAnalyzer(new MemoryFileSystem({ '/repo/cabinet/adr-001.md': 'Use refresh-token rotation.', '/repo/README.md': '# Demo', '/repo/.env': 'PASSWORD=do-not-send' }));
    const context = await analyzer.prepare('/repo', profile);
    expect(context.files).toEqual(['cabinet/adr-001.md', 'README.md']);
    expect(context.content).not.toContain('do-not-send');
    const analysis = analyzer.parse('Test model', JSON.stringify({ summary: 'The API uses rotating refresh tokens.', architecture: ['Browser calls API.'], domainConcepts: ['Token'], workflows: ['Refresh token rotation'], questions: ['Who revokes tokens?'], evidence: [{ path: 'cabinet/adr-001.md', claim: 'Requires refresh-token rotation.' }, { path: '.env', claim: 'Invalid evidence.' }] }), context);
    expect(analysis.evidence).toEqual([{ path: 'cabinet/adr-001.md', claim: 'Requires refresh-token rotation.' }]);
  });
});
