import { ExecutionEvent } from '../domain/task';
const ALLOWED_EVENTS = new Set(['session.started', 'session.ended', 'agent.started', 'agent.completed', 'tool.completed', 'context.compacted', 'subagent.started', 'subagent.completed', 'file.saved']);
export interface LifecycleInput { readonly taskId: string; readonly eventType: string; readonly summary: string; readonly source: ExecutionEvent['source']; readonly sessionId?: string; readonly agentId?: string; readonly evidence?: readonly string[]; }
export interface LifecycleSink { recordEvent(input: Omit<ExecutionEvent, 'id' | 'timestamp' | 'evidence'> & Partial<Pick<ExecutionEvent, 'id' | 'timestamp' | 'evidence'>>): ExecutionEvent; }
/** Accepts bounded metadata only; raw prompts, tool payloads, secrets, and output are never journaled. */
export class LifecycleBridge {
  constructor(private readonly sink: LifecycleSink) {}
  record(input: LifecycleInput): ExecutionEvent { if (!ALLOWED_EVENTS.has(input.eventType)) throw new Error(`Unsupported lifecycle event: ${input.eventType}`); const summary = input.summary.trim(); if (!summary || summary.length > 500) throw new Error('Lifecycle event summary must be between 1 and 500 characters.'); const evidence = (input.evidence ?? []).filter(item => item.length <= 500).slice(0, 20); return this.sink.recordEvent({ taskId: input.taskId, eventType: input.eventType, summary, source: input.source, sessionId: input.sessionId, agentId: input.agentId, evidence }); }
}
