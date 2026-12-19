import * as path from 'node:path';
import Mocha from 'mocha';
import { glob } from 'glob';
export async function run(): Promise<void> { const mocha = new Mocha({ ui: 'tdd', color: true }); const testsRoot = path.resolve(__dirname); const files = await glob('**/*.test.js', { cwd: testsRoot }); files.forEach(file => mocha.addFile(path.resolve(testsRoot, file))); await new Promise<void>((resolve, reject) => mocha.run((failures: number) => failures ? reject(new Error(`${failures} integration test failures`)) : resolve())); }
