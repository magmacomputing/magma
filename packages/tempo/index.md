---
layout: home
title: Tempo (tempo-kit) — Date-Time Library for the JavaScript Temporal API
titleTemplate: false
---

<script setup>
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { withBase, useData } from 'vitepress'

const { isDark } = useData()
const coverUrl = withBase('/img/tempo-cover.jpg')
const coverLightUrl = withBase('/img/tempo-cover-light.jpg')
const activeCoverUrl = computed(() => isDark.value ? coverUrl : coverLightUrl)
const getStartedUrl = withBase('/README')

// --- Clock State ---
const hDeg = ref(0)
const mDeg = ref(0)
const sDeg = ref(0)
const timeStr = ref('Loading...')
const tzStr = ref('')
const tickerActive = ref(true)
const isManualTickerPaused = ref(false)
const isResuming = ref(false)
const selectedTz = ref(Intl.DateTimeFormat().resolvedOptions().timeZone)
const commonZones = ref([
  Intl.DateTimeFormat().resolvedOptions().timeZone,
  'UTC', 
  'Europe/London', 
  'Europe/Paris', 
  'America/New_York', 
  'America/Los_Angeles', 
  'Asia/Tokyo', 
  'Australia/Sydney'
])
const uniqueZones = computed(() => [...new Set(commonZones.value)])

// --- Carousel State ---
const LEADING_CLONES = 1
const TRAILING_CLONES = 3

const activeIndex = ref(LEADING_CLONES)
const isManualPaused = ref(false)
const isHovering = ref(false)
const isDragging = ref(false)
const isPaused = computed(() => isManualPaused.value || isHovering.value || isDragging.value)
const transitionEnabled = ref(true)
const carouselTrackRef = ref(null)
const dragOffsetX = ref(0)

const swipeHint = computed(() => {
  if (!isDragging.value) return 'Swipe'
  if (dragOffsetX.value < -8) return 'Swipe left'
  if (dragOffsetX.value > 8) return 'Swipe right'
  return 'Swipe'
})

const features = [
  { title: 'Zero-Cost', details: 'Lazy evaluation and smart matching ensure instantiation overhead is near-zero.', icon: '⚡' },
  { title: 'Natural Language', details: 'Semantic parsing for events and periods. Resolve human-readable strings with zero configuration.', icon: '🎯' },
  { title: 'Tempo AI Engine', details: 'Natural language date parsing, multi-provider dispatch (OpenAI, Gemini, Groq, Mistral), and slot resolution.', icon: '🤖' },
  { title: 'Tempo.ticker()', details: 'Community Plugin: State-of-the-art timing engine with AsyncGenerator support and native Daylight Saving Time resolution.', icon: '⏱️' },
  { title: 'Modular Plugins', details: 'Extend Tempo with specialized plugins for Snapping, High-Throughput Batching, and AI dispatch.', icon: '🔌' },
  { title: 'Humanizing Temporal', details: 'Transforming low-level Temporal complexity into intuitive, expressive APIs—anchored in a rock-solid ISO 8601 baseline with native regional calendar awareness.', icon: '🧭' },
  { title: 'Cycle Persistence', details: 'Shift by semantic terms while preserving your relative day-of-period offset.', icon: '🔄' },
  { title: 'Business & Financial', details: 'Native support for calendar & fiscal quarters, meteorological seasons, and daily time periods for finance and analytics.', icon: '📈' }
]

// Real features plus leading/trailing clones for seamless bi-directional looping.
const displayFeatures = [
  ...features.slice(-LEADING_CLONES),
  ...features,
  ...features.slice(0, TRAILING_CLONES)
]

let isMounted = false
let ticker = null
let carouselTimer = null
let carouselSnapTimer = null
let carouselRestoreTimer = null
let fallbackIntervalId = null
let initFailed = false
let resumeTimer = null
let swipeStartX = 0
let swipeLastX = 0
let swipePointerId = null

const SWIPE_MIN_DISTANCE = 40

function updateHands(h24, m, s) {
  const h = h24 % 12
  hDeg.value = (h / 12) * 360 + (m / 60) * 30
  mDeg.value = (m / 60) * 360 + (s / 60) * 6
  sDeg.value = (s / 60) * 360
}

