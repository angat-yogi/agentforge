import path from 'node:path';
import { runTests } from '@vscode/test-electron';
async function main(): Promise<void> { await runTests({ version: '1.146.0', extensionDevelopmentPath: path.resolve(__dirname, '..'), extensionTestsPath: path.resolve(__dirname, 'suite/index'), launchArgs: [path.resolve(__dirname, '../test-workspace'), '--disable-extensions'] }); }
main().catch(error => { console.error(error); process.exit(1); });
