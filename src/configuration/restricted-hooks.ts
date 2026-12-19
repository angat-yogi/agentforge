export const safeHookEvents = ['file.saved', 'task.checkpoint', 'handoff.published'] as const;
export type SafeHookEvent = typeof safeHookEvents[number];
export interface RestrictedHookConfig { readonly version: 1; readonly enabledEvents: readonly SafeHookEvent[]; }

export const hookConfigPath = '.agentforge/hooks.json';
export const isSafeHookEvent = (value: string): value is SafeHookEvent => (safeHookEvents as readonly string[]).includes(value);
export const validateHookConfig = (value: unknown): RestrictedHookConfig | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const config = value as { version?: unknown; enabledEvents?: unknown; command?: unknown; url?: unknown; action?: unknown };
  if (config.version !== 1 || !Array.isArray(config.enabledEvents) || config.command !== undefined || config.url !== undefined || config.action !== undefined) return undefined;
  const events = config.enabledEvents.filter((item): item is string => typeof item === 'string');
  if (events.length !== config.enabledEvents.length || !events.every(isSafeHookEvent)) return undefined;
  return { version: 1, enabledEvents: [...new Set(events)] };
};
export const renderHookConfig = (events: readonly SafeHookEvent[]): string => `${JSON.stringify({ version: 1, enabledEvents: [...new Set(events)] }, null, 2)}\n`;
