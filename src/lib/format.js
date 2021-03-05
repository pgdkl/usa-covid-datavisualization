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

/**
 * Clamp a requested fraction-digit count to a valid Intl range.
 *
 * @param {unknown} decimals - Requested number of decimal places.
 * @returns {number} Integer between 0 and 20.
 */
function normalizeDecimals(decimals) {
    if (typeof decimals !== 'number' || !Number.isFinite(decimals)) return 0;
    return Math.min(MAX_FRACTION_DIGITS, Math.max(0, Math.trunc(decimals)));
}

const numberFormatters = new Map();

/**
 * Return a cached `Intl.NumberFormat` with fixed fraction digits.
 *
 * @param {number} decimals - Normalized fraction-digit count.
 * @returns {Intl.NumberFormat} Cached formatter.
 */
function getNumberFormatter(decimals) {
    if (!numberFormatters.has(decimals)) {
        numberFormatters.set(
            decimals,
            new Intl.NumberFormat(LOCALE, {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
            })
        );
    }
    return numberFormatters.get(decimals);
}

/**
 * Format a number with `en-US` grouping separators and fixed decimals.
 *
 * @param {unknown} value - Number to format.
 * @param {{ decimals?: number }} [options] - Formatting options.
 * @returns {string} Formatted number such as `"8,273,304"`, or `"—"` when invalid.
 */
export function formatNumber(value, options = {}) {
    const { decimals = 0 } = options || {};
    const numeric = toFiniteNumber(value);
    if (numeric === null) return EMPTY_VALUE;
    return getNumberFormatter(normalizeDecimals(decimals)).format(numeric);
}

const compactFormatter = new Intl.NumberFormat(LOCALE, {
    notation: 'compact',
    maximumFractionDigits: 2,
});

/**
 * Format a number in compact notation (thousands as K, millions as M, ...).
 *
 * @param {unknown} value - Number to format.
 * @returns {string} Compact number such as `"8.27M"`, `"221.07K"` or `"984"`, or `"—"` when invalid.
 */
export function formatCompact(value) {
    const numeric = toFiniteNumber(value);
    if (numeric === null) return EMPTY_VALUE;
    return compactFormatter.format(numeric);
}

const ISO_DATE_PATTERN =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * Parse an ISO date string or `Date` instance without local-time surprises.
 *
 * @param {unknown} value - ISO string (`YYYY-MM-DD`, optional time) or `Date`.
 * @returns {Date | null} Valid date, or `null` for unsupported input.
 */
function parseDateValue(value) {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!ISO_DATE_PATTERN.test(trimmed)) return null;
    const date = new Date(trimmed);
    if (Number.isNaN(date.getTime())) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) && date.toISOString().slice(0, 10) !== trimmed) {
        return null;
    }
    return date;
}

const dateFormatters = {};

/**
 * Return a cached UTC date formatter for the requested style.
 *
 * @param {'medium' | 'short'} style - Date style.
 * @returns {Intl.DateTimeFormat} Cached formatter.
 */
function getDateFormatter(style) {
    const key = style === 'short' ? 'short' : 'medium';
    if (!dateFormatters[key]) {
        const options = { month: 'short', day: 'numeric', timeZone: 'UTC' };
        if (key === 'medium') options.year = 'numeric';
        dateFormatters[key] = new Intl.DateTimeFormat(LOCALE, options);
    }
    return dateFormatters[key];
}

/**
 * Format an ISO date string or `Date` in UTC.
 *
 * @param {unknown} value - ISO date string or `Date` instance.
 * @param {'medium' | 'short'} [style='medium'] - `'medium'` adds the year (`"Oct 21, 2020"`), `'short'` omits it (`"Oct 21"`).
 * @returns {string} Formatted date, or `""` when the value is not a valid date.
 */
export function formatDate(value, style = 'medium') {
    const date = parseDateValue(value);
    if (!date) return '';
    return getDateFormatter(style).format(date);
}

/**
 * Constrain a number to an inclusive range.
 *
 * @param {number} value - Number to clamp.
 * @param {number} min - Lower bound.
 * @param {number} max - Upper bound.
 * @returns {number} Value limited to `[min, max]`.
 */
export function clamp(value, min, max) {
    const lower = Math.min(min, max);
    const upper = Math.max(min, max);
    if (typeof value !== 'number' || Number.isNaN(value)) return lower;
    return Math.min(Math.max(value, lower), upper);
}

/**
 * Convert a label to title case, including words after hyphens and slashes.
 *
 * @param {unknown} text - Raw label text.
 * @returns {string} Title-cased text, or `""` for non-string input.
 */
export function titleCaseWords(text) {
    if (typeof text !== 'string') return '';
    return text
        .trim()
        .toLowerCase()
        .replace(/(^|[\s\-/])([a-z])/g, (_, prefix, letter) => prefix + letter.toUpperCase());
}
