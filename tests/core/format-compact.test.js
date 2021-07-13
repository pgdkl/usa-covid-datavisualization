import { describe, it, expect } from 'vitest';
import { formatCompact } from '../../src/lib/format.js';

describe('formatCompact', () => {
    it('formats large counts with compact suffixes and up to two decimals', () => {
        expect(formatCompact(8273304)).toBe('8.27M');
        expect(formatCompact(221066)).toBe('221.07K');
        expect(formatCompact(40856197)).toBe('40.86M');
        expect(formatCompact(1125756)).toBe('1.13M');
        expect(formatCompact(1234567890)).toBe('1.23B');
        expect(formatCompact(1500)).toBe('1.5K');
        expect(formatCompact(1000)).toBe('1K');
        expect(formatCompact(1000000)).toBe('1M');
    });

    it('keeps small numbers readable', () => {
        expect(formatCompact(984)).toBe('984');
        expect(formatCompact(0)).toBe('0');
        expect(formatCompact(0.5)).toBe('0.5');
        expect(formatCompact(999.4)).toBe('999.4');
    });

    it('handles negative values and numeric strings', () => {
        expect(formatCompact(-1234567)).toBe('-1.23M');
        expect(formatCompact('-1500')).toBe('-1.5K');
        expect(formatCompact('1500')).toBe('1.5K');
    });

    it.each([
        ['null', null],
        ['undefined', undefined],
        ['NaN', Number.NaN],
        ['Infinity', Infinity],
        ['-Infinity', -Infinity],
        ['empty string', ''],
        ['non-numeric string', 'abc'],
        ['boolean', false],
        ['object', {}],
    ])('returns an em dash for %s', (_label, value) => {
        expect(formatCompact(value)).toBe('—');
    });
});
