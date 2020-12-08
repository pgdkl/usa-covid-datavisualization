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
    'new_deaths_per_million',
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

