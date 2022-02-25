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
 * Read the value and note text for a KPI card.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @param {string} key - KPI key (`data-kpi`).
 * @returns {{ value: string, note: string }} KPI text content.
 */
function readKpi(root, key) {
    const card = root.querySelector(`[data-kpi="${key}"]`);
    return {
        value: card.querySelector('[data-kpi-value]').textContent,
        note: card.querySelector('[data-kpi-note]').textContent,
    };
}

describe('KPI cards', () => {
    it('renders the six USA, World and rank KPI cards', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const cards = root.querySelectorAll('.kpi-card');
        expect(cards).toHaveLength(6);
        expect([...cards].map((card) => card.dataset.kpi)).toEqual([
            'total-cases',
            'total-deaths',
            'new-cases-smoothed',
            'cases-per-million',
            'world',
            'rank',
        ]);
        controller.destroy();
    });

    it('shows formatted USA headline figures from the latest snapshot date', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const cases = readKpi(root, 'total-cases');
        expect(cases.value).toBe('5,130');
        expect(cases.note).toContain('as of Mar 12, 2020');
        expect(cases.note).toContain('5.13K');

        const deaths = readKpi(root, 'total-deaths');
        expect(deaths.value).toBe('210');
        expect(deaths.note).toContain('as of Mar 12, 2020');

        const smoothed = readKpi(root, 'new-cases-smoothed');
        expect(smoothed.value).toBe('265');
        expect(smoothed.note).toContain('Mar 12, 2020');

        const perMillion = readKpi(root, 'cases-per-million');
        expect(perMillion.value).toBe('15.5');
        expect(perMillion.note).toContain('Deaths per million: 0.63');
        controller.destroy();
    });

    it('shows World totals and the USA global rank by total cases', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const world = readKpi(root, 'world');
        expect(world.value).toBe('142,000');
        expect(world.note).toContain('World deaths: 5,400');
        expect(world.note).toContain('as of Mar 12, 2020');

        const rank = readKpi(root, 'rank');
        expect(rank.value).toBe('#2');
        expect(rank.note).toContain('of 7 countries and territories ranked by total cases');
        controller.destroy();
    });

    it('does not include the World aggregate in the USA rank count', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const rankNote = readKpi(root, 'rank').note;
        expect(rankNote).toContain('of 7');
        expect(rankNote).not.toContain('8');
        controller.destroy();
    });

    it('handles a dataset without the United States or World aggregate gracefully', async () => {
        const fixture = createFixture();
        delete fixture.countries.USA;
        delete fixture.countries.OWID_WRL;
        const root = mountRoot();
        const controller = await startDashboard(root, { data: fixture });

        expect(readKpi(root, 'total-cases').value).toBe('—');
        expect(readKpi(root, 'total-cases').note).toMatch(/not included in this dataset/);
        expect(readKpi(root, 'total-deaths').value).toBe('—');
        expect(readKpi(root, 'world').value).toBe('—');
        expect(readKpi(root, 'world').note).toMatch(/No World aggregate/);
        expect(readKpi(root, 'rank').value).toBe('—');
        expect(readKpi(root, 'rank').note).toMatch(/not ranked/);
        controller.destroy();
    });

    it('keeps KPI cards stable when the comparison metric changes', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const before = readKpi(root, 'total-cases');
        controller.setMetric('total_deaths');
        controller.setScale('log');
        const after = readKpi(root, 'total-cases');
        expect(after).toEqual(before);
        controller.destroy();
    });
});
