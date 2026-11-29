<script setup lang="ts">
import DefaultTheme from 'vitepress/theme';
import { useData, withBase } from 'vitepress';
import { computed, onMounted, onUnmounted } from 'vue';

declare const __V4_ROUTES__: string[];

const { Layout } = DefaultTheme;
const { page } = useData();
const v4RouteSet = new Set(typeof __V4_ROUTES__ !== 'undefined' ? __V4_ROUTES__ : []);

const isSetupPage = computed(() => {
	const path = page.value.relativePath || '';
	return path.includes('_setup');
});

const isLibraryPage = computed(() => {
	const path = page.value.relativePath || '';
	return path.startsWith('doc/6-utility-library/');
});

// Detect if current page is a harvested plugin doc (/doc/9-plugins/...), the plugin ecosystem catalog, or within a plugin section
const isPluginPage = computed(() => {
	const path = page.value.relativePath || '';
	return path.includes('9-plugins') || path.includes('plugins/') || path.includes('ecosystem');
});

const navScopeClass = computed(() => {
	if (isSetupPage.value) return 'tempo-nav--setup';
	if (isLibraryPage.value) return 'tempo-nav--library';
	if (isPluginPage.value) return 'tempo-nav--plugin';
	return 'tempo-nav--core';
});

const logoUrl = computed(() => {
	if (isSetupPage.value) return withBase('/registry-logo.svg');
	if (isPluginPage.value) return withBase('/plugin-logo.svg');
	return withBase('/tempo-logo.svg');
});

function handleVersionNavClick(event: MouseEvent) {
	if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
		return;
	const target = event.target as HTMLElement | null;
	const anchor = target?.closest('a');
	if (!anchor) return;
	const href = anchor.getAttribute('href') || '';
	if (!href.endsWith('/v4/index.html') && href !== '/v4/index.html') return;

	const relPath = (page.value.relativePath || '').replace(/\\/g, '/');
	const candidate = !relPath || relPath === 'index.md' || relPath === 'README.md'
		? 'README.html'
		: relPath.replace(/\.md$/, '.html');

	if (v4RouteSet.has(candidate)) {
		event.preventDefault();
		window.location.assign(withBase(`/v4/${candidate}`));
	}
}

onMounted(() => {
	document.addEventListener('click', handleVersionNavClick);
});

onUnmounted(() => {
	document.removeEventListener('click', handleVersionNavClick);
});
</script>

<template>
  <Layout :class="navScopeClass">
    <template #nav-bar-title-before>
      <img :src="logoUrl" alt="Tempo Logo" class="custom-navbar-logo" />
    </template>
  </Layout>
</template>

<style scoped>
.custom-navbar-logo {
  height: 24px;
  margin-right: 8px;
  vertical-align: middle;
  display: inline-block;
}
</style>
