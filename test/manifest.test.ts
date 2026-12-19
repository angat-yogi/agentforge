import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
describe('extension manifest', () => { it('declares the dashboard as a webview view and an opt-in AI analysis command', async () => { const manifest = JSON.parse(await readFile(path.resolve(process.cwd(), 'package.json'), 'utf8')) as { contributes: { views: { agentforge: { id: string; type?: string }[] }; commands: { command: string }[] } }; expect(manifest.contributes.views.agentforge).toContainEqual({ id: 'agentforge.dashboard', name: 'Dashboard', type: 'webview' }); expect(manifest.contributes.commands.map(item => item.command)).toContain('agentforge.analyzeRepositoryWithAi'); }); });
