/**
 * KPI cards: USA headline figures plus World totals and the USA's global
 * rank by total confirmed cases.
 */

import {
    findDateRange,
    getLatestStats,
    rankCountries,
    summarizeDataset,
} from '../lib/covidData.js';
import { formatCompact, formatDate, formatNumber } from '../lib/format.js';
import { formatMetricValue } from './formatMetric.js';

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
 * Compute the headline figures shown in the KPI grid.
 *
 * @param {object} dataset - Prepared dataset.
 * @returns {{ usa: object | null, world: object | null, usaRank: number | null, rankedCount: number, asOf: string | null }} KPI model.
 */
export function computeKpiData(dataset) {
    const range = findDateRange(dataset);
    const stats = getLatestStats(dataset, ['USA']);
    const summary = summarizeDataset(dataset);
    const ranked = rankCountries(dataset, 'total_cases', { limit: null });
    const usaEntry = ranked.find((entry) => entry.code === 'USA');
    return {
        usa: stats.length > 0 ? stats[0] : null,
        world: summary.world,
        usaRank: usaEntry ? usaEntry.rank : null,
        rankedCount: ranked.length,
        asOf: range.end,
    };
}

/**
 * Build one KPI card element.
 *
 * @param {{ key: string, variant: string, label: string, scope: string, value: string, note: string }} model - Card content.
 * @returns {HTMLElement} KPI card article.
 */
function createKpiCard(model) {
    const card = element('article', `kpi-card kpi-card--${model.variant}`);
    card.dataset.kpi = model.key;

    const head = element('div', 'kpi-card__head');
    const label = element('h3', 'kpi-card__label', model.label);
    const scope = element('span', 'kpi-card__scope', model.scope);
    head.append(label, scope);

    const value = element('p', 'kpi-card__value', model.value);
    value.dataset.kpiValue = 'true';

    const note = element('p', 'kpi-card__note', model.note);
    note.dataset.kpiNote = 'true';

    card.append(head, value, note);
    return card;
}

/**
 * Render the KPI grid section into a container.
 *
 * @param {HTMLElement} container - Section mount point.
 * @param {{ dataset: object }} options - Dataset context.
 * @returns {HTMLElement} Rendered section.
 */
export function renderKpiCards(container, { dataset }) {
    const model = computeKpiData(dataset);
    const { usa, world, usaRank, rankedCount, asOf } = model;
    const asOfLabel = asOf ? `as of ${formatDate(asOf, 'medium')}` : 'date unavailable';
    const usaDateLabel = usa && usa.date ? formatDate(usa.date, 'medium') : '';
    const missingUsaNote = 'The United States is not included in this dataset.';

    const cards = [
        {
            key: 'total-cases',
            variant: 'usa',
            label: 'Total cases',
            scope: 'USA',
            value: usa ? formatNumber(usa.totalCases) : '—',
            note:
                usa && usa.totalCases !== null
                    ? `Cumulative confirmed cases · ${asOfLabel}${
                          usaDateLabel && usaDateLabel !== formatDate(asOf, 'medium')
                              ? ` (latest: ${usaDateLabel})`
                              : ''
                      } · ${formatCompact(usa.totalCases)}`
                    : missingUsaNote,
        },
        {
            key: 'total-deaths',
            variant: 'usa',
            label: 'Total deaths',
            scope: 'USA',
            value: usa ? formatNumber(usa.totalDeaths) : '—',
            note:
                usa && usa.totalDeaths !== null
                    ? `Cumulative confirmed deaths · ${asOfLabel} · ${formatCompact(usa.totalDeaths)}`
                    : missingUsaNote,
        },
        {
            key: 'new-cases-smoothed',
            variant: 'usa',
            label: 'New cases, 7-day average',
            scope: 'USA',
            value: usa ? formatNumber(usa.newCasesSmoothed) : '—',
            note:
                usa && usa.newCasesSmoothed !== null
                    ? `Average daily cases reported · ${usaDateLabel || asOfLabel}`
                    : missingUsaNote,
        },
        {
            key: 'cases-per-million',
            variant: 'usa',
            label: 'Cases per million',
            scope: 'USA',
            value: usa ? formatMetricValue('total_cases_per_million', usa.totalCasesPerMillion) : '—',
            note:
                usa && usa.totalCasesPerMillion !== null
                    ? `Deaths per million: ${formatMetricValue(
                          'total_deaths_per_million',
                          usa.totalDeathsPerMillion
                      )} · ${asOfLabel}`
                    : missingUsaNote,
        },
        {
            key: 'world',
            variant: 'world',
            label: 'World total cases',
            scope: 'World',
            value: world ? formatNumber(world.totalCases) : '—',
            note: world
                ? `World deaths: ${formatNumber(world.totalDeaths)} · ${
                      world.date ? `as of ${formatDate(world.date, 'medium')}` : asOfLabel
                  }`
                : 'No World aggregate is available in this dataset.',
        },
        {
            key: 'rank',
            variant: 'rank',
            label: 'USA rank by total cases',
            scope: 'Global',
            value: usaRank !== null ? `#${usaRank}` : '—',
            note:
                usaRank !== null
                    ? `of ${formatNumber(rankedCount)} ${
                          rankedCount === 1 ? 'country or territory' : 'countries and territories'
                      } ranked by total cases`
                    : 'The United States is not ranked in this dataset.',
        },
    ];

    container.replaceChildren();
    const section = element('section', 'kpi-section');
    section.setAttribute('aria-labelledby', 'kpi-heading');
    const heading = element('h2', 'visually-hidden', 'Key figures at a glance');
    heading.id = 'kpi-heading';
    const grid = element('div', 'kpi-grid');
    for (const card of cards) {
        grid.append(createKpiCard(card));
    }
    section.append(heading, grid);
    container.append(section);
    return section;
}
