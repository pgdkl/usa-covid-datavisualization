import { describe, it, expect } from 'vitest';
import { formatNumber } from '../../src/lib/format.js';

describe('formatNumber', () => {
    it('formats whole numbers with en-US grouping and no decimals by default', () => {
        expect(formatNumber(8273304)).toBe('8,273,304');
        expect(formatNumber(221066)).toBe('221,066');
        expect(formatNumber(984)).toBe('984');
        expect(formatNumber(0)).toBe('0');
    });

    it('supports fixed decimal places', () => {
        expect(formatNumber(1234.567, { decimals: 2 })).toBe('1,234.57');
        expect(formatNumber(1234, { decimals: 2 })).toBe('1,234.00');
        expect(formatNumber(1234.5, { decimals: 3 })).toBe('1,234.500');
        expect(formatNumber(12.3456, { decimals: 1 })).toBe('12.3');
        expect(formatNumber(-1234.5)).toBe('-1,235');
        expect(formatNumber(-0.4, { decimals: 1 })).toBe('-0.4');
    });

    it('normalizes out-of-range decimal options', () => {
        expect(formatNumber(1234.6, { decimals: -2 })).toBe('1,235');
        expect(formatNumber(1234.4, { decimals: 0 })).toBe('1,234');
        expect(formatNumber(1234.6, { decimals: Number.NaN })).toBe('1,235');
        expect(formatNumber(1234.6, { decimals: 25 })).toBe('1,234.60000000000000000000');
        expect(formatNumber(1234.6, null)).toBe('1,235');
        expect(formatNumber(1234.6, undefined)).toBe('1,235');
    });

    it('accepts numeric strings', () => {
        expect(formatNumber('8273304')).toBe('8,273,304');
        expect(formatNumber(' 1234.5 ', { decimals: 1 })).toBe('1,234.5');
    });

    it.each([
        ['null', null],
        ['undefined', undefined],
        ['NaN', Number.NaN],
        ['Infinity', Infinity],
        ['-Infinity', -Infinity],
        ['empty string', ''],
        ['whitespace string', '   '],
        ['non-numeric string', 'abc'],
        ['boolean', true],
        ['object', {}],
        ['array', [1]],
    ])('returns an em dash for %s', (_label, value) => {
        expect(formatNumber(value)).toBe('—');
        expect(formatNumber(value, { decimals: 2 })).toBe('—');
    });
});
