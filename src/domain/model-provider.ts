export interface ModelRequest { readonly prompt: string; readonly context?: readonly string[]; }
export interface ModelResponse { readonly text: string; readonly modelId: string; }
export interface ModelProvider { readonly id: string; isAvailable(): Promise<boolean>; generate(request: ModelRequest, cancellationToken?: { isCancellationRequested: boolean }): Promise<ModelResponse>; }
