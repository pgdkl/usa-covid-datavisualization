import { describe, it, expect } from 'vitest';
import { clamp, titleCaseWords } from '../../src/lib/format.js';

describe('clamp', () => {
    it('returns values inside the range unchanged', () => {
        expect(clamp(5, 0, 10)).toBe(5);
        expect(clamp(0, 0, 10)).toBe(0);
        expect(clamp(10, 0, 10)).toBe(10);
        expect(clamp(2.5, -1, 3.5)).toBe(2.5);
    });

    it('limits values below the minimum and above the maximum', () => {
        expect(clamp(-3, 0, 10)).toBe(0);
        expect(clamp(-0.01, 0, 1)).toBe(0);
        expect(clamp(99, 0, 10)).toBe(10);
        expect(clamp(11, -5, 10)).toBe(10);
    });

    it('handles reversed bounds and non-numeric input defensively', () => {
        expect(clamp(5, 10, 0)).toBe(5);
        expect(clamp(-5, 10, 0)).toBe(0);
        expect(clamp(Number.NaN, 2, 8)).toBe(2);
        expect(clamp(5, -Infinity, Infinity)).toBe(5);
    });
});

describe('titleCaseWords', () => {
    it('capitalizes each word and word part after hyphens or slashes', () => {
        expect(titleCaseWords('new cases, 7-day average')).toBe('New Cases, 7-Day Average');
        expect(titleCaseWords('cases/per million')).toBe('Cases/Per Million');
        expect(titleCaseWords('   TOTAL DEATHS  ')).toBe('Total Deaths');
        expect(titleCaseWords('covid-19')).toBe('Covid-19');
    });

    it('returns an empty string for empty or non-string input', () => {
        expect(titleCaseWords('')).toBe('');
        expect(titleCaseWords('   ')).toBe('');
        expect(titleCaseWords(null)).toBe('');
        expect(titleCaseWords(undefined)).toBe('');
        expect(titleCaseWords(123)).toBe('');
    });
});
