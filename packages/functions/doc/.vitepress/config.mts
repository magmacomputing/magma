import { defineConfig } from 'vitepress'

const docsBase = process.env.VITEPRESS_BASE || '/magma/';

export default defineConfig({
	title: "tempo-fns",
	description: "The standard functional library for Temporal.",
	base: `${docsBase}functions/`,
	vite: {
		build: {
			target: 'es2022'
		},
		esbuild: {
			target: 'esnext'
		},
		optimizeDeps: {
			esbuildOptions: {
				target: 'esnext'
			}
		},
		ssr: {
			noExternal: ['vue', '@vue/server-renderer']
		}
	},
	themeConfig: {
		logo: '/img/functions-logo.svg',
		nav: [
			{ text: 'Home', link: '/' },
			{ text: 'Functions', link: '/functions/' }
		],

		sidebar: [
			{
				text: 'Overview',
				items: [
					{ text: 'Introduction', link: '/functions/' }
				]
			},
			{
				text: 'Categories',
				items: [
					{ text: 'Business', link: '/functions/business/' },
					{ text: 'Calendar', link: '/functions/calendar/' },
					{ text: 'Celestial', link: '/functions/celestial/' },
					{ text: 'Duration', link: '/functions/duration/' },
					{ text: 'Format', link: '/functions/format/' },
					{ text: 'Scheduling', link: '/functions/scheduling/' },
					{ text: 'Spatial', link: '/functions/spatial/' },
					{ text: 'Timezone', link: '/functions/timezone/' },
				]
			},
			{
				text: 'Support',
				items: [
					{ text: 'Community & Support', link: '/support' }
				]
			}
		],

		socialLinks: [
			{ icon: 'github', link: 'https://github.com/magmacomputing/magma' }
		]
	}
})
