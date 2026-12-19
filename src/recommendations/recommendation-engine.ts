import { RepositoryProfile } from '../domain/profile';
import { Recommendation } from '../domain/configuration';
const COPILOT_DOC = 'https://code.visualstudio.com/docs/agent-customization/custom-instructions';
const CLAUDE_SKILLS_DOC = 'https://code.claude.com/docs/en/skills';
export class RecommendationEngine {
  recommend(profile: RepositoryProfile): Recommendation[] {
    const names = new Set([...profile.languages, ...profile.frameworks, ...profile.testing].map(item => item.name));
    const result: Recommendation[] = [{ capability: 'Repository conventions', component: 'instruction', reason: 'Every detected technology benefits from concise project-local guidance.', confidence: 0.9, citations: [COPILOT_DOC] }];
    if (names.has('C#') || names.has('.NET')) result.push({ capability: 'Backend implementation', component: 'instruction', reason: '.NET and C# project evidence was detected.', confidence: 0.9, citations: [COPILOT_DOC] });
    if (names.has('Angular') || names.has('React')) result.push({ capability: 'Frontend implementation', component: 'instruction', reason: 'Frontend framework evidence was detected.', confidence: 0.9, citations: [COPILOT_DOC] });
    if (profile.testing.length) result.push({ capability: 'Testing', component: 'skill', reason: 'A test framework was detected.', confidence: 0.85, citations: [CLAUDE_SKILLS_DOC] });
    return result;
  }
}
