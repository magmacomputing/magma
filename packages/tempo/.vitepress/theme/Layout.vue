<script setup lang="ts">
import DefaultTheme from 'vitepress/theme';
import { useData, withBase } from 'vitepress';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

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

const v4CounterpartHref = computed(() => {
	const relPath = (page.value.relativePath || '').replace(/\\/g, '/');
	const candidate = !relPath || relPath === 'index.md' || relPath === 'README.md'
		? 'README.html'
		: relPath.replace(/\.md$/, '.html');
	return v4RouteSet.has(candidate)
		? withBase(`/v4/${candidate}`)
		: withBase('/v4/index.html');
});

function syncV4SwitchLinks() {
	const targetHref = v4CounterpartHref.value;
	const links = document.querySelectorAll<HTMLAnchorElement>('.VPNav a[data-v4-switch], .VPNav a[href$="/v4/index.html"]');
	for (const link of links) {
		link.dataset.v4Switch = 'true';
		link.setAttribute('href', targetHref);
	}
}

const zoomedSvg = ref<string | null>(null);
const closeBtnRef = ref<HTMLButtonElement | null>(null);
let lastFocusedEl: HTMLElement | null = null;
let mermaidObserver: MutationObserver | null = null;

async function openMermaidZoom(mermaidWrap: Element | null) {
	const svg = mermaidWrap?.querySelector('svg');
	if (!svg) return;

	lastFocusedEl = document.activeElement as HTMLElement | null;
	const clone = svg.cloneNode(true) as SVGElement;
	clone.style.removeProperty('max-width');
	clone.style.width = '100%';
	clone.style.height = 'auto';
	zoomedSvg.value = clone.outerHTML;
	await nextTick();
	closeBtnRef.value?.focus();
}

async function closeMermaidZoom() {
	if (!zoomedSvg.value) return;
	zoomedSvg.value = null;
	await nextTick();
	lastFocusedEl?.focus?.();
	lastFocusedEl = null;
}

function syncMermaidZoomButtons() {
	const diagrams = document.querySelectorAll('.vp-doc .mermaid');
	for (const diagram of diagrams) {
		if (!(diagram instanceof HTMLElement) || diagram.dataset.zoomReady === 'true') continue;
		if (!diagram.querySelector('svg')) continue;
		diagram.dataset.zoomReady = 'true';

		const btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'tempo-mermaid-zoom-btn';
		btn.setAttribute('aria-label', 'Zoom diagram');
		btn.textContent = '🔍';
		btn.addEventListener('click', (e) => {
			e.stopPropagation();
			void openMermaidZoom(diagram);
		});
		diagram.appendChild(btn);
	}
}

function handleMermaidClick(e: MouseEvent) {
	const target = e.target as Element | null;
	if (target?.closest('.tempo-mermaid-zoom-btn')) return;
	const mermaidWrap = target?.closest('.vp-doc .mermaid');
	if (mermaidWrap) void openMermaidZoom(mermaidWrap);
}

function handleKeydown(e: KeyboardEvent) {
	if (!zoomedSvg.value) return;
	if (e.key === 'Escape') {
		void closeMermaidZoom();
	} else if (e.key === 'Tab') {
		e.preventDefault();
		closeBtnRef.value?.focus();
	}
}

onMounted(() => {
	syncV4SwitchLinks();
	syncMermaidZoomButtons();
	mermaidObserver = new MutationObserver(() => syncMermaidZoomButtons());
	mermaidObserver.observe(document.body, { childList: true, subtree: true });
	document.addEventListener('pointerdown', syncV4SwitchLinks, true);
	document.addEventListener('focusin', syncV4SwitchLinks, true);
	document.addEventListener('click', handleMermaidClick);
	document.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
	mermaidObserver?.disconnect();
	mermaidObserver = null;
	document.removeEventListener('pointerdown', syncV4SwitchLinks, true);
	document.removeEventListener('focusin', syncV4SwitchLinks, true);
	document.removeEventListener('click', handleMermaidClick);
	document.removeEventListener('keydown', handleKeydown);
});

watch(v4CounterpartHref, async () => {
	await nextTick();
	syncV4SwitchLinks();
	syncMermaidZoomButtons();
});
</script>

<template>
  <Layout :class="navScopeClass">
    <template #nav-bar-title-before>
      <img :src="logoUrl" alt="Tempo Logo" class="custom-navbar-logo" />
    </template>
  </Layout>
  <Teleport to="body">
    <div
      v-if="zoomedSvg"
      class="tempo-mermaid-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Zoomed Mermaid diagram"
      @click="closeMermaidZoom"
    >
      <div class="tempo-mermaid-lightbox-inner" @click.stop>
        <button
          ref="closeBtnRef"
          type="button"
          class="tempo-mermaid-lightbox-close"
          aria-label="Close diagram"
          @click="closeMermaidZoom"
        >✕</button>
        <div class="tempo-mermaid-lightbox-svg" v-html="zoomedSvg" />
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.custom-navbar-logo {
  height: 24px;
  margin-right: 8px;
  vertical-align: middle;
  display: inline-block;
}
</style>
