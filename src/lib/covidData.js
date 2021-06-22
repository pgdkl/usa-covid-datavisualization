/**
 * Pure data helpers for the prepared COVID-19 dataset.
 *
 * All functions are defensive: unknown country codes, missing metrics and
 * malformed datasets return empty results rather than throwing, except for
 * {@link parseDataset} which turns validation errors into exceptions.
 */

/** Default countries compared in the dashboard. */
export const DEFAULT_COUNTRIES = ['USA', 'IND', 'ITA'];

/** Default metric shown when the dashboard loads. */
export const DEFAULT_METRIC = 'new_cases_smoothed';

/** Metric groups used to organise the metric selector. */
export const METRIC_GROUPS = [
    { id: 'cases', label: 'Cases' },
    { id: 'deaths', label: 'Deaths' },
    { id: 'rates', label: 'Per million' },
];

/** Metric catalog: id, labels, description, group and cumulative flag. */
export const METRICS = [
    {
        id: 'new_cases',
        label: 'New cases',
        shortLabel: 'New cases',
        description: 'Daily confirmed cases reported',
        group: 'cases',
        cumulative: false,
    },
    {
        id: 'new_cases_smoothed',
        label: 'New cases, 7-day average',
        shortLabel: '7-day avg',
        description: 'Seven-day rolling average of daily confirmed cases',
        group: 'cases',
        cumulative: false,
    },
    {
        id: 'total_cases',
        label: 'Total cases',
        shortLabel: 'Total cases',
        description: 'Cumulative confirmed cases since the start of the outbreak',
        group: 'cases',
        cumulative: true,
    },
    {
        id: 'new_deaths',
        label: 'New deaths',
        shortLabel: 'New deaths',
        description: 'Daily confirmed deaths reported',
        group: 'deaths',
        cumulative: false,
    },
    {
        id: 'new_deaths_smoothed',
        label: 'New deaths, 7-day average',
        shortLabel: '7-day avg',
        description: 'Seven-day rolling average of daily confirmed deaths',
        group: 'deaths',
        cumulative: false,
    },
    {
        id: 'total_deaths',
        label: 'Total deaths',
        shortLabel: 'Total deaths',
        description: 'Cumulative confirmed deaths since the start of the outbreak',
        group: 'deaths',
        cumulative: true,
    },
    {
        id: 'new_cases_per_million',
        label: 'New cases per million',
        shortLabel: 'New cases / M',
        description: 'Daily confirmed cases per million people',
        group: 'rates',
        cumulative: false,
    },
    {
        id: 'new_cases_smoothed_per_million',
        label: 'New cases per million, 7-day average',
        shortLabel: '7-day avg / M',
        description: 'Seven-day rolling average of daily cases per million people',
        group: 'rates',
        cumulative: false,
    },
    {
        id: 'total_cases_per_million',
        label: 'Total cases per million',
        shortLabel: 'Total cases / M',
        description: 'Cumulative confirmed cases per million people',
        group: 'rates',
        cumulative: true,
    },
    {
        id: 'new_deaths_per_million',
        label: 'New deaths per million',
        shortLabel: 'New deaths / M',
        description: 'Daily confirmed deaths per million people',
        group: 'rates',
        cumulative: false,
    },
    {
        id: 'new_deaths_smoothed_per_million',
        label: 'New deaths per million, 7-day average',
        shortLabel: '7-day avg / M',
        description: 'Seven-day rolling average of daily deaths per million people',
        group: 'rates',
        cumulative: false,
    },
    {
        id: 'total_deaths_per_million',
        label: 'Total deaths per million',
        shortLabel: 'Total deaths / M',
        description: 'Cumulative confirmed deaths per million people',
        group: 'rates',
        cumulative: true,
    },
];

/**
 * Look up a metric definition by id.
 *
 * @param {string} id - Metric id.
 * @returns {object | undefined} Matching metric definition, if any.
 */
export function getMetric(id) {
    return METRICS.find((metric) => metric.id === id);
}

/**
 * Check whether a location code is an OWID aggregate (for example `OWID_WRL`).
 *
 * @param {unknown} code - Location code.
 * @returns {boolean} True when the code starts with `OWID_`.
 */
