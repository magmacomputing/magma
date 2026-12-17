import { fetchNpmJson, formatBytes, formatCount, getPublishablePackages, printTable } from './npm-shared.js';

function compareSemver(a, b) {
	const parse = (v) => String(v).split('-')[0].split('.').map(Number);
	const pa = parse(a);
	const pb = parse(b);
	for (let i = 0; i < 3; i++) {
		if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
	}
	return 0;
}

function formatAgeDays(isoDate) {
	if (!isoDate) return '—';
	const days = Math.max(0, Math.floor((Date.now() - Date.parse(isoDate)) / 86_400_000));
	return `${days}d`;
}

async function fetchDrift(pkg) {
	const pack = await fetchNpmJson(`https://registry.npmjs.org/${encodeURIComponent(pkg.name)}`);
	if (!pack) {
		return {
			name: pkg.name,
			local: pkg.version,
			npm: null,
			status: 'unpublished',
			publishedAt: null,
			unpackedSize: null,
			fileCount: null,
		};
	}

	const latest = pack['dist-tags']?.latest ?? null;
	const meta = latest ? pack.versions?.[latest] : null;
	const publishedAt = latest ? (pack.time?.[latest] ?? null) : null;

	let status = 'unpublished';
	if (latest) {
		const cmp = compareSemver(pkg.version, latest);
		status = cmp === 0 ? 'in sync' : cmp > 0 ? 'ahead (unpub)' : 'behind npm';
	}

	return {
		name: pkg.name,
		local: pkg.version,
		npm: latest,
		status,
		publishedAt,
		unpackedSize: meta?.dist?.unpackedSize ?? null,
		fileCount: meta?.dist?.fileCount ?? null,
	};
}

export async function npmDrift(args = []) {
	const jsonOutput = args.includes('--json');
	const packages = getPublishablePackages();
	const results = await Promise.all(packages.map(fetchDrift));

	results.sort((a, b) => {
		const rank = (s) => (s === 'in sync' ? 1 : 0);
		return rank(a.status) - rank(b.status) || a.name.localeCompare(b.name);
	});

	if (jsonOutput) {
		console.log(JSON.stringify(results, null, 2));
		return;
	}

	const rows = results.map(r => [
		r.name,
		r.local,
		r.npm ?? '—',
		r.status,
		formatAgeDays(r.publishedAt),
		formatBytes(r.unpackedSize),
		formatCount(r.fileCount),
	]);

	const drifted = results.filter(r => r.status !== 'in sync').length;
	printTable(['Package', 'Local', 'npm', 'Status', 'Age', 'Size', 'Files'], rows, {
		rightAlign: new Set([4, 5, 6]),
		footer: [`Total: ${results.length} (${drifted} out of sync)`, '', '', '', '', '', ''],
	});
}
