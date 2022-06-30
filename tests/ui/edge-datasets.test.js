import { describe, it, expect } from 'vitest';
import { startDashboard } from '../../src/app.js';
import { validateDataset } from '../../src/lib/covidData.js';

/**
 * Create and attach a dashboard root element.
 *
 * @returns {HTMLDivElement} Mounted root.
 */
function mountRoot() {
    const root = document.createElement('div');
    document.body.append(root);
    return root;
}

describe('minimal and unusual datasets', () => {
    it('treats a single country with no metric values as an empty comparison', async () => {
        const dataset = {
            countries: {
                USA: { location: 'United States', data: [{ date: '2020-03-01' }] },
            },
        };
        expect(validateDataset(dataset).valid).toBe(true);
        const root = mountRoot();
        const controller = await startDashboard(root, { data: dataset });

        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });
        expect(root.querySelector('[data-kpi="total-cases"] [data-kpi-value]').textContent).toBe(
            '—'
        );
        expect(root.querySelector('[data-kpi="world"] [data-kpi-value]').textContent).toBe('—');
        expect(root.querySelector('[data-kpi="world"] [data-kpi-note]').textContent).toBe(
            'No World aggregate is available in this dataset.'
        );
        expect(root.querySelector('[data-kpi="rank"] [data-kpi-value]').textContent).toBe('—');
        expect(root.querySelector('[data-kpi="rank"] [data-kpi-note]').textContent).toBe(
            'The United States is not ranked in this dataset.'
        );

        const empty = root.querySelector('#line-chart [data-empty="chart-empty"]');
        expect(empty).not.toBeNull();
        expect(empty.textContent).toContain(
            'No new cases, 7-day average values are available for the selected countries.'
        );
        expect(root.querySelector('#ranking-chart [data-empty="ranking-empty"]')).not.toBeNull();
        expect(root.querySelector('#ranking-subtitle').textContent).toBe(
            'Top 0 countries by new cases, 7-day average (latest value in the snapshot).'
        );

        const row = root.querySelector('#stats-table tr[data-code="USA"]');
        expect(row.querySelector('td[data-col="totalCases"]').textContent).toBe('—');
        expect(row.querySelector('td[data-col="population"]').textContent).toBe('—');

        const countrySelect = root.querySelector('#country-select');
        expect(countrySelect.disabled).toBe(true);
        expect(countrySelect.options[0].textContent).toBe('No more countries available');
        expect(root.querySelector('[data-limit-hint]').textContent).toBe(
            'All 1 countries in this dataset are already selected.'
        );

        controller.setMode('aligned');
        expect(root.querySelector('#chart-note').hidden).toBe(false);
        expect(root.querySelector('#chart-note').textContent).toBe(
            'Not shown: United States has not reached 100 cases in this dataset, so it is left out of this view.'
        );
        expect(root.querySelector('#line-chart .chart-empty__text').textContent).toContain(
            'None of the selected countries have reached 100 cases in this dataset.'
        );
        controller.destroy();
    });

    it('plots single-point timeline and aligned series for a one-row country', async () => {
        const dataset = {
            meta: { startDate: '2020-03-01', endDate: '2020-03-01' },
            countries: {
                USA: {
                    location: 'United States',
                    population: 331002651,
                    data: [
                        {
                            date: '2020-03-01',
                            new_cases: 150,
                            total_cases: 150,
                            total_deaths: 0,
                            new_cases_smoothed: 12.5,
                            new_deaths: 0,
                            new_deaths_smoothed: 0,
                        },
                    ],
                },
            },
        };
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: dataset,
            initialCountries: ['USA'],
        });

        expect(root.querySelector('[data-kpi="total-cases"] [data-kpi-value]').textContent).toBe(
            '150'
        );
        expect(root.querySelector('[data-kpi="rank"] [data-kpi-value]').textContent).toBe('#1');
        expect(root.querySelector('[data-kpi="rank"] [data-kpi-note]').textContent).toBe(
            'of 1 countries and territories ranked by total cases'
        );
        expect(root.querySelector('header.hero [data-as-of]').textContent).toBe(
            'As of Mar 1, 2020'
        );

        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg).not.toBeNull();
        expect(svg.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe('1');
        expect(svg.querySelector('path.series-line').getAttribute('d')).not.toContain('NaN');
        expect(svg.querySelector('.series-end')).not.toBeNull();

        controller.setMode('aligned');
        const alignedSvg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(alignedSvg).not.toBeNull();
        expect(alignedSvg.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe(
            '1'
        );
        expect(alignedSvg.querySelector('.axis-label--x').textContent).toBe(
            'Days since 100 cases'
        );
        controller.destroy();
    });

    it('drops zero and negative values on a log scale for a death metric', async () => {
        const dataset = {
            countries: {
                USA: {
                    location: 'United States',
                    data: [
                        { date: '2020-03-01', total_deaths: 0 },
                        { date: '2020-03-02', total_deaths: 4 },
                    ],
                },
                IND: {
                    location: 'India',
                    data: [
                        { date: '2020-03-01', total_deaths: 0 },
                        { date: '2020-03-02', total_deaths: 0 },
                    ],
                },
            },
        };
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: dataset,
            initialCountries: ['USA', 'IND'],
            initialMetric: 'total_deaths',
            initialScale: 'log',
        });

        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg).not.toBeNull();
        expect(svg.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe('1');
        expect(svg.querySelector('g.series[data-series-code="IND"]').dataset.pointCount).toBe('0');
        const indLegend = root.querySelector('.legend-item[data-code="IND"]');
        expect(indLegend.classList.contains('is-muted')).toBe(true);
        expect(indLegend.querySelector('.legend-item__meta').textContent).toBe('not on log scale');
        controller.destroy();
    });

    it('handles a dataset that only contains an aggregate location', async () => {
        const dataset = {
            countries: {
                OWID_WRL: {
                    location: 'World',
                    continent: null,
                    data: [
                        { date: '2020-03-01', total_cases: 1000, total_deaths: 20 },
                        { date: '2020-03-02', total_cases: 1200, total_deaths: 25 },
                    ],
                },
            },
        };
        const root = mountRoot();
        const controller = await startDashboard(root, { data: dataset });

        expect(controller.getState().countries).toEqual([]);
        expect(root.querySelector('[data-kpi="world"] [data-kpi-value]').textContent).toBe('1,200');
        expect(root.querySelector('[data-kpi="world"] [data-kpi-note]').textContent).toBe(
            'World deaths: 25 · as of Mar 2, 2020'
        );
        expect(root.querySelector('#line-chart [data-empty="chart-empty"]')).not.toBeNull();
        expect(root.querySelector('#ranking-chart [data-empty="ranking-empty"]')).not.toBeNull();
        expect(root.querySelector('#stats-table [data-empty="stats-empty"]')).not.toBeNull();
        controller.destroy();
    });

    it('renders a zero-only dataset with zero-width bars and a log-scale notice', async () => {
        const dataset = {
            countries: {
                NZL: {
                    location: 'New Zealand',
                    data: [
                        { date: '2020-03-01', total_cases: 0, new_cases_smoothed: 0 },
                        { date: '2020-03-02', total_cases: 0, new_cases_smoothed: 0 },
                    ],
                },
            },
        };
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: dataset,
            initialCountries: ['NZL'],
        });

        const row = root.querySelector('#ranking-chart .rank-row[data-code="NZL"]');
        expect(row.querySelector('.rank-row__value').textContent).toBe('0');
        expect(row.querySelector('.rank-row__bar').style.width).toBe('0%');

        controller.setMetric('total_cases');
        controller.setScale('log');
        expect(root.querySelector('#line-chart [data-empty="chart-log-empty"]')).not.toBeNull();
        expect(root.querySelector('#line-chart svg.line-chart__svg')).toBeNull();

        controller.setScale('linear');
        expect(root.querySelector('#line-chart svg.line-chart__svg')).not.toBeNull();
        controller.destroy();
    });
});
