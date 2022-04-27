import { describe, it, expect } from 'vitest';
import { formatAsOfLabel, renderHero } from '../../src/components/header.js';
import { renderFooter } from '../../src/components/footer.js';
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
