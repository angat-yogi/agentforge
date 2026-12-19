import { describe, expect, it } from 'vitest';
import { agentDraftPrompt, agentPath, normalizeAgentDraft, validateAgentDraft } from '../src/agents/agent-file-manager';

describe('agent file manager', () => {
  it('uses harness-specific paths and rejects unsafe drafts', () => {
    expect(agentPath('copilot', 'Release Reviewer')).toBe('.github/agents/release-reviewer.agent.md');
    expect(agentPath('claude', 'Release Reviewer')).toBe('.claude/agents/release-reviewer.md');
    expect(validateAgentDraft('---\nname: reviewer\ndescription: Review\ntools: [\'read\']\nhooks: {}\n---', 'copilot')).toContain('unsupported');
  });
  it('constrains the AI draft request to selected tools', () => {
    const prompt = agentDraftPrompt({ harness: 'copilot', name: 'reviewer', tools: ['read', 'search'], request: 'Review changes.' });
    expect(prompt).toContain('Allowed tools only: read, search');
    expect(prompt).toContain('do not add hooks');
  });
  it('inserts the user-approved tool list when a draft omitted it', () => {
    const draft = normalizeAgentDraft('---\nname: reviewer\ndescription: Review changes\n---\nRead the change.', 'claude', ['Read', 'Grep']);
    expect(draft).toContain('tools: Read, Grep');
    expect(validateAgentDraft(draft, 'claude')).toBeUndefined();
  });
  it('removes a duplicate model-generated tool list from frontmatter', () => {
    const draft = normalizeAgentDraft('---\nname: reviewer\ndescription: Review changes\ntools: [\'read\']\n  - read\n  - search\n---\nReview.', 'copilot', ['read', 'search']);
    expect(draft).toContain("tools: ['read', 'search']");
    expect(draft).not.toContain('  - read');
    expect(validateAgentDraft(draft, 'copilot')).toBeUndefined();
  });
});
