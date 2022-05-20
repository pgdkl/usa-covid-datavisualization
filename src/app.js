/**
 * Dashboard entry point: loads and validates the prepared COVID-19 dataset,
 * owns the UI state (countries, metric, mode, scale) and wires the header,
 * KPI cards, controls, comparison line chart, ranking bar chart and stats
 * table together.
 */

import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/charts.css';

import {
    DEFAULT_COUNTRIES,
    DEFAULT_METRIC,
    METRICS,
    alignSeriesByThreshold,
    findDateRange,
    getComparisonSeries,
    getCountry,
    getLatestStats,
    getMetric,
    listCountries,
    parseDataset,
    rankCountries,
} from './lib/covidData.js';
import { formatDate } from './lib/format.js';
import { MAX_COUNTRIES, createColorRegistry } from './charts/theme.js';
import { renderLineChart } from './charts/lineChart.js';
import { renderRankingChart } from './charts/barChart.js';
import { renderHero } from './components/header.js';
import { renderFooter } from './components/footer.js';
import { renderKpiCards } from './components/kpiCards.js';
import { createControls } from './components/controls.js';
import { renderCountryChips } from './components/countryChips.js';
import { renderStatsTable } from './components/statsTable.js';
import { renderLineChartTable } from './components/lineChartTable.js';
import { renderErrorState, renderLoadingState } from './components/states.js';
import { alignmentContext } from './components/formatMetric.js';

/** Threshold (cases or deaths) used by the aligned "Since 100" view. */
const ALIGNMENT_THRESHOLD = 100;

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
 * Deduplicate, filter and cap a list of country codes.
 *
 * @param {unknown} input - Candidate country codes.
 * @param {object | null} [dataset=null] - When provided, unknown codes are dropped.
 * @returns {{ codes: string[], dropped: boolean, limitHit: boolean }} Sanitised codes and flags.
 */
function sanitizeCountries(input, dataset = null) {
    const source = Array.isArray(input) ? input : [];
    const seen = new Set();
    const codes = [];
    let dropped = false;
    let limitHit = false;

    for (const raw of source) {
        if (typeof raw !== 'string' || raw.trim() === '') {
            dropped = true;
            continue;
        }
        if (seen.has(raw)) {
            dropped = true;
            continue;
        }
        if (dataset && !getCountry(dataset, raw)) {
            dropped = true;
            continue;
        }
        if (codes.length >= MAX_COUNTRIES) {
            dropped = true;
            limitHit = true;
            continue;
        }
        seen.add(raw);
        codes.push(raw);
    }
    return { codes, dropped, limitHit };
}

/**
 * Resolve the default country selection for a dataset, keeping the documented
 * defaults when available and falling back to the first countries otherwise.
 *
 * @param {object} dataset - Prepared dataset.
 * @returns {string[]} Default country codes.
 */
function defaultCountriesFor(dataset) {
    const defaults = sanitizeCountries(DEFAULT_COUNTRIES, dataset).codes;
    if (defaults.length > 0) return defaults;
    return listCountries(dataset)
        .slice(0, 3)
        .map((country) => country.code);
}

/**
 * Default metric id, falling back to the first catalog metric if needed.
 *
 * @returns {string} Metric id.
 */
function defaultMetricId() {
    return getMetric(DEFAULT_METRIC) ? DEFAULT_METRIC : METRICS[0].id;
}

/**
 * Start the COVID-19 dashboard inside `root`.
 *
 * Renders a loading panel immediately, loads the dataset from `options.data`
 * or `options.dataUrl`, validates it with `parseDataset` and renders the full
 * dashboard. Load failures show an error panel with a working Retry button.
 *
 * @param {HTMLElement} root - Element that hosts the dashboard.
 * @param {{
 *   data?: object | null,
 *   dataUrl?: string,
 *   initialCountries?: string[],
 *   initialMetric?: string,
 *   initialMode?: 'timeline' | 'aligned',
 *   initialScale?: 'linear' | 'log'
 * }} [options] - Dashboard options.
 * @returns {Promise<{ getState: () => { status: 'loading' | 'ready' | 'error', countries: string[], metric: string, mode: 'timeline' | 'aligned', scale: 'linear' | 'log' }, setCountries: Function, setMetric: Function, setMode: Function, setScale: Function, destroy: Function }>} Dashboard controller.
 */
