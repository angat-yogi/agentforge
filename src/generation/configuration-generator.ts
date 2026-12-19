import { GeneratedFile, HarnessId, ValidationResult } from '../domain/configuration';
import { RepositoryProfile } from '../domain/profile';

const COPILOT_INSTRUCTIONS_DOC = 'https://code.visualstudio.com/docs/agent-customization/custom-instructions';
const COPILOT_AGENTS_DOC = 'https://code.visualstudio.com/docs/agent-customization/custom-agents';
const COPILOT_SKILLS_DOC = 'https://code.visualstudio.com/docs/agent-customization/agent-skills';
const CLAUDE_MEMORY_DOC = 'https://code.claude.com/docs/en/memory';
const CLAUDE_AGENTS_DOC = 'https://code.claude.com/docs/en/sub-agents';
const CLAUDE_SKILLS_DOC = 'https://code.claude.com/docs/en/skills';

type Role = 'planner' | 'backend-developer' | 'frontend-developer' | 'test-engineer' | 'reviewer';

interface RoleDefinition {
  readonly name: string;
  readonly description: string;
  readonly reason: string;
  readonly copilotTools: string;
  readonly claudeTools: string;
  readonly instructions: string;
}

export class ConfigurationGenerator {
  generate(profile: RepositoryProfile, harnesses: readonly HarnessId[]): GeneratedFile[] {
    return harnesses.flatMap(harness => harness === 'copilot' ? this.copilot(profile) : this.claude(profile));
  }

  validate(files: readonly GeneratedFile[]): ValidationResult {
    const errors: string[] = [];
    const seen = new Set<string>();
    for (const file of files) {
      if (!file.relativePath || file.relativePath.startsWith('/') || file.relativePath.includes('..') || seen.has(file.relativePath)) errors.push(`Invalid or duplicate path: ${file.relativePath}`);
      seen.add(file.relativePath);
      if (!file.content.trim()) errors.push(`Empty content: ${file.relativePath}`);
      if (this.requiresFrontmatter(file) && !file.content.startsWith('---\n')) errors.push(`YAML frontmatter required: ${file.relativePath}`);
      if (file.relativePath.includes('/skills/') && !/^---\nname: [a-z0-9-]+\ndescription: .+/m.test(file.content)) errors.push(`Skill must have a lowercase name and description: ${file.relativePath}`);
      if (file.relativePath.includes('/agents/') && !/^---\nname: .+\ndescription: .+/m.test(file.content)) errors.push(`Agent must have a name and description: ${file.relativePath}`);
    }
    return { valid: errors.length === 0, errors };
  }

  private requiresFrontmatter(file: GeneratedFile): boolean { return file.relativePath.includes('/skills/') || file.relativePath.includes('/agents/'); }

  private copilot(profile: RepositoryProfile): GeneratedFile[] {
    return [
      { harness: 'copilot', relativePath: '.github/copilot-instructions.md', reason: 'Repository-level custom instructions based on detected local evidence.', citations: [COPILOT_INSTRUCTIONS_DOC], content: `# AgentForge repository guidance\n\n## Detected stack\n${this.stack(profile)}${this.aiGuidance(profile)}\n\n- Follow existing conventions and preserve unrelated changes.\n- Run the project’s relevant build and tests before claiming success.\n- Do not expose secrets or make destructive changes without explicit approval.\n- Treat generated configuration and model output as untrusted until validated.\n` },
      ...this.roles(profile).map(role => this.copilotAgent(role, profile)),
      ...this.skills('copilot', profile)
    ];
  }

  private claude(profile: RepositoryProfile): GeneratedFile[] {
    return [
      { harness: 'claude', relativePath: 'CLAUDE.md', reason: 'Project-persistent instructions for Claude Code.', citations: [CLAUDE_MEMORY_DOC], content: `# AgentForge repository guidance\n\n## Detected stack\n${this.stack(profile)}${this.aiGuidance(profile)}\n\n- Preserve existing conventions and unrelated changes.\n- Run relevant validation before reporting it passed.\n- Never expose secrets, bypass permissions, or perform destructive operations without approval.\n` },
      ...this.roles(profile).map(role => this.claudeAgent(role, profile)),
      ...this.skills('claude', profile)
    ];
  }

  private roles(profile: RepositoryProfile): Role[] {
    const names = new Set([...profile.languages, ...profile.frameworks].map(item => item.name));
    const roles: Role[] = ['planner'];
    if (names.has('C#') || names.has('.NET')) roles.push('backend-developer');
    if (names.has('Angular') || names.has('React')) roles.push('frontend-developer');
    roles.push('test-engineer', 'reviewer');
    return roles;
  }

