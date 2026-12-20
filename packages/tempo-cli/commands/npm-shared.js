import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
export const REPO_ROOT = join(__dirname, '../../..');

export function readJson(filePath) {
	return JSON.parse(readFileSync(filePath, 'utf8'));
}

function resolveWorkspaceDirs(patterns) {
	const dirs = new Set();
	for (const pattern of patterns) {
		if (pattern.endsWith('/*')) {
			const base = join(REPO_ROOT, pattern.slice(0, -2));
			if (!existsSync(base)) continue;
			for (const entry of readdirSync(base, { withFileTypes: true })) {
				if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
				const pkgPath = join(base, entry.name, 'package.json');
				if (existsSync(pkgPath)) dirs.add(join(base, entry.name));
			}
		} else {
			const dir = join(REPO_ROOT, pattern);
			if (existsSync(join(dir, 'package.json'))) dirs.add(dir);
		}
	}
	return [...dirs];
}

/**
 * Discovers all publishable (non-private) workspace packages from root package.json.
 */
export function getPublishablePackages() {
	const rootPkg = readJson(join(REPO_ROOT, 'package.json'));
	const dirs = resolveWorkspaceDirs(rootPkg.workspaces ?? []);
	const packages = [];
	for (const dir of dirs) {
		const pkg = readJson(join(dir, 'package.json'));
		if (pkg.private || !pkg.name) continue;
		packages.push({
			name: pkg.name,
			version: pkg.version ?? '—',
		});
	}
	return packages;
}

/**
 * Fetches JSON from an npm API endpoint, returning null on 404.
 */
export async function fetchNpmJson(url) {
	const res = await fetch(url);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`npm API ${res.status} for ${url}`);
	return res.json();
}

export function formatCount(n) {
	return n === null || n === undefined ? '—' : n.toLocaleString('en-US');
}

export function formatBytes(bytes) {
	if (bytes === null || bytes === undefined) return '—';
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Prints an aligned ASCII table with optional footer row.
 */
export function printTable(headers, rows, { rightAlign = new Set(), footer = null } = {}) {
	const allRows = footer ? [...rows, footer] : rows;
	const widths = headers.map((h, i) =>
		Math.max(h.length, ...allRows.map(r => String(r[i] ?? '').length)),
	);

	const formatRow = (row) =>
		row
			.map((cell, i) => {
				const s = String(cell ?? '');
				const pad = ' '.repeat(Math.max(0, widths[i] - s.length));
				return rightAlign.has(i) ? pad + s : s + pad;
			})
			.join('  ');

	const headerLine = formatRow(headers);
	const divider = '-'.repeat(headerLine.length);

	console.log('');
	console.log(headerLine);
	console.log(divider);
	for (const row of rows) {
		console.log(formatRow(row));
	}
	if (footer) {
		console.log(divider);
		console.log(formatRow(footer));
	}
	console.log('');
}
