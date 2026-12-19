import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const exec = promisify(execFile);
export interface ClaudeCodeDetection { readonly available: boolean; readonly version?: string; readonly limitation?: string; }
/** Detection intentionally does not inspect Claude credentials or invoke a model. */
export class ClaudeCodeDetector {
  async detect(): Promise<ClaudeCodeDetection> { try { const { stdout } = await exec('claude', ['--version'], { timeout: 3_000 }); return { available: true, version: stdout.trim() }; } catch { return { available: false, limitation: 'Claude Code CLI was not found. Install and authenticate Claude Code separately; AgentForge will not read credentials.' }; } }
}
