/**
 * Selected-country chips with removable buttons.
 */

import { getCountry } from '../lib/covidData.js';
import { MAX_COUNTRIES, createCountryColorScale, isUsa } from '../charts/theme.js';

/**
 * Create an element with optional class name and text.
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
 * Render removable chips for the countries in the current comparison.
 *
 * @param {HTMLElement} container - Mount point.
 * @param {{ codes: string[], dataset: object, colorScale?: Function, onRemove?: (code: string) => void }} options - Chip data and callback.
 * @returns {HTMLElement} Rendered region.
 */
export function renderCountryChips(container, options = {}) {
    const { codes = [], dataset, onRemove = null } = options;
    const colorScale =
        typeof options.colorScale === 'function'
            ? options.colorScale
            : createCountryColorScale(codes);

    container.replaceChildren();
    const region = element('div', 'chips-region');
    region.dataset.section = 'chips';

    const header = element('div', 'chips-header');
    const label = element('span', 'field__label', 'Comparing');
    label.id = 'chips-label';
    const count = element(
        'span',
        'control-hint',
        `${codes.length} of ${MAX_COUNTRIES} countries selected`
    );
    count.dataset.chipCount = 'true';
    header.append(label, count);

    region.append(header);

    if (codes.length === 0) {
        const empty = element(
            'p',
            'chips__empty',
            'No countries selected. Add a country from the controls above or reset the comparison.'
        );
        empty.dataset.chipsEmpty = 'true';
        region.append(empty);
        container.append(region);
        return region;
    }

    const list = element('ul', 'chips');
    list.setAttribute('aria-labelledby', 'chips-label');

    for (const code of codes) {
        const country = getCountry(dataset, code);
        const location = country && typeof country.location === 'string' ? country.location : code;
        const item = element('li', `chip${isUsa(code) ? ' chip--usa' : ''}`);
        item.dataset.code = code;

        const swatch = element('span', 'chip__swatch');
        swatch.style.backgroundColor = colorScale(code);
        swatch.setAttribute('aria-hidden', 'true');

        const name = element('span', 'chip__label', location);

        const remove = element('button', 'chip__remove', '×');
        remove.type = 'button';
        remove.dataset.removeCountry = code;
        remove.setAttribute('aria-label', `Remove ${location} from the comparison`);
        remove.title = `Remove ${location}`;
        remove.addEventListener('click', () => {
            if (typeof onRemove === 'function') onRemove(code);
        });

        item.append(swatch, name, remove);
        list.append(item);
    }

    region.append(list);
    container.append(region);
    return region;
}
