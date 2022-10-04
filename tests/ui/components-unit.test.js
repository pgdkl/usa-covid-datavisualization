import { describe, it, expect, vi } from 'vitest';
import { createControls } from '../../src/components/controls.js';
import { formatAsOfLabel, renderHero } from '../../src/components/header.js';
import { renderFooter } from '../../src/components/footer.js';
import {
    createEmptyIcon,
    createEmptyState,
    renderErrorState,
    renderLoadingState,
} from '../../src/components/states.js';
import { computeKpiData, renderKpiCards } from '../../src/components/kpiCards.js';
import { renderStatsTable } from '../../src/components/statsTable.js';
import { renderCountryChips } from '../../src/components/countryChips.js';
import {
    SERIES_PALETTE,
    USA_COLOR,
    createCountryColorScale,
} from '../../src/charts/theme.js';
import { METRICS, listCountries } from '../../src/lib/covidData.js';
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

/**
 * Build a controls instance with spy callbacks.
 *
 * @param {HTMLElement} container - Mount point.
 * @param {object} [dataset] - Dataset.
 * @returns {{ api: object, callbacks: Record<string, Function>, dataset: object }} Controls and spies.
 */
function setup(container, dataset = createFixture()) {
    const callbacks = {
        onMetricChange: vi.fn(),
        onAddCountry: vi.fn(),
        onModeChange: vi.fn(),
        onScaleChange: vi.fn(),
        onReset: vi.fn(),
    };
    const api = createControls(container, { dataset, callbacks });
    return { api, callbacks, dataset };
}

