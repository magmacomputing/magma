#!/usr/bin/env node

const [command, ...args] = process.argv.slice(2);

switch (command) {
	case 'rm': {
		const { rm } = await import('./commands/rm.js');
		await rm(args);
		break;
	}
	case 'tsc': {
		const { tsc } = await import('./commands/tsc.js');
		await tsc(args);
		break;
	}
	case 'build-plugins': {
		const { buildPlugins } = await import('./commands/build-plugins.js');
		await buildPlugins(args);
		break;
	}
	case 'version-bump': {
		const { versionBump } = await import('./commands/version-bump.js');
		await versionBump(args);
		break;
	}
	case 'version-sync': {
		const { versionSync } = await import('./commands/version-sync.js');
		await versionSync(args);
		break;
	}
	case 'catalog-sync': {
		const { catalogSync } = await import('./commands/catalog-sync.js');
		await catalogSync(args);
		break;
	}
	case 'sync-providers': {
		const { syncProviders } = await import('./commands/sync-providers.js');
		await syncProviders(args);
		break;
	}
	case 'prepublish': {
		const { prepublish } = await import('./commands/prepublish.js');
		await prepublish(args);
		break;
	}
	case 'review-pr':
	case 'review:pr': {
		const { reviewPr } = await import('./commands/review-pr.js');
		await reviewPr(args);
		break;
	}
	case 'review-local':
	case 'review:local': {
		const { reviewLocal } = await import('./commands/review-local.js');
		await reviewLocal(args);
		break;
	}
	case 'review-limit':
	case 'review:limit': {
		const { reviewLimit } = await import('./commands/review-limit.js');
		await reviewLimit(args);
		break;
	}
	case 'npm-stats':
	case 'npm:stats': {
		const { npmStats } = await import('./commands/npm-stats.js');
		await npmStats(args);
		break;
	}
	case 'npm-drift':
	case 'npm:drift': {
		const { npmDrift } = await import('./commands/npm-drift.js');
		await npmDrift(args);
		break;
	}
	case 'npm-trend':
	case 'npm:trend': {
		const { npmTrend } = await import('./commands/npm-trend.js');
		await npmTrend(args);
		break;
	}
	case '-h':
	case '--help':
	case 'help':
		console.log(`
Tempo CLI Tool (tempo-cli)

Usage:
  tempo-cli <command> [options]

Available Commands:
  rm <paths...>      Cross-platform file/directory removal (fs.rmSync)
  tsc [args...]      Run the monorepo TypeScript 7 compiler from any workspace
  build-plugins      Build all plugin workspace packages
  version-bump       Bump monorepo version (patch|minor|major)
  version-sync       Sync root package version to workspace packages
  catalog-sync       Sync plugin catalog metadata
  sync-providers     Sync AI provider models and remote manifests
  prepublish         Verify git main branch and run build prior to publish
  review-pr          Fetch unresolved CodeRabbit review findings from the open PR
  review-local       Read saved local CodeRabbit findings (CLI & VS Code Extension)
  review-limit       Check local review history and hourly sliding window limits
  npm-stats          Report 7d and 30d npm download totals across workspace packages
  npm-drift          Compare local versions against npm latest, age, size, and file count
  npm-trend          Show 30d daily median/peak downloads and 14d sparklines
`);
		break;
	default:
		if (!command) {
			console.log('Tempo CLI Tool (tempo-cli). Run "tempo-cli --help" for available commands.');
		} else {
			console.error(`Unknown command: ${command}. Run "tempo-cli --help" for available commands.`);
			process.exit(1);
		}
}