// One-time library setup
let initPromise = (async () => {
  try {
    // HMR Safeguard for development only (stripped in production)
    let registry, originalHas
    if (import.meta.env.DEV) {
      const registryKey = Symbol.for('$LibrarySerializerRegistry')
      registry = globalThis[registryKey] ??= new Map()
      // HMR Workaround: Temporarily bypass registry presence checks to allow class re-hydration
      originalHas = registry.has.bind(registry)
      registry.has = () => false
    }

    const { Tempo } = await import('tempo-kit')
    const { TickerPlugin } = await import('@tempo-kit/plugin-ticker')

    if (import.meta.env.DEV) registry.has = originalHas
    
    Tempo.init({ extends: [TickerPlugin] })
    
    return Tempo
  } catch (e) {
    console.error('Tempo failed to initialize:', e)
    initFailed = true
    initPromise = undefined
    throw e
  }
})()

async function startTicker() {
  if (initFailed) return
  try {
    if (!initPromise) return
    const Tempo = await initPromise
    if (!isMounted) return
    
    ticker?.stop()
    if (fallbackIntervalId) clearInterval(fallbackIntervalId)
    
    const sync = (t) => {
      const { hour, minute, second } = t.toDateTime()
      updateHands(hour, minute, second)
      timeStr.value = t.format('{www}, {yyyy}-{mmm}-{dd} {hh}:{mi}:{ss}')
      tzStr.value = t.tz
    }

    sync(new Tempo({ timeZone: selectedTz.value }))
    
    if (isManualTickerPaused.value) return
    
    ticker = Tempo.ticker({ seconds: 1, timeZone: selectedTz.value }, sync)
  } catch (e) {
    timeStr.value = `Error: ${e.message || 'Unknown'}`
    const fallback = () => {
      const d = new Date()
      updateHands(d.getHours(), d.getMinutes(), d.getSeconds())
      timeStr.value = `Fallback: ${d.toLocaleTimeString()} (${e.message})`
      tzStr.value = Intl.DateTimeFormat().resolvedOptions().timeZone
    }
    fallback()
    if (fallbackIntervalId) clearInterval(fallbackIntervalId)
    fallbackIntervalId = setInterval(fallback, 1000)
  }
}

function toggleTicker() {
  isManualTickerPaused.value = !isManualTickerPaused.value
  if (isManualTickerPaused.value) {
    tickerActive.value = false
    ticker?.stop()
    if (fallbackIntervalId) clearInterval(fallbackIntervalId)
  } else {
    tickerActive.value = true
    startTicker()
  }
}

function startCarousel() {
  if (carouselTimer) clearInterval(carouselTimer)
  carouselTimer = setInterval(() => {
    if (!isPaused.value) {
      moveNext()
    }
  }, 4000)
}

function clearCarouselSnapTimers() {
  if (carouselSnapTimer) {
    clearTimeout(carouselSnapTimer)
    carouselSnapTimer = null
  }
  if (carouselRestoreTimer) {
    clearTimeout(carouselRestoreTimer)
    carouselRestoreTimer = null
  }
}

function scheduleCarouselSnap(nextIndex) {
  clearCarouselSnapTimers()
  carouselSnapTimer = setTimeout(() => {
    if (!isMounted) {
      carouselSnapTimer = null
      return
    }
    carouselSnapTimer = null
    transitionEnabled.value = false
    activeIndex.value = nextIndex
    carouselRestoreTimer = setTimeout(() => {
      if (!isMounted) {
        carouselRestoreTimer = null
        return
      }
      transitionEnabled.value = true
      carouselRestoreTimer = null
    }, 50)
  }, 850)
}

function moveNext() {
  activeIndex.value++
  // If we enter trailing clones, animate one step then snap back to first real item.
  if (activeIndex.value >= LEADING_CLONES + features.length) {
    scheduleCarouselSnap(LEADING_CLONES)
  }
}

function movePrev() {
  activeIndex.value--
  // If we enter leading clones, animate one step then snap to last real item.
  if (activeIndex.value < LEADING_CLONES) {
    scheduleCarouselSnap(LEADING_CLONES + features.length - 1)
  }
}

function toggleCarousel() {
  isManualPaused.value = !isManualPaused.value
}

