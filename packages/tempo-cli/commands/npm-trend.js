import { fetchNpmJson, formatCount, getPublishablePackages, printTable } from './npm-shared.js';

const SPARK_BARS = '▁▂▃▄▅▆▇█';

function median(nums) {
	if (nums.length === 0) return null;
	const sorted = [...nums].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0
		? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
		: sorted[mid];
}

function sparkline(values) {
	if (values.length === 0) return '—';
	const max = Math.max(...values);
	if (max === 0) return SPARK_BARS[0].repeat(values.length);
	return values
		.map(v => SPARK_BARS[Math.min(SPARK_BARS.length - 1, Math.floor((v / max) * (SPARK_BARS.length - 1)))])
		.join('');
}

async function fetchTrend(pkg) {
	const data = await fetchNpmJson(`https://api.npmjs.org/downloads/range/last-month/${encodeURIComponent(pkg.name)}`);
	const days = data?.downloads?.map(d => d.downloads) ?? [];
	if (days.length === 0) {
		return { ...pkg, week: null, month: null, medianDay: null, peakDay: null, spark: '—' };
	}

	const week = days.slice(-7).reduce((a, b) => a + b, 0);
	const month = days.reduce((a, b) => a + b, 0);
	const medianDay = median(days);
	const peakDay = Math.max(...days);
	const spark = sparkline(days.slice(-14));

	return { ...pkg, week, month, medianDay, peakDay, spark };
}

export async function npmTrend(args = []) {
	const jsonOutput = args.includes('--json');
	const packages = getPublishablePackages();
	const trends = await Promise.all(packages.map(fetchTrend));

	trends.sort((a, b) => (b.medianDay ?? -1) - (a.medianDay ?? -1) || (b.month ?? -1) - (a.month ?? -1));

	if (jsonOutput) {
		console.log(JSON.stringify(trends, null, 2));
		return;
	}

	const rows = trends.map(t => [
		t.name,
		formatCount(t.week),
		formatCount(t.month),
		formatCount(t.medianDay),
		formatCount(t.peakDay),
		t.spark,
	]);

	printTable(['Package', '7d', '30d', 'Median/d', 'Peak/d', 'Last 14d'], rows, {
		rightAlign: new Set([1, 2, 3, 4]),
	});
}