export function isAggregateCode(code) {
    return typeof code === 'string' && code.startsWith('OWID_');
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
 * Check whether a value is a real calendar date in `YYYY-MM-DD` form.
 *
 * @param {unknown} value - Candidate date string.
 * @returns {boolean} True for valid ISO calendar dates.
 */
function isIsoDateString(value) {
    if (typeof value !== 'string') return false;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
    );
}

/**
 * Validate optional dataset metadata date strings.
 *
 * @param {unknown} meta - Dataset `meta` property.
 * @param {string[]} errors - Error accumulator.
 */
function validateMeta(meta, errors) {
    if (meta === undefined || meta === null) return;
    if (!isPlainObject(meta)) {
        errors.push('Dataset.meta must be an object when provided.');
        return;
    }
    if (meta.startDate !== undefined && typeof meta.startDate !== 'string') {
        errors.push('Dataset.meta.startDate must be a string.');
    }
    if (meta.endDate !== undefined && typeof meta.endDate !== 'string') {
        errors.push('Dataset.meta.endDate must be a string.');
    }
}

/**
 * Validate one country entry: location string, data array, ISO dates and order.
 *
 * @param {string} code - Location code key.
 * @param {unknown} country - Country object to validate.
 * @param {string[]} errors - Error accumulator.
 */
function validateCountry(code, country, errors) {
    if (!isPlainObject(country)) {
        errors.push(`Countries.${code} must be an object.`);
        return;
    }
    if (typeof country.location !== 'string' || country.location.trim() === '') {
        errors.push(`Countries.${code}.location must be a non-empty string.`);
    }
    if (!Array.isArray(country.data)) {
        errors.push(`Countries.${code}.data must be an array.`);
        return;
    }
    let previousDate = null;
    for (let index = 0; index < country.data.length; index += 1) {
        const row = country.data[index];
        const rowPath = `Countries.${code}.data[${index}]`;
        if (!isPlainObject(row)) {
            errors.push(`${rowPath} must be an object.`);
            continue;
        }
        if (!isIsoDateString(row.date)) {
            errors.push(`${rowPath}.date must be an ISO date string (YYYY-MM-DD).`);
            continue;
        }
        if (previousDate !== null && row.date < previousDate) {
            errors.push(`Countries.${code}.data must be sorted by date ascending (index ${index}).`);
        }
        previousDate = row.date;
    }
}

/**
 * Validate the overall dataset structure without mutating it.
 *
 * @param {unknown} dataset - Dataset object to check.
 * @returns {{ valid: boolean, errors: string[] }} Validation result and error messages.
 */
export function validateDataset(dataset) {
    const errors = [];
    if (!isPlainObject(dataset)) {
        errors.push('Dataset must be an object.');
        return { valid: false, errors };
    }
    const { countries } = dataset;
    if (!isPlainObject(countries) || Object.keys(countries).length === 0) {
        errors.push('Dataset.countries must be a non-empty object mapping location codes to countries.');
    } else {
        for (const [code, country] of Object.entries(countries)) {
            validateCountry(code, country, errors);
        }
    }
    validateMeta(dataset.meta, errors);
    return { valid: errors.length === 0, errors };
}

/**
 * Validate a dataset and throw on the first problem.
 *
 * @param {unknown} raw - Dataset object.
 * @returns {object} The same dataset object when valid.
 * @throws {Error} With the first validation error when invalid.
 */
export function parseDataset(raw) {
    const { valid, errors } = validateDataset(raw);
    if (!valid) {
        throw new Error(errors[0] || 'Invalid COVID-19 dataset.');
    }
    return raw;
}

/**
 * List countries sorted by display name, optionally including aggregates.
 *
 * @param {object} dataset - Prepared dataset.
 * @param {{ includeAggregates?: boolean }} [options] - Listing options.
 * @returns {Array<{ code: string, location: string, continent: string | null, population: number | null }>} Country summaries.
 */
