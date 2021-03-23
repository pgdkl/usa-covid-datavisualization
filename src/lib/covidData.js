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

