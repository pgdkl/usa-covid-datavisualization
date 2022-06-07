/**
 * Loader for the prepared production dataset used by integration-style UI
 * tests. The parsed dataset is cached per test file.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let cachedDataset = null;

/**
 * Read and parse `public/data/covid-data.json`.
 *
 * @returns {object} Prepared COVID-19 dataset (Our World in Data snapshot).
 */
export function loadRealDataset() {
    if (cachedDataset === null) {
        const here = dirname(fileURLToPath(import.meta.url));
        const file = join(here, '../../public/data/covid-data.json');
        cachedDataset = JSON.parse(readFileSync(file, 'utf8'));
    }
    return cachedDataset;
}
