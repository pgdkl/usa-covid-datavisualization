import { describe, it, expect } from 'vitest';
import { startDashboard } from '../../src/app.js';
import { renderLineChart } from '../../src/charts/lineChart.js';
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

describe('tooltip positioning and pointer mapping', () => {
    it('maps client coordinates through the rendered SVG bounding box when available', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        // Simulate a responsive 50% scale rendering of the 860x420 viewBox.
        svg.getBoundingClientRect = () => ({
            left: 10,
            top: 20,
            width: 430,
            height: 210,
            right: 440,
            bottom: 230,
        });
        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', {
                bubbles: true,
                clientX: 10 + 430 * (830 / 860),
                clientY: 20 + 210 * (200 / 420),
            })
        );
        const tooltip = root.querySelector('[data-chart-tooltip]');
        expect(tooltip.hidden).toBe(false);
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 12, 2020');
        expect(parseFloat(tooltip.style.left)).toBeCloseTo((830 / 860) * 100, 1);
        controller.destroy();
    });

    it('clamps pointer positions to the chart area at the edges', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        const tooltip = root.querySelector('[data-chart-tooltip]');

        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: -50, clientY: -50 })
        );
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        expect(parseFloat(tooltip.style.left)).toBe(0);
        // Vertical position is limited to the plot area (top margin 26 of 420).
        expect(parseFloat(tooltip.style.top)).toBeCloseTo((26 / 420) * 100, 2);
        const guide = root.querySelector('.hover-guide');
        expect(Number(guide.getAttribute('x1'))).toBeGreaterThanOrEqual(0);
        expect(Number(guide.getAttribute('x1'))).toBeLessThanOrEqual(768);

        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 2000, clientY: 2000 })
        );
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 12, 2020');
        expect(parseFloat(tooltip.style.left)).toBe(100);
        // Bottom of the plot area: 26 + 336 = 362 of 420.
        expect(parseFloat(tooltip.style.top)).toBeCloseTo((362 / 420) * 100, 2);
        expect(tooltip.classList.contains('chart-tooltip--flip')).toBe(true);
        controller.destroy();
    });

    it('flips the tooltip just past 62% of the plot width', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        const tooltip = root.querySelector('[data-chart-tooltip]');
        // Flip is based on the snapped key position. The plot spans x = 66..834,
        // so the threshold is 66 + 768 * 0.62 = 542.16.
        // clientX 500 snaps to Mar 7 at x = 484.9 (no flip).
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 500, clientY: 200 })
        );
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 7, 2020');
        expect(tooltip.classList.contains('chart-tooltip--flip')).toBe(false);
        // clientX 600 snaps to Mar 9 at x = 624.5 (flip).
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 600, clientY: 200 })
        );
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 9, 2020');
        expect(tooltip.classList.contains('chart-tooltip--flip')).toBe(true);
        controller.destroy();
    });

    it('handles the same mouse event dispatched from the overlay or the SVG once', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 830, clientY: 200 })
        );
        const rows = [...root.querySelectorAll('.chart-tooltip__row')];
        expect(rows).toHaveLength(3);
        expect(new Set(rows.map((row) => row.dataset.code)).size).toBe(3);

        svg.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 70, clientY: 200 }));
        expect(root.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        svg.dispatchEvent(new MouseEvent('mouseleave'));
        expect(root.querySelector('[data-chart-tooltip]').hidden).toBe(true);
        controller.destroy();
    });

    it('hides the tooltip when the pointer leaves the overlay but stays on the SVG', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 400, clientY: 200 })
        );
        expect(root.querySelector('[data-chart-tooltip]').hidden).toBe(false);
        overlay.dispatchEvent(new MouseEvent('mouseleave'));
        expect(root.querySelector('[data-chart-tooltip]').hidden).toBe(true);
        controller.destroy();
    });
});

describe('tooltip content safety and formatting', () => {
    it('renders country labels as text, never as HTML', () => {
        const container = document.createElement('div');
        document.body.append(container);
        const hostileLabel = '<img src=x onerror="window.__xss = true">';
        renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: hostileLabel,
                    values: [
                        { date: '2020-03-01', value: 10 },
                        { date: '2020-03-02', value: 20 },
                    ],
                },
            ],
            metric: 'new_cases',
        });
        container.querySelector('.chart-overlay').dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 830, clientY: 200 })
        );
        const tooltip = container.querySelector('.chart-tooltip');
        expect(tooltip.querySelector('img')).toBeNull();
        expect(tooltip.querySelector('.chart-tooltip__label').textContent).toBe(hostileLabel);
        expect(container.querySelector('.legend-item__label').textContent).toBe(hostileLabel);
        expect(container.querySelector('.line-chart__svg desc').textContent).toContain(hostileLabel);
    });

    it('shows formatted death counts and No data rows in the tooltip', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('total_deaths');

        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 70, clientY: 180 })
        );
        const rows = [...root.querySelectorAll('.chart-tooltip__row')].map((row) => ({
            code: row.dataset.code,
            value: row.querySelector('.chart-tooltip__value').textContent,
            missing: row
                .querySelector('.chart-tooltip__value')
                .classList.contains('is-missing'),
        }));
        // Italy's first total_deaths row is null in the fixture.
        expect(rows).toEqual([
            { code: 'USA', value: '0', missing: false },
            { code: 'IND', value: '0', missing: false },
            { code: 'ITA', value: 'No data', missing: true },
        ]);
        expect(root.querySelectorAll('.hover-dot')).toHaveLength(2);
        controller.destroy();
    });
});
