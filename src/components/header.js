/**
 * Hero header: headline, context, "as of" date badge and data source note.
 */

import { findDateRange, summarizeDataset } from '../lib/covidData.js';
import { formatDate, formatNumber } from '../lib/format.js';

/**
 * Create an element with a class name and optional text.
 *
 * @param {string} tag - Tag name.
 * @param {string} [className] - Class attribute.
 * @param {string} [text] - Text content.
 * @returns {HTMLElement} New element.
 */
function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/**
 * Format the "as of" label from the dataset date range.
 *
 * @param {{ start: string | null, end: string | null }} range - ISO date range.
 * @returns {string} Human-readable badge text.
 */
export function formatAsOfLabel(range) {
    const formatted = range && range.end ? formatDate(range.end, 'medium') : '';
    return formatted ? `As of ${formatted}` : 'Date range unavailable';
}

/**
 * Render the hero header into the given container.
 *
 * @param {HTMLElement} container - Dashboard root element.
 * @param {{ dataset: object }} options - Dataset context.
 * @returns {HTMLElement} The rendered header element.
 */
export function renderHero(container, { dataset }) {
    const range = findDateRange(dataset);
    const summary = summarizeDataset(dataset);

    const hero = element('header', 'hero');
    hero.dataset.section = 'hero';
    const inner = element('div', 'hero__inner');

    const topline = element('div', 'hero__topline');
    const pill = element('span', 'hero__pill', 'COVID-19 dashboard');
    const badge = element('span', 'hero__badge');
    badge.dataset.asOf = range.end || '';
    const badgeDot = element('span', 'hero__badge-dot');
    badgeDot.setAttribute('aria-hidden', 'true');
    const badgeText = element('span', '', formatAsOfLabel(range));
    badge.append(badgeDot, badgeText);
    topline.append(pill, badge);

    const title = element('h1', 'hero__title', 'How is the USA handling COVID-19?');

    const startLabel = range.start ? formatDate(range.start, 'medium') : '';
    const endLabel = range.end ? formatDate(range.end, 'medium') : '';
    const rangeText =
        startLabel && endLabel ? `${startLabel} – ${endLabel}` : endLabel || startLabel || 'the available dates';
    const subtitle = element(
        'p',
        'hero__subtitle',
        `Compare confirmed cases and deaths in the United States with countries around the world. Every chart uses a prepared snapshot of the Our World in Data COVID-19 dataset (${rangeText}).`
    );

    const facts = element('div', 'hero__stats');
    facts.setAttribute('aria-label', 'Dataset coverage');
    const countryFact = element('span', 'hero__fact');
    countryFact.dataset.heroFact = 'countries';
    countryFact.append(
        element('strong', '', formatNumber(summary.countries)),
        document.createTextNode(' countries and territories')
    );
    const rowsFact = element('span', 'hero__fact');
    rowsFact.dataset.heroFact = 'rows';
    rowsFact.append(
        element('strong', '', formatNumber(summary.rows)),
        document.createTextNode(' daily records')
    );
    const aggregateFact = element('span', 'hero__fact');
    aggregateFact.dataset.heroFact = 'aggregates';
    aggregateFact.append(
        element('strong', '', formatNumber(summary.aggregates)),
        document.createTextNode(summary.aggregates === 1 ? ' aggregate (World)' : ' aggregates')
    );
    facts.append(countryFact, rowsFact, aggregateFact);

    const meta = element('div', 'hero__meta');
    const source = element('p', 'hero__source');
    source.dataset.source = 'owid';
    const sourceLead = element('strong', '', 'Source: ');
    source.append(
        sourceLead,
        document.createTextNode(
            'Our World in Data COVID-19 dataset — a fixed demo snapshot for comparison, not live data.'
        )
    );
    meta.append(source);

    inner.append(topline, title, subtitle, facts, meta);
    hero.append(inner);
    container.append(hero);
    return hero;
}
