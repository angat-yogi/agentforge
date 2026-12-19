export type HarnessId = 'copilot' | 'claude';
export interface GeneratedFile { readonly relativePath: string; readonly content: string; readonly harness: HarnessId; readonly reason: string; readonly citations: readonly string[]; }
export interface Recommendation { readonly capability: string; readonly component: 'instruction' | 'agent' | 'skill' | 'manual-workflow'; readonly reason: string; readonly confidence: number; readonly citations: readonly string[]; }
export interface ValidationResult { readonly valid: boolean; readonly errors: readonly string[]; }