function onSwipeStart(e) {
  if (isDragging.value) return
  if (e.isPrimary === false) return
  if (e.pointerType === 'mouse' && e.button !== 0) return
  swipePointerId = e.pointerId
  swipeStartX = e.clientX
  swipeLastX = e.clientX
  dragOffsetX.value = 0
  isDragging.value = true
  transitionEnabled.value = false
  carouselTrackRef.value?.setPointerCapture?.(e.pointerId)
}

function onSwipeMove(e) {
  if (!isDragging.value || swipePointerId !== e.pointerId) return
  swipeLastX = e.clientX
  const raw = swipeLastX - swipeStartX
  dragOffsetX.value = Math.max(-96, Math.min(96, raw))
}

function finishSwipe(e) {
  if (!isDragging.value || swipePointerId !== e.pointerId) return

  const endX = e.clientX ?? swipeLastX
  const deltaX = endX - swipeStartX

  isDragging.value = false
  swipePointerId = null
  transitionEnabled.value = true
  dragOffsetX.value = 0
  carouselTrackRef.value?.releasePointerCapture?.(e.pointerId)

  if (Math.abs(deltaX) < SWIPE_MIN_DISTANCE) return
  if (deltaX < 0) moveNext()
  else movePrev()
}

function cancelSwipe() {
  isDragging.value = false
  swipePointerId = null
  transitionEnabled.value = true
  dragOffsetX.value = 0
}

function handleVisibility() {
  if (resumeTimer) {
    clearTimeout(resumeTimer)
    resumeTimer = null
  }
  
  if (document.visibilityState === 'visible') {
    // Always restart carousel timer on return; its own pause state is enforced via isPaused.
    startCarousel()

    if (isManualTickerPaused.value) {
      isResuming.value = false
      return
    }
    isResuming.value = true
    console.info('%c[Tempo]%c ⏳ Syncing Ticker...', 'color: #f59e0b; font-weight: bold', 'color: inherit')
    
    resumeTimer = setTimeout(() => {
      if (!isMounted || document.visibilityState !== 'visible' || isManualTickerPaused.value) {
        resumeTimer = null
        isResuming.value = false
        return
      }
      resumeTimer = null
      isResuming.value = false
      tickerActive.value = true
      console.info('%c[Tempo]%c ⚡ Resuming Ticker', 'color: #2563eb; font-weight: bold', 'color: inherit')
      startTicker()
    }, 1200)
  } else {
    isResuming.value = false
    tickerActive.value = false
    console.info('%c[Tempo]%c 💤 Pausing Ticker (Standby)', 'color: #71717a; font-weight: bold', 'color: inherit')
    ticker?.stop()
    if (fallbackIntervalId) clearInterval(fallbackIntervalId)
    if (carouselSnapTimer) {
      clearTimeout(carouselSnapTimer)
      carouselSnapTimer = null
    }
    if (carouselRestoreTimer) {
      clearTimeout(carouselRestoreTimer)
      carouselRestoreTimer = null
    }
    clearInterval(carouselTimer)
    carouselTimer = null
  }
}

onMounted(() => {
  isMounted = true
  startTicker()
  startCarousel()
  document.addEventListener('visibilitychange', handleVisibility)
})

onUnmounted(() => {
  isMounted = false
  clearCarouselSnapTimers()
  if (resumeTimer) {
    clearTimeout(resumeTimer)
    resumeTimer = null
  }
  ticker?.stop()
  if (fallbackIntervalId) clearInterval(fallbackIntervalId)
  clearInterval(carouselTimer)
  document.removeEventListener('visibilitychange', handleVisibility)
})

watch(selectedTz, () => {
  if (isMounted) startTicker()
})

// --- A11y & Keyboard Controls ---
const featureRefs = ref([])

function handleKeydown(e) {
  if (e.key === 'ArrowLeft') {
    e.preventDefault()
    movePrev()
    focusActiveCard()
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    moveNext()
    focusActiveCard()
  }
}

function focusActiveCard() {
  setTimeout(() => {
    const el = featureRefs.value[activeIndex.value]
    if (el) el.focus()
  }, 100)
}
</script>

