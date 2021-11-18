/**
 * Shared visual tokens for the charts: country colours, emphasis rules and
 * maximum comparison size. Colours are chosen for contrast on white cards.
 */

/** Maximum number of countries that can be compared at once. */
export const MAX_COUNTRIES = 6;

/** Signature colour used for the United States everywhere in the dashboard. */
export const USA_COLOR = '#c8102e';

/** Extra fill used behind USA rows and chips. */
export const USA_SOFT_COLOR = '#fdecef';

/** Accessible categorical palette for non-US countries (max 6 series). */
export const SERIES_PALETTE = [
    '#1d4ed8',
    '#0f766e',
    '#b45309',
    '#7c3aed',
    '#15803d',
    '#9d174d',
];

/** Fill for bars that are not part of the current comparison. */
export const NEUTRAL_BAR_COLOR = '#3b6fd4';

/**
 * Check whether a country code is the United States.
 *
 * @param {unknown} code - Location code.
 * @returns {boolean} True for `USA`.
 */
export function isUsa(code) {
    return code === 'USA';
}

/**
 * Build a pure code -> colour scale for an ordered list of country codes.
 * The USA always receives {@link USA_COLOR}; other countries take palette
 * slots in selection order.
 *
 * @param {string[]} [codes=[]] - Country codes in display order.
 * @returns {((code: string) => string) & { colors: Map<string, string> }} Colour scale.
 */
export function createCountryColorScale(codes = []) {
    const colors = new Map();
    let paletteIndex = 0;
    for (const code of Array.isArray(codes) ? codes : []) {
        if (typeof code !== 'string' || colors.has(code)) continue;
        if (code === 'USA') {
            colors.set(code, USA_COLOR);
            continue;
        }
        colors.set(code, SERIES_PALETTE[paletteIndex % SERIES_PALETTE.length]);
        paletteIndex += 1;
    }
    const scale = (code) => {
        if (code === 'USA') return USA_COLOR;
        if (colors.has(code)) return colors.get(code);
        return NEUTRAL_BAR_COLOR;
    };
    scale.colors = colors;
    return scale;
}

/**
 * Create a stateful colour registry so a country keeps the same colour while
 * other countries are added or removed from the comparison.
 *
 * @returns {{ sync: (codes: string[]) => ((code: string) => string), colorFor: (code: string) => string, assigned: () => Record<string, string> }} Registry API.
 */
export function createColorRegistry() {
    const assigned = new Map();

    const colorFor = (code) => {
        if (code === 'USA') return USA_COLOR;
        return assigned.get(code) || NEUTRAL_BAR_COLOR;
    };

    /**
     * Reconcile colour assignments with the current selection and return a
     * code -> colour scale that also covers ranking-only countries.
     *
     * @param {string[]} codes - Currently selected codes in display order.
     * @returns {((code: string) => string) & { colors: Map<string, string> }} Updated scale.
     */
    const sync = (codes) => {
        const wanted = [];
        for (const code of Array.isArray(codes) ? codes : []) {
            if (typeof code === 'string' && !wanted.includes(code)) wanted.push(code);
            if (wanted.length >= MAX_COUNTRIES) break;
        }
        for (const code of [...assigned.keys()]) {
            if (!wanted.includes(code)) assigned.delete(code);
        }
        if (wanted.includes('USA')) assigned.set('USA', USA_COLOR);
        for (const code of wanted) {
            if (code === 'USA' || assigned.has(code)) continue;
            const used = new Set(assigned.values());
            const next =
                SERIES_PALETTE.find((color) => !used.has(color)) || SERIES_PALETTE[0];
            assigned.set(code, next);
        }
        const colors = new Map(assigned);
        const scale = (code) => {
            if (code === 'USA') return USA_COLOR;
            if (colors.has(code)) return colors.get(code);
            return NEUTRAL_BAR_COLOR;
        };
        scale.colors = colors;
        return scale;
    };

    return {
        sync,
        colorFor,
        assigned: () => Object.fromEntries(assigned.entries()),
    };
}

/**
 * Pick the bar colour for a ranking row: USA red, selected countries use
 * their series colour, everything else uses the neutral accent fill.
 *
 * @param {string} code - Location code.
 * @param {{ colorScale?: Function, selectedCodes?: string[] }} [options] - Colour context.
 * @returns {string} CSS colour value.
 */
export function barColorFor(code, options = {}) {
    const { colorScale, selectedCodes = [] } = options || {};
    if (code === 'USA') return USA_COLOR;
    if (Array.isArray(selectedCodes) && selectedCodes.includes(code)) {
        return typeof colorScale === 'function' ? colorScale(code) : NEUTRAL_BAR_COLOR;
    }
    return NEUTRAL_BAR_COLOR;
}
