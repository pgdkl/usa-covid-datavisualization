import { describe, it, expect } from 'vitest';
import {
    MAX_COUNTRIES,
    NEUTRAL_BAR_COLOR,
    SERIES_PALETTE,
    USA_COLOR,
    barColorFor,
    createColorRegistry,
    createCountryColorScale,
    isUsa,
} from '../../src/charts/theme.js';

describe('chart theme palette', () => {
    it('defines six distinct accessible palette colours and a USA signature colour', () => {
        expect(MAX_COUNTRIES).toBe(6);
        expect(USA_COLOR).toBe('#c8102e');
        expect(SERIES_PALETTE).toHaveLength(6);
        expect(new Set(SERIES_PALETTE).size).toBe(6);
        expect(SERIES_PALETTE).not.toContain(USA_COLOR);
        for (const color of SERIES_PALETTE) {
            expect(color).toMatch(/^#[0-9a-f]{6}$/i);
        }
        expect(isUsa('USA')).toBe(true);
        expect(isUsa('IND')).toBe(false);
        expect(isUsa(null)).toBe(false);
    });

    it('assigns USA red and palette slots in selection order', () => {
        const scale = createCountryColorScale(['IND', 'USA', 'ITA']);
        expect(scale('USA')).toBe(USA_COLOR);
        expect(scale('IND')).toBe(SERIES_PALETTE[0]);
        expect(scale('ITA')).toBe(SERIES_PALETTE[1]);
        expect(scale.colors.get('USA')).toBe(USA_COLOR);
        expect(scale.colors.size).toBe(3);
    });

    it('skips duplicates, ignores non-strings and falls back for unknown codes', () => {
        const scale = createCountryColorScale(['FRA', 'FRA', null, 42, 'BRA']);
        expect(scale('FRA')).toBe(SERIES_PALETTE[0]);
        expect(scale('BRA')).toBe(SERIES_PALETTE[1]);
        expect(scale('GBR')).toBe(NEUTRAL_BAR_COLOR);
        expect(scale.colors.size).toBe(2);
        expect(createCountryColorScale()('USA')).toBe(USA_COLOR);
        expect(createCountryColorScale(null)('ITA')).toBe(NEUTRAL_BAR_COLOR);
    });

    it('gives six non-US countries six distinct colours', () => {
        const codes = ['IND', 'ITA', 'GBR', 'FRA', 'BRA', 'NZL'];
        const scale = createCountryColorScale(codes);
        const colors = codes.map((code) => scale(code));
        expect(new Set(colors).size).toBe(6);
        expect(colors).toEqual(SERIES_PALETTE);
    });
});

describe('stateful colour registry', () => {
    it('keeps colours stable when other countries are added or removed', () => {
        const registry = createColorRegistry();
        let scale = registry.sync(['USA', 'IND', 'ITA']);
        expect(scale('USA')).toBe(USA_COLOR);
        const india = scale('IND');
        const italy = scale('ITA');
        expect(india).toBe(SERIES_PALETTE[0]);
        expect(italy).toBe(SERIES_PALETTE[1]);

        // Adding the USA later does not shift other countries.
        scale = registry.sync(['IND', 'ITA', 'GBR']);
        expect(scale('IND')).toBe(india);
        expect(scale('ITA')).toBe(italy);
        expect(scale('GBR')).toBe(SERIES_PALETTE[2]);
        const gbr = scale('GBR');

        // Removing Italy keeps India and the UK unchanged.
        scale = registry.sync(['IND', 'GBR']);
        expect(scale('IND')).toBe(india);
        expect(scale('GBR')).toBe(gbr);
        expect(scale('ITA')).toBe(NEUTRAL_BAR_COLOR);

        // USA is always red, even when selected again.
        scale = registry.sync(['IND', 'USA', 'GBR']);
        expect(scale('USA')).toBe(USA_COLOR);
        expect(scale('IND')).toBe(india);
        expect(scale('GBR')).toBe(gbr);
    });

    it('never assigns duplicate colours to simultaneously selected countries', () => {
        const registry = createColorRegistry();
        let scale = registry.sync(['USA', 'IND', 'ITA', 'GBR', 'FRA', 'BRA']);
        registry.sync(['ITA']);
        scale = registry.sync(['ITA', 'IND', 'GBR', 'FRA', 'BRA', 'NZL']);
        const colors = ['ITA', 'IND', 'GBR', 'FRA', 'BRA', 'NZL'].map((code) => scale(code));
        expect(new Set(colors).size).toBe(6);
    });

    it('caps synced assignments at six countries and exposes a snapshot', () => {
        const registry = createColorRegistry();
        const scale = registry.sync(['USA', 'IND', 'ITA', 'GBR', 'FRA', 'BRA', 'NZL']);
        expect(scale('NZL')).toBe(NEUTRAL_BAR_COLOR);
        expect(Object.keys(registry.assigned())).toHaveLength(6);
        expect(registry.colorFor('USA')).toBe(USA_COLOR);
        expect(registry.colorFor('ZZZ')).toBe(NEUTRAL_BAR_COLOR);
        expect(scale('ZZZ')).toBe(NEUTRAL_BAR_COLOR);
    });
});

describe('barColorFor', () => {
    it('highlights the USA, colours selected countries and neutralises the rest', () => {
        const scale = createCountryColorScale(['USA', 'IND', 'ITA']);
        expect(barColorFor('USA', { colorScale: scale, selectedCodes: [] })).toBe(USA_COLOR);
        expect(barColorFor('IND', { colorScale: scale, selectedCodes: ['USA', 'IND'] })).toBe(
            SERIES_PALETTE[0]
        );
        expect(barColorFor('FRA', { colorScale: scale, selectedCodes: ['USA', 'IND'] })).toBe(
            NEUTRAL_BAR_COLOR
        );
        expect(barColorFor('ITA')).toBe(NEUTRAL_BAR_COLOR);
    });
});
