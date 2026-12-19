import { Tempo } from '#tempo';
import { format } from '#tempo/format';

describe('Tempo.format() refinements', () => {
  const t = new Tempo('2024-05-20T10:00:00Z');

  it('should return a string for named numeric formats', () => {
    const yw = t.format('yearWeek');
    expect(typeof yw).toBe('string');
    expect(yw).toBe('202421');
  })

  it('should return a string for raw numeric patterns', () => {
    const val = t.format('{yyyy}{mm}{dd}');
    expect(typeof val).toBe('string');
    expect(val).toBe('20240520');
  })

  it('should return a string for formats with leading zeros (if not explicitly numeric)', () => {
    const dd = t.format('{dd}');
    expect(typeof dd).toBe('string');
    expect(dd).toBe('20');

    const t2 = new Tempo('2024-05-05');
    expect(t2.format('{dd}')).toBe('05');
    expect(typeof t2.format('{dd}')).toBe('string');
  })

  it('should handle yow for ISO year, woy for ISO week, and woy:cal for calendar week', () => {
    const t3 = new Tempo('2024-12-30');										// Monday, ISO Week 1 of 2025, Calendar Week 53 of 2024
    expect(t3.yow).toBe(2025);
    expect(t3.woy).toBe(1);
    expect(t3.format('{yow}{woy}')).toBe('202501');
    expect(t3.format('{yyyy}-{woy:cal}')).toBe('2024-53');
    expect(t3.format('{woy:cal}')).toBe('53');

    const tHebrew = new Tempo('2024-10-02');
    expect(tHebrew.format('{woy:cal}', { calendar: 'hebrew' })).toBe('55');
  })

  it('accepts an options object as the second argument to override configuration', () => {
    const t3 = new Tempo('2024-10-05T10:30:45', { locale: 'en-US' });
    // The default locale is en-US which outputs English. We override it to fr-FR here.
    expect(t3.format('{mon:locale}', { locale: 'fr-FR' })).toBe('octobre');
  })

  describe('auto-meridiem', () => {
    const tAM = new Tempo('2024-05-20T10:30:45');
    const tPM = new Tempo('2024-05-20T22:30:45');

    it('adds am/pm after {h12}', () => {
      expect(tAM.format('{h12}')).toBe('10am');
      expect(tPM.format('{h12}')).toBe('10pm');
    })

    it('adds am/pm after {mi} if it follow {h12}', () => {
      expect(tAM.format('{h12}:{mi}')).toBe('10:30am');
      expect(tPM.format('{h12}:{mi}')).toBe('10:30pm');
    })

    it('adds AM/PM after {mi} if {h12:upper} is used', () => {
      expect(tAM.format('{h12:upper}:{mi}')).toBe('10:30AM');
      expect(tPM.format('{h12:upper}:{mi}')).toBe('10:30PM');
    })

    it('adds am/pm after {mi} if {h12:lower} is used', () => {
      expect(tAM.format('{h12:lower}:{mi}')).toBe('10:30am');
      expect(tPM.format('{h12:lower}:{mi}')).toBe('10:30pm');
    })

    it('adds a.m./p.m. if {h12:dots} is used', () => {
      expect(tAM.format('{h12:dots}:{mi}')).toBe('10:30a.m.');
      expect(tPM.format('{h12:dots}:{mi}')).toBe('10:30p.m.');
    })

    it('adds A.M./P.M. if {h12:upper:dots} is used', () => {
      expect(tAM.format('{h12:upper:dots}:{mi}')).toBe('10:30A.M.');
      expect(tPM.format('{h12:upper:dots}:{mi}')).toBe('10:30P.M.');
    })

    it('injects a space if :space is used', () => {
      expect(tAM.format('{h12:space:dots}:{mi}')).toBe('10:30 a.m.');
      expect(tPM.format('{h12:space:dots}:{mi}')).toBe('10:30 p.m.');
      expect(tPM.format('{h12:space:upper:dots}:{mi}')).toBe('10:30 P.M.');
    })

    it('adds am/pm after {ss} if it follows {h12}', () => {
      expect(tAM.format('{h12}:{mi}:{ss}')).toBe('10:30:45am');
      expect(tPM.format('{h12}:{mi}:{ss}')).toBe('10:30:45pm');
    })

    it('adds am/pm after sub-seconds ({ms}, {us}, {ns}, {ff}) if it follows {h12}', () => {
      expect(tAM.format('{h12}:{mi}:{ss}.{ms}')).toBe('10:30:45.000am');
      expect(tPM.format('{h12}:{mi}:{ss}.{ff}')).toBe('10:30:45.000000000pm');
    })

    it('slices fractional seconds with precision modifiers on {ff:N}', () => {
      const tFrac = new Tempo('2026-10-24T15:30:45.789123456Z');
      expect(tFrac.format('{ss}.{ff:0}')).toBe('45.789123456');
      expect(tFrac.format('{ss}.{ff:1}')).toBe('45.7');
      expect(tFrac.format('{ss}.{ff:2}')).toBe('45.78');
      expect(tFrac.format('{ss}.{ff:3}')).toBe('45.789');
      expect(tFrac.format('{ss}.{ff:6}')).toBe('45.789123');
    })

    it('does not add am/pm if :raw modifier is used on {h12}', () => {
      expect(tAM.format('{h12:raw}:{mi}')).toBe('10:30');
      expect(tPM.format('{h12:raw}:{mi}')).toBe('10:30');
    })

    it('strips leading zeros from any numeric token when :raw is used', () => {
      const tPad = new Tempo('2024-05-09T03:05:07.042Z');
      expect(tPad.format('{mm:raw}')).toBe('5');
      expect(tPad.format('{dd:raw}')).toBe('9');
      expect(tPad.format('{hh:raw}')).toBe('3');
      expect(tPad.format('{mi:raw}')).toBe('5');
      expect(tPad.format('{ss:raw}')).toBe('7');
      expect(tPad.format('{ms:raw}')).toBe('42');
      expect(tPad.format('{h12:raw}')).toBe('3');
    })

    it('supports the {cal} token for calendar tracking', () => {
      expect(tAM.format('{cal}')).toBe('gregory');
    })

    it('does not add am/pm if {mer} is already present', () => {
      expect(tAM.format('{h12} {mer}')).toBe('10 am');
      expect(tPM.format('{h12} {mer}')).toBe('10 pm');
    })

    it('does not add am/pm if {mer:upper} is already present', () => {
      expect(tAM.format('{h12} {mer:upper}')).toBe('10 AM');
      expect(tPM.format('{h12} {mer:upper}')).toBe('10 PM');
    })

    it('formats explicitly with {mer:dots}', () => {
      expect(tAM.format('{h12} {mer:dots}')).toBe('10 a.m.');
      expect(tPM.format('{h12} {mer:dots}')).toBe('10 p.m.');
      expect(tAM.format('{h12} {mer:upper:dots}')).toBe('10 A.M.');
    })

    it('does not add am/pm for {hh} (24-hour)', () => {
      expect(tPM.format('{hh}:{mi}')).toBe('22:30');
    })

    it('handles non-time tokens in between', () => {
      expect(tAM.format('{h12} on {mon}')).toBe('10am on May');
    })
  })

  describe('manual-localize', () => {
    const t = new Tempo('2024-05-20T10:00:00Z', { locale: 'fr-FR' });

    it('should evaluate non-localized tokens normally', () => {
      expect(t.format('{yyyy}-{mm}-{dd}')).toBe('2024-05-20');
      expect(t.format('{hh}:{mi}')).toBe('10:00');
    })

    it('should localize native Intls when :locale is provided', () => {
      expect(t.format('{mon:locale}')).toBe('mai');        // instead of 'May'
      expect(t.format('{www:locale}')).toBe('lun.');       // instead of 'Mon'
      expect(t.format('{mon:locale:upper}')).toBe('MAI');  // casing correctly applied after localization
    })

    it('should localize Terms when :locale is provided', () => {
      expect(t.format('{#tod:locale}')).toBe('Milieu de la matinée');
      expect(t.format('{#timeOfDay:locale}')).toBe('Milieu de la matinée');
    })
  })

  describe('styling-modifiers', () => {
    const t = new Tempo('2024-05-20T10:00:00[America/New_York]', { locale: 'fr-FR' });

    it('should implicitly localize natively formatted tokens', () => {
      expect(t.format('{mon:short}')).toBe('mai'); // fr-FR short month
      expect(t.format('{mon:long}')).toBe('mai');  // fr-FR long month
      expect(t.format('{mon:long}')).toBe(t.format('{mon:locale}')); // Proves redundancy
      expect(t.format('{wkd:long}')).toBe('lundi'); // fr-FR long weekday
      expect(t.format('{wkd:long}')).toBe(t.format('{wkd:locale}'));
    })

    it('should resolve timezone styling correctly', () => {
      expect(t.format('{tz:short}')).toBe('UTC−4');
      expect(t.format('{tz:long}')).toBe('heure d’été de l’Est nord-américain');
      expect(t.format('{tz:offset}')).toBe('-04:00');
      expect(t.format('{tz:offset:short}')).toBe('-04');
      expect(t.format('{tz:offset:compact}')).toBe('-0400');
    })
  })

  describe('era-formatting', () => {
    it('supports the {era} token with BCE dates', () => {
      const bce = new Tempo('-000100-05-20T10:00:00Z');
      expect(bce.format('{era}')).toMatch(/BC|BCE/i);
    })

    it('supports the {era} token with CE dates', () => {
      const ce = new Tempo('2024-05-20T10:00:00Z');
      expect(ce.format('{era}')).toMatch(/AD|CE/i);
    })
  })

  describe('custom-format-tokens', () => {
    it('supports registering and evaluating custom tokens via configuration', () => {
      const t = new Tempo('2024-05-20', {
        registry: {
          tokens: {
            myCustomDay: (zdt: any) => String(zdt.day + 100)
          }
        }
      });
      expect(t.format('{myCustomDay}' as any)).toBe('120');

      // Fallback behavior for non-existent custom tokens
      expect(t.format('{nonExistent}' as any)).toBe('{nonExistent}');
    })
  })

  describe('numeric-padding-modifiers', () => {
    const tNum = new Tempo('2024-05-09T03:05:07.042000005Z');

    it('zero-fills numeric tokens to specified width', () => {
      expect(tNum.format('{dd:2}')).toBe('09');
      expect(tNum.format('{dd:3}')).toBe('009');
      expect(tNum.format('{dow:2}')).toBe('04');
      expect(tNum.format('{doy}')).toBe('130');
      expect(tNum.format('{doy:4}')).toBe('0130');
      expect(tNum.format('{ns:3}')).toBe('005');
      expect(tNum.format('{ns:6}')).toBe('000005');
      expect(tNum.format('{yy:4}')).toBe('0024');
    })

    it('leaves unpadded numbers untouched if width is already equal or smaller', () => {
      const tBig = new Tempo('2024-11-25T15:30:45');
      expect(tBig.format('{dd:2}')).toBe('25');
      expect(tBig.format('{dd:1}')).toBe('25');
    })

    it('works with custom registered tokens returning numeric values (including negative values)', () => {
      const tCust = new Tempo('2024-05-05', {
        registry: {
          tokens: {
            stepIndex: () => 7,
            negVal: () => -5
          }
        }
      });
      expect(tCust.format('{stepIndex:3}' as any)).toBe('007');
      expect(tCust.format('{negVal:3}' as any)).toBe('-05');
    })
  })

  describe('ordinal-modifiers', () => {
    it('supports :ord and :nth as aliases for ordinal formatting', () => {
      const t1 = new Tempo('2024-05-01');
      const t2 = new Tempo('2024-05-02');
      const t3 = new Tempo('2024-05-03');
      const t4 = new Tempo('2024-05-04');

      expect(t1.format('{dd:ord}')).toBe('1st');
      expect(t1.format('{dd:nth}')).toBe('1st');

      expect(t2.format('{dd:ord}')).toBe('2nd');
      expect(t2.format('{dd:nth}')).toBe('2nd');

      expect(t3.format('{dd:ord}')).toBe('3rd');
      expect(t3.format('{dd:nth}')).toBe('3rd');

      expect(t4.format('{dd:ord}')).toBe('4th');
      expect(t4.format('{dd:nth}')).toBe('4th');
    })
  })

  describe('roman-modifier', () => {
    it('supports :roman modifier for integer date and time tokens', () => {
      const dt = new Tempo('2026-10-24T15:30:45');
      expect(dt.format('{yyyy:roman}')).toBe('MMXXVI');
      expect(dt.format('{mm:roman}')).toBe('X');
      expect(dt.format('{mm:roman:lower}')).toBe('x');
      expect(dt.format('{dd:roman}')).toBe('XXIV');
      expect(dt.format('{woy:roman}')).toBe('XLIII');
      expect(dt.format('{dow:roman}')).toBe('VI');
    })

    it('falls back to original value when token is out of Roman range or non-integer', () => {
      const dtFuture = new Tempo('4050-10-24T15:30:45');
      expect(dtFuture.format('{yyyy:roman}')).toBe('4050');
      expect(dtFuture.format('{mon:long:roman}')).toBe('October');
    })
  })

  describe('numeric-width and slicing modifiers', () => {
    const dt = new Tempo('2026-10-05T09:07:03.789123456');

    it('supports positive numeric modifiers for minimum zero padding', () => {
      expect(dt.format('{yyyy:6}')).toBe('002026');
      expect(dt.format('{yy}')).toBe('26');
      expect(dt.format('{yy:long}')).toBe('2026');
      expect(dt.format('{dd:3}')).toBe('005');
      expect(dt.format('{mi:4}')).toBe('0007');
    })

    it('supports negative numeric modifiers for right-side tail slicing', () => {
      expect(dt.format('{yyyy:-3}')).toBe('026');
      expect(dt.format('{yyyy:-2}')).toBe('26');
      expect(dt.format('{yyyy:-1}')).toBe('6');

      expect(dt.format('{yow:-3}')).toBe('026');
      expect(dt.format('{yow:-2}')).toBe('26');
      expect(dt.format('{yow:short}')).toBe('26');
      expect(dt.format('{yow:-1}')).toBe('6');
    })

    it('preserves left-to-right fractional seconds precision slicing with {ff:N}', () => {
      expect(dt.format('{ff:3}')).toBe('789');
      expect(dt.format('{ff:6}')).toBe('789123');
    })

    it('supports :space padding modifier with default and explicit widths', () => {
      expect(dt.format('{dd:space}')).toBe(' 5');
      expect(dt.format('{dd:2:space}')).toBe(' 5');
      expect(dt.format('{h12:space}')).toBe(' 9 am');
      expect(dt.format('{h12:space:2}')).toBe(' 9 am');

      const dtSingleDoy = new Tempo('2026-01-05T04:00:00');
      expect(dtSingleDoy.format('{doy:space}')).toBe('  5');
      expect(dtSingleDoy.format('{doy:3:space}')).toBe('  5');
      expect(dtSingleDoy.format('{hh:space}')).toBe(' 4');
    })
  })

  describe('extended timezone offset modifiers', () => {
    const dtUtc = new Tempo('2026-10-05T09:07:03Z');
    const dtPos = new Tempo('2026-10-05T09:07:03+08:00');
    const dtNeg = new Tempo('2026-10-05T09:07:03-05:00');
    const dtHalf = new Tempo('2026-10-05T09:07:03+05:30');

    it('formats offset hours with sign via :hh and :hour', () => {
      expect(dtUtc.format('{tz:offset:hh}')).toBe('+00');
      expect(dtUtc.format('{tz:offset:hour}')).toBe('+00');
      expect(dtPos.format('{tz:offset:hh}')).toBe('+08');
      expect(dtPos.format('{tz:offset:hour}')).toBe('+08');
      expect(dtNeg.format('{tz:offset:hh}')).toBe('-05');
      expect(dtNeg.format('{tz:offset:hour}')).toBe('-05');
      expect(dtHalf.format('{tz:offset:hh}')).toBe('+05');
    })

    it('formats offset minutes without sign via :mi, :min, and :mm', () => {
      expect(dtUtc.format('{tz:offset:mi}')).toBe('00');
      expect(dtUtc.format('{tz:offset:min}')).toBe('00');
      expect(dtPos.format('{tz:offset:mi}')).toBe('00');
      expect(dtNeg.format('{tz:offset:mi}')).toBe('00');
      expect(dtHalf.format('{tz:offset:mi}')).toBe('30');
      expect(dtHalf.format('{tz:offset:min}')).toBe('30');
    })

    it('formats offset with seconds via :ss, :sec, and :second', () => {
      expect(dtUtc.format('{tz:offset:ss}')).toBe('+00:00:00');
      expect(dtUtc.format('{tz:offset:sec}')).toBe('+00:00:00');
      expect(dtPos.format('{tz:offset:ss}')).toBe('+08:00:00');
      expect(dtPos.format('{tz:offset:sec}')).toBe('+08:00:00');
      expect(dtPos.format('{tz:offset:compact:ss}')).toBe('+080000');
      expect(dtPos.format('{tz:offset:compact:sec}')).toBe('+080000');
      expect(dtPos.format('{tz:offset:ss:compact}')).toBe('+080000');
      expect(dtHalf.format('{tz:offset:ss}')).toBe('+05:30:00');
      expect(dtHalf.format('{tz:offset:compact:ss}')).toBe('+053000');
      expect(dtPos.format('{tz:offset:compact}')).toBe('+0800');
      expect(dtHalf.format('{tz:offset:compact}')).toBe('+0530');
      expect(dtPos.format('{time:compact}')).toBe('090703');
    })

    it('formats UTC Z indicator via canonical :utc and internal alias :z', () => {
      // Canonical :utc
      expect(dtUtc.format('{tz:offset:utc}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:compact:utc}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:short:utc}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:ss:utc}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:sec:utc}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:compact:ss:utc}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:compact:sec:utc}')).toBe('Z');

      expect(dtPos.format('{tz:offset:utc}')).toBe('+08:00');
      expect(dtPos.format('{tz:offset:compact:utc}')).toBe('+0800');
      expect(dtPos.format('{tz:offset:short:utc}')).toBe('+08');
      expect(dtPos.format('{tz:offset:ss:utc}')).toBe('+08:00:00');
      expect(dtPos.format('{tz:offset:sec:utc}')).toBe('+08:00:00');
      expect(dtPos.format('{tz:offset:compact:ss:utc}')).toBe('+080000');
      expect(dtPos.format('{tz:offset:compact:sec:utc}')).toBe('+080000');

      expect(dtHalf.format('{tz:offset:utc}')).toBe('+05:30');
      expect(dtHalf.format('{tz:offset:compact:utc}')).toBe('+0530');
      expect(dtHalf.format('{tz:offset:short:utc}')).toBe('+05:30');

      // Internal alias :z
      expect(dtUtc.format('{tz:offset:z}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:compact:z}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:short:z}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:ss:z}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:sec:z}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:compact:ss:z}')).toBe('Z');
      expect(dtUtc.format('{tz:offset:compact:sec:z}')).toBe('Z');

      expect(dtPos.format('{tz:offset:z}')).toBe('+08:00');
      expect(dtPos.format('{tz:offset:compact:z}')).toBe('+0800');
      expect(dtPos.format('{tz:offset:short:z}')).toBe('+08');
      expect(dtPos.format('{tz:offset:ss:z}')).toBe('+08:00:00');
      expect(dtPos.format('{tz:offset:sec:z}')).toBe('+08:00:00');
      expect(dtPos.format('{tz:offset:compact:ss:z}')).toBe('+080000');
      expect(dtPos.format('{tz:offset:compact:sec:z}')).toBe('+080000');

      expect(dtHalf.format('{tz:offset:z}')).toBe('+05:30');
      expect(dtHalf.format('{tz:offset:compact:z}')).toBe('+0530');
      expect(dtHalf.format('{tz:offset:short:z}')).toBe('+05:30');
    })
  })

  describe('Phase 4 specialized tokens, scoped modifiers & zero-indexing', () => {
    const tEpoch = new Tempo('1970-01-01T00:00:00Z');
    const tTarget = new Tempo('2026-10-17T15:30:45[Australia/Sydney]'); // Saturday, DOY 290
    const tSunday = new Tempo('2026-10-18T10:00:00[Australia/Sydney]'); // Sunday (dow 7 ISO, 0 in zero-index)
    const tMonday = new Tempo('2026-10-19T10:00:00[Australia/Sydney]'); // Monday (dow 1 ISO, 1 in zero-index)
    const tFebLeap = new Tempo('2024-02-15T00:00:00Z');
    const tFebNonLeap = new Tempo('2026-02-15T00:00:00Z');

    it('formats astronomical Julian day ({jj}) and provides .jj getter', () => {
      expect(tEpoch.format('{jj}')).toBe('2440588');
      expect(tEpoch.jj).toBe(2440588);

      expect(tTarget.format('{jj}')).toBe('2461331');
      expect(tTarget.jj).toBe(2461331);
    });

    it('formats days in month ({dim}) and days in year ({diy}) and provides .dim / .diy getters', () => {
      expect(tFebLeap.format('{dim}')).toBe('29');
      expect(tFebLeap.dim).toBe(29);
      expect(tFebLeap.format('{diy}')).toBe('366');
      expect(tFebLeap.diy).toBe(366);
      expect(tFebNonLeap.format('{dim}')).toBe('28');
      expect(tFebNonLeap.dim).toBe(28);
      expect(tFebNonLeap.format('{diy}')).toBe('365');
      expect(tFebNonLeap.diy).toBe(365);
      expect(tTarget.format('{dim}')).toBe('31');
      expect(tTarget.dim).toBe(31);
    });

    it('formats week of month ({woy:month}) and calendar week ({woy:cal})', () => {
      // October 1 is Day 1 -> Week 1 of month
      const tOct1 = new Tempo('2026-10-01T00:00:00');
      expect(tOct1.format('{woy:month}')).toBe('1');
      expect(tOct1.format('{woy:month:zero}')).toBe('0');

      // October 8 is Day 8 -> Week 2 of month
      const tOct8 = new Tempo('2026-10-08T00:00:00');
      expect(tOct8.format('{woy:month}')).toBe('2');

      // October 31 is Day 31 -> Week 5 of month
      const tOct31 = new Tempo('2026-10-31T00:00:00');
      expect(tOct31.format('{woy:month}')).toBe('5');

      // Jan 1 to Jan 7 is Week 1 of year (Jan 1 basis)
      const tJan1 = new Tempo('2026-01-01T00:00:00');
      expect(tJan1.format('{woy:cal}')).toBe('01');
      expect(tJan1.format('{woy:cal:raw}')).toBe('1');

      const tJan8 = new Tempo('2026-01-08T00:00:00');
      expect(tJan8.format('{woy:cal}')).toBe('02');
    });

    it('supports dimensional time scope modifiers (:day, :week)', () => {
      // 15:30:45 -> 15*3600 + 30*60 + 45 = 55845 seconds of day
      expect(tTarget.format('{ss:day}')).toBe('55845');
      expect(tTarget.format('{ss:day:5}')).toBe('55845');

      // 00:00:05 -> 5 seconds of day (padded with explicit width or space)
      const tMidnight5 = new Tempo('2026-10-17T00:00:05');
      expect(tMidnight5.format('{ss:day}')).toBe('5');
      expect(tMidnight5.format('{ss:day:5}')).toBe('00005');
      expect(tMidnight5.format('{ss:day:space}')).toBe('    5');

      // Minute of day: 15*60 + 30 = 930
      expect(tTarget.format('{mi:day}')).toBe('930');

      // Hour of week: Saturday (day 6 ISO, 5 days prior = 5 * 24 = 120 + 15 = 135)
      expect(tTarget.format('{hh:week}')).toBe('135');
    });

    it('supports scoped day of year via {dd:year}', () => {
      // DOY 290
      expect(tTarget.format('{dd:year}')).toBe('290');
      expect(tTarget.format('{dd:year:raw}')).toBe('290');
      expect(tTarget.format('{doy}')).toBe('290');

      const tJan2 = new Tempo('2026-01-02');
      expect(tJan2.format('{dd:year}')).toBe('002');
      expect(tJan2.format('{dd:year:raw}')).toBe('2');
      expect(tJan2.format('{dd:year:space}')).toBe('  2');
    });

    it('supports generalized zero-indexing via :zero and :0', () => {
      // Day of year zero-indexed: 290 -> 289
      expect(tTarget.format('{doy:zero}')).toBe('289');
      expect(tTarget.format('{doy:0}')).toBe('289');
      expect(tTarget.format('{dd:year:zero}')).toBe('289');
      expect(tTarget.format('{dd:year:0}')).toBe('289');

      const tJan1 = new Tempo('2026-01-01');
      expect(tJan1.format('{doy:zero}')).toBe('000');
      expect(tJan1.format('{doy:0}')).toBe('000');
      expect(tJan1.format('{doy:raw:0}')).toBe('0');
      expect(tJan1.format('{dd:year:raw:0}')).toBe('0');

      // Day of week zero-indexed (Sunday = 0, Monday = 1, Saturday = 6)
      expect(tSunday.format('{dow:zero}')).toBe('0');
      expect(tSunday.format('{dow:0}')).toBe('0');
      expect(tMonday.format('{dow:zero}')).toBe('1');
      expect(tMonday.format('{dow:0}')).toBe('1');
      expect(tTarget.format('{dow:zero}')).toBe('6'); // Saturday
      expect(tTarget.format('{dow:0}')).toBe('6');

      // Month zero-indexed: October (10) -> 09 / 9
      expect(tTarget.format('{mm:zero}')).toBe('09');
      expect(tTarget.format('{mm:0}')).toBe('09');
      expect(tTarget.format('{mm:raw:0}')).toBe('9');

      // Week of year zero-indexed
      expect(tTarget.format('{woy:zero}')).toBe('41');
      expect(tTarget.format('{woy:0}')).toBe('41');
    });
  })

  describe('automatic getter-to-format-token resolution', () => {
    it('automatically formats instance getters without explicit token cases (e.g. sphere, iso)', () => {
      const t = new Tempo('2026-10-24T12:00:00Z', { timeZone: 'Australia/Sydney' });
      expect(t.format('{sphere}')).toBe('south');
      expect(t.format('{sphere:upper}')).toBe('SOUTH');
      expect(t.format('{iso}')).toBe('2026-10-24T12:00:00Z');
    });

    it('automatically formats custom user-defined getters on Tempo prototype', () => {
      Object.defineProperty(Tempo.prototype, 'fiscalYear', {
        get(this: Tempo) {
          return this.mm >= 7 ? this.yy + 1 : this.yy;
        },
        configurable: true,
      });

      Object.defineProperty(Tempo.prototype, 'greeting', {
        get() {
          return 'hello world';
        },
        configurable: true,
      });

      try {
        const t = new Tempo('2026-10-24');
        expect((t as any).fiscalYear).toBe(2027);
        expect(t.format('{fiscalYear}')).toBe('2027');
        expect(t.format('FY{fiscalYear}')).toBe('FY2027');

        expect(t.format('{greeting}')).toBe('hello world');
        expect(t.format('{greeting:upper}')).toBe('HELLO WORLD');
        expect(t.format('{greeting:title}')).toBe('Hello world');
      } finally {
        delete (Tempo.prototype as any).fiscalYear;
        delete (Tempo.prototype as any).greeting;
      }
    });

    it('ignores methods and unknown properties, falling back to literal token', () => {
      const t = new Tempo('2026-10-24');
      expect(t.format('{add}')).toBe('{add}');
      expect(t.format('{nonExistentProp}')).toBe('{nonExistentProp}');
    });

    it('ensures an explicitly registered format token overrides a getter of the same name', () => {
      Object.defineProperty(Tempo.prototype, 'customTag', {
        get() {
          return 'getter-value';
        },
        configurable: true,
      });

      try {
        const t = new Tempo('2026-10-24');
        // Without registered token, falls back to getter
        expect(t.format('{customTag}')).toBe('getter-value');

        // With registered token, registered token takes precedence over getter
        const withToken = t.format('{customTag}', {
          registry: {
            tokens: {
              customTag: () => 'token-override',
            },
          },
        });
        expect(withToken).toBe('token-override');
      } finally {
        delete (Tempo.prototype as any).customTag;
      }
    });
  });

  describe('standalone format(zdt, ...) parity for {iso}, {sphere}, and {locale}', () => {
    it('resolves {iso}, {sphere}, and {locale} identically for native ZonedDateTime and Tempo instances', () => {
      const tSyd = new Tempo('2026-06-15T12:00:00', { timeZone: 'Australia/Sydney', locale: 'en-AU' });
      const zdtSyd = tSyd.toDateTime();

      expect(format(zdtSyd, '{iso}')).toBe(tSyd.format('{iso}'));
      expect(format(zdtSyd, '{locale}', { locale: 'en-AU' })).toBe(tSyd.format('{locale}'));
      expect(format(zdtSyd, '{locale}', { locale: 'fr-FR' })).toBe('fr-FR');
      expect(tSyd.format('{locale}', { locale: 'fr-FR' })).toBe('fr-FR');
      expect(tSyd.format('{locale}', { registry: { tokens: { locale: () => 'custom-locale' } } })).toBe('custom-locale');
      expect(format(zdtSyd, '{sphere}', { timeZone: 'Australia/Sydney' })).toBe('south');
      expect(format(zdtSyd, '{sphere}', { timeZone: 'Australia/Sydney' })).toBe(tSyd.format('{sphere}'));

      expect(format(zdtSyd, '{sphere}', { sphere: 'north' })).toBe('north');
      expect(format(zdtSyd, '{sphere}', { sphere: 'north' })).toBe(tSyd.format('{sphere}', { sphere: 'north' }));

      expect(tSyd.format('{iso}', { registry: { tokens: { iso: () => 'custom-iso' } } })).toBe('custom-iso');
      expect(tSyd.format('{sphere}', { registry: { tokens: { sphere: () => 'custom-sphere' } } })).toBe('custom-sphere');

      const NyTempo = Tempo.extend({ timeZone: 'America/New_York' });
      const nyScopedSyd = new NyTempo('2026-06-15T12:00:00', { timeZone: 'Australia/Sydney' });
      expect(nyScopedSyd.sphere).toBe('south');
      expect(nyScopedSyd.format('{sphere}', { timeZone: 'America/New_York' })).toBe('north');

      Tempo.init({ timeZone: 'Australia/Sydney', sphere: 'north' });
      try {
        const nativeSyd = Temporal.ZonedDateTime.from('2026-06-15T12:00:00[Australia/Sydney]');
        expect(format(nativeSyd, '{sphere}')).toBe('north');
        expect(format(nativeSyd, '{sphere}', { geo: { lat: -33.87, lng: 151.2 } as any })).toBe('south');
      } finally {
        Tempo.init({});
      }
    });
  });

  describe('extended year parsing boundaries', () => {
    it.each([
      ['0000/02/29', '{yyyy}/{mm}/{dd}', 0, 2, 29],
      ['-0004/02/29', '{yy:long}/{mm}/{dd}', -4, 2, 29],
      ['100000/12/31', '{year}/{month}/{day}', 100000, 12, 31],
      ['10000Dec31', '{yy:long}{mmm}{dd}', 10000, 12, 31],
      ['20241231', '{yy:long}{mm}{dd}', 2024, 12, 31],
      ['20240131', '{yy:long}{mm}{dd}', 2024, 1, 31],
    ])('parses %s without consuming adjacent month or day digits', (input, format, yy, mm, dd) => {
      const parsed = new Tempo(input, { format, timeZone: 'UTC' });
      expect(parsed.isValid).toBe(true);
      expect([parsed.yy, parsed.mm, parsed.dd]).toEqual([yy, mm, dd]);
    });
  });

  describe('{ts} formatting across all TimeStamp units', () => {
    it('honours ss, ms, us, and ns via instance config and format options, matching t.ts', () => {
      const units = ['ss', 'ms', 'us', 'ns'] as const;
      for (const timeStamp of units) {
        const tUnit = new Tempo('2026-06-15T12:34:56.789123456Z', { timeStamp });
        const zdt = tUnit.toDateTime();

        expect(tUnit.format('{ts}')).toBe(String(tUnit.ts));
        expect(format(zdt, '{ts}', { timeStamp })).toBe(String(tUnit.ts));
      }
    });
  });

  describe('{yy:long} format and explicit parse round-trip', () => {
    it.each(['{yyyy}', '{year}', '{yy:long}'])('preserves signed years and year zero with %s', token => {
      for (const [input, year] of [['0000', 0], ['-0001', -1], ['+10000', 10000], ['-10000', -10000]] as const) {
        const parsed = new Tempo(`${input}/02/28`, { format: `${token}/{mm}/{dd}`, timeZone: 'UTC' });
        expect(parsed.isValid).toBe(true);
        expect([parsed.yy, parsed.mm, parsed.dd]).toEqual([year, 2, 28]);
      }
    });

    it.each(['00', '13', '99'])('rejects out-of-range numeric month %s in an explicit format', month => {
      expect(() => new Tempo(`10000/${month}/15`, { format: '{yy:long}/{mm}/{dd}', timeZone: 'UTC' }).yy).toThrow();
    });

    it.each([
      ['10000Jan02', '{yy:long}{mmm}{dd}', 10000, 1, 2],
      ['100000December31', '{yy:long}{mon}{dd}', 100000, 12, 31],
      ['20261231', '{yy:long}{mm}{dd}', 2026, 12, 31],
      ['20260101', '{yy:long}{mm}{dd}', 2026, 1, 1],
      ['-00010102', '{yy:long}{mm}{dd}', -1, 1, 2],
      ['20241115', '{yyyy}{mm}{dd}', 2024, 11, 15],
      ['20241115', '{year}{mm}{dd}', 2024, 11, 15],
    ] as const)('parses adjacent year tokens in %s', (input, format, yy, mm, dd) => {
      const parsed = new Tempo(input, { format, timeZone: 'UTC' });
      expect(parsed.isValid).toBe(true);
      expect([parsed.yy, parsed.mm, parsed.dd]).toEqual([yy, mm, dd]);
    });

    it.each(['{yyyy}', '{year}', '{yy:long}'])('parses unsigned extended years with %s', token => {
      for (const year of [9999, 10000, 99999, 100000]) {
        const parsed = new Tempo(`${year}/06/15`, { format: `${token}/{mm}/{dd}`, timeZone: 'UTC' });
        expect(parsed.isValid).toBe(true);
        expect([parsed.yy, parsed.mm, parsed.dd]).toEqual([year, 6, 15]);
      }
    });

    it.each(['123/06/15', '1000000/06/15', '10000x/06/15'])('rejects invalid extended year input %s', input => {
      expect(() => new Tempo(input, { format: '{yy:long}/{mm}/{dd}', timeZone: 'UTC' }).yy).toThrow();
    });

    it.each([
      ['20261125', '{yy:long}{mm}{dd}', 2026, 11, 25],
      ['-00010102', '{yy:long}{mm}{dd}', -1, 1, 2],
      ['+123451/15', '{yy:long}{mm:raw}/{dd}', 12345, 1, 15],
      ['20261101', '{yy:long}{mm:raw}{dd}', 2026, 11, 1],
      ['+12345/06/15', '{yy:long}/{mm}/{dd}', 12345, 6, 15],
      ['-0001/01/02', '{yy:long}/{mm}/{dd}', -1, 1, 2],
      ['2024111-15', '{yy:long}1{mm}-{dd}', 2024, 11, 15],
      ['100001/06/15', '{yy:long}1/{mm}/{dd}', 10000, 6, 15],
      ['12345suffix-01-02', '{yy:long}{skip}-{mm}-{dd}', 12345, 1, 2],
    ])('keeps compact year boundaries in %s', (input, format, yy, mm, dd) => {
      const parsed = new Tempo(input, { format, timeZone: 'UTC' });
      expect(parsed.isValid).toBe(true);
      expect([parsed.yy, parsed.mm, parsed.dd]).toEqual([yy, mm, dd]);
    });

    it('formats and parses a 4-digit year with {dd}-{mm}-{yy:long}', () => {
      const original = new Tempo('2026-10-24');
      const formatted = original.format('{dd}-{mm}-{yy:long}');
      expect(formatted).toBe('24-10-2026');

      const parsed = new Tempo(formatted, { format: '{dd}-{mm}-{yy:long}' });
      expect(parsed.isValid).toBe(true);
      expect(parsed.format('{yyyy}-{mm}-{dd}')).toBe('2026-10-24');

      const compact = new Tempo('2026-11-25').format('{yy:long}{mm}{dd}');
      expect(compact).toBe('20261125');
      const compactParsed = new Tempo(compact, { format: '{yy:long}{mm}{dd}' });
      expect(compactParsed.isValid).toBe(true);
      expect(compactParsed.format('{yyyy}-{mm}-{dd}')).toBe('2026-11-25');

      expect(new Tempo('-000001-01-01').format('{yy:long}')).toBe('-0001');

      const ext = new Tempo('+012345-06-15');
      const extFormatted = ext.format('{dd}-{mm}-{yy:long}');
      expect(extFormatted).toBe('15-06-+12345');
      const extParsed = new Tempo(extFormatted, { format: '{dd}-{mm}-{yy:long}' });
      expect(extParsed.isValid).toBe(true);
      expect(extParsed.yy).toBe(12345);

      const unsignedExt = new Tempo('01-01-10000', { format: '{dd}-{mm}-{yy:long}' });
      expect(unsignedExt.isValid).toBe(true);
      expect(unsignedExt.yy).toBe(10000);

      const digitLiteralFollower = new Tempo('2024111-15', { format: '{yy:long}1{mm}-{dd}' });
      expect(digitLiteralFollower.isValid).toBe(true);
      expect(digitLiteralFollower.format('{yyyy}-{mm}-{dd}')).toBe('2024-11-15');

      const alphaFollower = new Tempo('10000Jan01', { format: '{yy:long}{mmm}{dd}' });
      expect(alphaFollower.isValid).toBe(true);
      expect(alphaFollower.yy).toBe(10000);
    });

    it('supports :genitive modifier for localized contextual month formatting', () => {
      const jan = new Tempo('2024-01-15');

      expect(jan.format('{mon:locale}', { locale: 'ru-RU' }).toLowerCase()).toBe('январь');
      expect(jan.format('{dd} {mon:locale:genitive} {yyyy}', { locale: 'ru-RU' }).toLowerCase()).toBe('15 января 2024');
      expect(jan.format('{dd} {mon:genitive} {yyyy}', { locale: 'ru-RU' }).toLowerCase()).toBe('15 января 2024');
      expect(jan.format('{mon:locale:genitive:upper}', { locale: 'ru-RU' })).toBe('ЯНВАРЯ');

      expect(jan.format('{dd} {mon:locale:genitive} {yyyy}', { locale: 'pl-PL' }).toLowerCase()).toBe('15 stycznia 2024');
      expect(jan.format('{dd} {mon:locale:genitive} {yyyy}', { locale: 'cs-CZ' }).toLowerCase()).toBe('15 ledna 2024');
      expect(jan.format('{dd} {mon:locale:genitive} {yyyy}', { locale: 'el-GR' }).toLowerCase()).toBe('15 ιανουαρίου 2024');

      // Preserves explicit :long / :short width modifiers regardless of order
      expect(jan.format('{mmm:long:genitive}', { locale: 'ru-RU' }).toLowerCase()).toBe('января');
      expect(jan.format('{mmm:genitive:long}', { locale: 'ru-RU' }).toLowerCase()).toBe('января');
      expect(jan.format('{mon:short:genitive}', { locale: 'ru-RU' }).toLowerCase()).toBe('янв.');
      expect(jan.format('{mon:genitive:short}', { locale: 'ru-RU' }).toLowerCase()).toBe('янв.');

      // Weekdays use the locale's date-context form (nominative 'среда' in ru-RU)
      const wed = new Tempo('2024-01-17');
      expect(wed.format('{wkd:locale:genitive}', { locale: 'ru-RU' }).toLowerCase()).toBe('среда');
    });
  });
})

