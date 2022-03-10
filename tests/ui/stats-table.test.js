import { describe, it, expect } from 'vitest';
import { startDashboard } from '../../src/app.js';
import { createFixture } from './fixture.js';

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

/**
 * Read a table row as a map of column key -> text.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @param {string} code - Country code.
 * @returns {{ country: string, cells: Record<string, string> }} Row content.
 */
function readRow(root, code) {
    const row = root.querySelector(`#stats-table tr[data-code="${code}"]`);
    const cells = {};
    for (const cell of row.querySelectorAll('td[data-col]')) {
        cells[cell.dataset.col] = cell.textContent;
    }
    return {
        country: row.querySelector('th .stats-table__name').textContent,
        cells,
    };
}

describe('latest statistics table', () => {
    it('renders columns, caption and rows for the default countries', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const table = root.querySelector('#stats-table table.stats-table');
        expect(table).not.toBeNull();
        expect(table.closest('.table-scroll')).not.toBeNull();
        expect(table.querySelector('caption').textContent).toBe(
            'Latest available COVID-19 statistics for the selected countries'
        );
        const headers = [...table.querySelectorAll('thead th')].map((th) => th.textContent);
        expect(headers).toEqual([
            'Country',
            'Total cases',
            'Total deaths',
            'New cases (7-day avg)',
            'New deaths (7-day avg)',
            'Cases / million',
            'Deaths / million',
            'Population',
        ]);
        expect([...table.querySelectorAll('tbody tr')].map((tr) => tr.dataset.code)).toEqual([
            'USA',
            'IND',
            'ITA',
        ]);
        // Numeric header cells are right aligned via the .num class.
        expect(table.querySelectorAll('thead th.num')).toHaveLength(7);
        // Row headers identify each country.
        const usaRow = table.querySelector('tbody tr[data-code="USA"]');
        expect(usaRow.querySelector('th').getAttribute('scope')).toBe('row');
        expect(usaRow.classList.contains('is-usa')).toBe(true);
        controller.destroy();
    });

    it('formats every latest metric with the right precision', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(readRow(root, 'USA')).toEqual({
            country: 'United States',
            cells: {
                totalCases: '5,130',
                totalDeaths: '210',
                newCasesSmoothed: '265',
                newDeathsSmoothed: '32',
                totalCasesPerMillion: '15.5',
                totalDeathsPerMillion: '0.63',
                population: '331,002,651',
            },
        });
        expect(readRow(root, 'IND').cells).toEqual({
            totalCases: '260',
            totalDeaths: '32',
            newCasesSmoothed: '24',
            newDeathsSmoothed: '4',
            totalCasesPerMillion: '0.19',
            totalDeathsPerMillion: '0.02',
            population: '1,380,004,385',
        });
        expect(readRow(root, 'ITA').cells).toEqual({
            totalCases: '15,113',
            totalDeaths: '463',
            newCasesSmoothed: '1,769',
            newDeathsSmoothed: '82',
            totalCasesPerMillion: '250.0',
            totalDeathsPerMillion: '7.66',
            population: '60,461,826',
        });
        for (const cell of root.querySelectorAll('#stats-table td.num')) {
            expect(cell.classList.contains('num')).toBe(true);
        }
        controller.destroy();
    });

    it('updates rows and subtitle when countries are added or removed', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(root.querySelector('#table-subtitle').textContent).toBe(
            'Latest available figures for 3 selected countries.'
        );

        root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').click();
        expect(
            [...root.querySelectorAll('#stats-table tbody tr')].map((tr) => tr.dataset.code)
        ).toEqual(['USA', 'IND', 'ITA', 'GBR']);
        expect(readRow(root, 'GBR').cells).toEqual({
            totalCases: '690',
            totalDeaths: '190',
            newCasesSmoothed: '143',
            newDeathsSmoothed: '21',
            totalCasesPerMillion: '10.2',
            totalDeathsPerMillion: '2.80',
            population: '67,886,011',
        });
        expect(root.querySelector('#table-subtitle').textContent).toBe(
            'Latest available figures for 4 selected countries.'
        );

        root.querySelector('.chip[data-code="IND"] .chip__remove').click();
        expect(
            [...root.querySelectorAll('#stats-table tbody tr')].map((tr) => tr.dataset.code)
        ).toEqual(['USA', 'ITA', 'GBR']);
        controller.setCountries(['USA']);
        expect(root.querySelector('#table-subtitle').textContent).toBe(
            'Latest available figures for 1 selected country.'
        );
        controller.destroy();
    });

    it('shows em dashes for missing values and marks the cells', async () => {
        const fixture = createFixture();
        for (const row of fixture.countries.NZL.data) {
            row.total_deaths = null;
            row.new_deaths_smoothed = null;
        }
        delete fixture.countries.NZL.population;
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: fixture,
            initialCountries: ['USA', 'NZL'],
        });

        const nzl = readRow(root, 'NZL');
        expect(nzl.cells.totalDeaths).toBe('—');
        expect(nzl.cells.newDeathsSmoothed).toBe('—');
        expect(nzl.cells.population).toBe('—');
        const missingCell = root.querySelector(
            '#stats-table tr[data-code="NZL"] td[data-col="totalDeaths"]'
        );
        expect(missingCell.classList.contains('is-missing')).toBe(true);
        controller.destroy();
    });

    it('shows an empty state and clears rows when no countries are selected', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries([]);

        expect(root.querySelector('#stats-table table')).toBeNull();
        const empty = root.querySelector('#stats-table [data-empty="stats-empty"]');
        expect(empty).not.toBeNull();
        expect(empty.textContent).toContain('No countries selected');
        expect(root.querySelector('#table-subtitle').textContent).toBe(
            'No countries selected yet.'
        );
        controller.destroy();
    });

    it('keeps all latest metrics visible regardless of the selected chart metric', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const before = readRow(root, 'USA');
        controller.setMetric('total_deaths_per_million');
        controller.setMode('aligned');
        expect(readRow(root, 'USA')).toEqual(before);
        controller.destroy();
    });

    it('handles a dataset row where the latest date has a null total but earlier values exist', async () => {
        const fixture = createFixture();
        fixture.countries.USA.data[11].total_cases = null;
        const root = mountRoot();
        const controller = await startDashboard(root, { data: fixture });
        // getLatestStats falls back to the last non-null point (4,000 on Mar 11).
        expect(readRow(root, 'USA').cells.totalCases).toBe('4,000');
        controller.destroy();
    });
});