describe('createControls', () => {
    it('renders the panel and syncs values through update()', () => {
        const container = mount();
        const { api } = setup(container);

        expect(container.querySelector('section.controls')).toBe(api.element);
        expect(api.element.getAttribute('aria-label')).toBe('Chart controls');

        api.update({
            countries: ['USA', 'GBR'],
            metric: 'total_deaths_per_million',
            mode: 'aligned',
            scale: 'log',
        });
        expect(container.querySelector('#metric-select').value).toBe('total_deaths_per_million');
        expect(container.querySelector('#metric-description').textContent).toBe(
            'Cumulative confirmed deaths per million people'
        );
        expect(container.querySelector('#mode-aligned').checked).toBe(true);
        expect(container.querySelector('#mode-timeline').checked).toBe(false);
        expect(container.querySelector('#log-toggle').checked).toBe(true);
        expect(
            [...container.querySelectorAll('#country-select option')].map((option) => option.value)
        ).toEqual(['BRA', 'FRA', 'IND', 'ITA', 'NZL']);
    });

    it('falls back to the first catalog metric for unknown metric ids', () => {
        const container = mount();
        const { api } = setup(container);
        api.update({ countries: [], metric: 'bogus', mode: 'timeline', scale: 'linear' });
        expect(container.querySelector('#metric-select').value).toBe(METRICS[0].id);
        expect(container.querySelector('#metric-description').textContent).toBe(
            METRICS[0].description
        );
        expect(container.querySelectorAll('#country-select option')).toHaveLength(7);
    });

    it('forwards metric, add, mode, scale and reset events to callbacks', () => {
        const container = mount();
        const { api, callbacks } = setup(container);
        api.update({
            countries: ['USA', 'IND', 'ITA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });

        const metricSelect = container.querySelector('#metric-select');
        metricSelect.value = 'total_cases';
        metricSelect.dispatchEvent(new Event('change', { bubbles: true }));
        expect(callbacks.onMetricChange).toHaveBeenCalledWith('total_cases');

        const countrySelect = container.querySelector('#country-select');
        countrySelect.value = 'GBR';
        container.querySelector('#add-country-btn').click();
        expect(callbacks.onAddCountry).toHaveBeenLastCalledWith('GBR');
        countrySelect.value = 'FRA';
        countrySelect.dispatchEvent(new Event('change', { bubbles: true }));
        expect(callbacks.onAddCountry).toHaveBeenLastCalledWith('FRA');

        container.querySelector('#mode-aligned').click();
        expect(callbacks.onModeChange).toHaveBeenLastCalledWith('aligned');
        container.querySelector('#mode-timeline').click();
        expect(callbacks.onModeChange).toHaveBeenLastCalledWith('timeline');

        const log = container.querySelector('#log-toggle');
        log.click();
        expect(callbacks.onScaleChange).toHaveBeenLastCalledWith('log');
        log.click();
        expect(callbacks.onScaleChange).toHaveBeenLastCalledWith('linear');

        container.querySelector('#reset-btn').click();
        expect(callbacks.onReset).toHaveBeenCalledTimes(1);
    });

    it('works when optional callbacks are omitted', () => {
        const container = mount();
        createControls(container, { dataset: createFixture() });
        expect(() => {
            const metric = container.querySelector('#metric-select');
            metric.value = 'total_deaths';
            metric.dispatchEvent(new Event('change', { bubbles: true }));
            container.querySelector('#country-select').dispatchEvent(new Event('change'));
            container.querySelector('#add-country-btn').click();
            container.querySelector('#mode-aligned').click();
            container.querySelector('#log-toggle').click();
            container.querySelector('#reset-btn').click();
        }).not.toThrow();
    });

    it('disables adding when the six-country limit is reached', () => {
        const container = mount();
        const { api, callbacks } = setup(container);
        api.update({
            countries: ['USA', 'IND', 'ITA', 'GBR', 'FRA', 'BRA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });

        const select = container.querySelector('#country-select');
        const button = container.querySelector('#add-country-btn');
        const hint = container.querySelector('[data-limit-hint]');
        expect(select.disabled).toBe(true);
        expect(button.disabled).toBe(true);
        expect(select.options).toHaveLength(1);
        expect(select.options[0].textContent).toBe('Limit reached (6 countries)');
        expect(hint.textContent).toContain('Limit reached');
        expect(hint.classList.contains('control-hint--limit')).toBe(true);

        select.dispatchEvent(new Event('change', { bubbles: true }));
        button.click();
        expect(callbacks.onAddCountry).not.toHaveBeenCalled();
    });

    it('disables adding when every dataset country is already selected', () => {
        const container = mount();
        const dataset = createFixture();
        delete dataset.countries.NZL;
        delete dataset.countries.BRA;
        const { api, callbacks } = setup(container, dataset);
        api.update({
            countries: ['USA', 'IND', 'ITA', 'GBR', 'FRA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });
        const select = container.querySelector('#country-select');
        const hint = container.querySelector('[data-limit-hint]');
        expect(select.disabled).toBe(true);
        expect(select.options[0].textContent).toBe('No more countries available');
        expect(hint.textContent).toBe(
            'All 5 countries in this dataset are already selected.'
        );
        expect(hint.classList.contains('control-hint--limit')).toBe(false);
        container.querySelector('#add-country-btn').click();
        expect(callbacks.onAddCountry).not.toHaveBeenCalled();
    });

    it('rebuilds the country options after each update and tolerates a missing countries array', () => {
        const container = mount();
        const { api } = setup(container);
        api.update({ countries: ['BRA'], metric: 'new_cases_smoothed', mode: 'timeline', scale: 'linear' });
        expect(
            [...container.querySelectorAll('#country-select option')].map((option) => option.value)
        ).not.toContain('BRA');
        expect(container.querySelector('#country-select').options).toHaveLength(6);

        api.update({ metric: 'new_cases_smoothed', mode: 'timeline', scale: 'linear' });
        expect(
            [...container.querySelectorAll('#country-select option')].map((option) => option.value)
        ).toEqual(listCountries(createFixture()).map((country) => country.code));
        expect(container.querySelector('[data-limit-hint]').textContent).toContain('0 of 6 selected');
    });

    it('clears the limit hint once a country is removed', () => {
        const container = mount();
        const { api } = setup(container);
        const base = { metric: 'new_cases_smoothed', mode: 'timeline', scale: 'linear' };
        api.update({ ...base, countries: ['USA', 'IND', 'ITA', 'GBR', 'FRA', 'BRA'] });
        expect(container.querySelector('[data-limit-hint]').classList.contains('control-hint--limit')).toBe(
            true
        );
        api.update({ ...base, countries: ['USA', 'IND', 'ITA', 'GBR', 'FRA'] });
        const hint = container.querySelector('[data-limit-hint]');
        expect(hint.classList.contains('control-hint--limit')).toBe(false);
        expect(hint.textContent).toContain('5 of 6 selected');
        expect(container.querySelector('#country-select').disabled).toBe(false);
    });
});

describe('formatAsOfLabel', () => {
    it('formats ISO end dates as a readable as-of label', () => {
        expect(formatAsOfLabel({ start: '2019-12-31', end: '2020-10-21' })).toBe(
            'As of Oct 21, 2020'
        );
        expect(formatAsOfLabel({ start: null, end: '2020-03-12' })).toBe('As of Mar 12, 2020');
    });

    it('falls back when the end date is missing or invalid', () => {
        expect(formatAsOfLabel({ start: '2020-03-01', end: null })).toBe('Date range unavailable');
        expect(formatAsOfLabel({ start: '2020-03-01', end: 'not-a-date' })).toBe(
            'Date range unavailable'
        );
        expect(formatAsOfLabel(null)).toBe('Date range unavailable');
        expect(formatAsOfLabel(undefined)).toBe('Date range unavailable');
    });
});

describe('hero header', () => {
    it('computes the as-of badge and coverage facts without meta dates', () => {
        const fixture = createFixture();
        delete fixture.meta;
        const container = mount();
        const hero = renderHero(container, { dataset: fixture });

        expect(hero.tagName).toBe('HEADER');
        expect(container.querySelector('header.hero')).toBe(hero);
        expect(hero.querySelector('[data-as-of]').textContent).toBe('As of Mar 12, 2020');
        expect(hero.querySelector('.hero__subtitle').textContent).toContain(
            'Mar 1, 2020 – Mar 12, 2020'
        );
        expect(hero.querySelector('[data-hero-fact="countries"]').textContent).toContain(
            '7 countries and territories'
        );
        expect(hero.querySelector('[data-hero-fact="rows"]').textContent).toContain(
            '96 daily records'
        );
        expect(hero.querySelector('[data-source="owid"]').textContent).toContain(
            'Our World in Data COVID-19 dataset'
        );
        expect(hero.querySelector('.hero__pill').textContent).toBe('COVID-19 dashboard');
    });

    it('shows a fallback badge when the dataset has no usable dates', () => {
        const container = mount();
        renderHero(container, {
            dataset: { countries: { USA: { location: 'United States', data: [] } } },
        });
        expect(container.querySelector('[data-as-of]').textContent).toBe('Date range unavailable');
        expect(container.querySelector('.hero__subtitle').textContent).toContain('the available dates');
    });
});

describe('footer', () => {
    it('summarises provenance, coverage and methodology notes', () => {
        const container = mount();
        const footer = renderFooter(container, { dataset: createFixture() });
        expect(footer.tagName).toBe('FOOTER');
        const text = footer.textContent;
        expect(text).toContain('Our World in Data COVID-19 dataset (demo snapshot)');
        expect(text).toContain('7 countries and territories plus 1 aggregate;');
        expect(text).toContain('Mar 1, 2020 – Mar 12, 2020');
        expect(text).toContain('100 confirmed cases');
        expect(text).toContain('100 deaths');
        expect(text).toContain('not live');
    });

    it('pluralises aggregates and handles missing date ranges', () => {
        const fixture = createFixture();
        delete fixture.meta;
        fixture.countries.OWID_KOS = {
            location: 'Kosovo',
            continent: 'Europe',
            population: 1800000,
            data: [{ date: '2020-03-01', total_cases: 10 }],
        };
        const container = mount();
        const footer = renderFooter(container, { dataset: fixture });
        expect(footer.textContent).toContain('plus 2 aggregates;');
        expect(footer.textContent).toContain('Mar 1, 2020 – Mar 12, 2020');

        const emptyRange = {
            countries: { USA: { location: 'United States', data: [] } },
        };
        const other = mount();
        renderFooter(other, { dataset: emptyRange });
        expect(other.textContent).toContain('unknown date – unknown date');
        expect(other.querySelectorAll('.site-footer__group').length).toBe(2);
    });
});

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