<div class="tempo-hero" :class="{ 'is-dark': isDark }">
  <img :src="activeCoverUrl" class="tempo-hero-bg" alt="" aria-hidden="true">
  <div class="tempo-hero-content">
    <div class="tempo-hero-left">
      <div class="tempo-title-row">
        <h1 class="tempo-hero-name">Tempo</h1>
      </div>
      <div class="tempo-tagline-row">
        <p class="tempo-hero-tagline">The Professional Date-Time Library for the Temporal API</p>
        <div class="tempo-hero-actions">
          <a :href="getStartedUrl" class="tempo-btn tempo-btn-brand">Get Started</a>
          <a href="https://github.com/magmacomputing/magma/tree/main/packages/tempo" class="tempo-btn tempo-btn-alt">View on GitHub</a>
        </div>
      </div>
    </div>
    <div class="tempo-hero-right">
      <div class="tempo-clock-mini">
        <svg class="tempo-clock-svg" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="94" class="tempo-clock-face" />
          <g v-for="n in 60" :key="n">
            <line
              x1="100"
              :y1="(n - 1) % 5 === 0 ? 8 : 13"
              x2="100"
              y2="22"
              :transform="`rotate(${(n - 1) * 6}, 100, 100)`"
              :class="(n - 1) % 5 === 0 ? 'tempo-tick-major' : 'tempo-tick-minor'"
            />
          </g>
          <line x1="100" y1="100" x2="100" y2="50" :transform="`rotate(${hDeg}, 100, 100)`" class="tempo-hand-hour" />
          <line x1="100" y1="100" x2="100" y2="32" :transform="`rotate(${mDeg}, 100, 100)`" class="tempo-hand-minute" />
          <line x1="100" y1="114" x2="100" y2="24" :transform="`rotate(${sDeg}, 100, 100)`" class="tempo-hand-second" />
          <circle cx="100" cy="100" r="6" class="tempo-hub" />
          <circle cx="100" cy="100" r="2.5" class="tempo-hub-inner" />
        </svg>
        <div class="tempo-time-display">
          <p class="tempo-iso-time">{{ timeStr }}</p>
          <div class="tempo-status-row">
            <select v-model="selectedTz" class="tempo-tz-select" aria-label="Select Timezone">
              <option v-for="tz in uniqueZones" :key="tz" :value="tz">{{ tz }}</option>
            </select>
            <button 
              @click="toggleTicker"
              :class="['tempo-ticker-status', tickerActive ? 'is-active' : (isManualTickerPaused ? 'is-paused' : 'is-standby'), isResuming ? 'is-resuming' : '']"
              :aria-label="tickerActive ? 'Pause Ticker' : 'Start Ticker'"
            >
              {{ tickerActive ? 'Live' : (isResuming ? 'Syncing...' : (isManualTickerPaused ? 'Start' : 'Standby')) }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<div class="tempo-carousel-container" 
     role="region" 
     aria-label="Tempo features"
     @mouseenter="isHovering = true" 
     @mouseleave="isHovering = false"
     @keydown="handleKeydown">
  
  <div class="tempo-carousel-controls">
    <button class="tempo-carousel-toggle" @click="toggleCarousel" :aria-label="isManualPaused ? 'Play carousel' : 'Pause carousel'">
      <span v-if="isManualPaused">▶️</span>
      <span v-else>⏸️</span>
    </button>
  </div>

  <div v-if="isDragging" class="tempo-swipe-hint" aria-live="polite">{{ swipeHint }}</div>

  <div class="tempo-carousel-track" 
       ref="carouselTrackRef"
       :class="{ 'is-dragging': isDragging }"
       role="list"
       :aria-live="isPaused ? 'off' : 'polite'"
       @pointerdown="onSwipeStart"
       @pointermove="onSwipeMove"
       @pointerup="finishSwipe"
       @pointercancel="cancelSwipe"
       :style="{ 
         '--carousel-count': displayFeatures.length,
         transform: `translateX(calc(-${activeIndex * (100 / displayFeatures.length)}% + ${dragOffsetX}px))`,
         transition: transitionEnabled ? 'transform 0.8s cubic-bezier(0.4, 0, 0.2, 1)' : 'none'
       }">
    <div v-for="(feat, i) in displayFeatures" 
         :key="i" 
         :ref="el => featureRefs[i] = el"
         class="tempo-feature-card"
         role="listitem"
         tabindex="0">
      <div class="tempo-feature-content">
        <div class="tempo-feature-icon">{{ feat.icon }}</div>
        <h3 class="tempo-feature-title">{{ feat.title }}</h3>
        <p class="tempo-feature-details">{{ feat.details }}</p>
      </div>
    </div>
  </div>
