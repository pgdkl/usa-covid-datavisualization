import { describe, it, expect } from 'vitest';
import { formatDate } from '../../src/lib/format.js';

describe('formatDate', () => {
    it('formats ISO strings in medium style with a year by default', () => {
        expect(formatDate('2020-10-21')).toBe('Oct 21, 2020');
        expect(formatDate('2020-01-01')).toBe('Jan 1, 2020');
        expect(formatDate('2020-02-29')).toBe('Feb 29, 2020');
        expect(formatDate('2020-10-21', 'medium')).toBe('Oct 21, 2020');
    });

    it('formats short style without a year', () => {
        expect(formatDate('2020-10-21', 'short')).toBe('Oct 21');
        expect(formatDate('2020-12-31', 'short')).toBe('Dec 31');
        expect(formatDate('2020-01-01', 'short')).toBe('Jan 1');
    });

    it('formats Date instances and ISO timestamps in UTC', () => {
        expect(formatDate(new Date(Date.UTC(2020, 9, 21, 23, 59)))).toBe('Oct 21, 2020');
        expect(formatDate(new Date(Date.UTC(2020, 0, 1, 0, 1)))).toBe('Jan 1, 2020');
        expect(formatDate('2020-10-21T00:00:00Z', 'short')).toBe('Oct 21');
        expect(formatDate('2020-12-31T23:30:00-05:00')).toBe('Jan 1, 2021');
        expect(formatDate('2020-10-21T00:30:00+02:00', 'short')).toBe('Oct 20');
    });

    it('falls back to medium formatting for unknown styles', () => {
        expect(formatDate('2020-10-21', 'long')).toBe('Oct 21, 2020');
        expect(formatDate('2020-10-21', null)).toBe('Oct 21, 2020');
    });

    it.each([
        ['null', null],
        ['undefined', undefined],
        ['empty string', ''],
        ['whitespace', '   '],
        ['non-ISO text', 'not-a-date'],
        ['US slash format', '10/21/2020'],
        ['impossible calendar date', '2020-02-30'],
        ['invalid month', '2020-13-01'],
        ['truncated string', '2020-1-1'],
        ['invalid Date instance', new Date('invalid')],
        ['number', 20201021],
        ['object', {}],
    ])('returns an empty string for %s', (_label, value) => {
        expect(formatDate(value)).toBe('');
        expect(formatDate(value, 'short')).toBe('');
    });
});
