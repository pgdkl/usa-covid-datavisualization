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