  private copilotAgent(role: Role, profile: RepositoryProfile): GeneratedFile {
    const definition = this.roleDefinition(role);
    return { harness: 'copilot', relativePath: `.github/agents/${role}.agent.md`, reason: definition.reason, citations: [COPILOT_AGENTS_DOC], content: `---\nname: ${definition.name}\ndescription: ${definition.description}\ntools: ${definition.copilotTools}\n---\n\n${definition.instructions}${this.knowledgeDirective(profile)}\n` };
  }

  private claudeAgent(role: Role, profile: RepositoryProfile): GeneratedFile {
    const definition = this.roleDefinition(role);
    return { harness: 'claude', relativePath: `.claude/agents/${role}.md`, reason: definition.reason, citations: [CLAUDE_AGENTS_DOC], content: `---\nname: ${role}\ndescription: ${definition.description}\ntools: ${definition.claudeTools}\n---\n\n${definition.instructions}${this.knowledgeDirective(profile)}\n` };
  }

  private skills(harness: HarnessId, profile: RepositoryProfile): GeneratedFile[] {
    const root = harness === 'copilot' ? '.github/skills' : '.claude/skills';
    const doc = harness === 'copilot' ? COPILOT_SKILLS_DOC : CLAUDE_SKILLS_DOC;
    const skills = [
      this.skill(harness, `${root}/plan-work/SKILL.md`, 'plan-work', 'Create an evidence-based implementation plan before making non-trivial changes.', 'Plan implementation work', '1. Inspect the relevant code, tests, and project scripts before proposing a change.\n2. State the goal, affected files, design choices, and risks.\n3. Break work into small, testable steps and identify the validation evidence required.\n4. Ask for clarification when a product or architectural decision cannot be inferred from the repository.', doc),
      this.skill(harness, `${root}/resume-agentforge-handoff/SKILL.md`, 'resume-agentforge-handoff', 'Resume a task from an AgentForge handoff without repeating discovery. Use when asked to pick up prior work or continue a handoff.', 'Resume AgentForge handoff', '1. Read `.agentforge/handoffs/ACTIVE.md` if it exists.\n2. Treat it as a checkpoint, not an authority: inspect the cited files and current Git status before acting.\n3. State the objective, last checkpoint, remaining work, blockers, and proposed next action.\n4. Ask for clarification if no active handoff exists or its evidence conflicts with the current repository.\n5. When stopping work, ask the user to create a checkpoint and publish a new handoff through AgentForge; do not overwrite the handoff file directly.', doc),
      this.skill(harness, `${root}/validate-changes/SKILL.md`, 'validate-changes', 'Validate changes using the repository established build and test workflow.', 'Validate changes', '1. Inspect the relevant project scripts and CI configuration.\n2. Run the smallest relevant checks first.\n3. Report commands actually run and their results.\n4. Do not state that a check passed without evidence.', doc),
      this.skill(harness, `${root}/review-changes/SKILL.md`, 'review-changes', 'Review a change for behavioral regressions, security issues, and missing tests without editing files.', 'Review changes', '1. Read the change and the relevant surrounding code and tests.\n2. Focus on incorrect behavior, error handling, security boundaries, and missing coverage.\n3. Report actionable findings with file references, impact, and a suggested correction.\n4. If no issues are found, say what was reviewed and what could not be verified.', doc)
    ];
    const sources = profile.knowledgeSources ?? [];
    if (sources.length) skills.push(this.skill(harness, `${root}/clarify-with-repository-context/SKILL.md`, 'clarify-with-repository-context', 'Use repository documentation to ground a request, then ask targeted questions for unresolved product or architecture decisions.', 'Clarify with repository context', `## Detected repository knowledge\n${sources.map(source => `- **${source.category}**: \`${source.path}\``).join('\n')}\n\n1. Classify the request and read the relevant sources above before proposing work.\n2. Cite the repository paths that support the interpretation.\n3. Ask focused questions when the sources are missing, conflicting, stale, or do not resolve a product, domain, or architectural decision.\n4. Do not invent business rules or treat an inference as approved scope.`, doc));
    if (profile.aiAnalysis) skills.push(this.skill(harness, `${root}/use-ai-repository-assessment/SKILL.md`, 'use-ai-repository-assessment', 'Use the reviewed AI-assisted repository assessment as context, verify its evidence, and ask questions before relying on unresolved findings.', 'Use AI repository assessment', `## Assessment\n${profile.aiAnalysis.summary}\n\n## Architecture\n${this.bullets(profile.aiAnalysis.architecture)}\n\n## Domain concepts\n${this.bullets(profile.aiAnalysis.domainConcepts)}\n\n## Important workflows\n${this.bullets(profile.aiAnalysis.workflows)}\n\n## Questions to resolve\n${this.bullets(profile.aiAnalysis.questions)}\n\n## Evidence to verify\n${profile.aiAnalysis.evidence.map(item => `- \`${item.path}\`: ${item.claim}`).join('\n') || '- No valid file evidence returned.'}\n\n1. Treat this assessment as a starting point, not an authority.\n2. Read its cited files before relying on a claim.\n3. Ask the listed questions when they materially affect the requested work.`, doc));
    return skills;
  }

