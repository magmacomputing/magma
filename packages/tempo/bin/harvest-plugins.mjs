import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pluginsDir = path.resolve(__dirname, '../../../packages/plugins');
const targetDir = path.resolve(__dirname, '../doc/9-plugins');
const sidebarOutputFile = path.resolve(__dirname, '../.vitepress/theme/data/plugins-sidebar.json');

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(targetDir, { recursive: true });

// Track normalised plugin IDs to detect collisions early (e.g. both '.setup/' and 'setup/' present)
const usedPluginIds = new Map(); // pluginId -> original directory name
const harvestedByPlugin = new Map(); // pluginId -> Array<{ basename: string, title: string, link: string }>

const KNOWN_TITLES = {
  'ai.index': 'Overview',
  'ai.onboarding': 'AI Configuration & Onboarding Guide',
  'ai.init': 'Initialization (initAI)',
  'ai.parse': 'Smart Parsing (parseAI)',
  'ai.format': 'Narrative Formatting (formatAI)',
  'ai.extract': 'Entity Extraction (extractAI)',
  'ai.recurrence': 'Recurrence Rules (recurrenceAI)',
  'ai.schedule': 'Conflict Scheduling (scheduleAI)',
  'ai.diff': 'Time Differences (diffAI)',
  'ai.context': 'Regional Context (contextAI)',
  'ai.modes': 'Execution Modes',
  'ai.security': 'Security & PII Protection',
  'ai.grounding': 'Grounding & Normalization',
  'ai.rate-limits': 'Rate Limits & Caching',
  'ai.architecture': 'Provider Architecture',
  'astro.index': 'Astro (Seasons & Solstices)',
  'batch.index': 'Batch (Multi-Threaded SAB)',
  'celestial.index': 'Celestial (Solar & Lunar Ephemeris)',
  'geo.index': 'Geo (IP & Location Lookup)',
  'snap.index': 'Snap (Block Rounding)',
  'sync.index': 'Sync (Thread Synchronization)',
  'ticker.index': 'Ticker (Execution Loop)',
  'ticker.intervals-and-scheduling': 'Intervals & Scheduling Engines',
  'ticker.resource-management': 'Resource Management & Lifecycle',
  'ticker.reactive-clocks-and-events': 'Event Streams & Reactive Clocks',
  'ntp.index': 'NTP (Network Time Synchronization)',
  'ntp.use-cases-and-patterns': 'Use Cases & Production Patterns',
  'ntp.ticker-integration': 'Ticker Integration & Atomic Clocks',
  'ntp.algorithms-and-precision': 'Cristian Algorithm & Precision Specs',
  'dialects.index': 'Dialects (Luxon, strftime, Moment)',
  'spatial.index': 'Spatial (GIS, Haversine & Transit)',
  'spatial.transit-and-navigation': 'Transit, Velocity & Navigation',
  'spatial.geofencing': 'Spatial Geofencing & Bounding Boxes',
  'spatial.solar-offset': 'Natural Solar Time Offset',
  'roman.index': 'Roman (Classical Calendar & AUC)',
  'roman.calendar-mechanics': 'Classical Fasti & Lunar Anchors',
  'roman.use-cases-and-patterns': 'Use Cases & Production Patterns',
};

