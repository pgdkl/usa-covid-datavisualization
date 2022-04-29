import { describe, it, expect, vi } from 'vitest';
import {
    createEmptyIcon,
    createEmptyState,
    renderErrorState,
    renderLoadingState,
} from '../../src/components/states.js';
import { computeKpiData, renderKpiCards } from '../../src/components/kpiCards.js';
import { renderStatsTable } from '../../src/components/statsTable.js';
import { renderCountryChips } from '../../src/components/countryChips.js';
import { createCountryColorScale, USA_COLOR, SERIES_PALETTE } from '../../src/charts/theme.js';
import { createFixture } from './fixture.js';

/**
 * Create a container attached to the document.
 *
 * @returns {HTMLDivElement} Mount point.
 */
function mount() {
    const container = document.createElement('div');
    document.body.append(container);
    return container;
}

describe('loading, error and empty state helpers', () => {
    it('renders an accessible loading panel and replaces previous content', () => {
        const root = mount();
        const old = document.createElement('p');
        root.append(old);
        const panel = renderLoadingState(root);

        expect(root.children).toHaveLength(1);
        expect(panel.dataset.state).toBe('loading');
        expect(panel.getAttribute('role')).toBe('status');
        expect(panel.getAttribute('aria-live')).toBe('polite');
        expect(panel.getAttribute('aria-busy')).toBe('true');
        expect(panel.querySelector('.spinner').getAttribute('aria-hidden')).toBe('true');
        expect(panel.querySelector('.status-panel__title').textContent).toBe('Loading COVID-19 data…');
    });

    it('renders an error panel with a working Retry button', () => {
        const root = mount();
        const onRetry = vi.fn();
        const panel = renderErrorState(root, {
            message: 'Boom',
            url: './data.json',
            onRetry,
        });
        expect(panel.dataset.state).toBe('error');
        expect(panel.getAttribute('role')).toBe('alert');
        expect(panel.querySelector('h1').textContent).toBe('Could not load the COVID-19 data');
        expect(panel.textContent).toContain('./data.json');
        expect(panel.querySelector('[data-error-detail]').textContent).toBe('Boom');
        panel.querySelector('button').click();
        expect(onRetry).toHaveBeenCalledTimes(1);

        // Defaults and missing callback are tolerated.
        const other = mount();
        renderErrorState(other);
        expect(other.querySelector('[data-error-detail]').textContent).toMatch(/went wrong/);
        expect(() => other.querySelector('button').click()).not.toThrow();
    });

    it('builds reusable empty states with a decorative icon', () => {
        const icon = createEmptyIcon();
        expect(icon.tagName.toLowerCase()).toBe('svg');
        expect(icon.getAttribute('aria-hidden')).toBe('true');
        expect(icon.getAttribute('focusable')).toBe('false');

        const container = mount();
        const empty = createEmptyState({
            title: 'Nothing here',
            message: 'Try again.',
            testId: 'custom-empty',
            extraClass: 'extra',
        });
        container.append(empty);
        expect(empty.dataset.empty).toBe('custom-empty');
        expect(empty.classList.contains('extra')).toBe(true);
        expect(empty.querySelector('.empty-state__title').textContent).toBe('Nothing here');
        expect(empty.querySelector('.empty-state__text').textContent).toBe('Try again.');
        expect(empty.querySelector('.empty-state__icon').getAttribute('aria-hidden')).toBe('true');

        const defaults = createEmptyState();
        expect(defaults.dataset.empty).toBe('empty-state');
        expect(defaults.querySelector('.empty-state__title').textContent).toBe(
            'Nothing to show yet'
        );
    });
});

