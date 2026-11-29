<div class="plugin-eyebrow">
  <a href="./index.html">← @tempo-kit/plugin-cultural</a>
</div>

<br>

# Western & Eastern Zodiac Terms

`@tempo-kit/plugin-cultural` ships two tree-shakeable zodiac Terms that integrate directly with Tempo's shorthand navigation, formatting tokens, and `.span` progress windows.

---

## Western Tropical Zodiac (`ZodiacTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/zodiac`
- **Keys & Aliases**: `t.term.zdc`, `t.term.sunSign`, `t.term.starSign` (shorthand key) · `t.term.zodiac` (full `WesternZodiacScope`)
- **Static Discovery**: `ZODIAC_KEYS` (frozen 12-sign array: `'Aries'` → `'Pisces'`)

```typescript
import { Tempo } from 'tempo-kit';
import { ZodiacTerm } from '@tempo-kit/plugin-cultural/zodiac';

Tempo.use(ZodiacTerm);

const t = new Tempo('2026-04-05T12:00:00Z');
console.log(t.term.zdc);                             // 'Aries'
console.log(t.term.zodiac.symbol);                   // 'Ram'
console.log(t.term.zodiac.emoji);                    // '♈'
console.log(t.format('{#zdc.emoji} {#zdc}'));        // '♈ Aries'
console.log(t.set('#zdc.>taurus').format('{yyyy}-{mm}-{dd}')); // '2026-04-20'
```

### `WesternZodiacScope` Properties

| Property | Type | Description |
| :--- | :--- | :--- |
| `key` | `WesternZodiacKey` | Canonical English sign name (`'Aries'` .. `'Pisces'`). |
| `symbol` | `string` | Traditional symbol name (e.g. `'Ram'`, `'Bull'`, `'Scales'`). |
| `emoji` | `string` | Unicode zodiac symbol (e.g. `'♈'`). |
| `trait` | `string` | Concise traditional personality summary. |
| `keys` | `readonly WesternZodiacKey[]` | Frozen reference to `ZODIAC_KEYS`. |
| `span` | `TermSpan` | Closed `[start, end)` span for the active sign window. |

---

## East Asian Sexagenary Zodiac (`EasternTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/eastern`
- **Keys & Aliases**: `t.term.sign`, `t.term.lunarSign`, `t.term.eastern` (shorthand key) · `t.term.shengxiao` (full `EasternZodiacScope`)
- **Static Discovery**: `EASTERN_ANIMAL_KEYS` (frozen 16-entry array covering all regional variants)

> [!NOTE]
> `EasternTerm` derives its animal, element, Yin/Yang polarity, and `.span` boundaries (`{yyyy}-01-01` → next year's `01-01`) from the **Gregorian calendar year** (`t.yy`), rather than the lunisolar New Year boundary. Dates in January or early February prior to Lunar New Year resolve to that Gregorian year's sign.

### Regional Variants (`cn`, `jp`, `kr`, `vn`)

When a Tempo instance is configured with a regional locale (`zh-*`, `ja-*`, `ko-*`, `vi-*`), `t.term.sign` and `t.term.shengxiao.emoji` adapt automatically:

| Canonical (`cn`) | Japan (`ja-*`) | Korea (`ko-*`) | Vietnam (`vi-*`) |
| :--- | :--- | :--- | :--- |
| `Ox` (`🐂`) | `Ox` (`🐂`) | `Ox` (`🐂`) | **`Water Buffalo`** (`🐃`) |
| `Rabbit` (`🐇`) | `Rabbit` (`🐇`) | `Rabbit` (`🐇`) | **`Cat`** (`🐈`) |
| `Goat` (`🐐`) | **`Sheep`** (`🐑`) | **`Sheep`** (`🐑`) | `Goat` (`🐐`) |
| `Pig` (`🐖`) | **`Wild Boar`** (`🐗`) | `Pig` (`🐖`) | `Pig` (`🐖`) |

```typescript
import { Tempo } from 'tempo-kit';
import { EasternTerm } from '@tempo-kit/plugin-cultural/eastern';

Tempo.use(EasternTerm);

const t = new Tempo('2026-06-01T12:00:00Z');
console.log(t.term.sign);                  // 'Horse'
console.log(t.term.shengxiao.element);     // 'Fire'
console.log(t.term.shengxiao.yinYang);     // 'Yang'

const vn = new Tempo('2023-05-01T12:00:00Z', { locale: 'vi-VN' });
console.log(vn.term.sign, vn.term.shengxiao.emoji); // 'Cat 🐈'
```
