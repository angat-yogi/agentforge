import { cleanupReferences } from '../src/configuration/dependency-cleanup';
import { describe, expect, it } from 'vitest';

describe('configuration dependency cleanup', () => {
  it('removes direct configuration-list references and replaces inline references', () => {
    const changes = cleanupReferences([
      { relativePath: '.github/copilot-instructions.md', content: 'Use `release-review` skill before merging.\n- .github/skills/release-review/SKILL.md\nKeep unrelated guidance.' },
      { relativePath: '.github/skills/release-review/SKILL.md', content: '# review' },
      { relativePath: 'docs/readme.md', content: 'Use `release-review` skill.' }
    ], { kind: 'skill', name: 'release-review', relativePath: '.github/skills/release-review/SKILL.md' });
    expect(changes).toEqual([{ relativePath: '.github/copilot-instructions.md', content: 'Use the retired skill before merging.\nKeep unrelated guidance.' }]);
  });
});
