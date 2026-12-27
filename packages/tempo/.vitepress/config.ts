import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Temporal } from '@js-temporal/polyfill'
import pluginsSidebar from './theme/data/plugins-sidebar.json'

const pkgVersion: string = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')
).version
const navVersion: string = process.env.TEMPO_PUBLISHED_VERSION?.trim() || pkgVersion

function collectHtmlRoutes(rootDir: string, currentDir = rootDir, out: string[] = []): string[] {
  if (!existsSync(rootDir)) return out
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = join(currentDir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'assets' && entry.name !== 'api' && entry.name !== 'repl')
        collectHtmlRoutes(rootDir, fullPath, out)
    } else if (entry.name.endsWith('.html')) {
      out.push(relative(rootDir, fullPath).replace(/\\/g, '/'))
    }
  }
  return out
}

const v4Routes = collectHtmlRoutes(fileURLToPath(new URL('../public/v4', import.meta.url)))

if (typeof (globalThis as any).Temporal === 'undefined') {
  Object.defineProperty(globalThis, 'Temporal', {
    value: Temporal,
    enumerable: false,
    configurable: true,
    writable: true,
  });
}


const SITE_ORIGIN = 'https://tempo-kit.web.app';
const docsBase = process.env.VITEPRESS_BASE || '/magma/';