export function listCountries(dataset, options = {}) {
    const { includeAggregates = false } = options || {};
    const countries = dataset && isPlainObject(dataset.countries) ? dataset.countries : null;
    if (!countries) return [];
    const list = [];
    for (const [code, country] of Object.entries(countries)) {
        if (!isPlainObject(country)) continue;
        if (!includeAggregates && isAggregateCode(code)) continue;
        list.push({
            code,
            location: typeof country.location === 'string' ? country.location : code,
            continent: typeof country.continent === 'string' ? country.continent : null,
            population:
                typeof country.population === 'number' && Number.isFinite(country.population)
                    ? country.population
                    : null,
        });
    }
    list.sort((a, b) => a.location.localeCompare(b.location, 'en') || a.code.localeCompare(b.code, 'en'));
    return list;
}

/**
 * Look up a country record by its location code.
 *
 * @param {object} dataset - Prepared dataset.
 * @param {string} code - Location code such as `"USA"`.
 * @returns {object | null} Country record, or `null` when unknown.
 */
export function getCountry(dataset, code) {
    if (!dataset || !isPlainObject(dataset.countries) || typeof code !== 'string') return null;
    if (!Object.prototype.hasOwnProperty.call(dataset.countries, code)) return null;
    const country = dataset.countries[code];
    return isPlainObject(country) ? country : null;
}

/**
 * Compute the earliest and latest valid row dates across all countries.
 *
 * @param {object} dataset - Prepared dataset.
 * @returns {{ start: string | null, end: string | null }} Computed date bounds.
 */
function computeDateRange(dataset) {
    let start = null;
    let end = null;
    if (!dataset || !isPlainObject(dataset.countries)) return { start, end };
    for (const country of Object.values(dataset.countries)) {
        if (!isPlainObject(country) || !Array.isArray(country.data)) continue;
        for (const row of country.data) {
            if (!row || typeof row.date !== 'string' || !isIsoDateString(row.date)) continue;
            if (start === null || row.date < start) start = row.date;
            if (end === null || row.date > end) end = row.date;
        }
    }
    return { start, end };
}

/**
 * Find the dataset's ISO date range, preferring valid metadata bounds.
 *
 * @param {object} dataset - Prepared dataset.
 * @returns {{ start: string | null, end: string | null }} ISO date bounds.
 */
export function findDateRange(dataset) {
    const computed = computeDateRange(dataset);
    const meta = dataset && isPlainObject(dataset.meta) ? dataset.meta : {};
    const start = isIsoDateString(meta.startDate) ? meta.startDate : computed.start;
    const end = isIsoDateString(meta.endDate) ? meta.endDate : computed.end;
    return { start, end };
}

/**
 * Extract an ascending series of finite metric values for one country.
 *
 * @param {object} country - Country record with a `data` array.
 * @param {string} metricId - Field name to read from each row.
 * @param {{ from?: string, to?: string }} [options] - Inclusive ISO date bounds.
 * @returns {Array<{ date: string, value: number }>} Series points sorted by date.
 */
export function getMetricSeries(country, metricId, options = {}) {
    const { from, to } = options || {};
    if (!isPlainObject(country) || !Array.isArray(country.data) || typeof metricId !== 'string') return [];
    const points = [];
    for (const row of country.data) {
        if (!row || typeof row.date !== 'string') continue;
        if (typeof from === 'string' && row.date < from) continue;
        if (typeof to === 'string' && row.date > to) continue;
        const value = row[metricId];
        if (typeof value === 'number' && Number.isFinite(value)) {
            points.push({ date: row.date, value });
        }
    }
    points.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return points;
}

/**
 * Build labelled metric series for a list of country codes, skipping unknown codes.
 *
 * @param {object} dataset - Prepared dataset.
 * @param {string[]} codes - Location codes in display order.
 * @param {string} metricId - Metric field to read.
 * @param {{ from?: string, to?: string }} [options] - Inclusive ISO date bounds.
 * @returns {Array<{ code: string, label: string, values: Array<{ date: string, value: number }> }>} Comparison series.
 */
export function getComparisonSeries(dataset, codes, metricId, options = {}) {
    if (!Array.isArray(codes)) return [];
    const series = [];
    for (const code of codes) {
        const country = getCountry(dataset, code);
        if (!country) continue;
        series.push({
            code,
            label: typeof country.location === 'string' ? country.location : code,
            values: getMetricSeries(country, metricId, options),
        });
    }
    return series;
}

