import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pluginsDir = path.resolve(__dirname, '../../../packages/plugins');
const nodeModulesDir = path.resolve(__dirname, '../../../node_modules/@magmacomputing');
const targetDir = path.resolve(__dirname, '../doc/9-plugins');
const sidebarOutputFile = path.resolve(__dirname, '../.vitepress/theme/data/plugins-sidebar.json');

const RE_H1 = /^#\s+(.+)$/m;
const RE_INLINE_CODE = /`([^`]+)`/g;
const RE_MD_LINK_LABEL = /\[([^\]]+)\]\([^)]+\)/g;
const RE_WORD_SEP = /[-_]/;
const RE_TOPIC_GUIDES_HEADING = /^##\s+Topic Guides\b[^\r\n]*/m;
const RE_NEXT_H2 = /\r?\n##\s+/;
const RE_SIBLING_MD_LINK = /\]\(\.\/([^/#?)]+)\.md(?:[#?][^)]*)?\)/g;
const RE_REWRITE_SIBLING_MD = /\]\(\.\/([^/]+)\.md(?:([#?][^)]*))?\)/g;
const RE_REWRITE_SIBLING_HREF = /href="\.\/([^/"#?]+?)\.(?:md|html)(?:([#?][^"]*))?"/g;
const RE_REWRITE_CROSS_PLUGIN = /\]\(\.\.\/\.\.\/([^/]+)\/doc\/([^/]+)\.md(?:([#?][^)]*))?\)/g;
const RE_REWRITE_CORE_DOC = /\]\(\.\.\/\.\.\/\.\.\/tempo\/doc\/([^)]+)\)/g;

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(targetDir, { recursive: true });

// Track normalised plugin IDs to detect collisions early (e.g. both '.setup/' and 'setup/' present)
const usedPluginIds = new Map(); // pluginId -> original directory name
const harvestedByPlugin = new Map(); // pluginId -> Array<{ basename: string, title: string, link: string }>
const metaByPlugin = new Map(); // pluginId -> { groupName?: string, order?: string[], titles?: Record<string, string> }
const derivedOrderByPlugin = new Map(); // pluginId -> string[]

function loadPluginMeta(docDir) {
  const metaPath = path.join(docDir, '_meta.json');
  if (!fs.existsSync(metaPath))
    return {};

  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch (err) {
    throw new Error(`harvest-plugins: failed to parse ${metaPath}: ${err.message}`);
  }
}

function deriveOrderFromIndex(indexContent) {
  let scope = indexContent;
  const headingMatch = RE_TOPIC_GUIDES_HEADING.exec(indexContent);
  if (headingMatch) {
    const afterHeading = indexContent.slice(headingMatch.index + headingMatch[0].length);
    const nextH2 = RE_NEXT_H2.exec(afterHeading);
    scope = nextH2 ? afterHeading.slice(0, nextH2.index) : afterHeading;
  }

  const order = ['index'];
  RE_SIBLING_MD_LINK.lastIndex = 0;
  for (const match of scope.matchAll(RE_SIBLING_MD_LINK)) {
    const target = match[1];
    if (!order.includes(target))
      order.push(target);
  }
  RE_SIBLING_MD_LINK.lastIndex = 0;

  return order;
}

function extractTitle(content, basename, meta) {
  if (meta.titles && Object.hasOwn(meta.titles, basename) && typeof meta.titles[basename] === 'string')
    return meta.titles[basename];

  const match = content.match(RE_H1);
  if (match) {
    return match[1]
      .replace(RE_INLINE_CODE, '$1')
      .replace(RE_MD_LINK_LABEL, '$1')
      .trim();
  }

  return basename
    .split(RE_WORD_SEP)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function getPluginGroupName(pluginId, meta) {
  if (meta.groupName)
    return meta.groupName;

  const capitalized = pluginId.charAt(0).toUpperCase() + pluginId.slice(1);
  return `${capitalized} Plugin`;
}

function harvest(dir, pluginDirName, pluginId, isExternal = false) {
  const docDir = path.join(dir, pluginDirName, 'doc');
  if (!fs.existsSync(docDir))
    return;

  const files = fs.readdirSync(docDir).filter(f => f.endsWith('.md'));
  if (files.length === 0)
    return;

  if (usedPluginIds.has(pluginId)) {
    if (isExternal)
      return; // Local plugin takes precedence over node_modules

    const conflict = usedPluginIds.get(pluginId);
    throw new Error(
      `harvest-plugins: name collision detected!\n` +
      `  Both '${conflict}' and '${pluginDirName}' normalise to pluginId '${pluginId}'.\n` +
      `  Rename one of the plugin directories to resolve the conflict.`,
    );
  }
  usedPluginIds.set(pluginId, pluginDirName);

  const meta = loadPluginMeta(docDir);
  metaByPlugin.set(pluginId, meta);

  if (!harvestedByPlugin.has(pluginId))
    harvestedByPlugin.set(pluginId, []);

  for (const file of files) {
    const rawContent = fs.readFileSync(path.join(docDir, file), 'utf8');
    const basename = path.basename(file, '.md');

    if (basename === 'index' && !Array.isArray(meta.order))
      derivedOrderByPlugin.set(pluginId, deriveOrderFromIndex(rawContent));

    let content = rawContent;

    // Rewrite internal sibling links within the same plugin's doc/ folder
    // Maps: ./other.md -> ./[pluginId].other.md
    content = content.replace(RE_REWRITE_SIBLING_MD, `](./${pluginId}.$1.md$2)`);
    content = content.replace(RE_REWRITE_SIBLING_HREF, (_m, p1, p2) => {
      const base = p1.startsWith(`${pluginId}.`) ? p1.slice(pluginId.length + 1) : p1;
      return `href="./${pluginId}.${base}.html${p2 || ''}"`;
    });

    // Rewrite cross-plugin relative links so they work in VitePress
    // Maps: ../../[plugin-dir]/doc/[filename].md -> ./[normalised-pluginId].[filename].md
    content = content.replace(RE_REWRITE_CROSS_PLUGIN, (_m, p, f, q) => `](./${p.replace(/^\./, '_')}.${f}.md${q || ''})`);

    // Rewrite repo-relative links back to core docs during harvesting:
    // Maps: ../../../tempo/doc/[dir]/[file].md -> ../[dir]/[file].md
    content = content.replace(RE_REWRITE_CORE_DOC, `](../$1)`);

    const outName = `${pluginId}.${basename}.md`;
    fs.writeFileSync(path.join(targetDir, outName), content);

    const title = extractTitle(content, basename, meta);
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

// 3. Generate dynamic multi-sidebar structure for /doc/9-plugins/
const sidebar = [
  {
    text: 'Plugin Ecosystem',
    items: [
      { text: '← Back to Catalog', link: '/doc/3-extending-tempo/ecosystem' },
      { text: 'Plugin Setup Guide', link: '/doc/9-plugins/_setup.index' },
    ],
  },
];

const multiPagePlugins = [];
const singlePagePlugins = [];

for (const [pluginId, items] of harvestedByPlugin.entries()) {
  if (pluginId === '_setup')
    continue;

  const meta = metaByPlugin.get(pluginId) || {};

  if (items.length > 1) {
    // Precedence: doc/_meta.json order -> doc/index.md Topic Guides link order -> alphabetical
    const orderList = Array.isArray(meta.order)
      ? meta.order
      : (derivedOrderByPlugin.get(pluginId) || []);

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
      text: getPluginGroupName(pluginId, meta),
      collapsed: true,
      items: sortedItems.map(item => ({
        text: item.basename === 'index' ? 'Overview' : item.title,
        link: item.link,
      })),
    });
  } else if (items.length === 1) {
    const item = items[0];
    singlePagePlugins.push({
      text: item.title,
      link: item.link,
    });
  }
}

// Sort multi-page plugins (AI first, then alphabetical)
multiPagePlugins.sort((a, b) => {
  if (a.pluginId === 'ai') return -1;
  if (b.pluginId === 'ai') return 1;
  return a.text.localeCompare(b.text);
});

for (const group of multiPagePlugins) {
  sidebar.push({
    text: group.text,
    collapsed: group.collapsed,
    items: group.items,
  });
}

// Sort and append single-page community plugins
singlePagePlugins.sort((a, b) => a.text.localeCompare(b.text));

if (singlePagePlugins.length > 0) {
  sidebar.push({
    text: 'Single-Feature Community Plugins',
    collapsed: true,
    items: singlePagePlugins,
  });
}

fs.mkdirSync(path.dirname(sidebarOutputFile), { recursive: true });
fs.writeFileSync(sidebarOutputFile, JSON.stringify(sidebar, null, 2), 'utf8');
console.log(`Generated dynamic plugins sidebar -> ${sidebarOutputFile}`);
