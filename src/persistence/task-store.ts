import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AgentTask, AgentSession, Artifact, Checkpoint, ExecutionEvent, Handoff, ProjectRecord, TaskStatus, ValidationEvidence } from '../domain/task';

const statuses: readonly TaskStatus[] = ['Backlog', 'Ready', 'In Progress', 'Blocked', 'Awaiting Review', 'Completed', 'Cancelled'];

interface StoreState {
  readonly version: 1;
  projects: ProjectRecord[];
  tasks: AgentTask[];
  events: ExecutionEvent[];
  checkpoints: Checkpoint[];
  sessions: AgentSession[];
  artifacts: Artifact[];
  validationEvidence: ValidationEvidence[];
  dependencies: Array<{ taskId: string; dependsOnTaskId: string }>;
}

const emptyState = (): StoreState => ({ version: 1, projects: [], tasks: [], events: [], checkpoints: [], sessions: [], artifacts: [], validationEvidence: [], dependencies: [] });

/** Durable local task state without a native database addon. */
export class TaskStore {
  private state: StoreState;
  constructor(private readonly storagePath: string) { this.state = this.read(); }
  close(): void { /* State is written after every mutation. */ }
  upsertProject(rootPath: string, displayName: string): ProjectRecord {
    const existing = this.state.projects.find(project => project.rootPath === rootPath);
    const now = new Date().toISOString();
    if (existing) { const project = { ...existing, displayName, updatedAt: now }; this.state.projects = this.state.projects.map(item => item.id === project.id ? project : item); this.save(); return project; }
    const project: ProjectRecord = { id: randomUUID(), rootPath, displayName, createdAt: now, updatedAt: now };
    this.state.projects.push(project); this.save(); return project;
  }
  createTask(input: Pick<AgentTask, 'projectId' | 'title' | 'description'> & Partial<Pick<AgentTask, 'status' | 'assignedAgent' | 'dependencies' | 'remainingWork'>>): AgentTask {
    const now = new Date().toISOString();
    const task: AgentTask = { id: randomUUID(), projectId: input.projectId, title: input.title, description: input.description, status: input.status ?? 'Backlog', assignedAgent: input.assignedAgent, dependencies: input.dependencies ?? [], completedWork: [], remainingWork: input.remainingWork ?? [], modifiedFiles: [], decisions: [], blockers: [], validationEvidence: [], createdAt: now, updatedAt: now };
    this.state.tasks.push(task); this.recordEvent({ taskId: task.id, eventType: 'task.created', summary: `Task created: ${task.title}`, source: 'user' }); return task;
  }
  getTask(id: string): AgentTask | undefined { return this.state.tasks.find(task => task.id === id); }
  listTasks(projectId: string, incompleteOnly = false): AgentTask[] { return this.state.tasks.filter(task => task.projectId === projectId && (!incompleteOnly || (task.status !== 'Completed' && task.status !== 'Cancelled'))).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)); }
  transition(id: string, status: TaskStatus): AgentTask {
    if (!statuses.includes(status)) throw new Error(`Unsupported task status: ${status}`);
    const task = this.requireTask(id);
    if (task.status === 'Completed' && status !== 'Completed') throw new Error('Completed tasks cannot be reopened without an explicit recovery workflow.');
    const updated = { ...task, status, updatedAt: new Date().toISOString() }; this.replaceTask(updated); this.recordEvent({ taskId: id, eventType: 'task.transitioned', summary: `${task.status} → ${status}`, source: 'extension' }); return updated;
  }
  addDependency(taskId: string, dependsOnTaskId: string): void {
    this.requireTask(taskId); this.requireTask(dependsOnTaskId);
    if (taskId === dependsOnTaskId) throw new Error('A task cannot depend on itself.');
    if (!this.state.dependencies.some(item => item.taskId === taskId && item.dependsOnTaskId === dependsOnTaskId)) { this.state.dependencies.push({ taskId, dependsOnTaskId }); this.save(); }
    this.recordEvent({ taskId, eventType: 'task.dependency-added', summary: `Depends on ${dependsOnTaskId}`, source: 'extension' });
  }
  startSession(taskId: string, harness: AgentSession['harness']): AgentSession {
    this.requireTask(taskId); const session: AgentSession = { id: randomUUID(), taskId, harness, startedAt: new Date().toISOString() }; this.state.sessions.push(session); this.save(); this.recordEvent({ taskId, sessionId: session.id, eventType: 'session.started', summary: `${harness} session started`, source: 'extension' }); return session;
  }
  endSession(id: string): void {
    const session = this.state.sessions.find(item => item.id === id); if (!session) throw new Error(`Session not found: ${id}`);
    this.state.sessions = this.state.sessions.map(item => item.id === id ? { ...item, endedAt: new Date().toISOString() } : item); this.save(); this.recordEvent({ taskId: session.taskId, sessionId: id, eventType: 'session.ended', summary: 'Session ended', source: 'extension' });
  }
  addArtifact(taskId: string, relativePath: string, kind: string): Artifact {
    this.requireTask(taskId); if (!relativePath || relativePath.startsWith('/') || relativePath.split(/[\\/]/).includes('..')) throw new Error('Artifact must have a safe workspace-relative path.');
    const artifact: Artifact = { id: randomUUID(), taskId, relativePath, kind, createdAt: new Date().toISOString() }; this.state.artifacts.push(artifact); this.save(); return artifact;
  }
  addValidationEvidence(taskId: string, kind: string, summary: string, succeeded: boolean): ValidationEvidence {
    this.requireTask(taskId); const evidence: ValidationEvidence = { id: randomUUID(), taskId, kind, summary, succeeded, createdAt: new Date().toISOString() }; this.state.validationEvidence.push(evidence); this.save(); this.recordEvent({ taskId, eventType: 'validation.recorded', summary, evidence: [kind], source: 'extension' }); return evidence;
  }
  recordEvent(input: Omit<ExecutionEvent, 'id' | 'timestamp' | 'evidence'> & Partial<Pick<ExecutionEvent, 'id' | 'timestamp' | 'evidence'>>): ExecutionEvent {
    const event: ExecutionEvent = { id: input.id ?? randomUUID(), taskId: input.taskId, sessionId: input.sessionId, agentId: input.agentId, eventType: input.eventType, timestamp: input.timestamp ?? new Date().toISOString(), summary: input.summary, evidence: input.evidence ?? [], source: input.source };
    if (!this.state.events.some(item => item.id === event.id)) { this.state.events.push(event); this.save(); } return event;
  }
  listEvents(taskId: string): ExecutionEvent[] { return this.state.events.filter(event => event.taskId === taskId).sort((left, right) => left.timestamp.localeCompare(right.timestamp)); }
  checkpoint(taskId: string, summary: string, remainingWork: readonly string[], observedModifiedFiles: readonly string[]): Checkpoint {
    const task = this.requireTask(taskId); const checkpoint: Checkpoint = { id: randomUUID(), taskId, summary, remainingWork, observedModifiedFiles, createdAt: new Date().toISOString() };
    this.state.checkpoints.push(checkpoint); this.replaceTask({ ...task, lastCheckpointId: checkpoint.id, remainingWork, modifiedFiles: observedModifiedFiles, updatedAt: checkpoint.createdAt }); this.recordEvent({ taskId, eventType: 'checkpoint.created', summary, evidence: observedModifiedFiles, source: 'extension' }); return checkpoint;
  }
  getHandoff(taskId: string): Handoff { const task = this.requireTask(taskId); return { task, checkpoint: task.lastCheckpointId ? this.state.checkpoints.find(item => item.id === task.lastCheckpointId) : undefined, events: this.listEvents(taskId) }; }
  private replaceTask(task: AgentTask): void { this.state.tasks = this.state.tasks.map(item => item.id === task.id ? task : item); this.save(); }
  private requireTask(id: string): AgentTask { const task = this.getTask(id); if (!task) throw new Error(`Task not found: ${id}`); return task; }
  private read(): StoreState {
    if (!existsSync(this.storagePath)) return emptyState();
    try { const value = JSON.parse(readFileSync(this.storagePath, 'utf8')) as Partial<StoreState>; if (value.version !== 1 || !Array.isArray(value.tasks) || !Array.isArray(value.projects) || !Array.isArray(value.events) || !Array.isArray(value.checkpoints)) return emptyState(); return { version: 1, projects: value.projects, tasks: value.tasks, events: value.events, checkpoints: value.checkpoints, sessions: value.sessions ?? [], artifacts: value.artifacts ?? [], validationEvidence: value.validationEvidence ?? [], dependencies: value.dependencies ?? [] }; } catch { return emptyState(); }
  }
  private save(): void { mkdirSync(path.dirname(this.storagePath), { recursive: true }); const temporary = `${this.storagePath}.tmp`; writeFileSync(temporary, JSON.stringify(this.state, null, 2), 'utf8'); renameSync(temporary, this.storagePath); }
}
