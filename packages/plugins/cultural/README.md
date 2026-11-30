![Tempo Plugin](https://raw.githubusercontent.com/magmacomputing/magma/main/packages/tempo/public/plugin-logo.svg)

# @tempo-kit/plugin-cultural

<p align="center">
  <a href="https://www.npmjs.com/package/@tempo-kit/plugin-cultural"><img src="https://img.shields.io/npm/v/@tempo-kit/plugin-cultural?style=flat-square" alt="npm version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.npmjs.com/package/tempo-kit"><img src="https://img.shields.io/npm/dependency-version/@tempo-kit/plugin-cultural/peer/tempo-kit?style=flat-square" alt="npm peer dependency version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.npmjs.com/package/@tempo-kit/plugin-cultural"><img src="https://img.shields.io/npm/l/@tempo-kit/plugin-cultural?style=flat-square" alt="License" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-Ready-blue?logo=typescript&style=flat-square" alt="TypeScript Ready" style="display: inline-block; margin: 0 4px;"></a> <a href="https://magmacomputing.github.io/magma/doc/9-plugins/cultural.index.html"><img src="https://img.shields.io/badge/Docs-VitePress-brightgreen?logo=vitepress&style=flat-square" alt="Documentation" style="display: inline-block; margin: 0 4px;"></a>
</p>

Traditional and cultural calendar Terms for [`tempo-kit`](https://www.npmjs.com/package/tempo-kit): **Western Tropical Zodiac** (`ZodiacTerm`), **East Asian Sexagenary Zodiac** (`EasternTerm`), **Japanese Imperial Eras** (`NengoTerm`), **Islamic Hijri** (`HijriTerm`), **Hebrew Lunisolar** (`HebrewTerm`), **East Asian 24 Solar Terms** (`JieqiTerm`), **Western Liturgical Seasons** (`LiturgicalTerm`), **Quarter Days** (`QuarterDaysTerm`), and **Demographic Generations** (`GenerationTerm`).

> **Note (`EasternTerm` Year Boundary):** `EasternTerm` resolves the zodiac animal, element, and `.span` boundaries (`{yyyy}-01-01` → next year's `01-01`) from the **Gregorian calendar year** (`t.yy`) rather than the lunisolar New Year date. For dates in January or early February before Lunar New Year, `EasternTerm` reflects the Gregorian year's sign rather than the preceding lunar year.

## Installation

```bash
npm install tempo-kit @tempo-kit/plugin-cultural
```

## Quick Start

```typescript
import { Tempo } from 'tempo-kit';
import { CulturalPlugin } from '@tempo-kit/plugin-cultural';

Tempo.use(CulturalPlugin);

const t = new Tempo('2026-04-05T12:00:00Z');
t.term.zdc;                 // 'Aries'
t.term.zodiac.emoji;        // '♈'
t.term.sign;                // 'Horse'
t.term.shengxiao.element;   // 'Fire'
t.term.era.formatted;       // '令和8年'
t.term.hijri;               // 'Shawwal'
t.term.hebrew;              // 'Nisan'
t.format('{#zdc.emoji} {#zdc} • {#nengo.formatted} • {#hijri} • {#hebrew}');
```

> ⚡ **[Try this live in the interactive Tempo Sandbox ↗](https://magmacomputing.github.io/magma/repl/index.html?plugin=cultural)**

Or import individual terms or auto-register via `./install`:

```typescript
import '@tempo-kit/plugin-cultural/install';
```

```typescript
import { Tempo } from 'tempo-kit/core';
import { ZodiacTerm } from '@tempo-kit/plugin-cultural/zodiac';
import { EasternTerm } from '@tempo-kit/plugin-cultural/eastern';
import { NengoTerm } from '@tempo-kit/plugin-cultural/nengo';
import { HijriTerm } from '@tempo-kit/plugin-cultural/hijri';
import { HebrewTerm } from '@tempo-kit/plugin-cultural/hebrew';

Tempo.use([ZodiacTerm, EasternTerm, NengoTerm, HijriTerm, HebrewTerm]);
```

## License

MIT
