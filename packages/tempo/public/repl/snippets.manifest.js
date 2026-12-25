/**
 * AUTO-GENERATED ASSET — DO NOT EDIT DIRECTLY.
 * Source: packages/tempo/.vitepress/theme/data/snippets.manifest.js
 * Synchronized by: node bin/build-catalog.mjs
 */
/**
 * Tempo Central Snippets & REPL Presets
 * Single Source of Truth for documentation live REPLs and the playground.
 *
 * @typedef {Object} SnippetPreset
 * @property {string} label - Display label for preset dropdown menus
 * @property {string} code - Executable JavaScript snippet code
 * @property {boolean} [autoRun] - Set false to disable auto-running on keypress (e.g. AI token quota conservation)
 * @property {string} [plugin] - Plugin package this preset demonstrates (omit for core, non-plugin presets)
 */

/** @type {Record<string, SnippetPreset>} */
export const SNIPPETS = {
	// ── 1. Core & Non-Plugin Features (Cookbook & Foundations) ───────────────
	quickstart: {
		label: 'Preset: Quick Start (Core)',
		code: `// ⚡ Quick Start with Tempo
const t = new Tempo('now');

console.log('ISO 8601 String:', t.iso);
console.log('Formatted:', t.format('{wkd}, {mon} {dd:ord}, {yyyy} at {h12}:{mi} [{tz}]'));
console.log('Days until next Friday:', t.until('next Friday').format());

// Return value displays in the top Result card:
return t.format('{yyyy}-{mmm}-{dd}');`,
	},

	weekend: {
		label: 'Preset: Weekend Check (Cookbook)',
		code: `// 🗓️ Locale-Aware Weekend Checking (from Tempo Cookbook)
const today = new Tempo();
console.log('Today:', today.format('{www}, {dd} {mon}'));

// 1. Built-in predicates for the current locale
console.log('Is weekend (default)?', today.is.weekend());
console.log('Is weekday (default)?', today.is.weekday());

// 2. Regional comparison on a Friday (2026-12-04)
const us = new Tempo('2026-12-04', { locale: 'en-US' }); // Sat/Sun [6, 7]
const sa = new Tempo('2026-12-04', { locale: 'ar-SA' }); // Fri/Sat [5, 6]

console.log('en-US Friday -> weekend?', us.is.weekend(), '| weekday?', us.is.weekday());
console.log('ar-SA Friday -> weekend?', sa.is.weekend(), '| weekday?', sa.is.weekday());

return \`Today (\${today.format('{www}')}): weekend = \${today.is.weekend()}\`;`,
	},

	quarters: {
		label: 'Preset: Calendar Quarters & Math (Core)',
		code: `// 📅 Calendar Quarters and Tempo Math
const t = new Tempo('2026-02-15');

console.log('Quarter Key:', t.term.qtr); // "Q1"
console.log('Quarter Label:', t.term.quarter.label); // "First Quarter"
console.log('Quarter Start:', t.term.quarter.span.start.format('{yyyy}-{mm}-{dd}'));
console.log('Quarter End:', t.term.quarter.span.end.format('{yyyy}-{mm}-{dd}'));

// Chainable Semantic Term Mutation:
const nextQtr = t.add({ '#quarter': 1 });
console.log('Next Quarter (Key):', nextQtr.term.qtr); // "Q2"
console.log('Next Quarter (Label):', nextQtr.term.quarter.label); // "Second Quarter"

return nextQtr.format('Next quarter: {#quarter}');`,
	},

	seasons: {
		label: 'Preset: Seasons & Lunar Phases (Celestial)',
		plugin: 'celestial',
		code: `// 🌍 Hemispheric Seasons & Lunar Phases
// Tempo terms are hemisphere-aware based on geo coordinates or sphere setting:
const sydney = new Tempo('2026-07-01', { sphere: 'south' });
const london = new Tempo('2026-07-01', { sphere: 'north' });

console.log('Sydney in July:', sydney.term.szn); // "Winter"
console.log('London in July:', london.term.szn); // "Summer"

// Celestial Plugin (Lunar Phase):
const now = new Tempo();
console.log('Moon Phase:', now.term.lunar.phase, now.term.lunar.emoji);
console.log('Illumination:', (now.term.lunar.illumination * 100).toFixed(1) + '%');

return \`Current Lunar Phase: \${now.term.lunar.phase}\`;`,
	},

	// ── 2. Official Plugins & Ecosystem Extensions ───────────────────────────
	spatial: {
		label: 'Preset: Spatial & Navigation (GIS, Haversine, Transit)',
		plugin: 'spatial',
		code: `// 🧭 Great-Circle Navigation & Spatial Geofencing (@tempo-kit/plugin-spatial)
const { SpatialPlugin } = await import('@tempo-kit/plugin-spatial');
Tempo.use(SpatialPlugin);

const sydney = { lat: -33.8688, lng: 151.2093 };
const london = { lat: 51.5074, lng: -0.1278 };

// 1. Haversine Distance & Initial Bearing
const distKm = Tempo.spatial.distance(sydney, london, 'km');
const heading = Tempo.spatial.bearing(sydney, london);
console.log('Distance Sydney -> London:', distKm.toFixed(1), 'km');
console.log('Compass Heading:', heading.toFixed(1) + '°');

// 2. Geographic Midpoint
const mid = Tempo.spatial.midpoint(sydney, london);
console.log('Great-Circle Midpoint:', \`\${mid.latitude.toFixed(2)}°, \${mid.longitude.toFixed(2)}° (\${mid.sphere})\`);

// 3. Impossible Travel Anomaly Detection
const loginSydney = new Tempo('2026-03-31T08:00:00Z', { geo: sydney });
const loginLondon = new Tempo('2026-03-31T09:30:00Z', { geo: london }); // 1.5h later
const speed = loginSydney.spatialVelocity(loginLondon);
const isAnomaly = Tempo.spatial.isImpossibleTravel(loginSydney, loginLondon);

console.log('Transit Velocity:', speed.toFixed(1), 'km/h');
console.log('Impossible Travel Alert?', isAnomaly);

return \`Sydney -> London: \${distKm.toFixed(0)} km (Midpoint: \${mid.latitude.toFixed(1)}°, \${mid.longitude.toFixed(1)}°)\`;`,
	},

	geo: {
		label: 'Preset: Live Geolocation & Providers (Geo)',
		plugin: 'geo',
		code: `// 🌍 Live Geolocation, TimeZone & Subdivision Resolution (@tempo-kit/plugin-geo)
// Note: In browser sandbox, resolves browser GPS or IP-based coordinates

// 1. Live lookup with reverse geocoding
const lookup = await Tempo.geo.lookup({ reverse: true });
console.log('Detected:', lookup.city ?? 'Local City', lookup.subdivision ?? '', lookup.country ?? 'Local Country');
console.log('Coordinates:', lookup.lat, lookup.lng, '| TimeZone:', lookup.timezone ?? 'default');

// 2. Explicit coordinates auto-resolve timezone, subdivision & sphere via geoLocate()
const nyc = await new Tempo('2026-06-21T12:00:00Z').geoLocate({ lat: 40.7128, lng: -74.006 });
console.log('NYC TimeZone:', nyc.tz, '| Subdivision:', nyc.geo.subdivision, '| Sphere:', nyc.geo.sphere);
console.log('NYC Local Time:', nyc.format('{www}, {dd} {mmm} {yyyy} {hh}:{mi} {tz}'));

// 3. Reverse geocode coordinates directly (includes city, subdivision, country & timezone)
const sydney = await Tempo.geo.reverse({ lat: -33.8688, lng: 151.2093 });
console.log('Sydney:', sydney.city, '| Subdivision:', sydney.subdivision, '| Country:', sydney.country, '| TZ:', sydney.timezone);

// 4. Open-ocean coordinates fall back to inverted-sign Etc/GMT±N
const pacific = await Tempo.geo.reverse({ lat: 0, lng: 150.04 });
console.log('Open Pacific TZ fallback:', pacific.timezone);

return \`NYC: \${nyc.tz} (\${nyc.geo.subdivision}) | Sydney: \${sydney.subdivision} | Ocean: \${pacific.timezone}\`;`,
	},

	holidays: {
		label: 'Preset: Regional Public Holidays & SLA Business Days',
		plugin: 'holidays',
		code: `// 🏖️ Regional Public Holidays & SLA Business Days (@tempo-kit/plugin-holidays)
const { HolidaysPlugin } = await import('@tempo-kit/plugin-holidays');
Tempo.use(HolidaysPlugin);

// 1. Evaluate holiday by country or instance geo metadata
const christmas = new Tempo('2026-12-25', { geo: { country: 'US' } });
console.log('Is Christmas Day holiday in US?', christmas.holidays.isHoliday());
console.log('Holiday Name:', christmas.holidays.name);
console.log('Is Business Day?', christmas.holidays.isBusinessDay());

// 2. Next & previous business day arithmetic
const nextWorkDay = christmas.holidays.nextBusinessDay();
console.log('Next Business Day after Christmas:', nextWorkDay.format('{www}, {dd} {mon} {yyyy}'));

// 3. Add N working business days
const deadline = christmas.holidays.addBusinessDays(5);
console.log('5 Business Days later:', deadline.format('{www}, {dd} {mon} {yyyy}'));

// 4. SLA Working Hours calculation
const ticketOpened = new Tempo('2026-01-23 15:00:00', { geo: { country: 'AU' } });
const ticketResolved = new Tempo('2026-01-27 11:00:00', { geo: { country: 'AU' } });
const hours = ticketOpened.holidays.workingHoursUntil(ticketResolved);
console.log('SLA Working Hours (9am-5pm window):', hours, 'hours');

return \`Christmas: \${christmas.holidays.name} (Next work day: \${nextWorkDay.format('{www}, {dd} {mon}')})\`;`,
	},

	dialects: {
		label: 'Preset: Dialects (LDML, strftime, Oracle, .NET, MySQL, Sheet)',
		plugin: 'dialects',
		code: `// 🌐 External Dialect Formatting, Parsing & Transpilation
// Dynamic import of @tempo-kit/plugin-dialects
const { DialectsPlugin, DIALECT } = await import('@tempo-kit/plugin-dialects');
Tempo.use(DialectsPlugin);

const t = new Tempo('2026-10-24T15:30:45.123');

// 1. Format across external ecosystems
console.log('Luxon / LDML:', t.toFormat('dd LLL yyyy, HH:mm'));
console.log('POSIX strftime:', t.dialects.strftime('%Y-%m-%d %H:%M:%S'));
console.log('Oracle / SQL TO_CHAR:', t.dialects.oracle('YYYY-MM-DD HH24:MI:SS'));
console.log('.NET DateTime:', t.dialects.dotnet('yyyy-MM-dd HH:mm:ss.fff'));
console.log('MySQL DATE_FORMAT:', t.dialects.mysql('%Y-%m-%d %H:%i:%s'));
console.log('Excel / Sheets:', t.dialects.sheet('yyyy-mm-dd hh:mm:ss'));

// 2. Ingest & Explain legacy masks into native Tempo {token} syntax
const inspection = Tempo.dialects.explain('[Report for] MMMM Do, YYYY [at] hh:mm A', DIALECT.Moment);
console.log('Explained Moment -> Tempo IR:', inspection.pattern);

// 3. Export canonical Tempo templates to external dialect models
const sqlExport = Tempo.dialects.export('{yyyy}-{mm}-{dd} {hh}:{mi}:{ss}', DIALECT.Oracle);
console.log('Exported Tempo -> SQL TO_CHAR model:', sqlExport.pattern);
const sheetExport = Tempo.dialects.export('{yyyy}-{mm}-{dd} {hh}:{mi}:{ss}', DIALECT.Sheet);
console.log('Exported Tempo -> Spreadsheet mask:', sheetExport.pattern);

// 4. Universal Cross-Dialect Transpilation (.convert)
const posixToOracle = Tempo.dialects.convert('%Y-%m-%d %H:%M:%S', DIALECT.Strftime, DIALECT.Oracle);
console.log('Converted POSIX -> Oracle:', posixToOracle.pattern);

// 5. Multi-candidate fallback parser
const parsed = Tempo.fromFormats('24/10/2026 15:30', [
	'yyyy-MM-dd HH:mm',
	'dd/MM/yyyy HH:mm',
]);
console.log('Parsed multi-candidate ISO:', parsed.iso);

return \`Transpiled POSIX to Oracle: \${posixToOracle.pattern}\`;`,
	},

	celestial: {
		label: 'Preset: Celestial Solar & Lunar Ephemeris',
		plugin: 'celestial',
		code: `// 🌙 Celestial Solar & Lunar Ephemeris Demo (@tempo-kit/plugin-celestial)
const now = new Tempo();
console.log('Moon Phase:', now.term.lunar.phase);
console.log('Illumination:', (now.term.lunar.illumination * 100).toFixed(1) + '%');
console.log('Is Spring Tide?', now.term.tides.isSpringTide);

return \`Phase: \${now.term.lunar.phase} (\${(now.term.lunar.illumination * 100).toFixed(0)}% illuminated)\`;`,
	},

	astro: {
		label: 'Preset: Astronomical Seasons & Solstices',
		plugin: 'celestial',
		code: `// ☀️ Astronomical Seasons & Solstices Demo (@tempo-kit/plugin-celestial)
const sydney = new Tempo('2026-07-01', { sphere: 'south' });
const london = new Tempo('2026-07-01', { sphere: 'north' });

console.log('Sydney in July:', sydney.term.astro, '-> Season:', sydney.term.szn);
console.log('London in July:', london.term.astro, '-> Season:', london.term.szn);

const equinox = new Tempo('2026-03-20', { sphere: 'north' });
console.log('March 20 Equinox:', equinox.term.equinox);

return \`Sydney: \${sydney.term.szn} | London: \${london.term.szn}\`;`,
	},

	fiscal: {
		label: 'Preset: Fiscal Quarters & Tax Years (Terms)',
		plugin: '_terms',
		code: `// 💼 Fiscal Quarters and Tax Years (tempo-kit/terms)
const { FiscalTerm } = await import('tempo-kit/terms');
Tempo.use(FiscalTerm);

const t = new Tempo('2025-08-15', { pluginOptions: { fiscal: { country: 'AU' } } });
const fiscal = t.term.fiscal;
console.log('Fiscal Quarter:', t.term.fqtr); // 'FQ1'
console.log('Fiscal Year:', fiscal?.year); // 2026
console.log('Quarter Start:', fiscal?.span.start.format('{yyyy}-{mm}-{dd}')); // '2025-07-01'
console.log('Is Fiscal Year Start?', fiscal ? t.equals(fiscal.span.start, 'day') && fiscal.key === 'FQ1' : false); // false

return \`Fiscal \${t.term.fqtr} (FY\${fiscal?.year})\`;`,
	},

	snap: {
		label: 'Preset: Time Snapping & Quantization',
		plugin: 'snap',
		code: `// ⏱️ Time Snapping & Quantization Demo (@tempo-kit/plugin-snap)
const { SnapPlugin } = await import('@tempo-kit/plugin-snap');
Tempo.use(SnapPlugin);

const t = new Tempo('2026-06-01T14:08:23Z');
console.log('Original time:', t.format('{hh}:{mi}:{ss}'));

// Snap to nearest 15-minute block
const snapped15m = t.snap();
console.log('Snapped (15m):', snapped15m.format('{hh}:{mi}:{ss}'));

// Snap to 1-hour interval upward
const snapHourUp = t.snap({ hh: 1, direction: 'up' });
console.log('Snapped Up (1h):', snapHourUp.format('{hh}:{mi}:{ss}'));

return \`Snapped to \${snapped15m.format('{hh}:{mi}')}\`;`,
	},

	batch: {
		label: 'Preset: Parallel Bulk Mutation',
		plugin: 'batch',
		code: `// ⚡ Parallel Bulk Mutation Demo (@tempo-kit/plugin-batch)
// Note: @tempo-kit/plugin-batch uses Node.js worker_threads for multi-threaded processing.
const timestamps = [1700000000000, 1700086400000, 1700172800000];
console.log('Original timestamps count:', timestamps.length);

let mutated;
const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);

if (isNode) {
  const { BatchPlugin } = await import('@tempo-kit/plugin-batch');
  Tempo.use(BatchPlugin);
  mutated = await Tempo.batch(timestamps, '+1w');
} else {
  console.info('Running browser fallback (BatchPlugin worker_threads requires Node.js).');
  mutated = timestamps.map(ts => new Tempo(ts).add({ weeks: 1 }).epoch.ms);
}

console.log('Mutated +1 week timestamps:', mutated);
return \`Batch processed \${mutated.length} timestamps successfully!\`;`,
	},

	sync: {
		label: 'Preset: Cross-Thread Time Sync',
		plugin: 'sync',
		code: `// 🔄 Cross-Thread Time Sync Demo (@tempo-kit/plugin-sync)
const { SyncPlugin } = await import('@tempo-kit/plugin-sync');
Tempo.use(SyncPlugin);

// SharedArrayBuffer requires Cross-Origin Isolation (COOP/COEP) in browsers:
// Cross-Origin-Opener-Policy: same-origin
// Cross-Origin-Embedder-Policy: require-corp
if (typeof SharedArrayBuffer === 'undefined') {
  console.warn('SharedArrayBuffer is unavailable in this environment.');
  console.info('To enable in browsers, serve with COOP/COEP cross-origin isolation headers.');
  return 'SharedArrayBuffer unavailable (requires cross-origin isolation or Node.js)';
}

Tempo.sync.startClock({ interval: 1 });
try {
  const buffer = Tempo.sync.getBuffer();
  console.log('Clock buffer byte length:', buffer.byteLength);

  const nowMs = Tempo.sync.now(buffer);
  console.log('High-precision current epoch ms:', nowMs);

  return \`Sync read successful (Epoch: \${nowMs})\`;
} finally {
  Tempo.sync.stopClock();
}`,
	},

	ntp: {
		label: 'Preset: Network Time Sync & Drift (NTP)',
		plugin: 'ntp',
		code: `// 🌐 Network Time Sync & Drift Calibration (@tempo-kit/plugin-ntp)
const { NtpPlugin } = await import('@tempo-kit/plugin-ntp');
Tempo.use(NtpPlugin);

console.log('Calibrating clock with remote time source...');
const sample = await Tempo.ntp.sync('https://worldtimeapi.org/api/timezone/Etc/UTC');

console.log('Sync Result: Offset', sample.offsetMs, 'ms (Uncertainty: ±' + sample.uncertaintyMs + 'ms, Samples: ' + sample.sampleCount + ')');
console.log('Calibrated Tempo:', Tempo.ntp.now().format('{yyyy}-{mm}-{dd} {hh}:{mi}:{ss}.{ms}'));

return \`Calibrated! Offset: \${Tempo.ntp.offset}ms | Local: \${new Tempo().format('{hh}:{mi}:{ss}.{ms}')} vs NTP: \${Tempo.ntp.now().format('{hh}:{mi}:{ss}.{ms}')}\`;`,
	},

	ticker: {
		label: 'Preset: Continuous Temporal Ticker',
		plugin: 'ticker',
		code: `// ⏰ Continuous Temporal Ticker Demo (@tempo-kit/plugin-ticker)
const { TickerPlugin } = await import('@tempo-kit/plugin-ticker');
Tempo.use(TickerPlugin);

console.log('Starting 1-second cadence ticker...');
let count = 0;
await new Promise((resolve) => {
  Tempo.ticker({ seconds: 1 }, (t, stop) => {
    count++;
    console.log(\`Tick #\${count}:\`, t.format('{hh}:{mi}:{ss}'));
    if (count >= 3) {
      console.log('Ticker stopped after 3 ticks.');
      stop();
      resolve();
    }
  });
});

return 'Ticker completed (3 ticks).';`,
	},

	dynamic: {
		label: 'Preset: Dynamic Plugin (ESM import)',
		plugin: 'ticker',
		code: `// 📦 Dynamic Plugin Loading via native ESM
console.log('Dynamically importing @tempo-kit/plugin-ticker...');
const { TickerPlugin } = await import('@tempo-kit/plugin-ticker');

// Register the dynamically imported plugin
Tempo.use(TickerPlugin);

console.log('TickerPlugin loaded and active!');
return 'Dynamic import successful!';`,
	},

	ai: {
		label: 'Preset: AI Semantic Parsing & Scheduling',
		plugin: 'ai',
		autoRun: false,
		code: `// 🤖 AI Semantic Parsing & Scheduling (@tempo-kit/plugin-ai)
const { AiPlugin } = await import('@tempo-kit/plugin-ai');
Tempo.use(AiPlugin);

// 1. Configure provider (Trial 'tempo' sandbox or BYOK: 'gemini', 'openai', 'groq')
await Tempo.ai.init({ provider: 'tempo', debug: true });

// 2. Parse complex cultural/relative calendar expression
// Note: { force: true } bypasses cached entries for live LLM reasoning
const t = await Tempo.ai.parse("The Friday before Melbourne Cup next year", { force: true });

console.log('📅 Parsed:   ', t.format('{www}, {yyyy}-{mmm}-{dd}'));
console.log('🧠 Reasoning:', t.ai?.reasoning);
console.log('🎯 Provider: ', t.ai?.provider, \`(confidence: \${t.ai?.confidence})\`);

if (t.ai?.limits?.remainingRequests !== undefined) {
  const resetStr = t.ai.limits.resetAt ? t.ai.limits.resetAt.format('{hh}:{mi}:{ss}') : 'in 1h';
  console.log('⏱️ Quota:    ', \`\${t.ai.limits.remainingRequests} req remaining (resets at \${resetStr})\`);
}

return t.iso;`,
	},

	roman: {
		label: 'Preset: Classical Roman Calendar & Fasti',
		plugin: 'roman',
		code: `// 🏛️ Classical Roman Calendar, Parsing & Consuls (@tempo-kit/plugin-roman)
const { RomanPlugin } = await import('@tempo-kit/plugin-roman/consuls');
Tempo.use(RomanPlugin);

// 1. Classical Date Formatting & Declensions
const today = new Tempo('2026-10-16');
console.log('Today (Latin):', today.format('{roman:classical}')); // "ante diem XVII Kalendas Novembres"
console.log('Abbreviated:  ', today.format('{roman:short}'));     // "a.d. XVII Kal. Nov."
console.log('Year AUC:     ', today.format('{roman:auc}'));       // "AUC MMDCCLXXIX"

// 2. The Ides of March (44 BCE = -43)
const ides44 = new Tempo('-000043-03-15');
console.log('Ides of March:', ides44.format('{roman:classical}')); // "Idibus Martiis"
console.log('Presiding Consuls:', ides44.consuls);                 // "C. Julio Caesare V, M. Antonio coss."

// 3. Classical Latin Expression Parser (Phase 3)
const parsed = Tempo.roman.parse('a.d. IV Id. Mart. 710 AUC');
console.log('Parsed expression:', parsed.format('{yyyy}-{mm}-{dd}')); // "-000043-03-12"

// 4. Consular Fasti Search (509 BCE–541 CE)
const ciceroEntries = Tempo.roman.findConsuls('Cicero');
console.log('Cicero Consulship:', ciceroEntries[0]?.formatted);

// 5. Parse date by consular pair
const byConsuls = Tempo.roman.parse('Idibus Martiis Cicerone coss.');
console.log('Consular Date:', byConsuls.format('{yyyy}-{mm}-{dd}')); // "-000062-03-15" (63 BCE)

return \`Today: \${today.format('{roman:classical}')} (\${today.auc} AUC)\`;`,
	},

	signals: {
		label: 'Preset: Reactive Signals (Relative Time & Intervals)',
		plugin: 'signals',
		code: `// ⚡ Reactive TC39 Signals (@tempo-kit/plugin-signals)
const {
  SignalsPlugin,
  localeSignal,
  toRelativeSignal,
  intervalSignal,
} = await import('@tempo-kit/plugin-signals');
Tempo.use(SignalsPlugin);

// 1. Reactive Global Locale Signal (tracks Tempo.init updates)
const locale = localeSignal();
console.log('Initial Locale:', locale.get());

// 2. Adaptive Boundary-Scheduled Relative Time Signal
const meeting = new Tempo().add({ minutes: 5 });
const relative = meeting.toRelativeSignal({ style: 'long' });
console.log('Relative Time:', relative.get());

// 3. Interval State Signal (isCurrent, isPast, isFuture, progress)
const sprint = new Tempo.Interval(
  new Tempo().subtract({ hours: 1 }),
  new Tempo().add({ hours: 3 }),
);
const state = sprint.toSignal({ progressInterval: false });
console.log('Interval State:', {
  isCurrent: state.isCurrent.get(),
  isPast: state.isPast.get(),
  isFuture: state.isFuture.get(),
  progress: Number(state.progress.get().toFixed(2)),
});

// 4. Deterministic Cleanup
relative.dispose();
state.dispose();
Tempo.signals.dispose();

return relative.get();`,
	},

	cultural: {
		label: 'Preset: Cultural Calendars (Zodiac, Nengō, Hijri, Hebrew, Jieqi, Liturgy)',
		plugin: 'cultural',
		code: `// 🏮 Cultural & Traditional Calendar Terms (@tempo-kit/plugin-cultural)
const { CulturalPlugin } = await import('@tempo-kit/plugin-cultural');
Tempo.use(CulturalPlugin);

const t = new Tempo('2026-04-05T12:00:00Z');

// 1. Western & Eastern Zodiacs
console.log('Western Zodiac:', t.term.zodiac.emoji, t.term.zdc);
console.log('Eastern Zodiac:', t.term.shengxiao.emoji, t.term.shengxiao.element, t.term.sign);

// 2. Japanese Imperial Era (Nengō / Wareki)
console.log('Japanese Era:', t.term.nengo, '->', t.term.era.formatted, '(' + t.term.era.code + t.term.era.eraYear + ')');

// 3. Islamic Hijri & Hebrew Lunisolar Calendars
console.log('Hijri Month:', t.term.hijri, t.term.islamic.year, '(' + t.term.islamic.arabic + ')');
console.log('Hebrew Month:', t.term.hebrew, t.term.hebrewMonth.year, '(' + t.term.hebrewMonth.hebrew + ')');

// 4. Solar Terms, Liturgical Year, Quarter Days & Generations
console.log('Solar Term (Jiéqì):', t.term.jieqi, '(' + t.term.solarTerm.variants.cn.name + ', ' + t.term.solarTerm.english + ')');
console.log('Liturgical Season:', t.term.liturgy, '(Year ' + t.term.liturgical.liturgicalYear + ', ' + t.term.liturgical.color + ')');
console.log('Quarter Day Period:', t.term.qday, '(' + t.term.quarterDay.dateLabel + ')');
console.log('Generation Cohort:', t.term.gen, '(open-ended end:', t.term.generation.span.end + ')');

return t.format('{#zdc.emoji} {#zdc} • {#nengo.formatted} • {#jieqi} • {#liturgy}');`,
	},
};

export default SNIPPETS;