export default withMermaid(defineConfig({
  base: docsBase,
  title: "Tempo",
  description: "The Professional Date-Time Library for the JavaScript Temporal API",
  sitemap: {
    hostname: SITE_ORIGIN,
  },
  mermaid: {
    themeVariables: {
      fontSize: '14px',
    },
    flowchart: {
      htmlLabels: true,
      padding: 15,
      wrappingWidth: 320,
    },
  },
  srcDir: '.',
  srcExclude: ['**/plan/**', '**/archive/**', '**/bench/**', '**/scratch/**', 'CHANGELOG.md'],
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${docsBase}img/tempo-logo.svg` }]
  ],
  transformHead({ pageData }) {
    if (pageData.relativePath === '404.md') return [];

    const cleanPath = pageData.relativePath === 'index.md'
      ? '/'
      : '/' + pageData.relativePath.replace(/\/index\.md$/, '/').replace(/\.md$/, '');
    const canonicalUrl = `${SITE_ORIGIN}${cleanPath}`;
    const pageTitle = pageData.frontmatter?.title || (pageData.title ? `${pageData.title} | Tempo` : 'Tempo');
    const pageDescription = pageData.frontmatter?.description || pageData.description || 'The Professional Date-Time Library for the JavaScript Temporal API';

    return [
      ['link', { rel: 'canonical', href: canonicalUrl }],
      ['meta', { name: 'robots', content: 'max-image-preview:large' }],
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: 'Tempo (tempo-kit)' }],
      ['meta', { property: 'og:title', content: pageTitle }],
      ['meta', { property: 'og:description', content: pageDescription }],
      ['meta', { property: 'og:url', content: canonicalUrl }],
      ['meta', { property: 'og:image', content: `${SITE_ORIGIN}/img/tempo-cover.jpg` }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:image', content: `${SITE_ORIGIN}/img/tempo-cover.jpg` }],
      ['meta', { name: 'twitter:title', content: pageTitle }],
      ['meta', { name: 'twitter:description', content: pageDescription }],
    ];
  },
  themeConfig: {
    search: {
      provider: 'local',
      options: {
        _render(src, env, md) {
          const html = md.render(src, env);
          if (env.frontmatter?.search === false)
            return '';
          if (env.relativePath === 'doc/4-advanced-reference/glossary.md') {
            const entries = JSON.parse(readFileSync(fileURLToPath(new URL('../doc/glossary.json', import.meta.url)), 'utf-8'));
            const glossaryMd = entries
              .map((e: any) => {
                const slug = e.slug ?? e.term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                return `## ${e.term} {#${slug}}\n\n${e.summary}${e.details ? `\n\n${e.details}` : ''}`;
              })
              .join('\n\n');
            return `${html}\n${md.render(glossaryMd, env)}`;
          }
          return html;
        },
      },
    },
    nav: [
      { text: 'Guide', link: '/README' },
      { text: 'REPL', link: '/repl/index.html', target: '_blank' },
      {
        text: 'API Reference',
        items: [
          {
            text: 'Tempo APIs',
            items: [
              { text: 'Tempo Core API (TypeDoc) ↗', link: '/api/index.html', target: '_blank' },
              { text: 'Standalone Functions ↗', link: 'https://tempo-kit.web.app/functions/' }
            ]
          },
          {
            text: 'Utility Library',
            items: [
              { text: 'Utility Library Guides', link: '/doc/6-utility-library/tempo.library' },
              { text: 'Utility API (TypeDoc) ↗', link: '/api/library/index.html', target: '_blank' }
            ]
          }
        ]
      },
      {
        text: `v${navVersion} (Latest)`,
        items: [
          { text: `v${navVersion} (Latest)`, link: '/README' },
          { text: 'v4.7.0 (Legacy ↗)', link: '/v4/index.html', target: '_self' },
          { text: 'Migration Guide (v4 → v5)', link: '/doc/8-project-and-support/migration-guide' }
        ]
      }
    ],
    sidebar: {
      '/doc/9-plugins/': pluginsSidebar,
      '/doc/6-utility-library/': [
        {
          text: 'Utility Library',
          items: [
            { text: '← Back to Guide', link: '/README' },
            { text: 'Library Overview', link: '/doc/6-utility-library/tempo.library' },
            { text: 'Enumerators (enumify)', link: '/doc/6-utility-library/tempo.enumerators' },
            { text: 'Serializers (stringify / objectify)', link: '/doc/6-utility-library/tempo.serializers' },
            { text: 'Reactive Streams (Reactive<T>)', link: '/doc/6-utility-library/tempo.reactive' },
            { text: 'Advanced Promises (Pledge)', link: '/doc/6-utility-library/tempo.pledge' }
          ]
        },
        {
          text: 'TypeDoc Reference',
          items: [
            { text: 'Library API (TypeDoc) ↗', link: '/api/library/index.html', target: '_blank' },
            { text: 'Tempo Core API (TypeDoc) ↗', link: '/api/index.html', target: '_blank' }
          ]
        }
      ],
      '/': [
        {
          text: 'Getting Started',
          items: [
            { text: 'Introduction', link: '/README' },
            { text: 'Installation', link: '/doc/1-getting-started/installation' },
            { text: 'AI & IDE Integration', link: '/doc/1-getting-started/ai-integration' },
            { text: 'Cookbook', link: '/doc/1-getting-started/tempo.cookbook' },
            { text: 'REPL & Showcase', link: '/doc/1-getting-started/tempo.repl' }
          ]
        },
        {
          text: 'Core Concepts',
          items: [
            { text: 'Configuration', link: '/doc/2-core-concepts/tempo.config' },
            { text: 'Core Getters', link: '/doc/2-core-concepts/tempo.getters' },
            { text: 'Smart Parsing', link: '/doc/2-core-concepts/tempo.parse' },
            { text: 'Smart Formatting', link: '/doc/2-core-concepts/tempo.format' },
            { text: 'Duration Logic', link: '/doc/2-core-concepts/tempo.duration' },
            { text: 'Mutation & Math', link: '/doc/2-core-concepts/tempo.mutate' },
            { text: 'Intervals', link: '/doc/2-core-concepts/tempo.interval' },
            { text: 'Comparisons & Predicates', link: '/doc/2-core-concepts/tempo.compare' }
          ]
        },
        {
          text: 'Extending Tempo',
          items: [
            { text: 'Modules', link: '/doc/3-extending-tempo/tempo.modularity' },
            { text: 'Registries', link: '/doc/3-extending-tempo/tempo.registry' },
            { text: 'Plugins', link: '/doc/3-extending-tempo/tempo.plugin' },
            { text: 'Layout Patterns', link: '/doc/3-extending-tempo/tempo.layout' },
            { text: 'Terms', link: '/doc/3-extending-tempo/tempo.term' },
            { text: 'Namespaces', link: '/doc/3-extending-tempo/tempo.namespace' },
            { text: 'Creating Custom Plugins', link: '/doc/3-extending-tempo/tempo.extension' },
            { text: 'Plugin Ecosystem', link: '/doc/3-extending-tempo/ecosystem' }
          ]
        },
        {
          text: 'Advanced Reference',
          items: [
            { text: 'Sandbox Factory', link: '/doc/4-advanced-reference/sandbox-factory' },
            { text: 'Parse Planner', link: '/doc/4-advanced-reference/tempo.planner' },
            { text: 'Cache Management', link: '/doc/4-advanced-reference/tempo.cache' },
            { text: 'Internationalization & Locale', link: '/doc/4-advanced-reference/tempo.intl' },
            { text: 'Shorthand Engine', link: '/doc/4-advanced-reference/tempo.shorthand' },
            { text: 'Relative & Weekday Parsing', link: '/doc/4-advanced-reference/tempo.weekday' },
            { text: 'Debugging', link: '/doc/4-advanced-reference/tempo.debugging' },
            { text: 'Best Practices & Patterns', link: '/doc/4-advanced-reference/tempo.best-practices' },
            { text: 'Glossary', link: '/doc/4-advanced-reference/glossary' }
          ]
        },
        {
          text: 'Architecture & Internals',
          items: [
            { text: 'Core Architecture', link: '/doc/5-architecture-and-internals/architecture' },
            { text: 'Soft Freeze Strategy', link: '/doc/5-architecture-and-internals/soft_freeze_strategy' },
            { text: 'Lazy Evaluation', link: '/doc/5-architecture-and-internals/lazy-evaluation-pattern' },
            { text: 'Performance Benchmarks', link: '/doc/5-architecture-and-internals/tempo.benchmarks' }
          ]
        },
        {
          text: 'Ecosystem',
          items: [
            { text: 'Contribution Guide', link: '/CONTRIBUTING' },
            { text: 'Comparison', link: '/doc/7-ecosystem/comparison' },
            { text: 'Extending Temporal', link: '/doc/7-ecosystem/extending-temporal' },
            { text: 'Project Vision', link: '/doc/7-ecosystem/vision' }
          ]
        },
        {
          text: 'Project & Support',
          items: [
            { text: 'Plugin Setup Guide', link: '/doc/9-plugins/_setup.index' },
            { text: 'Migration Guide', link: '/doc/8-project-and-support/migration-guide' },
            { text: 'Release Notes', link: '/doc/8-project-and-support/releases/' },
            { text: 'Professional Services', link: '/doc/8-project-and-support/commercial' }
          ]
        }
      ]
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/magmacomputing/magma/tree/main/packages/tempo' }
    ],
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2026-present Magma Computing'
    }
  },
  markdown: {
    math: true,
    config: (md) => {
      // Rewrite absolute magma documentation links to internal routes before link rendering
      md.core.ruler.after('inline', 'rewrite-magma-doc-links', (state) => {
        for (const token of state.tokens) {
          if (token.type === 'inline' && token.children) {
            for (const child of token.children) {
              if (child.type === 'link_open') {
                const hrefIndex = child.attrIndex('href');
                if (hrefIndex >= 0) {
                  const href = child.attrs![hrefIndex][1];
                  const prefix = 'https://tempo-kit.web.app';
                  if (href.startsWith(prefix)) {
                    const pathPart = href.slice(prefix.length);
                    if (!pathPart || pathPart === '/') {
                      child.attrs![hrefIndex][1] = '/README.md';
                    } else if (pathPart.startsWith('/doc/')) {
                      const hashMatch = pathPart.match(/^([^#?]+?)(?:\.html)?([#?].*)?$/);
                      if (hashMatch) {
                        child.attrs![hrefIndex][1] = `${hashMatch[1]}.md${hashMatch[2] || ''}`;
                      }
                    } else if (pathPart.startsWith('/README')) {
                      const hashMatch = pathPart.match(/^([^#?]+?)(?:\.html)?([#?].*)?$/);
                      if (hashMatch) {
                        child.attrs![hrefIndex][1] = `/README.md${hashMatch[2] || ''}`;
                      }
                    }
                  }
                }
              }
            }
          }
        }
      });

      // Dynamically rewrite source links to the harvested plugin documents
      const defaultRender = md.renderer.rules.link_open || function (tokens, idx, options, env, self) {
        return self.renderToken(tokens, idx, options);
      }

      md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
        const token = tokens[idx];
        const hrefIndex = token.attrIndex('href');
        if (hrefIndex >= 0) {
          const hrefAttr = token.attrs![hrefIndex];
          const href = hrefAttr[1];
          // Match paths like ../../../plugins/ticker/doc/index.md or similar
          const match = href.match(/(?:\.\.\/)+plugins\/([^\/]+)\/doc\/([^/]+)\.md(?:([#?].*))?/);
          if (match) {
            // Normalise: replace leading dot with underscore (mirrors harvest-plugins.mjs)
            // e.g. '.setup' -> '_setup', 'ticker' -> 'ticker'
            // Using '_' (not stripping) avoids silent collision between '.setup/' and 'setup/'.
            const pluginId = match[1].replace(/^\./, '_');
            // Rewrite the href to point to the absolute harvested VitePress path
            hrefAttr[1] = `/doc/9-plugins/${pluginId}.${match[2]}.md${match[3] || ''}`;
          }
        }
        return defaultRender(tokens, idx, options, env, self);
      }
    }
  },
  vite: {
    server: {
      cors: true,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, PUT, POST, DELETE, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': '*',
      }
    },
    preview: {
      cors: true,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, PUT, POST, DELETE, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': '*',
      }
    },
    build: {
      target: 'esnext',
      chunkSizeWarningLimit: 2000
    },
    esbuild: {
      target: 'esnext'
    },
    optimizeDeps: {
      entries: ['README.md'],
      include: ['mermaid', 'dayjs', '@braintree/sanitize-url', 'cytoscape', 'khroma'],
      esbuildOptions: {
        target: 'esnext',
        supported: {
          'destructuring': true
        }
      }
    },
    resolve: {
      conditions: ['development', 'module', 'browser', 'import', 'default'],
      alias: [
        {
          find: /^#library\/(.*)\.js$/,
          replacement: fileURLToPath(new URL('../../library/dist/common/$1.js', import.meta.url))
        },
        // More-specific path must come first so it is matched before the bare package.
        {
          find: /^@magmacomputing\/tempo\/ticker$/,
          replacement: fileURLToPath(new URL('../dist/plugin/extend/extend.ticker.js', import.meta.url))
        },
        {
          find: /^@magmacomputing\/tempo\/parse$/,
          replacement: fileURLToPath(new URL('../dist/module/module.parse.js', import.meta.url))
        },
        {
          find: /^@magmacomputing\/tempo\/format$/,
          replacement: fileURLToPath(new URL('../dist/module/module.format.js', import.meta.url))
        },
        {
          find: /^@magmacomputing\/tempo\/module$/,
          replacement: fileURLToPath(new URL('../dist/module/module.index.js', import.meta.url))
        },
        {
          find: /^@magmacomputing\/tempo$/,
          replacement: fileURLToPath(new URL('../dist/tempo.index.js', import.meta.url))
        },
      ]
    },
    ssr: {
      // Prevent Vite from externalising these packages during SSR so the aliases
      // above are honoured in the server-side rendering pass as well.
      noExternal: ['tempo-kit', 'tempo-lib', /^@tempo-kit\/plugin-/, /^@magmacomputing\/tempo-plugin-/, 'vue', '@vue/server-renderer']
    },
    define: {
      __V4_ROUTES__: JSON.stringify(v4Routes)
    }
  }
}))