describe('Temporal plain types & static Tempo.format()', () => {
  it('formats Temporal.PlainYearMonth via format() and Tempo.format()', () => {
    const ym = Temporal.PlainYearMonth.from('2026-08');
    expect(format(ym, '{yyyy}-{mm}')).toBe('2026-08');
    expect(Tempo.format(ym, '{mmm} {yyyy}')).toBe('Aug 2026');
  });

  it('formats Temporal.PlainMonthDay (including Feb 29) via format() and Tempo.format()', () => {
    const md = Temporal.PlainMonthDay.from('08-15');
    expect(format(md, '{mm}-{dd}')).toBe('08-15');
    expect(Tempo.format(md, '{mon} {dd:ord}')).toBe('August 15th');

    const leapMd = Temporal.PlainMonthDay.from('02-29');
    expect(format(leapMd, '{mm}-{dd}')).toBe('02-29');
  });

  it('formats Temporal.PlainTime via format() and Tempo.format()', () => {
    const pt = Temporal.PlainTime.from('14:35:09');
    expect(format(pt, '{hh}:{mi}:{ss}')).toBe('14:35:09');
    expect(Tempo.format(pt, '{h12}:{mi} {mer}')).toBe('02:35 pm');
  });

  it('formats Temporal.PlainDate via Tempo.format() and inherits Tempo.extend() config', () => {
    const pd = new Tempo('2026-08-15').toPlainDate();
    expect(Tempo.format(pd, '{yyyy}-{mm}-{dd}')).toBe('2026-08-15');
    expect(Tempo.format(pd).yearMonthDay).toBe('20260815');

    const sb = Tempo.extend({ locale: 'fr-FR' });
    expect(sb.format(pd, '{mon:locale}').toLowerCase()).toBe('août');

    const enInstance = new Tempo('2026-08-15', { locale: 'en-US' });
    expect(sb.format(enInstance, '{mon:locale}')).toBe('August');
  });

  it('formats boundary PlainYearMonth and non-ISO PlainMonthDay without losing day/monthCode', () => {
    const minYm = Temporal.PlainYearMonth.from('-271821-04');
    expect(format(minYm, '{yyyy}-{mm}')).toBe('-271821-04');

    const islamicMd = Temporal.PlainMonthDay.from({ calendar: 'islamic-civil', monthCode: 'M12', day: 30 });
    expect(format(islamicMd, '{dd}', { calendar: 'islamic-civil' })).toBe('30');
  });
});