describe('KPI helpers and rendering', () => {
    it('computes the KPI model from a dataset', () => {
        const model = computeKpiData(createFixture());
        expect(model.usa.code).toBe('USA');
        expect(model.usa.totalCases).toBe(5130);
        expect(model.world.totalCases).toBe(142000);
        expect(model.world.totalDeaths).toBe(5400);
        expect(model.usaRank).toBe(2);
        expect(model.rankedCount).toBe(7);
        expect(model.asOf).toBe('2020-03-12');
    });

    it('handles a dataset without the USA or World aggregate', () => {
        const fixture = createFixture();
        delete fixture.countries.USA;
        delete fixture.countries.OWID_WRL;
        const model = computeKpiData(fixture);
        expect(model.usa).toBeNull();
        expect(model.world).toBeNull();
        expect(model.usaRank).toBeNull();
        expect(model.rankedCount).toBe(6);
    });

    it('renders a labelled section with six cards and replaces old markup', () => {
        const container = mount();
        renderKpiCards(container, { dataset: createFixture() });
        renderKpiCards(container, { dataset: createFixture() });
        expect(container.querySelectorAll('.kpi-section')).toHaveLength(1);
        const section = container.querySelector('.kpi-section');
        expect(section.getAttribute('aria-labelledby')).toBe('kpi-heading');
        expect(container.querySelector('#kpi-heading').textContent).toBe('Key figures at a glance');
        expect(container.querySelectorAll('.kpi-card')).toHaveLength(6);
        expect(container.querySelector('[data-kpi="total-cases"]').classList.contains('kpi-card--usa')).toBe(
            true
        );
        expect(container.querySelector('[data-kpi="world"]').classList.contains('kpi-card--world')).toBe(
            true
        );
        expect(container.querySelector('[data-kpi="rank"]').classList.contains('kpi-card--rank')).toBe(
            true
        );
    });
});

describe('stats table and chips helpers', () => {
    it('derives rows from dataset and codes when rows are omitted', () => {
        const container = mount();
        renderStatsTable(container, { dataset: createFixture(), codes: ['USA', 'GBR'] });
        const rows = [...container.querySelectorAll('tbody tr')];
        expect(rows.map((row) => row.dataset.code)).toEqual(['USA', 'GBR']);
        expect(rows[1].querySelector('td[data-col="totalCases"]').textContent).toBe('690');
    });

    it('shows an empty state for missing rows and honours custom copy', () => {
        const container = mount();
        const empty = renderStatsTable(container, {
            emptyTitle: 'Nothing selected',
            emptyMessage: 'Pick a country first.',
        });
        expect(empty.dataset.empty).toBe('stats-empty');
        expect(empty.textContent).toContain('Nothing selected');
        expect(empty.textContent).toContain('Pick a country first.');

        renderStatsTable(container, { dataset: createFixture(), codes: [] });
        expect(container.querySelector('[data-empty="stats-empty"]')).not.toBeNull();
    });

    it('applies a custom colour scale and highlights the USA row', () => {
        const container = mount();
        const colorScale = createCountryColorScale(['IND', 'USA']);
        renderStatsTable(container, {
            dataset: createFixture(),
            codes: ['IND', 'USA'],
            colorScale,
        });
        const swatchColor = (code) => {
            const probe = document.createElement('span');
            probe.style.color = container.querySelector(
                `tr[data-code="${code}"] .stats-table__swatch`
            ).style.backgroundColor;
            return probe.style.color;
        };
        expect(swatchColor('IND')).toBe(
            (() => {
                const probe = document.createElement('span');
                probe.style.color = SERIES_PALETTE[0];
                return probe.style.color;
            })()
        );
        const usaProbe = document.createElement('span');
        usaProbe.style.color = USA_COLOR;
        expect(swatchColor('USA')).toBe(usaProbe.style.color);
        expect(container.querySelector('tr[data-code="USA"]').classList.contains('is-usa')).toBe(
            true
        );
    });

    it('renders empty chips, removable chips and invokes onRemove', () => {
        const container = mount();
        const dataset = createFixture();

        const empty = renderCountryChips(container, { codes: [], dataset });
        expect(empty.querySelector('[data-chips-empty]').textContent).toContain(
            'No countries selected.'
        );
        expect(empty.querySelector('[data-chip-count]').textContent).toBe(
            '0 of 6 countries selected'
        );

        const onRemove = vi.fn();
        const colorScale = createCountryColorScale(['USA', 'IND']);
        renderCountryChips(container, {
            codes: ['USA', 'IND', 'ZZZ'],
            dataset,
            colorScale,
            onRemove,
        });
        const chips = [...container.querySelectorAll('.chip')];
        expect(chips.map((chip) => chip.dataset.code)).toEqual(['USA', 'IND', 'ZZZ']);
        expect(chips[2].querySelector('.chip__label').textContent).toBe('ZZZ');
        expect(chips[0].classList.contains('chip--usa')).toBe(true);
        expect(container.querySelector('[data-chip-count]').textContent).toBe(
            '3 of 6 countries selected'
        );
        container.querySelector('.chip[data-code="IND"] .chip__remove').click();
        expect(onRemove).toHaveBeenCalledWith('IND');
        expect(container.querySelectorAll('.chips-region')).toHaveLength(1);
    });
});
