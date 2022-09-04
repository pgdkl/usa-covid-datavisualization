/**
 * Controls panel: metric selector (grouped by theme), add-country selector,
 * timeline/aligned mode radios, log-scale switch and Reset button.
 */

import {
    METRICS,
    METRIC_GROUPS,
    getMetric,
    listCountries,
} from '../lib/covidData.js';
import { MAX_COUNTRIES } from '../charts/theme.js';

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
 * Create an `<option>` element.
 *
 * @param {string} value - Option value.
 * @param {string} label - Visible label.
 * @param {boolean} [disabled=false] - Whether the option is disabled.
 * @returns {HTMLOptionElement} New option.
 */
function option(value, label, disabled = false) {
    const node = document.createElement('option');
    node.value = value;
    node.textContent = label;
    node.disabled = disabled;
    return node;
}

/**
 * Create the interactive controls panel.
 *
 * @param {HTMLElement} container - Mount point for the controls section.
 * @param {{ dataset: object, callbacks?: { onMetricChange?: Function, onAddCountry?: Function, onModeChange?: Function, onScaleChange?: Function, onReset?: Function } }} options - Dataset and callbacks.
 * @returns {{ element: HTMLElement, update: (state: { countries: string[], metric: string, mode: string, scale: string }) => void }} Controls API.
 */
