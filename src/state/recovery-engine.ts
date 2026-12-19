import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Checkpoint } from '../domain/task';
const exec = promisify(execFile);
export interface WorktreeStatusReader { changedFiles(root: string): Promise<string[]>; }
export interface RecoveryAssessment { readonly observedFiles: readonly string[]; readonly recordedButMissing: readonly string[]; readonly unrecordedChanges: readonly string[]; readonly isGitRepository: boolean; }
export class GitWorktreeStatusReader implements WorktreeStatusReader {
  async changedFiles(root: string): Promise<string[]> { const { stdout } = await exec('git', ['status', '--porcelain=v1', '-z'], { cwd: root, timeout: 5_000, maxBuffer: 1_000_000 }); return stdout.split('\0').filter(Boolean).map(entry => entry.slice(3)).filter(Boolean); }
}
export class RecoveryEngine {
  constructor(private readonly worktree: WorktreeStatusReader) {}
  async reconcile(root: string, checkpoint?: Checkpoint): Promise<RecoveryAssessment> { try { const observedFiles = await this.worktree.changedFiles(root); const recorded = new Set(checkpoint?.observedModifiedFiles ?? []); return { observedFiles, recordedButMissing: [...recorded].filter(file => !observedFiles.includes(file)), unrecordedChanges: observedFiles.filter(file => !recorded.has(file)), isGitRepository: true }; } catch { return { observedFiles: [], recordedButMissing: [], unrecordedChanges: [], isGitRepository: false }; } }
}
