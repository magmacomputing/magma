import { fetchNpmJson, formatCount, getPublishablePackages, printTable } from './npm-shared.js';

async function fetchDownloads(pkgName, period) {
	const data = await fetchNpmJson(`https://api.npmjs.org/downloads/point/${period}/${encodeURIComponent(pkgName)}`);
	return typeof data?.downloads === 'number' ? data.downloads : null;
}

async function fetchLatestVersion(pkgName) {
	const data = await fetchNpmJson(`https://registry.npmjs.org/${encodeURIComponent(pkgName)}/latest`);
	return typeof data?.version === 'string' ? data.version : null;
}

async function fetchPackageStats(pkg) {
	const [published, week, month] = await Promise.all([
		fetchLatestVersion(pkg.name),
		fetchDownloads(pkg.name, 'last-week'),
		fetchDownloads(pkg.name, 'last-month'),
	]);
	return { ...pkg, version: published, localVersion: pkg.version, week, month };
}

export async function npmStats(args = []) {
	const jsonOutput = args.includes('--json');
	const packages = getPublishablePackages();
	const stats = await Promise.all(packages.map(fetchPackageStats));

	stats.sort((a, b) => (b.week ?? -1) - (a.week ?? -1) || (b.month ?? -1) - (a.month ?? -1));

	if (jsonOutput) {
		console.log(JSON.stringify(stats, null, 2));
		return;
	}

	const rows = stats.map(s => [s.name, s.version ?? '—', formatCount(s.week), formatCount(s.month)]);
	const totalWeek = stats.reduce((sum, s) => sum + (s.week ?? 0), 0);
	const totalMonth = stats.reduce((sum, s) => sum + (s.month ?? 0), 0);

	printTable(['Package', 'Version', 'Last 7d', 'Last 30d'], rows, {
		rightAlign: new Set([2, 3]),
		footer: [`Total (${stats.length} packages)`, '', formatCount(totalWeek), formatCount(totalMonth)],
	});
}