function extractTitle(content, pluginId, basename) {
  const key = `${pluginId}.${basename}`;
  if (KNOWN_TITLES[key]) return KNOWN_TITLES[key];

  const match = content.match(/^#\s+(.+)$/m);
  if (match) {
    return match[1]
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .trim();
  }

  return basename
    .split(/[-_]/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

const nodeModulesDir = path.resolve(__dirname, '../../../node_modules/@magmacomputing');

function harvest(dir, pluginDirName, pluginId, isExternal = false) {
  const docDir = path.join(dir, pluginDirName, 'doc');
  if (!fs.existsSync(docDir)) return;

  const files = fs.readdirSync(docDir).filter(f => f.endsWith('.md'));
  if (files.length === 0) return;

  if (usedPluginIds.has(pluginId)) {
    if (isExternal) {
      // Local plugin takes precedence over node_modules, just skip.
      return;
    }
    const conflict = usedPluginIds.get(pluginId);
    throw new Error(
      `harvest-plugins: name collision detected!\n` +
      `  Both '${conflict}' and '${pluginDirName}' normalise to pluginId '${pluginId}'.\n` +
      `  Rename one of the plugin directories to resolve the conflict.`
    );
  }
  usedPluginIds.set(pluginId, pluginDirName);

  if (!harvestedByPlugin.has(pluginId))
    harvestedByPlugin.set(pluginId, []);

  for (const file of files) {
    let content = fs.readFileSync(path.join(docDir, file), 'utf8');

    // Rewrite internal sibling links within the same plugin's doc/ folder
    // Maps: ./other.md -> ./[pluginId].other.md
    content = content.replace(/\]\(\.\/([^/]+)\.md(?:([#?][^)]*))?\)/g, `](./${pluginId}.$1.md$2)`);
    content = content.replace(/href="\.\/([^/"#?]+?)\.(?:md|html)(?:([#?][^"]*))?"/g, (_m, p1, p2) => {
      const base = p1.startsWith(`${pluginId}.`) ? p1.slice(pluginId.length + 1) : p1;
      return `href="./${pluginId}.${base}.html${p2 || ''}"`;
    });

    // Rewrite cross-plugin relative links so they work in VitePress
    // Maps: ../../[plugin-dir]/doc/[filename].md -> ./[normalised-pluginId].[filename].md
    content = content.replace(/\]\(\.\.\/\.\.\/([^/]+)\/doc\/([^/]+)\.md(?:([#?][^)]*))?\)/g, (_m, p, f, q) => `](./${p.replace(/^\./, '_')}.${f}.md${q || ''})`);

    // Rewrite repo-relative links back to core docs during harvesting:
    // Maps: ../../../tempo/doc/[dir]/[file].md -> ../[dir]/[file].md
    content = content.replace(/\]\(\.\.\/\.\.\/\.\.\/tempo\/doc\/([^)]+)\)/g, `](../$1)`);

    const basename = path.basename(file, '.md');
    const outName = `${pluginId}.${basename}.md`;
    fs.writeFileSync(path.join(targetDir, outName), content);

    const title = extractTitle(content, pluginId, basename);
    const link = `/doc/9-plugins/${pluginId}.${basename}`;
    harvestedByPlugin.get(pluginId).push({ basename, title, link });

    console.log(`Harvested docs for plugin: ${pluginId} (${file} -> ${outName})`);
  }
}

// 1. Harvest from local mono-repo plugins
if (fs.existsSync(pluginsDir)) {
  const plugins = fs.readdirSync(pluginsDir);
  for (const plugin of plugins) {
    const pluginId = plugin.replace(/^\./, '_').replace(/^tempo-plugin-/, '');
    harvest(pluginsDir, plugin, pluginId);
  }
}

// 2. Harvest from node_modules/@magmacomputing (Dependabot NPM packages)
if (fs.existsSync(nodeModulesDir)) {
  const modules = fs.readdirSync(nodeModulesDir);
  for (const mod of modules) {
    if (mod.startsWith('tempo-plugin-')) {
      const pluginId = mod.replace('tempo-plugin-', '');
      harvest(nodeModulesDir, mod, pluginId, true);
    }
  }
}

const PREFERRED_DOC_ORDER = {
  ai: [
    'index',
    'onboarding',
    'init',
    'parse',
    'format',
    'extract',
    'recurrence',
    'schedule',
    'diff',
    'context',
    'modes',
    'security',
    'grounding',
    'rate-limits',
    'architecture',
    'use-cases-and-patterns',
  ],
  geo: [
    'index',
    'provider-gateway',
    'cultural-sync',
    'storage-and-caching',
    'use-cases-and-patterns',
  ],
  celestial: [
    'index',
    'astro',
    'solar',
    'lunar',
    'tidal',
    'use-cases-and-patterns',
  ],
  cultural: [
    'index',
    'use-cases-and-patterns',
  ],
  holidays: [
    'index',
    'business-days',
    'regional-calendars',
    'use-cases-and-patterns',
  ],
  ntp: [
    'index',
    'algorithms-and-precision',
    'ticker-integration',
    'use-cases-and-patterns',
  ],
  ticker: [
    'index',
    'intervals-and-scheduling',
    'resource-management',
    'reactive-clocks-and-events',
    'use-cases-and-patterns',
  ],
  spatial: [
    'index',
    'transit-and-navigation',
    'geofencing',
    'solar-offset',
    'use-cases-and-patterns',
  ],
  dialects: [
    'index',
    'design-philosophy-and-omissions',
    'migration-and-compatibility',
    'token-specification',
    'use-cases-and-patterns',
  ],
  batch: [
    'index',
    'worker-architecture',
    'use-cases-and-patterns',
  ],
  sync: [
    'index',
    'atomic-architecture',
    'use-cases-and-patterns',
  ],
  snap: [
    'index',
    'use-cases-and-patterns',
  ],
  signals: [
    'index',
    'use-cases-and-patterns',
  ],
  roman: [
    'index',
    'calendar-mechanics',
    'use-cases-and-patterns',
  ],
};

function getPluginGroupName(pluginId) {
  const customNames = {
    ai: 'AI Plugin',
    geo: 'Geo Plugin',
    celestial: 'Celestial Plugin',
    ntp: 'NTP Plugin',
    roman: 'Roman Plugin',
  };
  if (customNames[pluginId]) return customNames[pluginId];
  const capitalized = pluginId.charAt(0).toUpperCase() + pluginId.slice(1);
  return `${capitalized} Plugin`;
}

// 3. Generate dynamic multi-sidebar structure for /doc/9-plugins/
const sidebar = [
  {
    text: 'Plugin Ecosystem',
    items: [
      { text: '← Back to Catalog', link: '/doc/3-extending-tempo/ecosystem' },
      { text: 'Plugin Setup Guide', link: '/doc/9-plugins/_setup.index' }
    ]
  }
];

const multiPagePlugins = [];
const singlePagePlugins = [];

for (const [pluginId, items] of harvestedByPlugin.entries()) {
  if (pluginId === '_setup') continue;

  if (items.length > 1) {
    // Multi-page doc topic
    const orderList = PREFERRED_DOC_ORDER[pluginId] || [];
    const sortedItems = [...items].sort((a, b) => {
      if (a.basename === 'index') return -1;
      if (b.basename === 'index') return 1;

      const indexA = orderList.indexOf(a.basename);
      const indexB = orderList.indexOf(b.basename);
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      return a.title.localeCompare(b.title);
    });

    multiPagePlugins.push({
      pluginId,
      text: getPluginGroupName(pluginId),
      collapsed: true,
      items: sortedItems.map(item => ({
        text: item.basename === 'index' ? 'Overview' : item.title,
        link: item.link
      }))
    });
  } else if (items.length === 1) {
    // Single-page doc topic
    const item = items[0];
    singlePagePlugins.push({
      text: item.title,
      link: item.link
    });
  }
}

// Sort multi-page plugins (e.g. AI first or alphabetical)
multiPagePlugins.sort((a, b) => {
  if (a.pluginId === 'ai') return -1;
  if (b.pluginId === 'ai') return 1;
  return a.text.localeCompare(b.text);
});

for (const group of multiPagePlugins) {
  sidebar.push({
    text: group.text,
    collapsed: group.collapsed,
    items: group.items
  });
}

// Sort and append single-page community plugins
singlePagePlugins.sort((a, b) => a.text.localeCompare(b.text));

if (singlePagePlugins.length > 0) {
  sidebar.push({
    text: 'Single-Feature Community Plugins',
    collapsed: true,
    items: singlePagePlugins
  });
}

fs.mkdirSync(path.dirname(sidebarOutputFile), { recursive: true });
fs.writeFileSync(sidebarOutputFile, JSON.stringify(sidebar, null, 2), 'utf8');
console.log(`Generated dynamic plugins sidebar -> ${sidebarOutputFile}`);
