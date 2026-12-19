import path from 'node:path';
import { FileSystem } from './file-system';
import { ArchitectureFinding, DetectedTechnology, Evidence, KnowledgeCategory, KnowledgeSource, RepositoryProfile } from '../domain/profile';
const ev = (root: string, file: string, detail: string): Evidence => ({ path: path.relative(root, file), detail });
const tech = (name: string, root: string, file: string, detail: string, version?: string): DetectedTechnology => ({ name, version, confidence: 0.95, evidence: [ev(root, file, detail)] });
export class RepositoryAnalyzer {
  constructor(private readonly fs: FileSystem) {}
  async analyze(rootPath: string, token?: { isCancellationRequested: boolean }): Promise<RepositoryProfile> {
    const files = await this.fs.listFiles(rootPath, token); const find = (name: string) => files.find(f => path.basename(f).toLowerCase() === name.toLowerCase());
    const languages: DetectedTechnology[] = [], frameworks: DetectedTechnology[] = [], dependencies: DetectedTechnology[] = [], testing: DetectedTechnology[] = [], databases: DetectedTechnology[] = [], cicd: DetectedTechnology[] = [], containerization: DetectedTechnology[] = []; const packageManagers: string[] = []; const existingAiConfigurations: string[] = [];
    const pkgFile = find('package.json');
    if (pkgFile) { languages.push(tech('TypeScript/JavaScript', rootPath, pkgFile, 'package.json found')); packageManagers.push('npm'); const pkg = JSON.parse(await this.fs.readFile(pkgFile)) as { dependencies?: Record<string,string>; devDependencies?: Record<string,string> }; const all = { ...pkg.dependencies, ...pkg.devDependencies }; for (const [key, name] of [['react','React'], ['@angular/core','Angular'], ['typescript','TypeScript']] as const) if (all[key]) dependencies.push(tech(name, rootPath, pkgFile, `dependency ${key}`, all[key])); if (all.vitest || all.jest) testing.push(tech(all.vitest ? 'Vitest' : 'Jest', rootPath, pkgFile, 'test dependency'));
    }
    const project = files.find(f => f.endsWith('.csproj')); if (project) { languages.push(tech('C#', rootPath, project, '.csproj found')); const text = await this.fs.readFile(project); frameworks.push(tech('.NET', rootPath, project, '.csproj found', text.match(/<TargetFramework[^>]*>([^<]+)<\/TargetFramework>/)?.[1])); }
    const angular = find('angular.json'); if (angular) frameworks.push(tech('Angular', rootPath, angular, 'angular.json found'));
    const docker = find('Dockerfile'); if (docker) containerization.push(tech('Docker', rootPath, docker, 'Dockerfile found'));
    for (const f of files) { const rel = path.relative(rootPath, f); if (/^(\.github\/workflows\/|azure-pipelines\.ya?ml$)/.test(rel)) cicd.push(tech(rel.startsWith('.github') ? 'GitHub Actions' : 'Azure DevOps', rootPath, f, 'pipeline configuration found')); if (/\.sql$/i.test(f)) databases.push(tech('SQL', rootPath, f, 'SQL script found')); if (/(copilot-instructions\.md|\.github\/(agents|instructions)\/)/.test(rel) || /(^|\/)CLAUDE\.md$|^\.claude\//.test(rel)) existingAiConfigurations.push(rel); }
    return { schemaVersion: '1.0', repositoryName: path.basename(rootPath), rootPath, languages, frameworks, dependencies, packageManagers, testing, databases, cicd, containerization, architecture: this.architecture(rootPath, files), knowledgeSources: this.knowledgeSources(rootPath, files), existingAiConfigurations, analyzedAt: new Date().toISOString() };
  }
  private architecture(root: string, files: readonly string[]): ArchitectureFinding[] { const result: ArchitectureFinding[] = []; for (const [pattern, expression] of [['Clean Architecture', /\/(Domain|Application|Infrastructure|WebApi)\//i], ['CQRS', /\/(Commands|Queries|Handlers)\//i], ['Repository Pattern', /\/(Repositories|IRepository)\//i]] as const) { const hits = files.filter(f => expression.test(f)); if (hits.length >= 2) result.push({ pattern, confidence: Math.min(0.9, 0.45 + hits.length * 0.1), evidence: hits.slice(0, 3).map(f => ev(root, f, 'supporting source layout evidence')) }); } return result; }
  private knowledgeSources(root: string, files: readonly string[]): KnowledgeSource[] {
    const documentationExtensions = /\.(md|mdx|adoc|rst|txt|pdf|ya?ml|json)$/i;
    const documentRoots = /(^|\/)(docs?|documentation|design|architecture|adr|adrs|decisions)(\/|$)/i;
    const categorized = files.map(file => ({ file, relativePath: path.relative(root, file).split(path.sep).join('/') })).filter(({ relativePath }) => documentationExtensions.test(relativePath)).flatMap(({ relativePath }) => {
      const category = this.knowledgeCategory(relativePath);
      return category || documentRoots.test(relativePath) ? [{ category: category ?? 'Repository documentation', path: relativePath, detail: category ? `${category.toLowerCase()} source detected` : 'documentation directory source detected' }] : [];
    });
    return categorized.sort((a, b) => a.path.localeCompare(b.path)).slice(0, 30);
  }
  private knowledgeCategory(relativePath: string): KnowledgeCategory | undefined {
    const value = relativePath.toLowerCase();
    if (/(^|\/)(adr|adrs|decisions?)(\/|[-_])|architecture[-_ ]?decision/.test(value)) return 'Decision records';
    if (/(c4|architecture|system[-_ ]?context|container[-_ ]?diagram|component[-_ ]?diagram)/.test(value)) return 'Architecture and C4';
    if (/(domain|glossary|ubiquitous[-_ ]?language|bounded[-_ ]?context)/.test(value)) return 'Domain knowledge';
    if (/(requirements?|product|business|specification|user[-_ ]?stor)/.test(value)) return 'Requirements';
    if (/(openapi|swagger|asyncapi|api[-_ ]?contract)/.test(value)) return 'API contracts';
    if (/(runbook|playbook|on[-_ ]?call|operations?)/.test(value)) return 'Runbooks';
    return undefined;
  }
}