/**
 * Find the last valid point of a metric for one country.
 *
 * @param {object} country - Country record.
 * @param {string} metricId - Metric field to read.
 * @returns {{ date: string, value: number } | null} Latest valid point, or `null`.
 */
export function latestPoint(country, metricId) {
    const points = getMetricSeries(country, metricId);
    return points.length > 0 ? points[points.length - 1] : null;
}

/**
 * Find the latest row date present in a country's data array.
 *
 * @param {object} country - Country record.
 * @returns {string | null} Latest ISO date string, or `null` when unavailable.
 */
function latestCountryDate(country) {
    if (!isPlainObject(country) || !Array.isArray(country.data)) return null;
    let latest = null;
    for (const row of country.data) {
        if (!row || typeof row.date !== 'string') continue;
        if (latest === null || row.date > latest) latest = row.date;
    }
    return latest;
}

/**
 * Collect latest headline statistics for the requested country codes.
 *
 * @param {object} dataset - Prepared dataset.
 * @param {string[]} codes - Location codes in display order.
 * @returns {Array<{ code: string, location: string, population: number | null, date: string | null, totalCases: number | null, totalDeaths: number | null, newCasesSmoothed: number | null, newDeathsSmoothed: number | null, totalCasesPerMillion: number | null, totalDeathsPerMillion: number | null }>} Latest stats per known code.
 */
export function getLatestStats(dataset, codes) {
    if (!Array.isArray(codes)) return [];
    const stats = [];
    for (const code of codes) {
        const country = getCountry(dataset, code);
        if (!country) continue;
        const metricValue = (metricId) => {
            const point = latestPoint(country, metricId);
            return point ? point.value : null;
        };
        stats.push({
            code,
            location: typeof country.location === 'string' ? country.location : code,
            population:
                typeof country.population === 'number' && Number.isFinite(country.population)
                    ? country.population
                    : null,
            date: latestCountryDate(country),
            totalCases: metricValue('total_cases'),
            totalDeaths: metricValue('total_deaths'),
            newCasesSmoothed: metricValue('new_cases_smoothed'),
            newDeathsSmoothed: metricValue('new_deaths_smoothed'),
            totalCasesPerMillion: metricValue('total_cases_per_million'),
            totalDeathsPerMillion: metricValue('total_deaths_per_million'),
        });
    }
    return stats;
}

/**
 * Compare two ranking candidates by value descending, then display name.
 *
 * @param {{ value: number, location: string, code: string }} a - First entry.
 * @param {{ value: number, location: string, code: string }} b - Second entry.
 * @returns {number} Sort comparator result.
 */
function compareRankedEntries(a, b) {
    if (b.value !== a.value) return b.value - a.value;
    const byLocation = a.location.localeCompare(b.location, 'en');
    if (byLocation !== 0) return byLocation;
    return a.code.localeCompare(b.code, 'en');
}

/**
 * Rank non-aggregate countries by their latest value of a metric.
 *
 * @param {object} dataset - Prepared dataset.
 * @param {string} metricId - Metric field to rank by.
 * @param {{ limit?: number | null, continent?: string | null }} [options] - Ranking options; `limit` of `0` or `null` returns all.
 * @returns {Array<{ rank: number, code: string, location: string, continent: string | null, value: number, date: string }>} Ranked entries, 1-based.
 */
export function rankCountries(dataset, metricId, options = {}) {
    const { limit = 10, continent = null } = options || {};
    if (!dataset || !isPlainObject(dataset.countries)) return [];
    const entries = [];
    for (const [code, country] of Object.entries(dataset.countries)) {
        if (!isPlainObject(country) || isAggregateCode(code)) continue;
        const countryContinent = typeof country.continent === 'string' ? country.continent : null;
        if (continent !== null && continent !== undefined && countryContinent !== continent) continue;
        const point = latestPoint(country, metricId);
        if (!point) continue;
        entries.push({
            code,
            location: typeof country.location === 'string' ? country.location : code,
            continent: countryContinent,
            value: point.value,
            date: point.date,
        });
    }
    entries.sort(compareRankedEntries);
    const ranked = entries.map((entry, index) => ({ rank: index + 1, ...entry }));
    if (limit === null || limit === undefined || limit === 0) return ranked;
    if (typeof limit !== 'number' || !Number.isFinite(limit) || limit < 0) return ranked;
    return ranked.slice(0, Math.floor(limit));
}

