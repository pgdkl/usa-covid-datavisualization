/**
 * Display formatting helpers shared by the dashboard components.
 *
 * Every formatter is pure and defensive: invalid or missing values render as
 * an em dash (`—`) for numbers or an empty string for dates, never as `NaN`.
 */

const LOCALE = 'en-US';
const EMPTY_VALUE = '—';
const MAX_FRACTION_DIGITS = 20;

/**
 * Convert a number or numeric string to a finite number.
 *
 * @param {unknown} value - Candidate value.
 * @returns {number | null} Finite number, or `null` when the value is not numeric.
 */
function toFiniteNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}