export function createControls(container, { dataset, callbacks = {} }) {
    container.replaceChildren();

    const section = element('section', 'controls');
    section.dataset.section = 'controls';
    section.setAttribute('aria-label', 'Chart controls');

    /* Metric selector ---------------------------------------------------- */
    const metricGroup = element('div', 'control-group control-group--metric');
    const metricLabel = element('label', 'field__label', 'Metric');
    metricLabel.htmlFor = 'metric-select';
    const metricSelect = element('select', 'select');
    metricSelect.id = 'metric-select';
    metricSelect.name = 'metric';
    metricSelect.setAttribute('aria-describedby', 'metric-description');

    for (const group of METRIC_GROUPS) {
        const optgroup = document.createElement('optgroup');
        optgroup.label = group.label;
        optgroup.dataset.group = group.id;
        for (const metric of METRICS.filter((item) => item.group === group.id)) {
            const item = option(metric.id, metric.label);
            item.dataset.metricId = metric.id;
            optgroup.append(item);
        }
        metricSelect.append(optgroup);
    }
    const metricDescription = element('p', 'metric-description');
    metricDescription.id = 'metric-description';
    metricGroup.append(metricLabel, metricSelect, metricDescription);

    /* Add-country selector ----------------------------------------------- */
    const countryGroup = element('div', 'control-group control-group--country');
    const countryLabel = element('label', 'field__label', 'Add a country');
    countryLabel.htmlFor = 'country-select';
    const inline = element('div', 'control-inline');
    const countrySelect = element('select', 'select');
    countrySelect.id = 'country-select';
    countrySelect.name = 'country';
    countrySelect.setAttribute('aria-describedby', 'country-limit-hint');
    const addButton = element('button', 'btn btn--primary', 'Add country');
    addButton.type = 'button';
    addButton.id = 'add-country-btn';
    inline.append(countrySelect, addButton);
    const hint = element('p', 'control-hint');
    hint.id = 'country-limit-hint';
    hint.dataset.limitHint = 'true';
    countryGroup.append(countryLabel, inline, hint);

    /* Toggles: mode segmented control + log switch ------------------------ */
    const toggles = element('div', 'controls__toggles');

    const modeFieldset = element('fieldset', 'control-group control-group--mode');
    const modeLegend = element('legend', 'field__legend', 'Time axis');
    const segmented = element('div', 'segmented');
    segmented.setAttribute('role', 'radiogroup');
    segmented.setAttribute('aria-label', 'Time axis mode');
    const modeOptions = [
        { value: 'timeline', label: 'Over time' },
        { value: 'aligned', label: 'Since 100 cases' },
    ];
    const modeInputs = [];
    for (const item of modeOptions) {
        const wrapper = element('label', 'segmented__option');
        wrapper.dataset.mode = item.value;
        const input = element('input');
        input.type = 'radio';
        input.name = 'mode';
        input.value = item.value;
        input.id = `mode-${item.value}`;
        const text = element('span', 'segmented__label', item.label);
        wrapper.append(input, text);
        segmented.append(wrapper);
        modeInputs.push(input);
    }
    modeFieldset.append(modeLegend, segmented);

    const switchLabel = element('label', 'switch');
    switchLabel.htmlFor = 'log-toggle';
    const logToggle = element('input');
    logToggle.type = 'checkbox';
    logToggle.id = 'log-toggle';
    logToggle.name = 'log-scale';
    logToggle.setAttribute('role', 'switch');
    const switchTrack = element('span', 'switch__track');
    switchTrack.setAttribute('aria-hidden', 'true');
    const switchText = element('span', 'switch__text', 'Log scale');
    switchLabel.append(logToggle, switchTrack, switchText);

    toggles.append(modeFieldset, switchLabel);

    /* Reset ---------------------------------------------------------------- */
    const actions = element('div', 'controls__actions');
    const resetButton = element('button', 'btn btn--ghost', 'Reset');
    resetButton.type = 'button';
    resetButton.id = 'reset-btn';
    resetButton.title = 'Restore the default countries, metric and scale';
    actions.append(resetButton);

    section.append(metricGroup, countryGroup, toggles, actions);
    container.append(section);

    /* Events --------------------------------------------------------------- */
    metricSelect.addEventListener('change', () => {
        if (typeof callbacks.onMetricChange === 'function') {
            callbacks.onMetricChange(metricSelect.value);
        }
    });
    const requestAdd = () => {
        if (countrySelect.disabled || !countrySelect.value) return;
        if (typeof callbacks.onAddCountry === 'function') {
            callbacks.onAddCountry(countrySelect.value);
        }
    };
    addButton.addEventListener('click', requestAdd);
    countrySelect.addEventListener('change', requestAdd);
    for (const input of modeInputs) {
        input.addEventListener('change', () => {
            if (input.checked && typeof callbacks.onModeChange === 'function') {
                callbacks.onModeChange(input.value);
            }
        });
    }
    logToggle.addEventListener('change', () => {
        if (typeof callbacks.onScaleChange === 'function') {
            callbacks.onScaleChange(logToggle.checked ? 'log' : 'linear');
        }
    });
    resetButton.addEventListener('click', () => {
        if (typeof callbacks.onReset === 'function') callbacks.onReset();
    });

    /* Dynamic sync --------------------------------------------------------- */
    /**
     * Sync control values with dashboard state and rebuild country options.
     *
     * @param {{ countries: string[], metric: string, mode: string, scale: string }} state - Current dashboard state.
     */
    function update(state) {
        const countries = Array.isArray(state.countries) ? state.countries : [];
        const metricId = getMetric(state.metric) ? state.metric : METRICS[0].id;
        const metricDef = getMetric(metricId);

        metricSelect.value = metricId;
        metricDescription.textContent = metricDef ? metricDef.description : '';

        for (const input of modeInputs) {
            input.checked = input.value === state.mode;
        }
        logToggle.checked = state.scale === 'log';

        const allCountries = listCountries(dataset);
        const available = allCountries.filter((country) => !countries.includes(country.code));
        const atLimit = countries.length >= MAX_COUNTRIES;

        countrySelect.replaceChildren();
        hint.classList.remove('control-hint--limit');

        if (atLimit) {
            countrySelect.append(option('', `Limit reached (${MAX_COUNTRIES} countries)`, true));
            countrySelect.disabled = true;
            addButton.disabled = true;
            hint.textContent = `Limit reached: you can compare up to ${MAX_COUNTRIES} countries. Remove one to add another.`;
            hint.classList.add('control-hint--limit');
        } else if (available.length === 0) {
            countrySelect.append(option('', 'No more countries available', true));
            countrySelect.disabled = true;
            addButton.disabled = true;
            hint.textContent =
                allCountries.length === 1
                    ? 'The only country in this dataset is already selected.'
                    : `All ${allCountries.length} countries in this dataset are already selected.`;
        } else {
            for (const country of available) {
                countrySelect.append(option(country.code, country.location));
            }
            countrySelect.disabled = false;
            addButton.disabled = false;
            countrySelect.value = available[0].code;
            hint.textContent = `Up to ${MAX_COUNTRIES} countries can be compared at once (${countries.length} of ${MAX_COUNTRIES} selected).`;
        }
    }

    return { element: section, update };
}
