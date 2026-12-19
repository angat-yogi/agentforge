export type ConfigurationKind = 'agent' | 'skill' | 'hook' | 'instruction';

export interface ConfigurationTarget {
  readonly kind: ConfigurationKind;
  readonly relativePath: string;
  readonly name: string;
}

export interface ConfigurationTextFile {
  readonly relativePath: string;
  readonly content: string;
}

export interface ReferenceCleanup {
  readonly relativePath: string;
  readonly content: string;
}

const escape = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const isAgentForgeConfigurationPath = (relativePath: string): boolean => (
  relativePath === 'CLAUDE.md' ||
  relativePath === '.github/copilot-instructions.md' ||
  /^(\.github|\.claude|\.agentforge)\//.test(relativePath)
);

const referencePattern = (target: ConfigurationTarget): RegExp => {
  const path = escape(target.relativePath);
  const name = escape(target.name);
  return new RegExp(`(?:${path}|@${name}\\b|\`${name}\`\\s+${target.kind}\\b|\\b${target.kind}\\s+\`${name}\`)`, 'i');
};

export const cleanupReferences = (files: readonly ConfigurationTextFile[], target: ConfigurationTarget): ReferenceCleanup[] => {
  const matcher = referencePattern(target);
  return files
    .filter(file => file.relativePath !== target.relativePath && isAgentForgeConfigurationPath(file.relativePath) && matcher.test(file.content))
    .map(file => ({ relativePath: file.relativePath, content: cleanup(file.content, matcher, target.kind) }))
    .filter(change => change.content !== files.find(file => file.relativePath === change.relativePath)?.content);
};

const cleanup = (content: string, matcher: RegExp, kind: ConfigurationKind): string => content
  .split(/\r?\n/)
  .filter(line => !(matcher.test(line) && /^\s*(?:[-*+] |\d+\. )/.test(line)))
  .map(line => line.replace(matcher, `the retired ${kind}`))
  .join('\n');
