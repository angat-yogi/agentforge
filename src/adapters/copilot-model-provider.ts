import * as vscode from 'vscode';
import { ModelProvider, ModelRequest, ModelResponse } from '../domain/model-provider';
/** Calls the VS Code LM API only from a command initiated by the user. */
export class CopilotModelProvider implements ModelProvider {
  readonly id = 'github-copilot';
  async isAvailable(): Promise<boolean> { return (await vscode.lm.selectChatModels({ vendor: 'copilot' })).length > 0; }
  async generate(request: ModelRequest, cancellationToken?: vscode.CancellationToken): Promise<ModelResponse> {
    const models = await vscode.lm.selectChatModels({ vendor: 'copilot' }); const model = models[0]; if (!model) throw new Error('No GitHub Copilot language model is available.');
    const messages = [vscode.LanguageModelChatMessage.User([...request.context ?? [], request.prompt].join('\n\n'))];
    const source = cancellationToken ? undefined : new vscode.CancellationTokenSource(); const response = await model.sendRequest(messages, {}, cancellationToken ?? source!.token); let text = ''; for await (const fragment of response.text) text += fragment; source?.dispose();
    return { text, modelId: model.id };
  }
}
