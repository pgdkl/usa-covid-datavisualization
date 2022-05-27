import { describe, it, expect, vi } from 'vitest';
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

describe('chart live region and keyboard hints', () => {
    it('announces keyboard-read values in a polite live region without hover chatter', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const status = root.querySelector('[data-chart-status]');
        expect(status).not.toBeNull();
        expect(status.getAttribute('role')).toBe('status');
        expect(status.getAttribute('aria-live')).toBe('polite');
        expect(status.getAttribute('aria-atomic')).toBe('true');
        expect(status.classList.contains('visually-hidden')).toBe(true);
        expect(status.textContent).toBe('');

        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(new FocusEvent('focus'));
        expect(status.textContent).toBe(
            'Mar 1, 2020. United States: 8. India: 1. Italy: 210.'
        );

        overlay.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
        );
        expect(status.textContent).toBe(
            'Mar 2, 2020. United States: No data. India: 1. Italy: 280.'
        );

        // Pointer movement updates the tooltip but not the live region.
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { clientX: 830, clientY: 200, bubbles: true })
        );
        expect(status.textContent).toBe(
            'Mar 2, 2020. United States: No data. India: 1. Italy: 280.'
        );
        controller.destroy();
    });

    it('describes aligned days in the live region', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: createFixture(),
            initialMode: 'aligned',
        });
        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(new FocusEvent('focus'));
        expect(root.querySelector('[data-chart-status]').textContent).toBe(
            'Day 0 since 100 cases. United States: 24. India: 12. Italy: 210.'
        );
        controller.destroy();
    });

    it('shows the keyboard hint only when the tooltip is opened by keyboard', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        const tooltip = root.querySelector('[data-chart-tooltip]');

        overlay.dispatchEvent(
            new MouseEvent('mousemove', { clientX: 830, clientY: 200, bubbles: true })
        );
        expect(tooltip.querySelector('.chart-tooltip__hint--keys')).toBeNull();

        overlay.dispatchEvent(new FocusEvent('focus'));
        const keysHint = tooltip.querySelector('.chart-tooltip__hint--keys');
        expect(keysHint).not.toBeNull();
        expect(keysHint.textContent).toBe('Use ← and → to move between dates; Esc to close.');
        expect(tooltip.querySelector('.chart-tooltip__hint--keys')).not.toBeNull();

        controller.setMode('aligned');
        const alignedOverlay = root.querySelector('[data-chart-overlay]');
        const alignedTooltip = root.querySelector('[data-chart-tooltip]');
        alignedOverlay.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
        );
        expect(alignedTooltip.querySelector('.chart-tooltip__hint--keys').textContent).toBe(
            'Use ← and → to move between days; Esc to close.'
        );
        expect(alignedTooltip.textContent).toContain(
          'Day 0 = the date each country reached 100 cases.'
        );
        controller.destroy();
    });
});

describe('empty comparison reset action', () => {
    it('offers a reset button when no countries are selected and restores defaults', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries([]);

        const button = root.querySelector('#line-chart [data-empty-action="reset"]');
        expect(button).not.toBeNull();
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.textContent).toBe('Reset to default comparison');

        button.click();
        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA', 'IND', 'ITA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });
        expect(root.querySelector('#line-chart svg.line-chart__svg')).not.toBeNull();
        expect(root.querySelector('#line-chart [data-empty-action]')).toBeNull();
        expect(root.querySelector('#live-region').textContent).toBe(
            'Reset to the default view: United States, India, Italy.'
        );
        controller.destroy();
    });

    it('does not offer a reset button for aligned or log empty states with countries selected', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries(['NZL']);
        controller.setMode('aligned');
        expect(root.querySelector('#line-chart [data-empty="chart-empty"]')).not.toBeNull();
        expect(root.querySelector('#line-chart [data-empty-action]')).toBeNull();

        controller.setMode('timeline');
        controller.setMetric('new_deaths_smoothed');
        controller.setScale('log');
        expect(root.querySelector('#line-chart [data-empty="chart-log-empty"]')).not.toBeNull();
        expect(root.querySelector('#line-chart [data-empty-action]')).toBeNull();
        controller.destroy();
    });

    it('supports a custom empty action label when calling renderLineChart directly', () => {
        const container = document.createElement('div');
        document.body.append(container);
        const onReset = vi.fn();
        renderLineChart(container, {
            series: [],
            metric: 'total_cases',
            onReset,
            emptyActionLabel: 'Start over',
        });
        const button = container.querySelector('[data-empty-action="reset"]');
        expect(button.textContent).toBe('Start over');
        button.click();
        expect(onReset).toHaveBeenCalledTimes(1);

        // Without an onReset callback no action is rendered.
        renderLineChart(container, { series: [], metric: 'total_cases' });
        expect(container.querySelector('[data-empty-action]')).toBeNull();
    });
});
