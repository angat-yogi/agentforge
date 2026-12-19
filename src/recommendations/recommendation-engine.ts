import { RepositoryProfile } from '../domain/profile';
import { Recommendation } from '../domain/configuration';
const COPILOT_DOC = 'https://code.visualstudio.com/docs/agent-customization/custom-instructions';
const COPILOT_AGENTS_DOC = 'https://code.visualstudio.com/docs/agent-customization/custom-agents';
const CLAUDE_SKILLS_DOC = 'https://code.claude.com/docs/en/skills';
export class RecommendationEngine {
  recommend(profile: RepositoryProfile): Recommendation[] {
    const names = new Set([...profile.languages, ...profile.frameworks, ...profile.testing].map(item => item.name));
    const result: Recommendation[] = [{ capability: 'Repository conventions', component: 'instruction', reason: 'Every detected technology benefits from concise project-local guidance.', confidence: 0.9, citations: [COPILOT_DOC] }, { capability: 'Planning agent', component: 'agent', reason: 'Planning prevents implementation work from skipping repository discovery.', confidence: 0.85, citations: [COPILOT_AGENTS_DOC] }, { capability: 'Code review agent', component: 'agent', reason: 'A read-only review role adds a separate validation pass.', confidence: 0.85, citations: [COPILOT_AGENTS_DOC] }];
    if (names.has('C#') || names.has('.NET')) result.push({ capability: 'Backend implementation agent', component: 'agent', reason: '.NET and C# project evidence was detected.', confidence: 0.9, citations: [COPILOT_AGENTS_DOC] });
    if (names.has('Angular') || names.has('React')) result.push({ capability: 'Frontend implementation agent', component: 'agent', reason: 'Frontend framework evidence was detected.', confidence: 0.9, citations: [COPILOT_AGENTS_DOC] });
    if (profile.testing.length) result.push({ capability: 'Testing', component: 'skill', reason: 'A test framework was detected.', confidence: 0.85, citations: [CLAUDE_SKILLS_DOC] });
    return result;
  }
}
