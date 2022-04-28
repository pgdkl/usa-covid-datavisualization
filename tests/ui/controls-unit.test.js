import { describe, it, expect, vi } from 'vitest';
import { createControls } from '../../src/components/controls.js';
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