</div>

<style scoped>
.tempo-hero {
  position: relative;
  padding: 64px 40px;
  max-width: 1152px;
  margin: 24px auto 0;
  overflow: hidden;
  border-radius: 20px;
  background-color: #f4f7fb;
  border: 1px solid rgba(52, 152, 219, 0.24);
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.1);
  transition: background-color 0.35s ease, border-color 0.35s ease, box-shadow 0.35s ease;
  --vp-c-text-1: #1e293b;
  --vp-c-text-2: #475569;
  --vp-c-bg-soft: rgba(255, 255, 255, 0.68);
  --vp-c-bg-mute: rgba(15, 23, 42, 0.08);
  --vp-c-border: rgba(52, 152, 219, 0.35);
}

.tempo-hero.is-dark {
  background-color: #09101a;
  border: 1px solid rgba(52, 152, 219, 0.22);
  box-shadow: 0 20px 50px rgba(8, 14, 24, 0.28);
  --vp-c-text-1: #eef4fa;
  --vp-c-text-2: #a9bfd4;
  --vp-c-bg-soft: rgba(16, 28, 44, 0.52);
  --vp-c-bg-mute: rgba(255, 255, 255, 0.12);
  --vp-c-border: rgba(93, 173, 226, 0.32);
}

.tempo-hero-bg {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 42%;
  transform: translateX(-42%);
  height: 100%;
  width: auto;
  max-width: none;
  opacity: 0.9;
  pointer-events: none;
  z-index: 0;
  transition: opacity 0.35s ease;
  -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 18%, #000 82%, transparent 100%);
  mask-image: linear-gradient(to right, transparent 0%, #000 18%, #000 82%, transparent 100%);
}

.tempo-hero.is-dark .tempo-hero-bg {
  opacity: 0.78;
}

.tempo-hero-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 64px;
}

