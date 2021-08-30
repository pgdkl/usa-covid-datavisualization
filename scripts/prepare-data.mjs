#!/usr/bin/env node
/**
 * Build the compact browser dataset from the Our World in Data snapshot.
 *
 * The source file (`owid-covid-data.json`, ~40 MB) contains far more fields
 * than the dashboard needs. This script keeps the metadata and metric fields
 * used by the charts, drops empty values, rounds floats to three decimals and
 * writes a minified JSON file to `public/data/covid-data.json`.
 *
 * Run from the repository root with `node scripts/prepare-data.mjs` (or
 * `npm run data:prepare`). Tests import `buildCompactDataset` directly, so the
 * CLI entry point is guarded and only runs when this file is executed.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

/** Absolute path to the repository root (the directory above `scripts/`). */
export const ROOT_DIR = path.resolve(SCRIPT_DIR, '..');

/** Path to the raw Our World in Data snapshot at the repository root. */
export const SOURCE_PATH = path.join(ROOT_DIR, 'owid-covid-data.json');

/** Path where the compact browser dataset is written. */
export const OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'covid-data.json');

/** Ordered fields kept for every daily row in the compact dataset. */
export const OUTPUT_FIELDS = [
    'date',
    'new_cases',
    'new_deaths',
    'total_cases',
    'total_deaths',
    'new_cases_smoothed',
    'new_deaths_smoothed',
    'new_cases_per_million',
    'new_cases_smoothed_per_million',
    'new_deaths_per_million',
    'new_deaths_smoothed_per_million',
    'total_cases_per_million',
    'total_deaths_per_million',
];

const METRIC_FIELDS = OUTPUT_FIELDS.filter((field) => field !== 'date');

/** Ordered per-country metadata fields (missing values become `null`). */
export const COUNTRY_META_FIELDS = [
    'location',
    'continent',
    'population',
    'population_density',
    'median_age',
    'aged_65_older',
    'gdp_per_capita',
    'life_expectancy',
];

const SOURCE_LABEL = 'Our World in Data — owid-covid-data.json';

/**
 * Round a finite number to a fixed number of decimals for compact output.
 *
 * @param {number} value - Numeric value to round.
 * @param {number} [decimals=3] - Maximum number of decimal places.
 * @returns {number | null} Rounded number, or `null` for non-finite input.
 */
export function roundTo(value, decimals = 3) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    const rounded = Number(value.toFixed(decimals));
    return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Format a byte count as kilobytes for the CLI summary.
 *
 * @param {number} bytes - File size in bytes.
 * @returns {string} Human-readable size such as `"9123.4 KB"`.
 */
export function formatKilobytes(bytes) {
    if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '0.0 KB';
    return `${(bytes / 1024).toFixed(1)} KB`;
}

/**
 * Check whether a value is a non-null, non-array object.
 *
 * @param {unknown} value - Value to inspect.
 * @returns {boolean} True for plain object-like values.
 */
function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validate the top-level shape of the raw snapshot before transforming it.
 *
 * @param {unknown} raw - Parsed contents of `owid-covid-data.json`.
 * @throws {Error} When the snapshot is not an object of countries or is empty.
 */
function assertValidRaw(raw) {
    if (!isPlainObject(raw)) {
        throw new Error('Invalid COVID-19 dataset: expected an object mapping location codes to countries.');
    }
    const codes = Object.keys(raw);
    if (codes.length === 0) {
        throw new Error('Invalid COVID-19 dataset: no countries found.');
    }
    for (const code of codes) {
        const entry = raw[code];
        if (!isPlainObject(entry)) {
            throw new Error(`Invalid country entry "${code}": expected an object with location and data.`);
        }
        if (typeof entry.location !== 'string' || entry.location.trim() === '') {
            throw new Error(`Invalid country entry "${code}": missing a string location.`);
        }
        if (!Array.isArray(entry.data)) {
            throw new Error(`Invalid country entry "${code}": data must be an array.`);
        }
    }
}

/**
 * Pick the metadata fields kept for a country, substituting `null` for gaps.
 *
 * @param {object} entry - Raw country entry.
 * @returns {object} Metadata fields in {@link COUNTRY_META_FIELDS} order.
 */
function extractMeta(entry) {
    const meta = {};
    for (const field of COUNTRY_META_FIELDS) {
        const value = entry[field];
        if (field === 'location') {
            meta[field] = entry.location;
        } else if (field === 'continent') {
            meta[field] = typeof value === 'string' && value.length > 0 ? value : null;
        } else if (typeof value === 'number' && Number.isFinite(value)) {
            meta[field] = roundTo(value);
        } else {
            meta[field] = null;
        }
    }
    return meta;
}

/**
 * Keep the date and finite metric values of one row, dropping other fields.
 *
 * @param {unknown} row - Raw daily row.
 * @returns {object | null} Compact row, or `null` when it has no usable data.
 */
