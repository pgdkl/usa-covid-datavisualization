import { describe, it, expect } from 'vitest';
import { startDashboard } from '../../src/app.js';
import { METRICS, getMetric, rankCountries } from '../../src/lib/covidData.js';
import { formatMetricValue } from '../../src/components/formatMetric.js';
import { createFixture } from './fixture.js';

/**
 * Create and attach a dashboard root element.
 *
 * @returns {HTMLDivElement} Mounted root.
 */
function mountRoot() {
    const root = document.createElement('div');
    document.body.append(root);
    return root;
}

describe('every catalog metric through the dashboard', () => {
    for (const metric of METRICS) {
        it(`renders ${metric.id} in the chart, legend, ranking and table`, async () => {
            const dataset = createFixture();
            const root = mountRoot();
            const controller = await startDashboard(root, { data: dataset });

            controller.setMetric(metric.id);
            expect(controller.getState().metric).toBe(metric.id);
            expect(root.querySelector('#metric-select').value).toBe(metric.id);
            expect(root.querySelector('#metric-description').textContent).toBe(metric.description);
            expect(root.querySelector('#chart-heading').textContent).toBe(
                `${metric.label} over time`
            );

            const svg = root.querySelector('#line-chart svg.line-chart__svg');
            expect(svg).not.toBeNull();
            expect(svg.querySelector('.axis-label--y').textContent).toBe(metric.label);
            const countFinite = (code) =>
                dataset.countries[code].data.filter(
                    (row) =>
                        typeof row[metric.id] === 'number' && Number.isFinite(row[metric.id])
                ).length;
            expect(svg.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe(
                String(countFinite('USA'))
            );
            expect(svg.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount).toBe(
                String(countFinite('ITA'))
            );
            for (const path of svg.querySelectorAll('path.series-line')) {
                expect(path.getAttribute('d')).toMatch(/^M/);
                expect(path.getAttribute('d')).not.toContain('NaN');
            }

            const latestValue = (code) => {
                const rows = dataset.countries[code].data;
                for (let index = rows.length - 1; index >= 0; index -= 1) {
                    const value = rows[index][metric.id];
                    if (typeof value === 'number' && Number.isFinite(value)) return value;
                }
                return null;
            };
            const legendMeta = Object.fromEntries(
                [...root.querySelectorAll('.legend-item')].map((item) => [
                    item.dataset.code,
                    item.querySelector('.legend-item__meta').textContent,
                ])
            );
            expect(legendMeta).toEqual({
                USA: formatMetricValue(metric.id, latestValue('USA')),
                IND: formatMetricValue(metric.id, latestValue('IND')),
                ITA: formatMetricValue(metric.id, latestValue('ITA')),
            });

            const rankingRows = [...root.querySelectorAll('#ranking-chart .rank-row')];
            const top = rankCountries(dataset, metric.id, { limit: 10 })[0];
            expect(rankingRows[0].dataset.code).toBe(top.code);
            expect(rankingRows[0].querySelector('.rank-row__value').textContent).toBe(
                formatMetricValue(metric.id, top.value)
            );
            expect(root.querySelector('#ranking-subtitle').textContent).toBe(
                `Top 7 countries by ${getMetric(metric.id).label.toLowerCase()} (latest value in the snapshot).`
            );

            const firstRow = root.querySelector('#line-chart-table tbody tr');
            expect(firstRow.querySelector('td[data-code="USA"]').textContent).toBe(
                formatMetricValue(metric.id, dataset.countries.USA.data[0][metric.id])
            );
        });
    }

    it('keeps every metric working in aligned mode with the right threshold unit', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: createFixture(),
            initialMode: 'aligned',
        });

        for (const metric of METRICS) {
            controller.setMetric(metric.id);
            const unit = metric.id.includes('deaths') ? 'deaths' : 'cases';
            expect(root.querySelector('#chart-heading').textContent).toBe(
                `${metric.label} since 100 ${unit}`
            );
            const svg = root.querySelector('#line-chart svg.line-chart__svg');
            expect(svg).not.toBeNull();
            expect(svg.getAttribute('data-mode')).toBe('aligned');
            expect(svg.querySelector('.axis-label--x').textContent).toBe(
                `Days since 100 ${unit}`
            );
            const ticks = [...svg.querySelectorAll('.axis--x .tick text')].map(
                (node) => node.textContent
            );
            expect(ticks.every((tick) => /^\d+$/.test(tick))).toBe(true);
            for (const path of svg.querySelectorAll('path.series-line')) {
                expect(path.getAttribute('d')).not.toContain('NaN');
            }
        }
        controller.destroy();
    });

    it('keeps every metric working on a log scale when positive values exist', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: createFixture(),
            initialCountries: ['USA', 'ITA'],
        });

        for (const metric of METRICS) {
            controller.setMetric(metric.id);
            controller.setScale('log');
            const svg = root.querySelector('#line-chart svg.line-chart__svg');
            expect(svg, `expected a log-scale chart for ${metric.id}`).not.toBeNull();
            expect(svg.getAttribute('data-scale')).toBe('log');
            for (const path of svg.querySelectorAll('path.series-line')) {
                expect(path.getAttribute('d')).not.toContain('NaN');
            }
            // Italy always has positive smoothed/total values in the fixture.
            const italy = svg.querySelector('g.series[data-series-code="ITA"]');
            expect(Number(italy.dataset.pointCount)).toBeGreaterThan(0);
            controller.setScale('linear');
        }
        controller.destroy();
    });
});