@media (max-width: 700px) {
  .tempo-hero {
    padding: 0 0 32px;
  }
  .tempo-hero-bg {
    position: relative;
    top: auto;
    bottom: auto;
    left: auto;
    transform: none;
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    -webkit-mask-image: linear-gradient(to bottom, #000 72%, transparent 100%);
    mask-image: linear-gradient(to bottom, #000 72%, transparent 100%);
  }
  .tempo-hero-content {
    flex-direction: column;
    text-align: center;
    padding: 12px 20px 0;
    gap: 28px;
  }
}

.tempo-hero-left {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.tempo-title-row {
  display: flex;
  align-items: center;
  gap: 24px;
}

@media (max-width: 700px) {
  .tempo-title-row {
    flex-direction: column;
    gap: 12px;
  }
}

.tempo-hero-logo {
  width: 140px;
  height: 140px;
}

.tempo-hero-name {
  font-size: 5rem;
  font-weight: 800;
  color: #3498db;
  margin: 0;
  line-height: 1;
}

@media (max-width: 700px) {
  .tempo-hero-name {
    font-size: 3.5rem;
  }
}

.tempo-hero-tagline {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  margin: 0;
  line-height: 1.35;
  max-width: 340px;
}

@media (max-width: 700px) {
  .tempo-hero-tagline {
    font-size: 1.2rem;
    margin: 0 auto;
  }
}

.tempo-hero-actions {
  display: flex;
  gap: 16px;
  margin-top: 24px;
}

@media (max-width: 700px) {
  .tempo-hero-actions {
    justify-content: center;
    flex-wrap: wrap;
  }
}

.tempo-btn {
  padding: 0 24px;
  line-height: 44px;
  border-radius: 22px;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.2s;
}

.tempo-btn-brand {
  background-color: var(--vp-c-brand-1);
  color: var(--vp-c-white);
}
.tempo-btn-brand:hover {
  background-color: var(--vp-c-brand-2, #2980b9);
  color: var(--vp-c-white);
}

.tempo-btn-alt {
  background-color: var(--vp-c-bg-mute);
  color: var(--vp-c-text-1);
}
.tempo-btn-alt:hover {
  background-color: var(--vp-c-bg-soft);
}

.tempo-hero-right {
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 320px;
}

.tempo-clock-mini {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  max-width: 100%;
  min-width: 0;
}

.tempo-clock-svg {
  width: 176px;
  height: 176px;
  border-radius: 50%;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  filter: drop-shadow(0 8px 30px rgba(0, 0, 0, 0.18));
}

@media (width > 700px) and (max-width: 1100px) {
  .tempo-hero {
    padding: 48px 24px 48px 32px;
  }
  .tempo-hero-bg {
    left: 34%;
    transform: translateX(-34%);
  }
  .tempo-hero-content {
    gap: 24px;
  }
  .tempo-hero-right {
    min-width: 0;
  }
}

@media (width > 700px) and (max-width: 960px) {
  .tempo-hero {
    padding: 36px 20px 36px 28px;
  }
  .tempo-hero-content {
    gap: 20px;
  }
  .tempo-hero-name {
    font-size: 3.4rem;
  }
  .tempo-hero-tagline {
    font-size: 1.15rem;
    max-width: 260px;
  }
  .tempo-hero-right {
    min-width: 0;
  }
  .tempo-clock-mini {
    gap: 16px;
  }
  .tempo-clock-svg {
    width: 132px;
    height: 132px;
  }
}

@media (max-width: 700px) {
  .tempo-hero-right {
    min-width: 0;
    width: 100%;
  }
  .tempo-clock-svg {
    width: 148px;
    height: 148px;
  }
}

.tempo-clock-face {
  fill: var(--vp-c-bg-soft);
  stroke: var(--vp-c-border);
  stroke-width: 2;
}

.tempo-tick-major { stroke: var(--vp-c-text-1); stroke-width: 2.5; stroke-linecap: round; }
.tempo-tick-minor { stroke: var(--vp-c-text-2); stroke-width: 1; stroke-linecap: round; }
.tempo-hand-hour { stroke: var(--vp-c-text-1); stroke-width: 6; stroke-linecap: round; }
.tempo-hand-minute { stroke: var(--vp-c-text-1); stroke-width: 3.5; stroke-linecap: round; }
.tempo-hand-second { stroke: var(--vp-c-brand-1); stroke-width: 1.5; stroke-linecap: round; }
.tempo-hub { fill: var(--vp-c-text-1); }
.tempo-hub-inner { fill: var(--vp-c-brand-1); }

.tempo-time-display {
  text-align: center;
  max-width: 100%;
  min-width: 0;
  width: 100%;
}

.tempo-iso-time {
  font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace;
  font-size: 1rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
  margin: 0;
  white-space: nowrap;
  max-width: 100%;
}

@media (max-width: 700px) {
  .tempo-iso-time {
    white-space: normal;
  }
}

.tempo-tz-select {
  color-scheme: light;
  background-color: var(--vp-c-bg-soft);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 8px center;
  color: var(--vp-c-text-2);
  border: 1px solid var(--vp-c-border);
  border-radius: 4px;
  padding: 4px 28px 4px 12px;
  font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace;
  font-size: 0.8rem;
  min-width: 0;
  max-width: 100%;
  flex: 0 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  outline: none;
  transition: all 0.2s;
  appearance: none;
  -webkit-appearance: none;
}

.tempo-tz-select option {
  background-color: #ffffff;
  color: #1e293b;
}

.tempo-hero.is-dark .tempo-tz-select {
  color-scheme: dark;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23a9bfd4' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
}

.tempo-hero.is-dark .tempo-tz-select option {
  background-color: #0f1b2b;
  color: #eef4fa;
}

.tempo-tz-select:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-text-1);
  background-color: var(--vp-c-bg-mute);
}

.tempo-tz-select:focus {
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 0 2px rgba(52, 152, 219, 0.2);
}

@media (width > 700px) and (max-width: 960px) {
  .tempo-iso-time {
    font-size: 0.82rem;
  }
  .tempo-tz-select {
    font-size: 0.72rem;
    padding: 3px 24px 3px 8px;
  }
}

.tempo-carousel-container {
  overflow: hidden;
  padding: 60px 24px;
  max-width: 1152px;
  margin: 0 auto;
  position: relative;
}

.tempo-carousel-controls {
  position: absolute;
  top: 24px;
  right: 24px;
  z-index: 10;
}

.tempo-swipe-hint {
  position: absolute;
  top: 24px;
  left: 24px;
  z-index: 10;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--vp-c-brand-1);
  background: color-mix(in srgb, var(--vp-c-bg-soft) 88%, transparent);
  border: 1px solid var(--vp-c-border);
  border-radius: 999px;
  padding: 6px 10px;
  backdrop-filter: blur(4px);
}

.tempo-carousel-toggle {
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-border);
  border-radius: 50%;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 1.2rem;
  transition: all 0.2s;
}