export async function startDashboard(root, options = {}) {
    if (!root || typeof root.replaceChildren !== 'function') {
        throw new Error('startDashboard(root, options): root must be a DOM element.');
    }

    const opts = options || {};
    const config = {
        data: opts.data !== undefined && opts.data !== null ? opts.data : null,
        dataUrl:
            typeof opts.dataUrl === 'string' && opts.dataUrl !== ''
                ? opts.dataUrl
                : './data/covid-data.json',
        initialCountries:
            opts.initialCountries !== undefined ? opts.initialCountries : DEFAULT_COUNTRIES,
        initialMetric: opts.initialMetric || DEFAULT_METRIC,
        initialMode: opts.initialMode === 'aligned' ? 'aligned' : 'timeline',
        initialScale: opts.initialScale === 'log' ? 'log' : 'linear',
    };

    const initialSanitized = sanitizeCountries(config.initialCountries);
    const state = {
        status: 'loading',
        data: null,
        error: null,
        countries: initialSanitized.codes,
        metric: getMetric(config.initialMetric) ? config.initialMetric : defaultMetricId(),
        mode: config.initialMode,
        scale: config.initialScale,
        limitNotice: initialSanitized.limitHit,
    };

    let destroyed = false;
    let loadToken = 0;
    let dom = null;
    const colors = createColorRegistry();

    /**
     * Update the status and mirror it on the root element for styling/hooks.
     *
     * @param {'loading' | 'ready' | 'error'} status - New status.
     */
    function setStatus(status) {
        state.status = status;
        root.dataset.status = status;
    }

    /**
     * Fetch and validate the dataset from a URL using the global Fetch API.
     *
     * @param {string} url - Dataset URL.
     * @returns {Promise<object>} Validated dataset.
     */
    async function fetchDataset(url) {
        if (typeof fetch !== 'function') {
            throw new Error('The Fetch API is not available; pass options.data instead.');
        }
        const response = await fetch(url);
        if (!response) {
            throw new Error(`No response received while loading ${url}`);
        }
        if (response.ok === false) {
            const suffix = response.statusText ? ` ${response.statusText}` : '';
            throw new Error(`Request for ${url} failed with status ${response.status}${suffix}`);
        }
        const raw = await response.json();
        return parseDataset(raw);
    }

    /**
     * Load the dataset (or use `options.data`), then build the dashboard.
     *
     * @returns {Promise<void>} Resolves when loading succeeds or fails.
     */
    async function load() {
        const token = ++loadToken;
        dom = null;
        state.error = null;
        setStatus('loading');
        renderLoadingState(root);

        try {
            let dataset;
            if (config.data !== null) {
                // Yield one microtask so the loading panel is in the DOM before
                // the synchronous parse and render work starts, even when the
                // dataset is supplied directly through options.data.
                await Promise.resolve();
                if (destroyed || token !== loadToken) return;
                dataset = parseDataset(config.data);
            } else {
                dataset = await fetchDataset(config.dataUrl);
            }
            if (destroyed || token !== loadToken) return;

            state.data = dataset;
            const sanitized = sanitizeCountries(state.countries, dataset);
            state.countries = sanitized.codes;
            state.limitNotice = state.limitNotice || sanitized.limitHit;
            if (!getMetric(state.metric)) state.metric = defaultMetricId();

            buildDashboard(dataset);
            setStatus('ready');
            applyState({ announce: '' });
        } catch (error) {
            if (destroyed || token !== loadToken) return;
            state.error = error && error.message ? error.message : String(error);
            dom = null;
            setStatus('error');
            renderErrorState(root, {
                message: state.error,
                url: config.data === null ? config.dataUrl : '',
                onRetry: () => {
                    if (!destroyed) load();
                },
            });
        }
    }

    /**
     * Build the static dashboard shell once per successful load.
     *
     * @param {object} dataset - Validated dataset.
     */
    function buildDashboard(dataset) {
        const dashboard = element('div', 'dashboard');
        dashboard.dataset.status = 'ready';
        root.replaceChildren(dashboard);

        const skipLink = element('a', 'skip-link', 'Skip to the charts');
        skipLink.href = '#main-content';
        dashboard.append(skipLink);

        renderHero(dashboard, { dataset });

        const main = element('main', 'dashboard__main');
        main.id = 'main-content';

        const kpiMount = element('div');
        renderKpiCards(kpiMount, { dataset });
        main.append(kpiMount);

        /* Comparison chart card ------------------------------------------- */
        const chartCard = element('section', 'card chart-card');
        chartCard.setAttribute('aria-labelledby', 'chart-heading');
        const chartHeader = element('div', 'card__header');
        const chartTitle = element('h2', '', '');
        chartTitle.id = 'chart-heading';
        const chartSubtitle = element('p', 'card__subtitle', '');
        chartSubtitle.id = 'chart-subtitle';
        chartHeader.append(element('p', 'eyebrow', 'Compare countries'), chartTitle, chartSubtitle);

        const controlsMount = element('div');
        controlsMount.id = 'controls-mount';
        const chipsMount = element('div');
        chipsMount.id = 'chips-mount';
        const chartNote = element('p', 'chart-note');
        chartNote.id = 'chart-note';
        chartNote.hidden = true;
        const chartMount = element('div', 'chart-mount');
        chartMount.id = 'line-chart';
        const chartTableMount = element('div');
        chartTableMount.id = 'line-chart-table';

        chartCard.append(
            chartHeader,
            controlsMount,
            chipsMount,
            chartNote,
            chartMount,
            chartTableMount
        );
        main.append(chartCard);

        /* Secondary row: ranking + stats table ----------------------------- */
        const secondary = element('div', 'dashboard__secondary');

        const rankingCard = element('section', 'card ranking-card');
        rankingCard.setAttribute('aria-labelledby', 'ranking-heading');
        const rankingHeader = element('div', 'card__header');
        const rankingTitle = element('h2', '', 'Top 10 countries');
        rankingTitle.id = 'ranking-heading';
        const rankingSubtitle = element('p', 'card__subtitle', '');
        rankingSubtitle.id = 'ranking-subtitle';
        rankingHeader.append(
            element('p', 'eyebrow', 'Global ranking'),
            rankingTitle,
            rankingSubtitle
        );
        const rankingMount = element('div');
        rankingMount.id = 'ranking-chart';
        rankingCard.append(rankingHeader, rankingMount);

        const tableCard = element('section', 'card table-card');
        tableCard.setAttribute('aria-labelledby', 'table-heading');
        const tableHeader = element('div', 'card__header');
        const tableTitle = element('h2', '', 'Latest statistics');
        tableTitle.id = 'table-heading';
        const tableSubtitle = element(
            'p',
            'card__subtitle',
            'Latest available figures for the countries in your comparison.'
        );
        tableSubtitle.id = 'table-subtitle';
        tableHeader.append(element('p', 'eyebrow', 'At a glance'), tableTitle, tableSubtitle);
        const tableMount = element('div', 'table-region');
        tableMount.id = 'stats-table';
        tableCard.append(tableHeader, tableMount);

        secondary.append(rankingCard, tableCard);
        main.append(secondary);
        dashboard.append(main);

        renderFooter(dashboard, { dataset });

        const live = element('div', 'visually-hidden');
        live.id = 'live-region';
        live.setAttribute('role', 'status');
        live.setAttribute('aria-live', 'polite');
        live.setAttribute('aria-atomic', 'true');
        dashboard.append(live);

        const controls = createControls(controlsMount, {
            dataset,
            callbacks: {
                onMetricChange: (metricId) => controller.setMetric(metricId),
                onAddCountry: (code) => controller.addCountry(code),
                onModeChange: (mode) => controller.setMode(mode),
                onScaleChange: (scale) => controller.setScale(scale),
                onReset: () => controller.reset(),
            },
        });

        dom = {
            dashboard,
            chartTitle,
            chartSubtitle,
            chartNote,
            chartMount,
            chartTableMount,
            controls,
            chipsMount,
            rankingTitle,
            rankingSubtitle,
            rankingMount,
            tableMount,
            tableSubtitle,
            live,
        };
    }

    /**
     * Look up a display label for a country code.
     *
     * @param {string} code - Country code.
     * @returns {string} Location name or the code itself.
     */
    function codeLabel(code) {
        const country = state.data ? getCountry(state.data, code) : null;
        return country && typeof country.location === 'string' ? country.location : code;
    }

    /**
     * Re-render every state-dependent part of the dashboard.
     *
     * @param {{ announce?: string }} [options] - Optional live-region announcement.
     */
    function applyState({ announce = '' } = {}) {
        if (destroyed || state.status !== 'ready' || !state.data || !dom) return;
        const dataset = state.data;
        const codes = state.countries;
        const metric = getMetric(state.metric) || getMetric(defaultMetricId());
        const { unit, baseMetric } = alignmentContext(metric.id);
        const threshold = ALIGNMENT_THRESHOLD;
        const colorScale = colors.sync(codes);

        dom.controls.update({
            countries: codes,
            metric: metric.id,
            mode: state.mode,
            scale: state.scale,
        });

        renderCountryChips(dom.chipsMount, {
            codes,
            dataset,
            colorScale,
            onRemove: (code) => controller.removeCountry(code),
        });

        /* Comparison chart ------------------------------------------------ */
        let series = [];
        let omitted = [];

        if (codes.length === 0) {
            dom.chartTitle.textContent =
                state.mode === 'aligned'
                    ? `${metric.label} since ${threshold} ${unit}`
                    : `${metric.label} over time`;
            dom.chartSubtitle.textContent = `${metric.description}. No countries are selected.`;
        } else if (state.mode === 'aligned') {
            const aligned = alignSeriesByThreshold(dataset, codes, metric.id, {
                baseMetric,
                threshold,
            });
            const alignedCodes = new Set(aligned.map((entry) => entry.code));
            omitted = codes
                .filter((code) => !alignedCodes.has(code))
                .map((code) => ({ code, label: codeLabel(code) }));
            series = aligned;
            dom.chartTitle.textContent = `${metric.label} since ${threshold} ${unit}`;
            dom.chartSubtitle.textContent = `${metric.description}. Each line starts on the day the country reached ${threshold} ${unit}, so countries are compared at the same stage of their outbreak.`;
        } else {
            series = getComparisonSeries(dataset, codes, metric.id);
            const range = findDateRange(dataset);
            const startLabel = range.start ? formatDate(range.start, 'medium') : 'the start';
            const endLabel = range.end ? formatDate(range.end, 'medium') : 'the latest date';
            dom.chartTitle.textContent = `${metric.label} over time`;
            dom.chartSubtitle.textContent = `${metric.description}. Daily values from ${startLabel} to ${endLabel} for the selected countries.`;
        }

        let noteText = '';
        if (state.mode === 'aligned' && omitted.length > 0) {
            const names = omitted.map((item) => item.label).join(', ');
            noteText = `Not shown: ${names} ${
                omitted.length === 1 ? 'has' : 'have'
            } not reached ${threshold} ${unit} in this dataset, so ${
                omitted.length === 1 ? 'it is' : 'they are'
            } left out of this view.`;
        }
        dom.chartNote.textContent = noteText;
        dom.chartNote.hidden = noteText === '';

        let emptyMessage = '';
        if (codes.length === 0) {
            emptyMessage =
                'No countries selected. Add a country from the controls above or reset to the default comparison.';
        } else if (state.mode === 'aligned' && omitted.length === codes.length) {
            emptyMessage = `None of the selected countries have reached ${threshold} ${unit} in this dataset.`;
        }

        renderLineChart(dom.chartMount, {
            series,
            metric: metric.id,
            mode: state.mode,
            scale: state.scale,
            colorScale,
            unit,
            threshold,
            emptyMessage,
            onReset: codes.length === 0 ? () => controller.reset() : null,
        });

        renderLineChartTable(dom.chartTableMount, {
            series,
            metric: metric.id,
            mode: state.mode,
            colorScale,
            unit,
            threshold,
        });

        /* Ranking bar chart ------------------------------------------------ */
        const rows = rankCountries(dataset, metric.id, { limit: 10 });
        dom.rankingSubtitle.textContent = `Top ${rows.length} countries by ${metric.label.toLowerCase()} (latest value in the snapshot).`;
        renderRankingChart(dom.rankingMount, {
            rows,
            metric: metric.id,
            selectedCodes: codes,
            colorScale,
            atLimit: codes.length >= MAX_COUNTRIES,
            onAddCountry: (code) => controller.addCountry(code),
        });

        /* Stats table ------------------------------------------------------- */
        const stats = getLatestStats(dataset, codes);
        dom.tableSubtitle.textContent =
            stats.length > 0
                ? `Latest available figures for ${stats.length} selected ${
                      stats.length === 1 ? 'country' : 'countries'
                  }.`
                : 'No countries selected yet.';
        renderStatsTable(dom.tableMount, {
            rows: stats,
            colorScale,
            emptyTitle: 'No countries selected',
            emptyMessage: 'Add a country to see its latest statistics side by side.',
        });

        if (announce && dom.live) dom.live.textContent = announce;
    }

    /**
     * Controller exposed to callers and UI event handlers.
     */
    const controller = {
        getState() {
            return {
                status: state.status,
                countries: [...state.countries],
                metric: state.metric,
                mode: state.mode,
                scale: state.scale,
            };
        },

        setCountries(next) {
            if (destroyed) return controller.getState();
            const sanitized = sanitizeCountries(next, state.data);
            state.countries = sanitized.codes;
            state.limitNotice = sanitized.limitHit;
            let message = '';
            if (sanitized.limitHit) {
                message = `You can compare up to ${MAX_COUNTRIES} countries at once. Extra countries were ignored.`;
            } else if (sanitized.codes.length === 0) {
                message = 'No countries selected. The comparison chart is empty.';
            } else if (state.status === 'ready') {
                message = `Comparing ${sanitized.codes.map((code) => codeLabel(code)).join(', ')}.`;
            }
            applyState({ announce: message });
            return controller.getState();
        },

        setMetric(metricId) {
            if (destroyed) return controller.getState();
            const metric = getMetric(metricId);
            if (!metric || state.metric === metric.id) return controller.getState();
            state.metric = metric.id;
            const { unit } = alignmentContext(metric.id);
            const message =
                state.mode === 'aligned'
                    ? `Metric changed to ${metric.label}. Showing days since ${ALIGNMENT_THRESHOLD} ${unit}.`
                    : `Metric changed to ${metric.label}.`;
            applyState({ announce: message });
            return controller.getState();
        },

        setMode(mode) {
            if (destroyed) return controller.getState();
            if (mode !== 'timeline' && mode !== 'aligned') return controller.getState();
            if (state.mode === mode) return controller.getState();
            state.mode = mode;
            const metric = getMetric(state.metric) || getMetric(defaultMetricId());
            const { unit } = alignmentContext(metric.id);
            const message =
                mode === 'aligned'
                    ? `Showing ${metric.label} by days since ${ALIGNMENT_THRESHOLD} ${unit}.`
                    : `Showing ${metric.label} over time.`;
            applyState({ announce: message });
            return controller.getState();
        },

        setScale(scale) {
            if (destroyed) return controller.getState();
            if (scale !== 'linear' && scale !== 'log') return controller.getState();
            if (state.scale === scale) return controller.getState();
            state.scale = scale;
            applyState({
                announce:
                    scale === 'log'
                        ? 'Log scale enabled. Zero and negative values are not plotted.'
                        : 'Log scale disabled; linear scale restored.',
            });
            return controller.getState();
        },

        addCountry(code) {
            if (destroyed) return controller.getState();
            if (typeof code !== 'string' || code === '') return controller.getState();
            if (state.data && !getCountry(state.data, code)) {
                applyState({ announce: 'That country is not available in this dataset.' });
                return controller.getState();
            }
            if (state.countries.includes(code)) {
                applyState({
                    announce: `${codeLabel(code)} is already in the comparison.`,
                });
                return controller.getState();
            }
            if (state.countries.length >= MAX_COUNTRIES) {
                state.limitNotice = true;
                applyState({
                    announce: `You can compare up to ${MAX_COUNTRIES} countries. Remove one before adding another.`,
                });
                return controller.getState();
            }
            const focusWasInRanking = Boolean(
                dom && dom.rankingMount && dom.rankingMount.contains(document.activeElement)
            );
            state.countries = [...state.countries, code];
            state.limitNotice = false;
            applyState({ announce: `${codeLabel(code)} added to the comparison.` });
            if (focusWasInRanking && dom) {
                // The ranking row that was just activated is now disabled and
                // re-rendered; move focus to the new chip so keyboard users do
                // not lose their place in the page.
                const chipRemove = dom.chipsMount.querySelector(
                    `[data-remove-country="${code}"]`
                );
                if (chipRemove && typeof chipRemove.focus === 'function') chipRemove.focus();
            }
            return controller.getState();
        },

        removeCountry(code) {
            if (destroyed) return controller.getState();
            if (!state.countries.includes(code)) return controller.getState();
            const label = codeLabel(code);
            state.countries = state.countries.filter((item) => item !== code);
            state.limitNotice = false;
            applyState({
                announce: `${label} removed from the comparison.${
                    state.countries.length === 0 ? ' No countries are selected.' : ''
                }`,
            });
            if (dom) {
                const select = dom.controls.element.querySelector('#country-select');
                const fallback = dom.controls.element.querySelector('#reset-btn');
                const target = select && !select.disabled ? select : fallback;
                if (target && typeof target.focus === 'function') target.focus();
            }
            return controller.getState();
        },

        reset() {
            if (destroyed) return controller.getState();
            state.countries = state.data
                ? defaultCountriesFor(state.data)
                : sanitizeCountries(DEFAULT_COUNTRIES).codes;
            state.metric = defaultMetricId();
            state.mode = 'timeline';
            state.scale = 'linear';
            state.limitNotice = false;
            applyState({
                announce: `Reset to the default view: ${state.countries
                    .map((code) => codeLabel(code))
                    .join(', ')}.`,
            });
            return controller.getState();
        },

        destroy() {
            if (destroyed) return;
            destroyed = true;
            loadToken += 1;
            dom = null;
            delete root.dataset.status;
            root.replaceChildren();
        },
    };

    await load();
    return controller;
}
