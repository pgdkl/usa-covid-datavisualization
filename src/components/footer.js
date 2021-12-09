/**
 * Footer with data provenance, snapshot date and a short methodology note.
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
 * Render the footer into the given container.
 *
 * @param {HTMLElement} container - Dashboard root element.
 * @param {{ dataset: object }} options - Dataset context.
 * @returns {HTMLElement} The rendered footer element.
 */
export function renderFooter(container, { dataset }) {
    const range = findDateRange(dataset);
    const summary = summarizeDataset(dataset);
    const endLabel = range.end ? formatDate(range.end, 'medium') : 'unknown date';
    const startLabel = range.start ? formatDate(range.start, 'medium') : 'unknown date';

    const footer = element('footer', 'site-footer');
    const inner = element('div', 'site-footer__inner');

    const about = element('div', 'site-footer__group');
    const aboutTitle = element('strong', '', 'About this dashboard');
    const aboutText = element(
        'p',
        '',
        `Built with D3.js to compare COVID-19 trends in the United States with countries around the world. Figures come from a fixed Our World in Data snapshot (${startLabel} – ${endLabel}) and are not live.`
    );
    about.append(aboutTitle, aboutText);

    const notes = element('div', 'site-footer__group');
    const notesTitle = element('strong', '', 'Data notes');
    const notesText = element(
        'p',
        '',
        `Source: Our World in Data COVID-19 dataset (demo snapshot). ${formatNumber(summary.countries)} countries and territories plus ${formatNumber(summary.aggregates)} aggregate${summary.aggregates === 1 ? '' : 's'}; the World aggregate is excluded from rankings. "Since 100 cases" aligns each country to the day it reached 100 confirmed cases (or 100 deaths for death metrics).`
    );
    notes.append(notesTitle, notesText);

    inner.append(about, notes);
    footer.append(inner);
    container.append(footer);
    return footer;
}