  private skill(harness: HarnessId, relativePath: string, name: string, description: string, title: string, steps: string, citation: string): GeneratedFile {
    return { harness, relativePath, reason: `Reusable ${name} workflow.`, citations: [citation], content: `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${title}\n\n${steps}\n` };
  }

  private roleDefinition(role: Role): RoleDefinition {
    const definitions: Record<Role, RoleDefinition> = {
      planner: { name: 'Planner', description: 'Investigate a request and produce an implementation plan without editing files.', reason: 'A planning role separates discovery and design from implementation.', copilotTools: "['read', 'search']", claudeTools: 'Read, Grep, Glob', instructions: 'Inspect the repository before proposing work. Return the goal, evidence, affected files, ordered implementation steps, validation plan, and decisions that require user input. Do not edit files or run terminal commands.' },
      'backend-developer': { name: 'Backend Developer', description: 'Implement and validate server-side changes using established repository conventions.', reason: 'C# or .NET evidence indicates a dedicated backend implementation role is useful.', copilotTools: "['read', 'search', 'edit', 'execute']", claudeTools: 'Read, Edit, Grep, Glob, Bash', instructions: 'Implement only the requested backend change. Inspect existing patterns first, keep changes focused, and run the smallest relevant validation. Report files changed, commands run, and unresolved risks. Never bypass permissions or make destructive changes.' },
      'frontend-developer': { name: 'Frontend Developer', description: 'Implement and validate client-side changes using established repository conventions.', reason: 'Angular or React evidence indicates a dedicated frontend implementation role is useful.', copilotTools: "['read', 'search', 'edit', 'execute']", claudeTools: 'Read, Edit, Grep, Glob, Bash', instructions: 'Implement only the requested frontend change. Reuse established components, accessibility patterns, and tests. Run the smallest relevant validation and report the evidence. Never bypass permissions or make destructive changes.' },
      'test-engineer': { name: 'Test Engineer', description: 'Design, implement, and run focused automated tests for a requested behavior.', reason: 'Every repository benefits from a focused testing and validation role.', copilotTools: "['read', 'search', 'edit', 'execute']", claudeTools: 'Read, Edit, Grep, Glob, Bash', instructions: 'Inspect existing test conventions before adding or changing tests. Cover the requested behavior and meaningful error cases without broad rewrites. Run relevant tests when possible and distinguish executed evidence from recommendations.' },
      reviewer: { name: 'Reviewer', description: 'Review code for incorrect behavior, security risks, and missing tests without editing files.', reason: 'A read-only reviewer reduces accidental edits during validation.', copilotTools: "['read', 'search']", claudeTools: 'Read, Grep, Glob', instructions: 'Read the supplied changes and related code and tests. Report only actionable findings with file references, impact, and a suggested fix or test. If there are no findings, say so and note anything you could not verify. Do not edit files or run terminal commands.' }
    };
    return definitions[role];
  }

  private knowledgeDirective(profile: RepositoryProfile): string {
    const sources = profile.knowledgeSources ?? [];
    return sources.length ? `\n\nRepository knowledge is available under: ${[...new Set(sources.map(source => source.path.split('/')[0]))].map(folder => `\`${folder}\``).join(', ')}. Read relevant ADRs, architecture, domain, requirements, and API documents before making assumptions. Use the clarify-with-repository-context skill when the request remains ambiguous.` : '';
  }

  private aiGuidance(profile: RepositoryProfile): string {
    const analysis = profile.aiAnalysis;
    return analysis ? `\n\n## Reviewed AI-assisted assessment\n${analysis.summary}\n\nArchitecture:\n${this.bullets(analysis.architecture)}\n\nDomain concepts:\n${this.bullets(analysis.domainConcepts)}\n\nUnresolved questions:\n${this.bullets(analysis.questions)}\n\nVerify cited repository evidence before relying on this assessment.` : '';
  }
  private bullets(values: readonly string[]): string { return values.length ? values.map(value => `- ${value}`).join('\n') : '- None identified.'; }

  private stack(profile: RepositoryProfile): string {
    const values = [...profile.languages, ...profile.frameworks, ...profile.testing].map(item => `- ${item.name}${item.version ? ` ${item.version}` : ''}`);
    return values.length ? values.join('\n') : '- No stack evidence detected; inspect the repository before acting.';
  }
}