function normalizeRow(row) {
    if (!isPlainObject(row) || typeof row.date !== 'string' || row.date.trim() === '') return null;
    const normalized = { date: row.date };
    let metricCount = 0;
    for (const field of METRIC_FIELDS) {
        const value = row[field];
        if (typeof value === 'number' && Number.isFinite(value)) {
            normalized[field] = roundTo(value);
            metricCount += 1;
        }
    }
    return metricCount > 0 ? normalized : null;
}

/**
 * Build a compact country record with cleaned rows sorted by date ascending.
 *
 * @param {object} entry - Raw country entry.
 * @returns {object} Compact country with metadata and `data` rows.
 */
function normalizeCountry(entry) {
    const meta = extractMeta(entry);
    const rows = [];
    for (const row of entry.data) {
        const normalized = normalizeRow(row);
        if (normalized) rows.push(normalized);
    }
    rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return { ...meta, data: rows };
}

/**
 * Find the earliest and latest row dates across all prepared countries.
 *
 * @param {Record<string, { data: Array<{ date: string }> }>} countries - Compact countries.
 * @returns {{ startDate: string | null, endDate: string | null }} Date bounds.
 */
function computeDateRange(countries) {
    let startDate = null;
    let endDate = null;
    for (const country of Object.values(countries)) {
        const rows = country.data;
        if (rows.length === 0) continue;
        const first = rows[0].date;
        const last = rows[rows.length - 1].date;
        if (startDate === null || first < startDate) startDate = first;
        if (endDate === null || last > endDate) endDate = last;
    }
    return { startDate, endDate };
}

/**
 * Transform the raw OWID snapshot into the compact dashboard dataset.
 *
 * @param {Record<string, object>} raw - Parsed contents of `owid-covid-data.json`.
 * @returns {{ meta: object, countries: Record<string, object> }} Compact dataset.
 * @throws {Error} When `raw` is not a non-empty mapping of valid country entries.
 */
export function buildCompactDataset(raw) {
    assertValidRaw(raw);
    const countries = {};
    for (const code of Object.keys(raw)) {
        countries[code] = normalizeCountry(raw[code]);
    }
    const { startDate, endDate } = computeDateRange(countries);
    return {
        meta: {
            source: SOURCE_LABEL,
            locations: Object.keys(countries).length,
            startDate,
            endDate,
            fields: [...OUTPUT_FIELDS],
        },
        countries,
    };
}

/**
 * Collect headline numbers about a prepared dataset for the CLI summary.
 *
 * @param {{ meta: object, countries: Record<string, { data: unknown[] }> }} dataset - Prepared dataset.
 * @param {number} [bytes=0] - Serialized size of the output file in bytes.
 * @returns {{ locations: number, rows: number, startDate: string | null, endDate: string | null, bytes: number, kilobytes: string }} Summary.
 */
export function summarizeCompactDataset(dataset, bytes = 0) {
    const entries = Object.values(dataset.countries);
    const rows = entries.reduce((total, country) => total + (Array.isArray(country.data) ? country.data.length : 0), 0);
    return {
        locations: entries.length,
        rows,
        startDate: dataset.meta ? dataset.meta.startDate : null,
        endDate: dataset.meta ? dataset.meta.endDate : null,
        bytes,
        kilobytes: formatKilobytes(bytes),
    };
}

/**
 * Read the raw snapshot, build the compact dataset and write it to disk.
 *
 * @param {{ sourcePath?: string, outputPath?: string }} [options] - Optional path overrides for tests.
 * @returns {Promise<{ dataset: object, json: string, bytes: number, outputPath: string }>} Write result.
 */
export async function writeCompactDataset(options = {}) {
    const { sourcePath = SOURCE_PATH, outputPath = OUTPUT_PATH } = options || {};
    const rawText = await readFile(sourcePath, 'utf8');
    const dataset = buildCompactDataset(JSON.parse(rawText));
    const json = JSON.stringify(dataset);
    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, json, 'utf8');
    return { dataset, json, bytes: Buffer.byteLength(json, 'utf8'), outputPath };
}

/**
 * CLI entry point: prepare the dataset and print a short summary line.
 *
 * @returns {Promise<object>} Summary of the written dataset.
 */
export async function main() {
    const { dataset, bytes } = await writeCompactDataset();
    const summary = summarizeCompactDataset(dataset, bytes);
    const relativeOutput = path.relative(ROOT_DIR, OUTPUT_PATH);
    console.log(
        `Prepared COVID-19 dataset: ${summary.locations} locations, ${summary.rows} rows, ` +
            `${summary.startDate} → ${summary.endDate}, ${summary.kilobytes} written to ${relativeOutput}`
    );
    return summary;
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : null;
if (invokedPath && import.meta.url === invokedPath) {
    main().catch((error) => {
        console.error(`Failed to prepare COVID-19 dataset: ${error.message}`);
        process.exitCode = 1;
    });
}
