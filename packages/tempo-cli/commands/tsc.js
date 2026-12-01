import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = path.resolve(__dirname, '../../..');
const TS7_BIN = path.join(MONOREPO_ROOT, 'node_modules/typescript-7/bin/tsc');

/**
 * Invokes the monorepo's TypeScript 7 (`typescript-7`) compiler from any workspace depth,
 * forwarding all CLI arguments and preserving the exit code.
 */
export async function tsc(args = []) {
	if (!fs.existsSync(TS7_BIN)) {
		console.error(`[tempo-cli] TypeScript 7 binary not found at ${TS7_BIN}. Run "npm install" from the monorepo root.`);
		process.exit(1);
	}

	const result = spawnSync(process.execPath, [TS7_BIN, ...args], {
		stdio: 'inherit',
		cwd: process.cwd(),
	});

	if (result.error) {
		console.error(`[tempo-cli] Failed to execute TypeScript 7: ${result.error.message}`);
		process.exit(1);
	}

	process.exit(result.status ?? 0);
}