.tempo-carousel-toggle:hover {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-bg-mute);
}

.tempo-carousel-track {
  display: flex;
  width: calc((var(--carousel-count) / 3) * 100%);
  touch-action: pan-y;
  user-select: none;
  cursor: grab;
}

.tempo-carousel-track.is-dragging {
  cursor: grabbing;
}

.tempo-carousel-track.is-dragging .tempo-feature-content {
  border-color: color-mix(in srgb, var(--vp-c-brand-1) 40%, var(--vp-c-border));
}

.tempo-feature-card {
  flex: 0 0 calc(100% / var(--carousel-count));
  padding: 12px;
  box-sizing: border-box;
}

.tempo-feature-content {
  padding: 24px;
  height: 100%;
  background-color: var(--vp-c-bg-soft);
  border-radius: 12px;
  border: 1px solid var(--vp-c-border);
  transition: all 0.3s ease;
  cursor: default;
  position: relative;
}

.tempo-feature-content:hover {
  border-color: var(--vp-c-brand-1);
  transform: translateY(-4px);
  background-color: var(--vp-c-bg-mute);
}

.tempo-feature-icon { font-size: 2rem; margin-bottom: 12px; }
.tempo-feature-title { font-size: 1.1rem; font-weight: 700; margin-bottom: 8px; color: var(--vp-c-brand-1); font-family: ui-monospace, monospace; }
.tempo-feature-details { font-size: 0.9rem; line-height: 1.5; color: var(--vp-c-text-2); }

@media (max-width: 768px) {
  .tempo-carousel-track { width: calc(var(--carousel-count) * 100%); }
  .tempo-feature-card { flex: 0 0 calc(100% / var(--carousel-count)); }
}
.tempo-status-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
  margin-top: 8px;
  max-width: 100%;
  min-width: 0;
}

.tempo-ticker-status {
  flex-shrink: 0;
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  font-weight: 700;
  transition: all 0.3s ease;
  cursor: pointer;
  border: 1px solid transparent;
  background: none;
  line-height: 1;
}

.tempo-ticker-status:hover {
  filter: brightness(1.1);
}

.tempo-ticker-status.is-active {
  background: rgba(37, 99, 235, 0.1);
  color: #3b82f6;
  border: 1px solid rgba(59, 130, 246, 0.2);
  animation: tempo-pulse 2s infinite;
}

.tempo-ticker-status.is-resuming {
  background: rgba(245, 158, 11, 0.1);
  color: #f59e0b;
  border: 1px solid rgba(245, 158, 11, 0.2);
}

.tempo-ticker-status.is-standby {
  background: rgba(113, 113, 122, 0.1);
  color: #71717a;
  border: 1px solid rgba(113, 113, 122, 0.2);
}

.tempo-ticker-status.is-paused {
  background: rgba(52, 152, 219, 0.15);
  color: #3498db;
  border: 1px solid rgba(52, 152, 219, 0.3);
  animation: tempo-pulse 3s infinite ease-in-out;
}

.tempo-ticker-status.is-paused:hover {
  background: rgba(52, 152, 219, 0.25);
  color: var(--vp-c-brand-1);
}

@keyframes tempo-pulse {
  0% { opacity: 1; }
  50% { opacity: 0.7; }
  100% { opacity: 1; }
}

.tempo-clock-mini {
  transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

.tempo-clock-mini:has(.is-standby) .tempo-clock-svg,
.tempo-clock-mini:has(.is-paused) .tempo-clock-svg {
  filter: grayscale(0.2) opacity(0.4);
}

.tempo-clock-mini:has(.is-standby) .tempo-iso-time,
.tempo-clock-mini:has(.is-paused) .tempo-iso-time {
  opacity: 0.5;
}

.tempo-clock-mini:has(.is-paused) .tempo-tz-select {
  opacity: 0.8;
  cursor: pointer;
}

.tempo-clock-mini:has(.is-standby) .tempo-tz-select {
  opacity: 0.5;
  pointer-events: none;
}
</style>
