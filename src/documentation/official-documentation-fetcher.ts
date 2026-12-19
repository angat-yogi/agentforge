import https from 'node:https';
import { DocumentationFetcher } from './documentation-registry';
const MAX_BYTES = 1_000_000;
/** Network response is untrusted data; this fetcher has no command or configuration side effects. */
export class OfficialDocumentationFetcher implements DocumentationFetcher {
  fetch(url: string): Promise<{ status: number; content: string }> { return new Promise((resolve, reject) => { const request = https.get(url, { headers: { 'User-Agent': 'AgentForge/0.1 documentation-check' }, timeout: 10_000 }, response => { const chunks: Buffer[] = []; let size = 0; response.on('data', (chunk: Buffer) => { size += chunk.length; if (size > MAX_BYTES) { request.destroy(new Error('Documentation response exceeds size limit.')); return; } chunks.push(chunk); }); response.on('end', () => resolve({ status: response.statusCode ?? 0, content: Buffer.concat(chunks).toString('utf8') })); }); request.on('timeout', () => request.destroy(new Error('Documentation request timed out.'))); request.on('error', reject); }); }
}