/**
 * Summarise counts, date range and world totals for a dataset.
 *
 * @param {object} dataset - Prepared dataset.
 * @returns {{ countries: number, aggregates: number, startDate: string | null, endDate: string | null, rows: number, world: { code: string, location: string, totalCases: number | null, totalDeaths: number | null, date: string | null } | null }} Dataset summary.
 */
export function summarizeDataset(dataset) {
    if (!dataset || !isPlainObject(dataset.countries)) {
        return { countries: 0, aggregates: 0, startDate: null, endDate: null, rows: 0, world: null };
    }
    let countries = 0;
    let aggregates = 0;
    let rows = 0;
    for (const [code, country] of Object.entries(dataset.countries)) {
        if (isAggregateCode(code)) aggregates += 1;
        else countries += 1;
        if (isPlainObject(country) && Array.isArray(country.data)) rows += country.data.length;
    }
    const { start, end } = findDateRange(dataset);
    const worldCountry = getCountry(dataset, 'OWID_WRL');
    let world = null;
    if (worldCountry) {
        const cases = latestPoint(worldCountry, 'total_cases');
        const deaths = latestPoint(worldCountry, 'total_deaths');
        world = {
            code: 'OWID_WRL',
            location: typeof worldCountry.location === 'string' ? worldCountry.location : 'World',
            totalCases: cases ? cases.value : null,
            totalDeaths: deaths ? deaths.value : null,
            date: latestCountryDate(worldCountry),
        };
    }
    return { countries, aggregates, startDate: start, endDate: end, rows, world };
}

/**
 * Parse an ISO day string into a UTC timestamp at midnight.
 *
 * @param {string} isoDate - Date in `YYYY-MM-DD` form.
 * @returns {number | null} UTC milliseconds, or `null` when malformed.
 */
function parseIsoDay(isoDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate));
    if (!match) return null;
    const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isFinite(time) ? time : null;
}

/**
 * Count whole UTC days between two ISO dates.
 *
 * @param {string} startDate - Earlier ISO date.
 * @param {string} endDate - Later ISO date.
 * @returns {number | null} Day difference, or `null` for malformed input.
 */
function daysBetween(startDate, endDate) {
    const start = parseIsoDay(startDate);
    const end = parseIsoDay(endDate);
    if (start === null || end === null) return null;
    return Math.round((end - start) / 86400000);
}

/**
 * Align several countries' metric series to the day each crossed a threshold.
 *
 * @param {object} dataset - Prepared dataset.
 * @param {string[]} codes - Location codes in display order.
 * @param {string} metricId - Metric field to plot after the anchor.
 * @param {{ baseMetric?: string, threshold?: number }} [options] - Threshold options.
 * @returns {Array<{ code: string, label: string, anchorDate: string, threshold: number, values: Array<{ day: number, date: string, value: number }> }>} Aligned series, omitting countries that never reach the threshold.
 */
export function alignSeriesByThreshold(dataset, codes, metricId, options = {}) {
    const { baseMetric = 'total_cases', threshold = 100 } = options || {};
    if (!Array.isArray(codes)) return [];
    const targetThreshold = typeof threshold === 'number' && Number.isFinite(threshold) ? threshold : 100;
    const aligned = [];
    for (const code of codes) {
        const country = getCountry(dataset, code);
        if (!country) continue;
        const baseSeries = getMetricSeries(country, baseMetric);
        const anchor = baseSeries.find((point) => point.value >= targetThreshold);
        if (!anchor) continue;
        const anchorDate = anchor.date;
        const values = getMetricSeries(country, metricId, { from: anchorDate }).map((point) => ({
            day: daysBetween(anchorDate, point.date),
            date: point.date,
            value: point.value,
        }));
        aligned.push({
            code,
            label: typeof country.location === 'string' ? country.location : code,
            anchorDate,
            threshold: targetThreshold,
            values,
        });
    }
    return aligned;
}
