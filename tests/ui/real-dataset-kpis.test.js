import { describe, it, expect } from 'vitest';
import { startDashboard } from '../../src/app.js';
import { loadRealDataset } from './realFixture.js';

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
 * Read a KPI card's value and note.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @param {string} key - KPI key.
 * @returns {{ value: string, note: string }} KPI text.
 */
function readKpi(root, key) {
    const card = root.querySelector(`[data-kpi="${key}"]`);
    return {
        value: card.querySelector('[data-kpi-value]').textContent,
        note: card.querySelector('[data-kpi-note]').textContent,
    };
}

describe('prepared dataset dashboard: headline figures', () => {
    it('loads the real snapshot with the documented defaults', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA', 'IND', 'ITA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });

        const hero = root.querySelector('header.hero');
        expect(hero.querySelector('[data-as-of]').textContent).toBe('As of Oct 21, 2020');
        expect(hero.querySelector('.hero__subtitle').textContent).toContain(
            'Dec 31, 2019 – Oct 21, 2020'
        );
        expect(hero.querySelector('[data-hero-fact="countries"]').textContent).toContain(
            '210 countries and territories'
        );
        expect(hero.querySelector('[data-hero-fact="rows"]').textContent).toContain(
            '50,959 daily records'
        );
        expect(hero.querySelector('[data-hero-fact="aggregates"]').textContent).toContain(
            '2 aggregates'
        );
        controller.destroy();
    });

    it('shows the snapshot KPI figures for the USA, the World and the USA rank', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        expect(readKpi(root, 'total-cases')).toEqual({
            value: '8,273,304',
            note: 'Cumulative confirmed cases · as of Oct 21, 2020 · 8.27M',
        });
        expect(readKpi(root, 'total-deaths')).toEqual({
            value: '221,066',
            note: 'Cumulative confirmed deaths · as of Oct 21, 2020 · 221.07K',
        });
        expect(readKpi(root, 'new-cases-smoothed').value).toBe('59,513');
        expect(readKpi(root, 'new-cases-smoothed').note).toContain('Oct 21, 2020');
        expect(readKpi(root, 'cases-per-million').value).toBe('24,994.7');
        expect(readKpi(root, 'cases-per-million').note).toContain('Deaths per million: 667.9');
        expect(readKpi(root, 'world').value).toBe('40,856,197');
        expect(readKpi(root, 'world').note).toBe(
            'World deaths: 1,125,756 · as of Oct 21, 2020'
        );
        expect(readKpi(root, 'rank').value).toBe('#1');
        expect(readKpi(root, 'rank').note).toBe(
            'of 209 countries and territories ranked by total cases'
        );
        controller.destroy();
    });

    it('fills the stats table with the latest figures for the default countries', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        const readCells = (code) => {
            const row = root.querySelector(`#stats-table tr[data-code="${code}"]`);
            const cells = {};
            for (const cell of row.querySelectorAll('td[data-col]')) {
                cells[cell.dataset.col] = cell.textContent;
            }
            return cells;
        };

        expect(root.querySelector('#stats-table tr[data-code="USA"] .stats-table__name').textContent).toBe(
            'United States'
        );
        expect(readCells('USA')).toEqual({
            totalCases: '8,273,304',
            totalDeaths: '221,066',
            newCasesSmoothed: '59,513',
            newDeathsSmoothed: '738',
            totalCasesPerMillion: '24,994.7',
            totalDeathsPerMillion: '667.9',
            population: '331,002,647',
        });
        expect(readCells('IND')).toEqual({
            totalCases: '7,651,107',
            totalDeaths: '115,914',
            newCasesSmoothed: '58,817',
            newDeathsSmoothed: '761',
            totalCasesPerMillion: '5,544.3',
            totalDeathsPerMillion: '84.0',
            population: '1,380,004,385',
        });
        expect(readCells('ITA')).toEqual({
            totalCases: '434,449',
            totalDeaths: '36,705',
            newCasesSmoothed: '9,855',
            newDeathsSmoothed: '66',
            totalCasesPerMillion: '7,185.5',
            totalDeathsPerMillion: '607.1',
            population: '60,461,828',
        });
        controller.destroy();
    });

    it('ranks the top 10 countries by the default 7-day average metric', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        const rows = [...root.querySelectorAll('#ranking-chart .rank-row')];
        expect(rows).toHaveLength(10);
        expect(rows.map((row) => row.dataset.code)).toEqual([
            'USA',
            'IND',
            'FRA',
            'BRA',
            'GBR',
            'RUS',
            'ARG',
            'ESP',
            'ITA',
            'CZE',
        ]);
        expect(rows.map((row) => row.querySelector('.rank-row__value').textContent)).toEqual([
            '59,513',
            '58,817',
            '24,896',
            '22,904',
            '18,232',
            '15,065',
            '14,566',
            '13,177',
            '9,855',
            '9,171',
        ]);
        expect(rows[0].dataset.selected).toBe('true');
        expect(rows[0].disabled).toBe(true);
        expect(rows[0].classList.contains('rank-row--usa')).toBe(true);
        expect(root.querySelector('#ranking-subtitle').textContent).toBe(
            'Top 10 countries by new cases, 7-day average (latest value in the snapshot).'
        );
        // Aggregates never appear in the ranking.
        expect(root.querySelector('#ranking-chart .rank-row[data-code^="OWID_"]')).toBeNull();
        controller.destroy();
    });

    it('offers every non-aggregate country except the selected ones', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        const options = [...root.querySelectorAll('#country-select option')];
        expect(options).toHaveLength(207);
        expect(options[0].value).toBe('AFG');
        expect(options[0].textContent).toBe('Afghanistan');
        expect(options.some((option) => option.value.startsWith('OWID_'))).toBe(false);
        expect(options.some((option) => ['USA', 'IND', 'ITA'].includes(option.value))).toBe(false);
        expect(root.querySelectorAll('#metric-select option')).toHaveLength(12);
        expect(root.querySelectorAll('#metric-select optgroup')).toHaveLength(3);
        controller.destroy();
    });

    it('samples the chart data table for the smoothed-case series', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        const details = root.querySelector('#line-chart-table details');
        const rows = [...details.querySelectorAll('tbody tr')];
        expect(rows).toHaveLength(59);
        expect(details.querySelector('caption').textContent).toBe(
            'Sampled chart data (59 of 290 points) for United States, India, Italy.'
        );
        expect(rows[0].querySelector('th').textContent).toBe('Jan 6, 2020');
        expect(rows[rows.length - 1].querySelector('th').textContent).toBe('Oct 21, 2020');
        expect(rows[rows.length - 1].querySelector('td[data-code="USA"]').textContent).toBe(
            '59,513'
        );
        controller.destroy();
    });
});
